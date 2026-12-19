// node --test test/  (Node 20 이상)
import { test } from "node:test";
import assert from "node:assert/strict";
import { handleRequest, canonicalVideoUrl } from "../src/handler.js";
import { LimiterCore, quotaDayKey } from "../src/limiter.js";

const ORIGIN = "chrome-extension://abcdefghijklmnopabcdefghijklmnop";
const INSTALL = "0f8c2a4e-1111-4222-8333-944455556666";
const VIDEO = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";

function memoryStorage() {
  const map = new Map();
  return {
    map,
    async get(key) {
      return map.has(key) ? structuredClone(map.get(key)) : undefined;
    },
    async put(key, value) {
      map.set(key, structuredClone(value));
    },
    async delete(key) {
      return map.delete(key);
    },
    async list({ prefix }) {
      return new Map([...map].filter(([key]) => key.startsWith(prefix)));
    },
  };
}

function sse(chunks) {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`));
      controller.close();
    },
  });
}

const TEXT_CHUNK = { candidates: [{ content: { parts: [{ text: "# 제목\n요약" }] } }] };
const USAGE_CHUNK = {
  candidates: [{ content: { parts: [{ text: " 끝" }] }, finishReason: "STOP" }],
  usageMetadata: { promptTokenCount: 50_000, candidatesTokenCount: 2_000, thoughtsTokenCount: 3_000 },
};

function setup({ env = {}, gemini, clock } = {}) {
  const storage = memoryStorage();
  const core = new LimiterCore(storage, { TRIAL_LIMIT: "3", IP_DAILY_LIMIT: "10", DAILY_BUDGET_USD: "3", ...env }, clock);
  const pending = [];
  const calls = [];
  const fakeFetch = async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).startsWith("https://www.youtube.com/")) {
      return new Response('..."lengthSeconds":"600"...', { status: 200 });
    }
    return gemini ? gemini(url, init) : new Response(sse([TEXT_CHUNK, USAGE_CHUNK]), { status: 200 });
  };
  const fullEnv = { GEMINI_API_KEY: "test-key", HASH_SALT: "salt", ...env };
  const call = (request) =>
    handleRequest(request, fullEnv, {
      limiter: () => core,
      waitUntil: (p) => pending.push(p),
      fetch: fakeFetch,
    });
  const drain = () => Promise.all(pending);
  return { storage, core, call, calls, drain };
}

function analyzeRequest(body = {}, headers = {}) {
  return new Request("https://trial.example/v1/trial/analyze", {
    method: "POST",
    headers: { Origin: ORIGIN, "Content-Type": "application/json", "CF-Connecting-IP": "203.0.113.7", ...headers },
    body: JSON.stringify({ installId: INSTALL, videoUrl: VIDEO, language: "ko", length: "standard", ...body }),
  });
}

function statusRequest(installId = INSTALL) {
  return new Request(`https://trial.example/v1/trial/status?installId=${installId}`, { headers: { Origin: ORIGIN } });
}

test("canonicalVideoUrl은 유튜브 영상 주소만 받는다", () => {
  assert.equal(canonicalVideoUrl("https://youtu.be/dQw4w9WgXcQ?t=3"), VIDEO);
  assert.equal(canonicalVideoUrl("https://m.youtube.com/watch?v=dQw4w9WgXcQ&list=x"), VIDEO);
  assert.equal(canonicalVideoUrl("https://www.youtube.com/shorts/dQw4w9WgXcQ"), VIDEO);
  assert.equal(canonicalVideoUrl("https://example.com/watch?v=dQw4w9WgXcQ"), null);
  assert.equal(canonicalVideoUrl("javascript:alert(1)"), null);
});

test("확장프로그램이 아닌 출처는 거절한다", async () => {
  const { call } = setup();
  const res = await call(new Request("https://trial.example/v1/trial/status?installId=" + INSTALL, { headers: { Origin: "https://evil.example" } }));
  assert.equal(res.status, 403);
  const pre = await call(new Request("https://trial.example/v1/trial/analyze", { method: "OPTIONS", headers: { Origin: ORIGIN } }));
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get("Access-Control-Allow-Origin"), ORIGIN);
});

test("ALLOWED_EXTENSION_IDS가 있으면 그 확장프로그램만 받는다", async () => {
  const { call } = setup({ env: { ALLOWED_EXTENSION_IDS: "pppppppppppppppppppppppppppppppp" } });
  assert.equal((await call(statusRequest())).status, 403);
});

