// View Digest 무료 체험 서버 - 사용 한도 계산
//
// 체험은 개발자의 Gemini 키로 비용을 내므로, 세 겹으로 막는다.
//   1. 설치(익명 설치 ID)마다 평생 TRIAL_LIMIT회
//   2. IP마다 하루 IP_DAILY_LIMIT회 (설치 ID를 새로 만들어 반복하는 남용 방지)
//   3. 서버 전체 하루 예상 비용 DAILY_BUDGET_USD (무슨 일이 있어도 넘지 않는 상한)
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
};

function numberSetting(env, name) {
  const value = Number(env?.[name]);
  return Number.isFinite(value) && value >= 0 ? value : DEFAULTS[name];
}

function dayKey(now = new Date()) {
  return now.toISOString().slice(0, 10); // UTC 날짜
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

  limits() {
    return {
      trialLimit: numberSetting(this.env, "TRIAL_LIMIT"),
      ipDailyLimit: numberSetting(this.env, "IP_DAILY_LIMIT"),
      dailyBudget: numberSetting(this.env, "DAILY_BUDGET_USD"),
    };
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
      available: spent < dailyBudget,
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

    const spendKey = `spend:${today}`;
    const spent = (await this.storage.get(spendKey)) ?? 0;
    if (spent + estimatedCost > dailyBudget) return { ok: false, code: "TRIAL_UNAVAILABLE" };

    install.used += 1;
    install.lastAt = this.clock().toISOString();
    ipCounts[ipHash] = (ipCounts[ipHash] ?? 0) + 1;
    await this.storage.put(`install:${installHash}`, install);
    await this.storage.put(ipKey, ipCounts);
    await this.storage.put(spendKey, spent + estimatedCost);
    await this.forgetOldDays(today);

    return {
      ok: true,
      limit: trialLimit,
      remaining: Math.max(trialLimit - install.used, 0),
      reservation: { installHash, ipHash, day: today, estimatedCost },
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
    await this.storage.put("lastDay", today);
  }
}
