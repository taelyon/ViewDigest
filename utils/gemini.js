// View Digest - Gemini API 클라이언트
//
// 영상 URL(fileData)을 그대로 Gemini에 넘겨, Gemini 자체의 오디오/화면 인식으로
// 분석한다.
//
// 한때는 YouTube 자막을 먼저 추출해 텍스트만 넘기고(더 싸고 빠르다) 자막이 없는
// 영상만 이 방식으로 폴백했지만, 그 경로는 제거했다. YouTube의 자막 엔드포인트
// (timedtext)가 플레이어가 생성하는 증명 토큰(pot) 없이는 본문 대신 빈 200을
// 돌려주기 때문이다. 포맷(json3/xml), 쿠키 유무, 요청 출처, 영상 페이지를 보고
// 있는 탭 안에서 동일 세션으로 호출하는 것까지 모두 시도했으나 결과는 동일했고,
// 확장 프로그램이 그 토큰을 만들어낼 방법은 없다.

import { getSystemInstruction, getUserPrompt, resolveReportLanguage } from "./prompt.js";
import { checkRateLimit, estimateCost, limitError, recordUsage, USAGE_KIND } from "./cost.js";
import { t } from "./i18n.js";
import { getInstallId, rememberTrialStatus, trialConfigured, trialUrl } from "./trial.js";

// 기본 분석 모델. options.model 로 호출 시 덮어쓸 수 있음
const DEFAULT_MODEL = "gemini-3.7-flash";

// Gemini REST API 엔드포인트 베이스 (모델명 + ":generateContent" 를 붙여 사용)
const API_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models";

// API 키는 storage.js가 다루는 chrome.storage.local(설정/히스토리)과 분리해,
// 기기 간 동기화가 필요한 민감 정보이므로 chrome.storage.sync 에 별도 보관한다.
const API_KEY_STORAGE_KEY = "geminiApiKey";

// 채널 자동 분석(백그라운드)의 요청 한도 시간. 긴 영상도 보통 몇 분 안에 끝나므로 넉넉히 잡는다.
// 한도가 없으면 네트워크가 멈췄을 때(절전 복귀 등) 응답을 영원히 기다리며, 그동안 서비스 워커를
// 깨워 두는 keep-alive도 끝나지 않는다. 시간 초과는 다음 확인 때 다시 시도하는 실패로 다룬다.
const BACKGROUND_REQUEST_TIMEOUT_MS = 10 * 60 * 1000;

/**
 * gemini.js에서 발생하는 모든 에러를 구분하기 위한 커스텀 에러 클래스.
 * `code` 필드로 호출부(background.js/popup.js)가 에러 종류에 따라
 * 분기 처리(예: 옵션 페이지로 유도, 재시도 안내 등)할 수 있도록 한다.
 */
class GeminiApiError extends Error {
  constructor(message, code, details) {
    super(message);
    this.name = "GeminiApiError";
    this.code = code;
    this.details = details;
  }
}

const ERROR_CODES = {
  MISSING_API_KEY: "MISSING_API_KEY",
  INVALID_URL: "INVALID_URL",
  RATE_LIMITED: "RATE_LIMITED",
  REQUEST_FAILED: "REQUEST_FAILED",
  EMPTY_RESPONSE: "EMPTY_RESPONSE",
  VIDEO_NOT_ACCESSIBLE: "VIDEO_NOT_ACCESSIBLE",
  // 내 Gemini API 키(프로젝트)의 사용 한도 초과. 우리 확장의 일일 분석 횟수 제한(RATE_LIMITED)과 다르다.
  QUOTA_EXCEEDED: "QUOTA_EXCEEDED",
  // 설정에서 정한 이번 달 예산(예상 비용 기준)을 다 쓴 경우.
  BUDGET_EXCEEDED: "BUDGET_EXCEEDED",
  // API 키 없이 쓰는 무료 체험(trial.js)의 실패. 체험 횟수를 다 씀 / 같은 네트워크의 하루 한도 /
  // 체험 서버를 지금 쓸 수 없음(하루 예산 소진·점검 중·연결 실패).
  TRIAL_EXHAUSTED: "TRIAL_EXHAUSTED",
  TRIAL_IP_LIMIT: "TRIAL_IP_LIMIT",
  TRIAL_UNAVAILABLE: "TRIAL_UNAVAILABLE",
  // 무료 체험을 제공하지 않는 지역(EEA·영국·스위스: 체험 서버가 Gemini 무료 등급 키를 쓰는 동안).
  TRIAL_REGION: "TRIAL_REGION",
};

