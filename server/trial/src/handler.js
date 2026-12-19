// View Digest 무료 체험 서버 - 요청 처리
//
// API 키가 없는 사용자가 확장프로그램을 바로 써 볼 수 있도록, 개발자의 Gemini 키로 영상 분석을
// 몇 번 대신 해 준다. 남용을 막기 위해 서버가 요청 내용을 직접 만든다. 확장프로그램은 영상 주소,
// 리포트 언어, 분량만 보낼 수 있고, 임의의 프롬프트나 모델은 보낼 수 없다(이 서버를 공짜 Gemini
// 프록시로 쓰지 못하게).
//
//   GET  /v1/trial/status?installId=…   남은 체험 횟수
//   POST /v1/trial/analyze              { installId, videoUrl, language, length, durationSeconds? }
//                                       → Gemini의 SSE 스트림을 그대로 전달
//
// 개발자 키는 기본적으로 Gemini API 무료 등급 키다(GEMINI_FREE_TIER). 무료 등급은
//   - 분당·하루 요청 한도가 있어, 분당 한도에 걸리면 잠시 뒤 한 번 다시 시도하고, 하루 한도에 걸리면
//     그날(태평양 시간) 체험을 멈춘다.
//   - Gemini API 약관상 EEA·영국·스위스 사용자에게 제공할 수 없어, 그 지역에서는 체험을 막는다.
// 프로젝트에 결제를 켜면 GEMINI_FREE_TIER = "false"로 바꾼다.
//
// 이 파일은 Cloudflare 전용 API를 쓰지 않아 Node(테스트)에서도 그대로 돌아간다.

import { getSystemInstruction, getUserPrompt, REPORT_LANGUAGES, REPORT_LENGTHS } from "../../../utils/prompt.js";

const DEFAULT_MODEL = "gemini-3.8-flash";
const DEFAULT_GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta";
const DEFAULT_MAX_VIDEO_MINUTES = 60;
// 길이를 모를 때 예산 예약에 쓰는 영상 길이.
const ASSUMED_VIDEO_SECONDS = 20 * 60;
// Gemini가 첫 글자를 보내기까지(영상 처리) 한참 걸리므로, 그동안 연결이 끊기지 않게 주석 줄을 보낸다.
const HEARTBEAT_MS = 15_000;
const VIDEO_PAGE_TIMEOUT_MS = 4_000;
// 분당 한도(429)에 걸렸을 때 다시 시도하기까지 기다리는 시간. Google이 알려 준 값이 이보다 길면
// 다시 시도하지 않고 "지금은 체험을 쓸 수 없음"으로 끝낸다.
const DEFAULT_RETRY_MS = 10_000;
const MAX_RETRY_MS = 45_000;
// Gemini가 일시적으로 과부하(500/503/504, "high demand")일 때 다시 시도하기 전 기다리는 시간들.
const DEFAULT_OVERLOAD_RETRY_MS = [3_000, 8_000];
const OVERLOAD_STATUSES = [500, 503, 504];

// Gemini API 무료 등급을 제공할 수 없는 지역: EEA(EU 27개국 + 아이슬란드·리히텐슈타인·노르웨이), 영국, 스위스.
// Cloudflare가 붙여 주는 CF-IPCountry(ISO 국가 코드)로 판단한다.
const FREE_TIER_BLOCKED_COUNTRIES = [
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT",
  "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "IS", "LI", "NO", "GB", "CH",
];

// 100만 토큰당 USD. 확장프로그램 utils/cost.js와 같은 표다(요금이 바뀌면 둘 다 고친다).
const FLASH_INTRO = { input: 0.75, output: 3.75, until: "2027-01-01" };
const PRICING = {
  "gemini-3.5-flash-lite": { input: 0.3, output: 2.5 },
  "gemini-3.7-flash": { input: 1.5, output: 7.5, intro: FLASH_INTRO },
  "gemini-3.8-flash": { input: 1.5, output: 7.5, intro: FLASH_INTRO },
};

function priceOf(model, now) {
  const pricing = PRICING[model] ?? PRICING[DEFAULT_MODEL];
  return pricing.intro && now < new Date(pricing.intro.until) ? pricing.intro : pricing;
}