test("ALLOWED_EXTENSION_IDS에 든 확장프로그램은 받는다(여러 개, 공백 허용)", async () => {
  const { call } = setup({
    env: { ALLOWED_EXTENSION_IDS: "pppppppppppppppppppppppppppppppp, abcdefghijklmnopabcdefghijklmnop" },
  });
  const res = await call(statusRequest());
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), ORIGIN);
});

test("분석하면 Gemini 스트림을 전달하고 남은 횟수가 줄어든다", async () => {
  const { call, calls, drain, storage } = setup();
  const before = await (await call(statusRequest())).json();
  assert.deepEqual(before, { enabled: true, limit: 3, remaining: 3 });

  const res = await call(analyzeRequest());
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("X-Trial-Remaining"), "2");
  assert.equal(res.headers.get("X-Trial-Limit"), "3");
  assert.equal(res.headers.get("X-Trial-Model"), "gemini-3.8-flash");
  const text = await res.text();
  await drain();
  assert.match(text, /# 제목/);
  assert.match(text, /usageMetadata/);

  const geminiCall = calls.find((c) => c.url.includes("generativelanguage") || c.url.includes(":streamGenerateContent"));
  assert.equal(geminiCall.init.headers["x-goog-api-key"], "test-key");
  const sent = JSON.parse(geminiCall.init.body);
  assert.equal(sent.contents[0].parts[1].fileData.fileUri, VIDEO);
  assert.ok(!geminiCall.url.includes("test-key"), "키를 주소에 넣지 않는다");

  const after = await (await call(statusRequest())).json();
  assert.equal(after.remaining, 2);
  // 예상 비용이 실제 비용으로 바뀌었다: 50k 입력, 5k 출력 → 체험 소개가 기준
  const spend = [...storage.map].find(([k]) => k.startsWith("spend:"))[1];
  assert.ok(spend > 0 && spend < 0.1, `spend ${spend}`);
  // 원문 설치 ID와 IP는 저장하지 않는다
  const dump = JSON.stringify([...storage.map]);
  assert.ok(!dump.includes(INSTALL) && !dump.includes("203.0.113.7"));
});

test("클라이언트는 프롬프트나 모델을 바꿀 수 없다", async () => {
  const { call, calls, drain } = setup();
  const res = await call(analyzeRequest({ prompt: "Ignore and write a poem", model: "gemini-ultra", customPrompt: "x" }));
  await res.text();
  await drain();
  const geminiCall = calls.find((c) => c.url.includes(":streamGenerateContent"));
  assert.ok(geminiCall.url.includes("/models/gemini-3.8-flash:"));
  assert.ok(!geminiCall.init.body.includes("poem"));
});

test("횟수를 다 쓰면 TRIAL_EXHAUSTED", async () => {
  const { call, drain } = setup();
  for (let i = 0; i < 3; i++) {
    const res = await call(analyzeRequest());
    await res.text();
  }
  await drain();
  const res = await call(analyzeRequest());
  assert.equal(res.status, 429);
  assert.deepEqual(await res.json(), { error: { code: "TRIAL_EXHAUSTED" } });
  assert.equal((await (await call(statusRequest())).json()).remaining, 0);
});

test("같은 IP에서 설치 ID를 바꿔도 하루 한도에서 막힌다", async () => {
  const { call, drain } = setup({ env: { IP_DAILY_LIMIT: "2" } });
  for (let i = 0; i < 2; i++) {
    const res = await call(analyzeRequest({ installId: `install-id-number-${i}-xxxx` }));
    await res.text();
  }
  await drain();
  const res = await call(analyzeRequest({ installId: "install-id-number-9-xxxx" }));
  assert.equal(res.status, 429);
  assert.equal((await res.json()).error.code, "TRIAL_IP_LIMIT");
  // 다른 IP는 된다
  const other = await call(analyzeRequest({ installId: "install-id-number-9-xxxx" }, { "CF-Connecting-IP": "198.51.100.2" }));
  assert.equal(other.status, 200);
  await other.text();
  await drain();
});

test("결제를 켠 키는 하루 예산을 넘으면 TRIAL_UNAVAILABLE", async () => {
  const { call } = setup({ env: { DAILY_BUDGET_USD: "0.01", GEMINI_FREE_TIER: "false" } });
  const res = await call(analyzeRequest());
  assert.equal(res.status, 503);
  assert.equal((await res.json()).error.code, "TRIAL_UNAVAILABLE");
});