// 영상 자체를 인식해야 하므로 추론과 검색 그라운딩이 실제로 필요하다. 다만
// 예산을 열어두면(동적/무제한) 그 추론이 출력 토큰을 전부 소진해 리포트를 한
// 글자도 못 쓴 채 finishReason MAX_TOKENS로 끝나므로 상한을 둔다.
const GENERATION_CONFIG = {
  thinkingConfig: { thinkingBudget: 8192 },
};

/**
 * chrome.storage.sync 에 저장된 Gemini API 키를 조회.
 * options 페이지에서 아직 키를 입력하지 않았다면 undefined를 반환한다.
 */
function getApiKey() {
  return new Promise((resolve, reject) => {
    chrome.storage.sync.get(API_KEY_STORAGE_KEY, (result) => {
      if (chrome.runtime.lastError) {
        reject(
          new GeminiApiError(
            t("geminiKeyLoadError"),
            ERROR_CODES.REQUEST_FAILED,
            chrome.runtime.lastError
          )
        );
        return;
      }
      resolve(result[API_KEY_STORAGE_KEY]);
    });
  });
}

/**
 * 아주 단순한 URL 형태 검증. 실제 videoId 파싱 등은 content.js/background.js의
 * 몫이며, 여기서는 명백히 잘못된 입력만 조기에 걸러낸다.
 */
function isLikelyYoutubeUrl(url) {
  return typeof url === "string" && /^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(url);
}

/**
 * 분석 요청 바디. fileData.fileUri 로 YouTube URL을 그대로 전달해, Gemini 자체의
 * 오디오/화면 인식(자체 STT에 해당)에 맡긴다.
 * - `mediaProcessing: "AGENTIC"` 은 의도적으로 사용하지 않는다. SYSTEM_INSTRUCTION이
 *   "영상의 모든 순간을 빠짐없이" 다루도록 요구하는 초고밀도 프롬프트인데,
 *   Google 문서에 따르면 그런 질의는 agentic 모드의 이점이 없고 결국 전체를
 *   다 훑게 되며, agentic의 서버사이드 다중 턴 탐색 루프가 매 턴 누적
 *   컨텍스트를 반복 전송해 토큰이 기하급수적으로 불어난다(7분 영상에서도
 *   1,048,576 토큰 한도 초과가 실제로 발생했다). 안정적인 정적(1fps) 처리를
 *   사용한다.
 * - `mediaResolution: { level: "media_resolution_low" }` 로 프레임당 토큰
 *   사용량을 낮춘다.
 */
function buildRequestBody(youtubeUrl, customPrompt, language, length) {
  return {
    systemInstruction: {
      parts: [{ text: getSystemInstruction(language) }],
    },
    contents: [
      {
        role: "user",
        parts: [
          { text: getUserPrompt(customPrompt, language, length) },
          {
            fileData: { fileUri: youtubeUrl, mimeType: "video/mp4" },
            mediaResolution: { level: "media_resolution_low" },
          },
        ],
      },
    ],
    tools: [{ googleSearch: {} }],
    generationConfig: GENERATION_CONFIG,
  };
}

/**
 * fetch 응답에서 에러를 검사하고, 실패 시 GeminiApiError를 던진다.
 * Google이 응답 본문에 실어 보내는 구체적인 사유(error.message)를 그대로
 * 사용자에게 보여줘야, "HTTP 400" 같은 뜻모를 메시지 대신 실제 원인(예: 잘못된
 * 모델명, 권한 없는 API 키 등)을 바로 알 수 있다.
 */
async function assertOkResponse(response) {
  if (response.ok) return;

  let details;
  try {
    details = await response.json();
  } catch {
    details = await response.text().catch(() => null);
  }
  throw errorFromGeminiBody(response.status, details);
}

/**
 * Gemini가 실패를 알린 응답(HTTP 상태 + 본문)을 사용자에게 보여 줄 GeminiApiError로 바꾼다.
 * 체험 서버는 Gemini의 실패를 스트림 안에 { code: "UPSTREAM", status, message }로 실어 보내므로
 * 그 경우에도 같은 판단을 쓴다.
 */
