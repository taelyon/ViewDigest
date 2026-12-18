// View Digest 무료 체험 서버 - 사용 한도 계산
//
// 체험은 개발자의 Gemini 키 하나를 모두가 나눠 쓰므로, 네 겹으로 막는다.
//   1. 설치(익명 설치 ID)마다 평생 TRIAL_LIMIT회
//   2. IP마다 하루 IP_DAILY_LIMIT회 (설치 ID를 새로 만들어 반복하는 남용 방지)
//   3. 서버 전체 하루 DAILY_TRIAL_LIMIT회 (무료 키의 하루 요청 한도보다 조금 낮게. 0이면 제한 없음)
//   4. 서버 전체 하루 예상 비용 DAILY_BUDGET_USD (결제를 켠 키일 때만. 무슨 일이 있어도 넘지 않는 상한)
// 3번의 "하루"는 Google이 무료 한도를 초기화하는 미국 태평양 시간 기준이다. Google이 오늘 한도가
// 끝났다고 알려 오면(closeDay) 그 하루가 끝날 때까지 체험을 멈춘다.
//
// 설치 ID와 IP는 원문을 저장하지 않고 솔트를 넣은 SHA-256 해시로만 센다. IP 기록은 그날 하루치만
// 두고, 날짜가 바뀌면 지난 기록을 지운다.
//
// 이 파일은 Cloudflare 전용 API를 쓰지 않는다(저장소는 get/put/delete/list만 있으면 된다). 그래서
// Durable Object 안에서도, Node 테스트의 메모리 저장소로도 그대로 돌아간다.

const DEFAULTS = {
  TRIAL_LIMIT: 3,
  IP_DAILY_LIMIT: 10,
  DAILY_BUDGET_USD: 3,
  DAILY_TRIAL_LIMIT: 0,
};

function numberSetting(env, name) {
  const value = Number(env?.[name]);
  return Number.isFinite(value) && value >= 0 ? value : DEFAULTS[name];
}

function dayKey(now = new Date()) {
  return now.toISOString().slice(0, 10); // UTC 날짜
}

const PACIFIC_DATE = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Los_Angeles",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Gemini API가 무료 한도를 초기화하는 날짜(미국 태평양 시간 자정 기준). "YYYY-MM-DD" */
export function quotaDayKey(now = new Date()) {
  return PACIFIC_DATE.format(now);
}

export class LimiterCore {
  /**
   * @param {{get(key: string): Promise<any>, put(key: string, value: any): Promise<void>, delete(key: string): Promise<any>, list(options: {prefix: string}): Promise<Map<string, any>>}} storage
   * @param {object} env 서버 설정(wrangler.toml의 [vars])
   * @param {() => Date} [clock] 테스트용 시계
   */
  constructor(storage, env, clock = () => new Date()) {
    this.storage = storage;
    this.env = env;
    this.clock = clock;
  }

  /** 하루 예상 비용 상한은 결제를 켠 키에만 적용한다(무료 등급 키는 청구되지 않음). */
  budgetApplies() {
    return String(this.env?.GEMINI_FREE_TIER ?? "true") === "false";
  }

  limits() {
    return {
      trialLimit: numberSetting(this.env, "TRIAL_LIMIT"),
      ipDailyLimit: numberSetting(this.env, "IP_DAILY_LIMIT"),
      dailyBudget: numberSetting(this.env, "DAILY_BUDGET_USD"),
      dailyTrialLimit: numberSetting(this.env, "DAILY_TRIAL_LIMIT"),
    };
  }

  /** 서버 전체가 오늘(태평양 시간) 체험을 더 받을 수 있는지. */
  async dailyOpen(quotaDay) {
    const { dailyTrialLimit } = this.limits();
    if (await this.storage.get(`closed:${quotaDay}`)) return false;
    if (dailyTrialLimit === 0) return true;
    return ((await this.storage.get(`count:${quotaDay}`)) ?? 0) < dailyTrialLimit;
  }

  /** Google이 오늘 무료 한도가 끝났다고 알려 왔다. 태평양 시간 자정까지 체험을 멈춘다. */
  async closeDay() {
    await this.storage.put(`closed:${quotaDayKey(this.clock())}`, true);
  }

  async installUsed(installHash) {
    return (await this.storage.get(`install:${installHash}`))?.used ?? 0;
  }

  /** 체험이 남았는지(서버 예산 포함). 아무것도 바꾸지 않는다. */
  async status(installHash) {
    const { trialLimit, dailyBudget } = this.limits();
    const used = await this.installUsed(installHash);
    const spent = (await this.storage.get(`spend:${dayKey(this.clock())}`)) ?? 0;
    return {
      limit: trialLimit,
      remaining: Math.max(trialLimit - used, 0),
      available: (!this.budgetApplies() || spent < dailyBudget) && (await this.dailyOpen(quotaDayKey(this.clock()))),
    };
  }