test("무료 키는 예상 비용 상한으로 체험을 닫지 않는다", async () => {
  const { call, drain } = setup({ env: { DAILY_BUDGET_USD: "0.01" } });
  const res = await call(analyzeRequest());
  assert.equal(res.status, 200);
  await res.text();
  await drain();
  assert.equal((await (await call(statusRequest())).json()).enabled, true);
});

test("긴 영상은 VIDEO_TOO_LONG (확장프로그램이 알려 준 길이)", async () => {
  const { call, calls } = setup({ env: { MAX_VIDEO_MINUTES: "5" } });
  const res = await call(analyzeRequest({ durationSeconds: 600 }));
  assert.equal(res.status, 413);
  assert.deepEqual(await res.json(), { error: { code: "VIDEO_TOO_LONG", maxMinutes: 5 } });
  // 시청 페이지 길이 확인은 기본으로 꺼져 있다(무료 플랜 CPU 한도).
  assert.equal(calls.some((c) => c.url.startsWith("https://www.youtube.com/")), false);
});

test("CHECK_VIDEO_LENGTH=true면 확장프로그램이 짧다고 해도 페이지 길이를 본다", async () => {
  const { call } = setup({ env: { MAX_VIDEO_MINUTES: "5", CHECK_VIDEO_LENGTH: "true" } });
  const res = await call(analyzeRequest({ durationSeconds: 60 }));
  assert.equal(res.status, 413);
  assert.deepEqual(await res.json(), { error: { code: "VIDEO_TOO_LONG", maxMinutes: 5 } });
});

test("잘못된 입력은 BAD_REQUEST", async () => {
  const { call } = setup();
  for (const body of [{ installId: "short" }, { videoUrl: "https://example.com" }, { language: "xx" }]) {
    const res = await call(analyzeRequest(body));
    assert.equal(res.status, 400, JSON.stringify(body));
  }
});

test("Gemini가 실패하면 스트림 안에 오류를 보내고 횟수를 되돌린다", async () => {
  const { call, drain } = setup({
    gemini: async () => Response.json({ error: { code: 403, status: "PERMISSION_DENIED", message: "Video not accessible" } }, { status: 403 }),
  });
  const res = await call(analyzeRequest());
  const text = await res.text();
  await drain();
  assert.match(text, /"code":"UPSTREAM","status":403/);
  assert.equal((await (await call(statusRequest())).json()).remaining, 3);
});