function errorFromGeminiBody(status, details) {
  const response = { status };
  const apiMessage = typeof details === "object" ? details?.error?.message : null;

  // 영상 길이(+ 해상도) 자체가 Gemini의 입력 토큰 한도를 넘는 경우.
  // mediaResolution을 이미 최저값으로 낮춰도 아주 긴 영상은 여전히 넘을 수
  // 있는데, 이때 원본 메시지("...exceeds the maximum number of tokens...")만
  // 보여주면 사용자가 재시도해도 소용없는 상황임을 알기 어렵다.
  if (apiMessage && /exceeds the maximum number of tokens/i.test(apiMessage)) {
    return new GeminiApiError(
      t("geminiVideoTooLong"),
      ERROR_CODES.REQUEST_FAILED,
      { status: response.status, body: details }
    );
  }

  // Gemini가 이 영상을 가져올 수 없을 때의 403. 원문("The caller does not have permission")만
  // 보여주면 API 키 문제처럼 읽히지만, 실제로는 대개 영상 쪽 사정이다(비공개·멤버십 전용,
  // 아직 공개 전인 프리미어·라이브, 업로드 직후 처리 중 등). 뒤의 경우는 시간이 지나면 풀린다.
  if (response.status === 403 && /caller does not have permission/i.test(apiMessage ?? "")) {
    return new GeminiApiError(t("geminiVideoNotAccessible"), ERROR_CODES.VIDEO_NOT_ACCESSIBLE, {
      status: response.status,
      body: details,
    });
  }

  // 사용 한도 초과(429 RESOURCE_EXHAUSTED). 무료 등급의 분당·하루 한도에 걸리는 일이 흔한데,
  // Google 원문("You exceeded your current quota…")은 영어이고 무엇을 하면 되는지 알기 어렵다.
  // 결과 화면이 다시 시도·경제형 모델·결제 설정 같은 선택지를 보여 줄 수 있게 따로 구분한다.
  const apiStatus = typeof details === "object" ? details?.error?.status : null;
  if (response.status === 429 || apiStatus === "RESOURCE_EXHAUSTED") {
    return new GeminiApiError(t("geminiQuotaExceeded"), ERROR_CODES.QUOTA_EXCEEDED, {
      status: response.status,
      body: details,
    });
  }

  const message = apiMessage
    ? t("geminiRequestFailed", apiMessage)
    : t("geminiRequestFailedStatus", response.status);

  return new GeminiApiError(message, ERROR_CODES.REQUEST_FAILED, {
    status: response.status,
    body: details,
  });
}

/**
 * 응답 텍스트가 비어있을 때, finishReason을 근거로 실제 원인을 구체적으로 안내한다.
 * (원인을 모르면 사용자는 그냥 "빈 응답"만 보고 재시도 외에 할 수 있는 게 없다.)
 */
function describeEmptyResponse(finishReason) {
  switch (finishReason) {
    case "MAX_TOKENS":
      return t("geminiMaxTokens");
    case "SAFETY":
    case "PROHIBITED_CONTENT":
    case "BLOCKLIST":
    case "SPII":
      return t("geminiSafety");
    case "RECITATION":
      return t("geminiRecitation");
    default:
      return t("geminiEmpty");
  }
}

/**
 * Gemini 응답 JSON에서 마크다운 텍스트와 토큰 사용량을 추출한다.
 */
function parseResponse(data) {
  const candidate = data?.candidates?.[0];
  const parts = candidate?.content?.parts ?? [];
  const markdown = parts
    .map((part) => part.text ?? "")
    .join("")
    .trim();

  if (!markdown) {
    throw new GeminiApiError(
      describeEmptyResponse(candidate?.finishReason),
      ERROR_CODES.EMPTY_RESPONSE,
      data
    );
  }

  // usageMetadata는 Gemini API가 실제로 소모한 토큰 수를 알려준다.
  // 값이 없는 예외적인 경우에는 대략적인 추정치로 대체한다.
  const { inputTokens, outputTokens, totalTokens } = readTokenUsage(
    data?.usageMetadata,
    markdown
  );

  return { markdown, inputTokens, outputTokens, totalTokens };
}