function costOf(model, inputTokens, outputTokens, now = new Date()) {
  const price = priceOf(model, now);
  return (inputTokens / 1e6) * price.input + (outputTokens / 1e6) * price.output;
}

/** 분석 전 예약용 예상 비용. 확장프로그램의 estimateAnalysisCost와 같은 방식이다. */
function estimateCost(model, seconds, length) {
  const minutes = seconds / 60;
  const report = length === "brief" ? 400 : length === "detailed" ? Math.min(2500 + minutes * 260, 16000) : Math.min(1500 + minutes * 150, 9000);
  return costOf(model, 1500 + seconds * 100, 5000 + report);
}

// ---------------------------------------------------------------------
// 입력 검증
// ---------------------------------------------------------------------

const INSTALL_ID_RE = /^[A-Za-z0-9-]{16,64}$/;

/** 영상 주소를 https://www.youtube.com/watch?v=ID로 바꾼다. 영상 주소가 아니면 null. */
export function canonicalVideoUrl(raw) {
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  const host = parsed.hostname.replace(/^(www|m)\./, "");
  let id = null;
  if (host === "youtu.be") id = parsed.pathname.slice(1).split("/")[0];
  else if (host === "youtube.com" && parsed.pathname === "/watch") id = parsed.searchParams.get("v");
  else if (host === "youtube.com" && parsed.pathname.startsWith("/shorts/")) id = parsed.pathname.split("/")[2];
  return id && /^[\w-]{11}$/.test(id) ? `https://www.youtube.com/watch?v=${id}` : null;
}

async function sha256(text) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}

// ---------------------------------------------------------------------
// CORS: 확장프로그램 페이지(chrome-extension://…)에서 오는 요청만 받는다
// ---------------------------------------------------------------------

function allowedOrigin(request, env) {
  const origin = request.headers.get("Origin") ?? "";
  const match = origin.match(/^chrome-extension:\/\/([a-p]{32})$/);
  if (!match) return null;
  const allowed = String(env.ALLOWED_EXTENSION_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  // 목록이 비어 있으면(처음 배포해 스토어 ID를 아직 모를 때) 모든 확장프로그램 출처를 받는다.
  return allowed.length === 0 || allowed.includes(match[1]) ? origin : null;
}

function corsHeaders(origin) {
  return origin
    ? {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Expose-Headers": "X-Trial-Remaining, X-Trial-Limit, X-Trial-Model",
        "Access-Control-Max-Age": "86400",
        Vary: "Origin",
      }
    : { Vary: "Origin" };
}

function json(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...corsHeaders(origin) },
  });
}

/** 우리 서버가 만든 오류. code는 문자열이다(Google의 오류 code는 숫자라 구분된다). */
function fail(code, status, origin, extra = {}) {
  return json({ error: { code, ...extra } }, status, origin);
}

function trialEnabled(env) {
  return String(env.TRIAL_ENABLED ?? "true") !== "false" && Boolean(env.GEMINI_API_KEY);
}

function freeTier(env) {
  return String(env.GEMINI_FREE_TIER ?? "true") !== "false";
}

/** 무료 등급 키로는 체험을 줄 수 없는 지역에서 온 요청인지. */
function regionBlocked(request, env) {
  if (!freeTier(env)) return false;
  const country = (request.headers.get("CF-IPCountry") ?? "").toUpperCase();
  const blocked = env.BLOCKED_COUNTRIES
    ? String(env.BLOCKED_COUNTRIES).split(",").map((c) => c.trim().toUpperCase()).filter(Boolean)
    : FREE_TIER_BLOCKED_COUNTRIES;
  return blocked.includes(country);
}

/** Gemini 429 응답이 하루 한도 때문인지(분당 한도가 아니라). */
function isDailyQuota(details) {
  return /PerDay|per day|daily/i.test(JSON.stringify(details ?? ""));
}