  /**
   * 분석 한 번을 예약한다. 세 한도를 모두 통과하면 횟수를 올리고 예상 비용을 미리 잡아 둔다.
   * Durable Object는 한 번에 요청 하나씩 처리하므로, 동시에 들어온 요청이 같은 남은 횟수를 보고
   * 둘 다 통과하는 일이 없다.
   *
   * @returns {Promise<{ok: true, reservation: object, remaining: number} | {ok: false, code: string}>}
   */
  async reserve({ installHash, ipHash, estimatedCost }) {
    const { trialLimit, ipDailyLimit, dailyBudget } = this.limits();
    const today = dayKey(this.clock());

    const install = (await this.storage.get(`install:${installHash}`)) ?? { used: 0 };
    if (install.used >= trialLimit) return { ok: false, code: "TRIAL_EXHAUSTED" };

    const ipKey = `ip:${today}`;
    const ipCounts = (await this.storage.get(ipKey)) ?? {};
    if ((ipCounts[ipHash] ?? 0) >= ipDailyLimit) return { ok: false, code: "TRIAL_IP_LIMIT" };

    const quotaDay = quotaDayKey(this.clock());
    if (!(await this.dailyOpen(quotaDay))) return { ok: false, code: "TRIAL_UNAVAILABLE" };

    const spendKey = `spend:${today}`;
    const spent = (await this.storage.get(spendKey)) ?? 0;
    if (this.budgetApplies() && spent + estimatedCost > dailyBudget) return { ok: false, code: "TRIAL_UNAVAILABLE" };

    install.used += 1;
    install.lastAt = this.clock().toISOString();
    ipCounts[ipHash] = (ipCounts[ipHash] ?? 0) + 1;
    await this.storage.put(`install:${installHash}`, install);
    await this.storage.put(ipKey, ipCounts);
    await this.storage.put(spendKey, spent + estimatedCost);
    const countKey = `count:${quotaDay}`;
    await this.storage.put(countKey, ((await this.storage.get(countKey)) ?? 0) + 1);
    await this.forgetOldDays(today);

    return {
      ok: true,
      limit: trialLimit,
      remaining: Math.max(trialLimit - install.used, 0),
      reservation: { installHash, ipHash, day: today, quotaDay, estimatedCost },
    };
  }

  /**
   * 분석이 끝나면 미리 잡아 둔 예상 비용을 실제 비용으로 바꾼다.
   * 리포트를 한 글자도 받지 못한 실패(refund)면 횟수와 비용을 모두 되돌린다.
   */
  async settle(reservation, { actualCost = null, refund = false } = {}) {
    const spendKey = `spend:${reservation.day}`;
    const spent = (await this.storage.get(spendKey)) ?? 0;
    const charged = refund ? 0 : actualCost ?? reservation.estimatedCost;
    await this.storage.put(spendKey, Math.max(spent - reservation.estimatedCost + charged, 0));
    if (!refund) return;

    const install = await this.storage.get(`install:${reservation.installHash}`);
    if (install?.used > 0) {
      install.used -= 1;
      await this.storage.put(`install:${reservation.installHash}`, install);
    }
    const ipKey = `ip:${reservation.day}`;
    const ipCounts = await this.storage.get(ipKey);
    if (ipCounts?.[reservation.ipHash] > 0) {
      ipCounts[reservation.ipHash] -= 1;
      await this.storage.put(ipKey, ipCounts);
    }
    const countKey = `count:${reservation.quotaDay}`;
    const count = await this.storage.get(countKey);
    if (count > 0) await this.storage.put(countKey, count - 1);
  }

  /**
   * 지난 날짜의 IP 기록은 지운다(오늘 것만 있으면 된다). 비용 기록은 확인용으로 30일 둔다.
   * 분석 요청이 들어올 때와 매일 자정(UTC) 직후 알람(index.js)에서 부른다.
   */
  async forgetOldDays(today) {
    const last = await this.storage.get("lastDay");
    if (last === today) return;
    const cutoff = dayKey(new Date(Date.parse(`${today}T00:00:00Z`) - 30 * 24 * 60 * 60 * 1000));
    for (const key of (await this.storage.list({ prefix: "ip:" })).keys()) {
      if (key !== `ip:${today}`) await this.storage.delete(key);
    }
    for (const key of (await this.storage.list({ prefix: "spend:" })).keys()) {
      if (key.slice("spend:".length) < cutoff) await this.storage.delete(key);
    }
    const quotaDay = quotaDayKey(this.clock());
    for (const prefix of ["count:", "closed:"]) {
      for (const key of (await this.storage.list({ prefix })).keys()) {
        if (key.slice(prefix.length) < quotaDay) await this.storage.delete(key);
      }
    }
    await this.storage.put("lastDay", today);
  }
}