/**
 * usageMetadata에서 입력/출력/전체 토큰 수를 읽는다. 사고(thinking) 토큰은
 * candidatesTokenCount에 들어있지 않고 thoughtsTokenCount로 따로 오지만, 출력 단가로
 * 청구되므로 출력 토큰에 더한다. 값이 없는 예외적인 경우에는 텍스트 길이로 추정한다.
 */
function readTokenUsage(usage, text) {
  const estimated = Math.ceil(text.length / 4);
  const inputTokens = usage?.promptTokenCount ?? estimated;
  const outputTokens =
    usage?.candidatesTokenCount != null
      ? usage.candidatesTokenCount + (usage.thoughtsTokenCount ?? 0)
      : estimated;
  const totalTokens = usage?.totalTokenCount ?? inputTokens + outputTokens;
  return { inputTokens, outputTokens, totalTokens };
}

/**
 * analyzeYouTubeVideo와 analyzeYouTubeVideoStream이 공유하는 준비 단계:
 * URL 검증 → 일일 한도 확인 → API 키 확인 → 요청 바디 구성.
 * 이 단계에서 던지는 에러는 항상 GeminiApiError이다.
 */
async function prepareRequest(youtubeUrl, options) {
  if (!isLikelyYoutubeUrl(youtubeUrl)) {
    throw new GeminiApiError(
      t("geminiInvalidUrl"),
      ERROR_CODES.INVALID_URL,
      { youtubeUrl }
    );
  }

  // 1. 호출 전 일일 사용량 제한과 월 예산을 먼저 확인해 불필요한 API 호출을 막는다.
  await assertWithinLimits({ countsAsAnalysis: true });

  // 2. API 키가 없으면 요청을 보내기 전에 명확한 에러로 안내한다.
  const apiKey = await requireApiKey();

  const language = resolveReportLanguage(options.reportLanguage, chrome.i18n.getUILanguage());
  return {
    apiKey,
    requestBody: buildRequestBody(
      youtubeUrl,
      options.customPrompt ?? null,
      language,
      options.reportLength ?? "standard"
    ),
  };
}

/**
 * 일일 분석 횟수(영상을 보는 요청일 때만)와 월 예산을 확인한다. 넘었으면 GeminiApiError를 던진다.
 */
async function assertWithinLimits({ countsAsAnalysis }) {
  const rateLimit = await checkRateLimit();
  if (rateLimit.budgetExceeded || (countsAsAnalysis && rateLimit.dailyLimitReached)) {
    const { code, message } = limitError(rateLimit);
    throw new GeminiApiError(message, code, rateLimit);
  }
}

async function requireApiKey() {
  const apiKey = await getApiKey();
  if (!apiKey) {
    throw new GeminiApiError(t("geminiMissingKey"), ERROR_CODES.MISSING_API_KEY);
  }
  return apiKey;
}

function toGeminiApiError(error) {
  if (error instanceof GeminiApiError) return error;
  if (error?.name === "TimeoutError") {
    return new GeminiApiError(
      t("geminiTimeout", Math.round(BACKGROUND_REQUEST_TIMEOUT_MS / 60000)),
      ERROR_CODES.REQUEST_FAILED,
      error
    );
  }
  return new GeminiApiError(
    t("geminiUnknownError"),
    ERROR_CODES.REQUEST_FAILED,
    error
  );
}

/**
 * YouTube 영상을 Gemini의 영상 이해(fileData)로 분석한다.
 *
 * @param {string} youtubeUrl 분석할 YouTube 영상 URL
 * @param {object} [options]
 * @param {string} [options.model] 사용할 모델명 (기본값: DEFAULT_MODEL)
 * @param {string} [options.customPrompt] 기본 프롬프트 대신 사용할 커스텀 프롬프트
 * @param {string} [options.reportLanguage] 리포트 언어 설정("auto" / "ko" / "en" / "ja" / "es", 기본 "auto")
 * @param {string} [options.reportLength] 리포트 분량("brief" / "standard" / "detailed", 기본 "standard")
 * @returns {Promise<{markdown: string, model: string, usage: {inputTokens: number, outputTokens: number, totalTokens: number}, estimatedCost: number}>}
 */
