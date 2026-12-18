// View Digest 무료 체험 서버 - Cloudflare Workers 진입점
//
// 요청 처리는 handler.js, 한도 계산은 limiter.js에 있다. 이 파일은 둘을 Cloudflare에 연결만 한다.
// 한도 카운터는 Durable Object(TrialLimiter) 하나에 둔다. Durable Object는 요청을 한 번에 하나씩
// 처리하므로 동시에 들어온 요청이 같은 남은 횟수를 보고 함께 통과하는 일이 없다.

import { DurableObject } from "cloudflare:workers";
import { handleRequest } from "./handler.js";
import { LimiterCore } from "./limiter.js";

export class TrialLimiter extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.core = new LimiterCore(ctx.storage, env);
  }

  status(installHash) {
    return this.core.status(installHash);
  }

  async reserve(args) {
    const result = await this.core.reserve(args);
    // 요청이 없는 날에도 지난 IP 기록이 남지 않게, 다음 자정(UTC) 직후에 정리 알람을 건다.
    if (result.ok && (await this.ctx.storage.getAlarm()) === null) {
      const next = new Date();
      next.setUTCHours(24, 5, 0, 0);
      await this.ctx.storage.setAlarm(next.getTime());
    }
    return result;
  }

  settle(reservation, options) {
    return this.core.settle(reservation, options);
  }

  closeDay() {
    return this.core.closeDay();
  }

  async alarm() {
    await this.core.forgetOldDays(new Date().toISOString().slice(0, 10));
  }
}

export default {
  async fetch(request, env, ctx) {
    return handleRequest(request, env, {
      limiter: () => env.LIMITER.get(env.LIMITER.idFromName("global")),
      waitUntil: (promise) => ctx.waitUntil(promise),
    });
  },
};
