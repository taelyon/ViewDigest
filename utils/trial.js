// View Digest - API 키 없이 무료 체험
//
// API 키 발급은 처음 쓰는 사람이 가장 많이 포기하는 단계다. 그래서 키가 없으면 개발자의 체험
// 서버(utils/trial-config.js의 TRIAL_ENDPOINT)가 몇 번 대신 분석해 준다. 횟수는 서버가 센다.
// 이 파일은 그 서버에 보낼 익명 설치 ID와 남은 횟수를 다룬다.
//
// - 설치 ID: 무작위 UUID. 이름·이메일 같은 개인 정보와 연결되지 않는다. chrome.storage.sync에
//   두어, 같은 Google 계정으로 다시 설치해도 같은 ID(=같은 남은 횟수)가 되게 한다.
// - 남은 횟수: 서버에 물은 값을 chrome.storage.local에 잠시 보관해, 팝업을 열 때마다 묻지 않는다.

import { TRIAL_ENDPOINT } from "./trial-config.js";
import { getApiKey } from "./apikey.js";

const INSTALL_ID_KEY = "trialInstallId";
const STATUS_CACHE_KEY = "trialStatus";
const STATUS_CACHE_MS = 10 * 60 * 1000;
const STATUS_TIMEOUT_MS = 5_000;

function trialConfigured() {
  return Boolean(TRIAL_ENDPOINT);
}

function trialUrl(path) {
  return `${TRIAL_ENDPOINT.replace(/\/+$/, "")}${path}`;
}

async function getInstallId() {
  const { [INSTALL_ID_KEY]: saved } = await chrome.storage.sync.get(INSTALL_ID_KEY);
  if (saved) return saved;
  const id = crypto.randomUUID();
  await chrome.storage.sync.set({ [INSTALL_ID_KEY]: id });
  return id;
}

/** API 키가 없고 체험 서버가 설정돼 있으면, 분석은 체험 서버로 간다. */
async function willUseTrial() {
  return trialConfigured() && !(await getApiKey());
}

/** 분석 응답으로 알게 된 남은 횟수를 보관한다(서버에 다시 묻지 않게). */
async function rememberTrialStatus(status) {
  await chrome.storage.local.set({ [STATUS_CACHE_KEY]: { ...status, checkedAt: Date.now() } });
}

/**
 * 남은 체험 횟수. 체험이 꺼져 있거나 서버에 닿지 못하면 null.
 * @param {{fresh?: boolean}} [options] fresh면 보관한 값을 쓰지 않고 서버에 묻는다
 * @returns {Promise<{enabled: boolean, limit: number, remaining: number} | null>}
 */
async function getTrialStatus({ fresh = false } = {}) {
  if (!trialConfigured()) return null;
  const { [STATUS_CACHE_KEY]: cached } = await chrome.storage.local.get(STATUS_CACHE_KEY);
  if (!fresh && cached && Date.now() - cached.checkedAt < STATUS_CACHE_MS) return cached;
  try {
    const installId = await getInstallId();
    const response = await fetch(trialUrl(`/v1/trial/status?installId=${encodeURIComponent(installId)}`), {
      signal: AbortSignal.timeout(STATUS_TIMEOUT_MS),
    });
    if (!response.ok) return cached ?? null;
    const body = await response.json();
    const status = {
      enabled: Boolean(body.enabled),
      limit: Number(body.limit) || 0,
      remaining: Number(body.remaining) || 0,
    };
    await rememberTrialStatus(status);
    return status;
  } catch {
    return cached ?? null;
  }
}

export { TRIAL_ENDPOINT, trialConfigured, trialUrl, getInstallId, willUseTrial, getTrialStatus, rememberTrialStatus };