async function analyzeYouTubeVideo(youtubeUrl, options = {}) {
  const model = options.model ?? DEFAULT_MODEL;

  try {
    const { apiKey, requestBody } = await prepareRequest(youtubeUrl, options);

    const response = await fetch(`${API_BASE_URL}/${model}:generateContent?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(requestBody),
      signal: AbortSignal.timeout(BACKGROUND_REQUEST_TIMEOUT_MS),
    });
    await assertOkResponse(response);
    const data = await response.json();

    const { markdown, inputTokens, outputTokens, totalTokens } = parseResponse(data);
    const estimatedCost = estimateCost({ inputTokens, outputTokens }, model);

    // 응답을 받은 뒤 사용량/비용을 기록한다.
    await recordUsage(totalTokens, estimatedCost);

    return {
      markdown,
      model,
      usage: { inputTokens, outputTokens, totalTokens },
      estimatedCost,
    };
  } catch (error) {
    // fetch 자체가 실패한 경우(네트워크 오류 등)는 GeminiApiError로 감싸서 던진다.
    throw toGeminiApiError(error);
  }
}

/**
 * SSE(Server-Sent Events) 스트림 응답 본문을 JSON 청크 단위로 순회한다.
 * Gemini의 `:streamGenerateContent?alt=sse` 응답은 `data: {...}\n\n` 블록이
 * 반복되는 형태이며, 각 청크의 candidates[].content.parts[].text는 지금까지
 * 누적된 텍스트가 아니라 그 청크에서 새로 생성된 텍스트(델타)다.
 */
function parseSseEvent(rawEvent) {
  // SSE 명세상 한 이벤트가 여러 개의 data: 줄로 쪼개져 올 수 있으므로 전부 이어붙인다.
  const payload = rawEvent
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).trim())
    .join("");

  if (!payload || payload === "[DONE]") return null;

  try {
    return JSON.parse(payload);
  } catch {
    return null;
  }
}

async function* iterateSseChunks(response) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    // 캐리지 리턴을 먼저 제거한다. 서버가 CRLF로 구분자를 보내면 "\n\n" 경계를
    // 영원히 못 찾아 이벤트가 단 하나도 파싱되지 않고, 스트림이 조용히 끝나
    // 원인을 알 수 없는 "빈 응답"이 된다. (JSON 문자열 안의 개행은 \r이 아니라
    // 이스케이프된 두 글자라서 이 치환에 영향받지 않는다.)
    buffer += decoder.decode(value, { stream: true }).replace(/\r/g, "");

    let boundary;
    while ((boundary = buffer.indexOf("\n\n")) !== -1) {
      const rawEvent = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);

      const chunk = parseSseEvent(rawEvent);
      if (chunk) yield chunk;
    }
  }

  // 마지막 이벤트 뒤에 빈 줄이 없이 스트림이 끝나면 위 루프가 그 이벤트를
  // 버퍼에 남긴 채 끝나므로, 남은 버퍼도 마저 처리한다.
  const tail = parseSseEvent(buffer);
  if (tail) yield tail;
}

/**
 * analyzeYouTubeVideo의 스트리밍 버전. Gemini가 텍스트를 생성하는 대로
 * 점진적으로 이벤트를 yield해, 호출부(예: results.js)가 전체 응답을 기다리지
 * 않고 실시간으로 화면에 표시할 수 있게 한다.
 *
 * 이벤트 형태:
 * - { type: "status", message }: 진행 상태 안내(분석 생성 중 등)
 * - { type: "delta", text, markdown }: 새로 생성된 텍스트 조각과, 지금까지의 누적 markdown
 * - { type: "trial", remaining, limit }: 무료 체험으로 분석할 때만. 이번 분석 뒤 남은 체험 횟수
 * - { type: "done", result }: analyzeYouTubeVideo와 동일한 형태의 최종 결과(체험이면 result.trial)
 *
 * options는 analyzeYouTubeVideo와 같고, 다음 두 가지가 더 있다.
 * - allowTrial: API 키가 없으면 체험 서버로 분석한다(서버 주소가 설정돼 있을 때).
 * - durationSeconds: 영상 길이(초, 또는 그 Promise). 체험 서버가 긴 영상을 미리 거르는 데 쓴다.
 *
 * 준비 단계(URL/한도/키 확인 등) 또는 스트림 자체에서 에러가 나면 GeminiApiError를 던진다.
 */
async function* analyzeYouTubeVideoStream(youtubeUrl, options = {}) {
  try {
    if (options.allowTrial && trialConfigured() && !(await getApiKey())) {
      return yield* analyzeWithTrial(youtubeUrl, options);
    }

    const model = options.model ?? DEFAULT_MODEL;
    const { apiKey, requestBody } = await prepareRequest(youtubeUrl, options);

    // 영상 전체를 인식한 뒤에야 첫 글자가 나오므로, 여기서 한참 머무르는 것이
    // 정상이라는 점을 문구에 담는다.
    yield {
      type: "status",
      message: t("geminiAnalyzing"),
    };

    const response = await fetch(
      `${API_BASE_URL}/${model}:streamGenerateContent?alt=sse&key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      }
    );
    await assertOkResponse(response);

    const { markdown, usage } = yield* readReportStream(response);
    const { inputTokens, outputTokens, totalTokens } = readTokenUsage(usage, markdown);
    const estimatedCost = estimateCost({ inputTokens, outputTokens }, model);

    await recordUsage(totalTokens, estimatedCost);

    yield {
      type: "done",
      result: {
        markdown,
        model,
        usage: { inputTokens, outputTokens, totalTokens },
        estimatedCost,
      },
    };
  } catch (error) {
    throw toGeminiApiError(error);
  }
}