/** Gemini 429 응답의 RetryInfo("23s")에서 기다릴 시간(ms). 없으면 기본값. */
function retryDelayMs(details) {
  const info = (details?.error?.details ?? []).find((d) => String(d?.["@type"] ?? "").endsWith("RetryInfo"));
  const seconds = Number.parseFloat(String(info?.retryDelay ?? ""));
  return Number.isFinite(seconds) ? Math.ceil(seconds * 1000) + 500 : DEFAULT_RETRY_MS;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function overloadRetryDelays(env) {
  if (env.OVERLOAD_RETRY_MS === undefined) return DEFAULT_OVERLOAD_RETRY_MS;
  return String(env.OVERLOAD_RETRY_MS).split(",").map(Number).filter((ms) => Number.isFinite(ms) && ms >= 0);
}

// ---------------------------------------------------------------------
// 영상 길이 확인 (긴 영상은 체험에서 받지 않는다)
// ---------------------------------------------------------------------

async function fetchVideoSeconds(videoUrl, fetchImpl) {
  try {
    const response = await fetchImpl(videoUrl, {
      headers: { "Accept-Language": "en" },
      signal: AbortSignal.timeout(VIDEO_PAGE_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const match = (await response.text()).match(/"lengthSeconds":"(\d+)"/);
    return match ? Number(match[1]) : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------
// 요청 처리
// ---------------------------------------------------------------------

/**
 * @param {Request} request
 * @param {object} env 설정과 비밀값(GEMINI_API_KEY 등)
 * @param {object} deps
 * @param {() => {status: Function, reserve: Function, settle: Function}} deps.limiter
 * @param {(promise: Promise<any>) => void} deps.waitUntil 응답을 보낸 뒤에도 끝까지 할 일
 * @param {typeof fetch} [deps.fetch]
 */
export async function handleRequest(request, env, deps) {
  const origin = allowedOrigin(request, env);
  try {
    return await route(request, env, deps, origin);
  } catch (error) {
    // 예상하지 못한 오류도 CORS 헤더를 붙여 돌려준다. 헤더가 없으면 브라우저는 응답을 버리고
    // "연결 실패"로만 보여 줘서 원인을 알 수 없다. 내용은 Cloudflare 로그(Workers Logs)에 남긴다.
    console.error("trial request failed", error?.stack ?? error);
    return fail("SERVER_ERROR", 500, origin);
  }
}

async function route(request, env, deps, origin) {
  const fetchImpl = deps.fetch ?? fetch;
  const url = new URL(request.url);

  if (request.method === "OPTIONS") {
    return new Response(null, { status: origin ? 204 : 403, headers: corsHeaders(origin) });
  }
  if (!origin) return fail("FORBIDDEN", 403, null);

  if (request.method === "GET" && url.pathname === "/v1/trial/status") {
    const installId = url.searchParams.get("installId") ?? "";
    if (!INSTALL_ID_RE.test(installId)) return fail("BAD_REQUEST", 400, origin);
    if (!trialEnabled(env)) return json({ enabled: false, limit: 0, remaining: 0 }, 200, origin);
    if (regionBlocked(request, env)) return json({ enabled: false, limit: 0, remaining: 0, reason: "REGION" }, 200, origin);
    const salt = env.HASH_SALT ?? "view-digest";
    const status = await deps.limiter().status(await sha256(`${salt}:install:${installId}`));
    return json({ enabled: status.available, limit: status.limit, remaining: status.remaining }, 200, origin);
  }

  if (request.method === "POST" && url.pathname === "/v1/trial/analyze") {
    return analyze(request, env, deps, origin, fetchImpl);
  }

  return fail("NOT_FOUND", 404, origin);
}

async function analyze(request, env, deps, origin, fetchImpl) {
  if (!trialEnabled(env)) return fail("TRIAL_UNAVAILABLE", 503, origin);
  if (regionBlocked(request, env)) return fail("TRIAL_REGION", 403, origin);

  let body;
  try {
    body = await request.json();
  } catch {
    return fail("BAD_REQUEST", 400, origin);
  }
  const installId = String(body?.installId ?? "");
  const videoUrl = canonicalVideoUrl(String(body?.videoUrl ?? ""));
  const language = REPORT_LANGUAGES.includes(body?.language) ? body.language : null;
  const length = REPORT_LENGTHS.includes(body?.length) ? body.length : "standard";
  if (!INSTALL_ID_RE.test(installId) || !videoUrl || !language) return fail("BAD_REQUEST", 400, origin);

  const model = env.TRIAL_MODEL || DEFAULT_MODEL;
  const maxMinutes = Number(env.MAX_VIDEO_MINUTES) > 0 ? Number(env.MAX_VIDEO_MINUTES) : DEFAULT_MAX_VIDEO_MINUTES;
  const clientSeconds = Number(body?.durationSeconds) > 0 ? Number(body.durationSeconds) : null;
  // 길이는 확장프로그램이 알려 준 값을 쓴다. CHECK_VIDEO_LENGTH가 "true"면 시청 페이지(약 1MB)도 받아 확인한다.
  // 무료 플랜의 요청당 CPU 한도(10ms)를 넘길 수 있어 기본은 끈다(못 읽으면 넘어간다).
  const pageSeconds = String(env.CHECK_VIDEO_LENGTH ?? "false") !== "true" ? null : await fetchVideoSeconds(videoUrl, fetchImpl);
  const seconds = Math.max(clientSeconds ?? 0, pageSeconds ?? 0) || null;
  if (seconds && seconds > maxMinutes * 60) return fail("VIDEO_TOO_LONG", 413, origin, { maxMinutes });

  const salt = env.HASH_SALT ?? "view-digest";
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const limiter = deps.limiter();
  const reserved = await limiter.reserve({
    installHash: await sha256(`${salt}:install:${installId}`),
    ipHash: await sha256(`${salt}:ip:${ip}`),
    estimatedCost: estimateCost(model, seconds ?? ASSUMED_VIDEO_SECONDS, length),
  });
  if (!reserved.ok) {
    if (reserved.code === "TRIAL_UNAVAILABLE") return fail("TRIAL_UNAVAILABLE", 503, origin, { reason: "DAILY" });
    return fail(reserved.code, 429, origin);
  }

  const geminiBody = {
    systemInstruction: { parts: [{ text: getSystemInstruction(language) }] },
    contents: [
      {
        role: "user",
        parts: [
          { text: getUserPrompt(null, language, length) },
          { fileData: { fileUri: videoUrl, mimeType: "video/mp4" }, mediaResolution: { level: "media_resolution_low" } },
        ],
      },
    ],
    // Google 검색 그라운딩은 무료 등급 키에서 할당량이 따로 없어 429(quota)로 거절되므로 기본은 끈다.
    // 결제를 켠 키라면 TRIAL_GOOGLE_SEARCH = "true"로 켤 수 있다.
    ...(String(env.TRIAL_GOOGLE_SEARCH ?? "false") === "true" ? { tools: [{ googleSearch: {} }] } : {}),
    generationConfig: { thinkingConfig: { thinkingBudget: 8192 } },
  };

  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const encoder = new TextEncoder();
  const send = (text) => writer.write(encoder.encode(text)).catch(() => {});
  const sendError = (error) => send(`data: ${JSON.stringify({ error })}\n\n`);

  const work = (async () => {
    let heartbeat = setInterval(() => send(": waiting\n\n"), HEARTBEAT_MS);
    const stopHeartbeat = () => {
      clearInterval(heartbeat);
      heartbeat = null;
    };
    let settled = false;
    // 리포트 글자를 하나라도 보냈으면, 그 뒤에 연결이 끊겨도 횟수를 되돌리지 않는다
    // (끝나기 직전에 끊는 식으로 무한히 체험하는 것을 막는다).
    let gotText = false;
    const settle = async (options) => {
      if (settled) return;
      settled = true;
      await limiter.settle(reserved.reservation, options);
    };

    try {
      await send(": started\n\n");
      const base = env.GEMINI_API_BASE || DEFAULT_GEMINI_API_BASE;
      const callGemini = () =>
        fetchImpl(`${base}/models/${model}:streamGenerateContent?alt=sse`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
          body: JSON.stringify(geminiBody),
        });

      let upstream = await callGemini();
      let details = null;
      // 분당 한도에 걸렸으면(동시에 여러 명이 체험하는 경우) 잠시 기다렸다가 한 번 다시 시도한다.
      // 기다리는 동안에도 heartbeat가 나가 연결은 유지된다.
      if (upstream.status === 429) {
        details = await upstream.json().catch(() => null);
        const wait = retryDelayMs(details);
        if (!isDailyQuota(details) && wait <= MAX_RETRY_MS) {
          await sleep(wait);
          upstream = await callGemini();
          details = null;
        }
      }
      // Gemini가 잠시 과부하면 조금씩 더 기다리며 다시 시도한다(heartbeat가 연결을 유지한다).
      for (const wait of overloadRetryDelays(env)) {
        if (!OVERLOAD_STATUSES.includes(upstream.status)) break;
        await upstream.body?.cancel().catch(() => {});
        await sleep(wait);
        upstream = await callGemini();
      }

      if (!upstream.ok) {
        stopHeartbeat();
        details ??= await upstream.json().catch(() => null);
        const message = details?.error?.message ?? `HTTP ${upstream.status}`;
        const quotaHit = upstream.status === 429 || details?.error?.status === "RESOURCE_EXHAUSTED";
        // 하루 한도가 끝났으면 오늘(태평양 시간) 남은 체험을 모두 멈춘다. 다음 사람도 바로 안내받는다.
        const daily = quotaHit && isDailyQuota(details);
        if (daily) await limiter.closeDay();
        // 원인은 Cloudflare 로그(Workers Logs)에서 볼 수 있게 남긴다(사용자 정보는 넣지 않는다).
        // 429면 어떤 한도(quotaId)에 걸렸는지 details에 있다. 영상 길이는 토큰 한도 판단에 쓴다.
        console.warn("gemini error", {
          status: upstream.status,
          message,
          model,
          videoSeconds: seconds,
          details: details?.error?.details ?? null,
        });
        // 개발자 키의 한도 초과는 사용자가 어쩔 수 없는 일이므로 체험 한도 소진(DAILY)이나
        // 잠시 붐빔(BUSY, 분당 요청·토큰 한도)으로 알린다.
        const overloaded = OVERLOAD_STATUSES.includes(upstream.status);
        await sendError(
          quotaHit
            ? { code: "TRIAL_UNAVAILABLE", reason: daily ? "DAILY" : "BUSY" }
            : overloaded
              ? { code: "TRIAL_UNAVAILABLE", reason: "OVERLOADED" }
              : { code: "UPSTREAM", status: upstream.status, message },
        );
        await settle({ refund: true });
        return;
      }

      // 그대로 전달하면서, 리포트 글자가 왔는지와 마지막 사용량(usageMetadata)만 엿본다.
      const reader = upstream.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let usage = null;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (heartbeat) stopHeartbeat();
        try {
          await writer.write(value);
        } catch (error) {
          // 사용자가 탭을 닫는 등으로 연결이 끊겼다. Gemini 쪽 생성도 멈춰 비용이 더 들지 않게 한다.
          await reader.cancel().catch(() => {});
          throw error;
        }
        buffer += decoder.decode(value, { stream: true }).replace(/\r/g, "");
        let boundary;
        while ((boundary = buffer.indexOf("\n\n")) !== -1) {
          const event = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          const payload = event
            .split("\n")
            .filter((line) => line.startsWith("data:"))
            .map((line) => line.slice(5).trim())
            .join("");
          if (!payload) continue;
          try {
            const chunk = JSON.parse(payload);
            if (chunk?.usageMetadata) usage = chunk.usageMetadata;
            if ((chunk?.candidates?.[0]?.content?.parts ?? []).some((part) => part.text)) gotText = true;
          } catch {
            // 조각난 이벤트는 무시한다(확장프로그램이 알아서 처리한다)
          }
        }
      }

      if (!gotText) {
        await settle({ refund: true });
      } else {
        const inputTokens = usage?.promptTokenCount ?? 0;
        const outputTokens = (usage?.candidatesTokenCount ?? 0) + (usage?.thoughtsTokenCount ?? 0);
        await settle({ actualCost: usage ? costOf(model, inputTokens, outputTokens) : null });
      }
    } catch (error) {
      console.error("trial stream failed", error?.stack ?? error);
      await sendError({ code: "UPSTREAM", status: 0, message: String(error?.message ?? error) });
      await settle(gotText ? {} : { refund: true });
    } finally {
      if (heartbeat) stopHeartbeat();
      await writer.close().catch(() => {});
    }
  })();
  deps.waitUntil(work);

  return new Response(readable, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Trial-Remaining": String(reserved.remaining),
      "X-Trial-Limit": String(reserved.limit),
      "X-Trial-Model": model,
      ...corsHeaders(origin),
    },
  });
}