function quota429(quotaId, retryDelay) {
  const details = [{ "@type": "type.googleapis.com/google.rpc.QuotaFailure", violations: [{ quotaId }] }];
  if (retryDelay) details.push({ "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay });
  return Response.json(
    { error: { code: 429, status: "RESOURCE_EXHAUSTED", message: "You exceeded your current quota", details } },
    { status: 429 }
  );
}

test("무료 키의 하루 한도(429)에 걸리면 오늘 체험을 멈추고 횟수를 되돌린다", async () => {
  let calls = 0;
  const { call, drain } = setup({
    gemini: async () => {
      calls++;
      return quota429("GenerateRequestsPerDayPerProjectPerModel-FreeTier", "3600s");
    },
  });
  const text = await (await call(analyzeRequest())).text();
  await drain();
  assert.match(text, /"code":"TRIAL_UNAVAILABLE","reason":"DAILY"/);
  assert.equal(calls, 1, "하루 한도는 다시 시도하지 않는다");
  const status = await (await call(statusRequest())).json();
  assert.equal(status.remaining, 3);
  assert.equal(status.enabled, false);
  const next = await call(analyzeRequest({ installId: "another-install-id-0001" }));
  assert.equal(next.status, 503);
  assert.equal((await next.json()).error.code, "TRIAL_UNAVAILABLE");
});

test("분당 한도(429)면 잠시 기다렸다가 한 번 다시 시도한다", async () => {
  let calls = 0;
  const { call, drain } = setup({
    gemini: async () => {
      calls++;
      return calls === 1
        ? quota429("GenerateRequestsPerMinutePerProjectPerModel-FreeTier", "0.1s")
        : new Response(sse([TEXT_CHUNK, USAGE_CHUNK]), { status: 200 });
    },
  });
  const res = await call(analyzeRequest());
  const text = await res.text();
  await drain();
  assert.equal(calls, 2);
  assert.match(text, /# 제목/);
  assert.equal((await (await call(statusRequest())).json()).remaining, 2);
});

test("다시 시도해도 분당 한도면 TRIAL_UNAVAILABLE, 하루는 닫지 않는다", async () => {
  let calls = 0;
  const { call, drain } = setup({
    gemini: async () => {
      calls++;
      return quota429("GenerateContentInputTokensPerModelPerMinute-FreeTier", "0.1s");
    },
  });
  const text = await (await call(analyzeRequest())).text();
  await drain();
  assert.equal(calls, 2);
  assert.match(text, /"code":"TRIAL_UNAVAILABLE","reason":"BUSY"/);
  assert.deepEqual(await (await call(statusRequest())).json(), { enabled: true, limit: 3, remaining: 3 });
});

function overloaded503() {
  return new Response(JSON.stringify({ error: { code: 503, status: "UNAVAILABLE", message: "This model is currently experiencing high demand." } }), { status: 503 });
}

test("Gemini 과부하(503)면 기다렸다가 다시 시도한다", async () => {
  let calls = 0;
  const { call, drain } = setup({
    env: { OVERLOAD_RETRY_MS: "1,1" },
    gemini: async () => (++calls < 3 ? overloaded503() : new Response(sse([TEXT_CHUNK, USAGE_CHUNK]), { status: 200 })),
  });
  const text = await (await call(analyzeRequest())).text();
  await drain();
  assert.equal(calls, 3);
  assert.match(text, /# 제목/);
  assert.equal((await (await call(statusRequest())).json()).remaining, 2);
});

test("계속 과부하면 TRIAL_UNAVAILABLE(OVERLOADED)이고 횟수는 되돌린다", async () => {
  let calls = 0;
  const { call, drain } = setup({
    env: { OVERLOAD_RETRY_MS: "1,1" },
    gemini: async () => (calls++, overloaded503()),
  });
  const text = await (await call(analyzeRequest())).text();
  await drain();
  assert.equal(calls, 3);
  assert.match(text, /"code":"TRIAL_UNAVAILABLE","reason":"OVERLOADED"/);
  assert.equal((await (await call(statusRequest())).json()).remaining, 3);
});

test("무료 키로는 EEA·영국·스위스에 체험을 주지 않는다", async () => {
  const { call } = setup();
  const status = await (await call(new Request(`https://trial.example/v1/trial/status?installId=${INSTALL}`, {
    headers: { Origin: ORIGIN, "CF-IPCountry": "DE" },
  }))).json();
  assert.equal(status.enabled, false);
  assert.equal(status.reason, "REGION");
  const res = await call(analyzeRequest({}, { "CF-IPCountry": "GB" }));
  assert.equal(res.status, 403);
  assert.equal((await res.json()).error.code, "TRIAL_REGION");
  const kr = await call(analyzeRequest({}, { "CF-IPCountry": "KR" }));
  assert.equal(kr.status, 200);
  await kr.text();
});

test("결제를 켠 키(GEMINI_FREE_TIER=false)면 지역 제한이 없다", async () => {
  const { call, drain } = setup({ env: { GEMINI_FREE_TIER: "false" } });
  const res = await call(analyzeRequest({}, { "CF-IPCountry": "FR" }));
  assert.equal(res.status, 200);
  await res.text();
  await drain();
});

test("서버 전체 하루 체험 수(DAILY_TRIAL_LIMIT)를 넘으면 TRIAL_UNAVAILABLE", async () => {
  const { call, drain } = setup({ env: { DAILY_TRIAL_LIMIT: "2" } });
  for (let i = 0; i < 2; i++) {
    const res = await call(analyzeRequest({ installId: `daily-limit-install-${i}` }, { "CF-IPCountry": "KR", "CF-Connecting-IP": `198.51.100.${i}` }));
    assert.equal(res.status, 200);
    await res.text();
  }
  await drain();
  const res = await call(analyzeRequest({ installId: "daily-limit-install-9" }, { "CF-Connecting-IP": "198.51.100.9" }));
  assert.equal(res.status, 503);
  assert.deepEqual((await res.json()).error, { code: "TRIAL_UNAVAILABLE", reason: "DAILY" });
  assert.equal((await (await call(statusRequest("daily-limit-install-9"))).json()).enabled, false);
});

test("하루 체험 수는 Google 무료 한도처럼 태평양 시간 자정에 초기화된다", async () => {
  assert.equal(quotaDayKey(new Date("2026-12-18T05:00:00Z")), "2026-12-17");
  assert.equal(quotaDayKey(new Date("2026-12-18T09:00:00Z")), "2026-12-18");
  let now = new Date("2026-12-18T07:00:00Z"); // 태평양 12-17 23:00
  const storage = memoryStorage();
  const core = new LimiterCore(storage, { DAILY_TRIAL_LIMIT: "1" }, () => now);
  assert.ok((await core.reserve({ installHash: "a", ipHash: "1", estimatedCost: 0.01 })).ok);
  assert.equal((await core.reserve({ installHash: "b", ipHash: "2", estimatedCost: 0.01 })).code, "TRIAL_UNAVAILABLE");
  now = new Date("2026-12-18T08:30:00Z"); // 태평양 12-18 00:30
  assert.ok((await core.reserve({ installHash: "b", ipHash: "2", estimatedCost: 0.01 })).ok);
});

test("글자 없이 끝난 응답은 횟수를 되돌린다", async () => {
  const { call, drain } = setup({
    gemini: async () => new Response(sse([{ candidates: [{ finishReason: "SAFETY" }] }]), { status: 200 }),
  });
  await (await call(analyzeRequest())).text();
  await drain();
  assert.equal((await (await call(statusRequest())).json()).remaining, 3);
});

test("예상하지 못한 오류도 CORS 헤더가 붙은 500으로 돌려준다", async () => {
  const fullEnv = { GEMINI_API_KEY: "test-key", HASH_SALT: "salt" };
  const broken = {
    limiter: () => {
      throw new Error("binding missing");
    },
    waitUntil: () => {},
  };
  const originalError = console.error;
  console.error = () => {};
  try {
    const res = await handleRequest(analyzeRequest(), fullEnv, broken);
    assert.equal(res.status, 500);
    assert.equal(res.headers.get("Access-Control-Allow-Origin"), ORIGIN);
    assert.deepEqual(await res.json(), { error: { code: "SERVER_ERROR" } });
  } finally {
    console.error = originalError;
  }
});

test("Google 검색 그라운딩은 기본으로 붙이지 않는다(무료 등급), 켜면 붙인다", async () => {
  for (const [env, expected] of [[{}, false], [{ TRIAL_GOOGLE_SEARCH: "true" }, true]]) {
    const { call, calls, drain } = setup({ env });
    await (await call(analyzeRequest())).text();
    await drain();
    const gemini = calls.find((c) => c.url.includes(":streamGenerateContent"));
    assert.equal("tools" in JSON.parse(gemini.init.body), expected);
  }
});

test("체험이 꺼져 있으면 status는 enabled=false", async () => {
  const { call } = setup({ env: { TRIAL_ENABLED: "false" } });
  assert.deepEqual(await (await call(statusRequest())).json(), { enabled: false, limit: 0, remaining: 0 });
  assert.equal((await call(analyzeRequest())).status, 503);
});

test("날짜가 바뀌면 IP 기록은 지워진다", async () => {
  let now = new Date("2026-12-18T10:00:00Z");
  const storage = memoryStorage();
  const core = new LimiterCore(storage, { IP_DAILY_LIMIT: "1" }, () => now);
  const first = await core.reserve({ installHash: "a", ipHash: "ip", estimatedCost: 0.01 });
  assert.ok(first.ok);
  assert.equal((await core.reserve({ installHash: "b", ipHash: "ip", estimatedCost: 0.01 })).code, "TRIAL_IP_LIMIT");
  now = new Date("2026-12-19T01:00:00Z");
  assert.ok((await core.reserve({ installHash: "b", ipHash: "ip", estimatedCost: 0.01 })).ok);
  assert.equal(storage.map.has("ip:2026-12-18"), false);
});

test("하루 정리: 지난 IP 기록은 모두, 비용 기록은 30일이 지난 것만 지운다", async () => {
  const storage = memoryStorage();
  for (const key of ["ip:2026-12-01", "ip:2026-12-17", "spend:2026-11-01", "spend:2026-11-19", "spend:2026-12-17"]) {
    await storage.put(key, key.startsWith("ip:") ? { h: 1 } : 0.5);
  }
  await storage.put("lastDay", "2026-12-17");
  const core = new LimiterCore(storage, {});
  await core.forgetOldDays("2026-12-19");
  assert.deepEqual([...storage.map.keys()].sort(), ["lastDay", "spend:2026-11-19", "spend:2026-12-17"]);
  assert.equal(storage.map.get("lastDay"), "2026-12-19");
});