/**
 * Gemini SSE 응답을 읽으며 { type: "delta" } 이벤트를 내보내고, 다 읽으면 리포트와 사용량을 돌려준다.
 * 직접 호출과 체험 서버 응답(같은 형식을 그대로 전달한다)이 함께 쓴다.
 *
 * @param {Response} response
 * @param {(error: object) => GeminiApiError} [errorFromChunk] 스트림 안 오류 청크를 해석하는 방법
 * @returns {AsyncGenerator<object, {markdown: string, usage: object | null}>}
 */
async function* readReportStream(response, errorFromChunk = defaultChunkError) {
  let markdown = "";
  let usage = null;
  let finishReason = null;
  let receivedChunks = 0;
  for await (const chunk of iterateSseChunks(response)) {
    receivedChunks++;

    // SSE 스트림은 200 OK로 시작한 뒤 본문 안에서 실패를 알릴 수 있다.
    // assertOkResponse는 최초 상태 코드만 보므로, 여기서 걸러내지 않으면
    // 이 오류 청크는 candidates가 없다는 이유로 조용히 버려지고 텍스트가
    // 한 조각도 없는 채 스트림이 끝나 "빈 응답"으로 둔갑한다.
    if (chunk?.error) throw errorFromChunk(chunk.error);

    // 요청 자체가 차단된 경우에도 candidates 없이 promptFeedback만 온다.
    const blockReason = chunk?.promptFeedback?.blockReason;
    if (blockReason) {
      throw new GeminiApiError(
        t("geminiBlocked", blockReason),
        ERROR_CODES.EMPTY_RESPONSE,
        chunk.promptFeedback
      );
    }

    const candidate = chunk?.candidates?.[0];
    const parts = candidate?.content?.parts ?? [];
    const deltaText = parts.map((part) => part.text ?? "").join("");
    if (deltaText) {
      markdown += deltaText;
      yield { type: "delta", text: deltaText, markdown };
    }
    if (candidate?.finishReason) finishReason = candidate.finishReason;
    if (chunk?.usageMetadata) usage = chunk.usageMetadata;
  }

  const trimmed = markdown.trim();
  if (!trimmed) {
    // 청크가 하나도 안 온 것과, 청크는 왔는데 텍스트가 없는 것은 원인이 전혀
    // 다르므로(전자는 연결/파싱 문제, 후자는 모델 쪽 중단) 구분해서 알린다.
    throw new GeminiApiError(
      receivedChunks === 0
        ? t("geminiNoData")
        : describeEmptyResponse(finishReason),
      ERROR_CODES.EMPTY_RESPONSE,
      { finishReason, receivedChunks, usage }
    );
  }
  return { markdown: trimmed, usage };
}

function defaultChunkError(error) {
  return new GeminiApiError(
    t("geminiRequestFailed", error.message ?? t("unknownErrorShort")),
    ERROR_CODES.REQUEST_FAILED,
    error
  );
}

// ---------------------------------------------------------------------
// API 키 없이 무료 체험 (trial.js, server/trial/)
// ---------------------------------------------------------------------

/**
 * 체험 서버가 알려 준 실패를 사용자에게 보여 줄 오류로 바꾼다. 체험 서버 자신의 오류는 code가
 * 문자열이고, Gemini의 실패를 전달할 때는 { code: "UPSTREAM", status, message }다.
 */
function trialError(error, httpStatus) {
  switch (error?.code) {
    case "TRIAL_EXHAUSTED":
      return new GeminiApiError(t("trialExhausted"), ERROR_CODES.TRIAL_EXHAUSTED, error);
    case "TRIAL_IP_LIMIT":
      return new GeminiApiError(t("trialIpLimit"), ERROR_CODES.TRIAL_IP_LIMIT, error);
    case "TRIAL_UNAVAILABLE": {
      const key =
        { BUSY: "trialBusy", DAILY: "trialDailyUsedUp", OVERLOADED: "trialOverloaded" }[error.reason] ?? "trialUnavailable";
      return new GeminiApiError(t(key), ERROR_CODES.TRIAL_UNAVAILABLE, error);
    }
    case "SERVER_ERROR":
      return new GeminiApiError(t("trialServerError"), ERROR_CODES.TRIAL_UNAVAILABLE, error);
    case "TRIAL_REGION":
      return new GeminiApiError(t("trialRegion"), ERROR_CODES.TRIAL_REGION, error);
    case "VIDEO_TOO_LONG":
      return new GeminiApiError(t("trialVideoTooLong", error.maxMinutes ?? 40), ERROR_CODES.REQUEST_FAILED, error);
    case "UPSTREAM":
      return errorFromGeminiBody(error.status, { error: { message: error.message } });
    default:
      return new GeminiApiError(t("geminiRequestFailedStatus", httpStatus ?? 0), ERROR_CODES.REQUEST_FAILED, error);
  }
}

/**
 * 키 대신 체험 서버로 분석한다. 서버가 프롬프트·모델을 정하므로 영상 주소, 리포트 언어, 분량만
 * 보낸다(사용자 지정 프롬프트는 체험에서 쓰지 않는다). 비용은 개발자가 내므로 내 사용량·예산에는
 * 기록하지 않는다.
 *
 * 추가 이벤트: { type: "trial", remaining, limit } (분석이 시작되면 남은 체험 횟수)
 */
async function* analyzeWithTrial(youtubeUrl, options) {
  if (!isLikelyYoutubeUrl(youtubeUrl)) {
    throw new GeminiApiError(t("geminiInvalidUrl"), ERROR_CODES.INVALID_URL, { youtubeUrl });
  }
  yield { type: "status", message: t("geminiAnalyzing") };

  const durationSeconds = await options.durationSeconds;
  let response;
  try {
    response = await fetch(trialUrl("/v1/trial/analyze"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        installId: await getInstallId(),
        videoUrl: youtubeUrl,
        language: resolveReportLanguage(options.reportLanguage, chrome.i18n.getUILanguage()),
        length: options.reportLength ?? "standard",
        durationSeconds: Number(durationSeconds) > 0 ? Math.round(durationSeconds) : undefined,
      }),
    });
  } catch (error) {
    throw new GeminiApiError(t("trialConnectFailed"), ERROR_CODES.TRIAL_UNAVAILABLE, error);
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const error = trialError(body?.error, response.status);
    if (error.code === ERROR_CODES.TRIAL_EXHAUSTED) {
      await rememberTrialStatus({ enabled: true, limit: 0, remaining: 0 });
    }
    throw error;
  }

  const limit = Number(response.headers.get("X-Trial-Limit")) || 0;
  const remaining = Number(response.headers.get("X-Trial-Remaining")) || 0;
  await rememberTrialStatus({ enabled: true, limit, remaining });
  yield { type: "trial", remaining, limit };

  const model = response.headers.get("X-Trial-Model") || DEFAULT_MODEL;
  const { markdown, usage } = yield* readReportStream(response, (error) => trialError(error));
  const { inputTokens, outputTokens, totalTokens } = readTokenUsage(usage, markdown);

  yield {
    type: "done",
    result: {
      markdown,
      model,
      usage: { inputTokens, outputTokens, totalTokens },
      estimatedCost: 0,
      trial: true,
    },
  };
}

// ---------------------------------------------------------------------
// 리포트에 질문하기
// ---------------------------------------------------------------------

// 질문 답변은 리포트 분석보다 훨씬 짧으므로 추론 예산을 작게 둔다.
const QUESTION_THINKING_BUDGET = { reportOnly: 1024, withVideo: 4096 };
// 이전 질문은 최근 몇 개만 맥락으로 보낸다(토큰을 아끼고, 오래된 대화에 끌려가지 않게).
const QUESTION_HISTORY_LIMIT = 4;

const QUESTION_SYSTEM_INSTRUCTION = `You answer a user's questions about one YouTube video.
- You are given an analysis report of the video. When the video itself is attached, use it as the primary source; otherwise answer only from the report.
- Answer in the same language as the user's question.
- Be concise: a few sentences or a short bullet list. Do not restate the whole report.
- When the answer comes from a specific part of the video and you know when it starts, mention the time as [m:ss].
- If the report (or video) does not contain the answer, say so plainly in one sentence. Do not guess or invent facts.`;

function buildQuestionBody({ question, reportMarkdown, youtubeUrl, useVideo, previous }) {
  const earlier = (previous ?? [])
    .slice(-QUESTION_HISTORY_LIMIT)
    .map((item) => `Q: ${item.question}\nA: ${item.answer}`)
    .join("\n\n");
  const context = [
    `<report>\n${reportMarkdown}\n</report>`,
    earlier ? `<earlier_questions>\n${earlier}\n</earlier_questions>` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const parts = [{ text: context }];
  if (useVideo) {
    parts.push({
      fileData: { fileUri: youtubeUrl, mimeType: "video/mp4" },
      mediaResolution: { level: "media_resolution_low" },
    });
  }
  parts.push({ text: `Question: ${question}` });

  return {
    systemInstruction: { parts: [{ text: QUESTION_SYSTEM_INSTRUCTION }] },
    contents: [{ role: "user", parts }],
    generationConfig: {
      thinkingConfig: {
        thinkingBudget: useVideo ? QUESTION_THINKING_BUDGET.withVideo : QUESTION_THINKING_BUDGET.reportOnly,
      },
    },
  };
}

/**
 * 분석이 끝난 영상에 대해 질문한다.
 * - 기본은 리포트만 보고 답한다(빠르고 비용이 매우 적다). 일일 분석 횟수에 세지 않는다.
 * - useVideo면 영상 전체를 다시 보고 답한다(분석 1회만큼 비용이 든다). 일일 분석 횟수에 센다.
 * 둘 다 월 예산은 확인한다.
 *
 * @param {object} params
 * @param {string} params.question
 * @param {string} params.reportMarkdown 저장된 리포트
 * @param {string} [params.youtubeUrl] useVideo일 때 필요
 * @param {boolean} [params.useVideo]
 * @param {{question: string, answer: string}[]} [params.previous] 이 리포트에 앞서 한 질문들
 * @param {string} [params.model]
 * @returns {Promise<{answer: string, model: string, usage: object, estimatedCost: number}>}
 */
async function askAboutVideo({ question, reportMarkdown, youtubeUrl, useVideo = false, previous = [], model }) {
  const usedModel = model ?? DEFAULT_MODEL;
  try {
    if (useVideo && !isLikelyYoutubeUrl(youtubeUrl)) {
      throw new GeminiApiError(t("geminiInvalidUrl"), ERROR_CODES.INVALID_URL, { youtubeUrl });
    }
    await assertWithinLimits({ countsAsAnalysis: useVideo });
    const apiKey = await requireApiKey();

    const response = await fetch(`${API_BASE_URL}/${usedModel}:generateContent?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildQuestionBody({ question, reportMarkdown, youtubeUrl, useVideo, previous })),
      signal: AbortSignal.timeout(BACKGROUND_REQUEST_TIMEOUT_MS),
    });
    await assertOkResponse(response);
    const data = await response.json();

    const { markdown, inputTokens, outputTokens, totalTokens } = parseResponse(data);
    const estimatedCost = estimateCost({ inputTokens, outputTokens }, usedModel);
    await recordUsage(totalTokens, estimatedCost, useVideo ? USAGE_KIND.ANALYSIS : USAGE_KIND.QUESTION);

    return {
      answer: markdown,
      model: usedModel,
      usage: { inputTokens, outputTokens, totalTokens },
      estimatedCost,
    };
  } catch (error) {
    throw toGeminiApiError(error);
  }
}

export {
  askAboutVideo,
  analyzeYouTubeVideo,
  analyzeYouTubeVideoStream,
  DEFAULT_MODEL,
  GeminiApiError,
  ERROR_CODES,
};
