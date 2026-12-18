// View Digest - popup script
//
// 분석은 항상 results/results.html을 새 탭으로 열어 처리한다(스트리밍 표시).
// 팝업 자체는 분석 결과를 렌더링하지 않고, 분석 시작 버튼 + 히스토리 + 사용량만 보여준다.

import {
  getHistory,
  deleteAnalysis,
  clearHistory,
  getUnseenIds,
  setUnseenIds,
} from "../utils/storage.js";
import { getUsageStats, checkRateLimit, formatUsd } from "../utils/cost.js";
import { t, localizePage, formatDateTime, formatShortDate, formatShortDateTime } from "../utils/i18n.js";
import { refreshBadge } from "../utils/badge.js";
import { getApiKey } from "../utils/apikey.js";
import { getTrialStatus } from "../utils/trial.js";

localizePage();

const YOUTUBE_WATCH_RE = /^https:\/\/(www\.)?youtube\.com\/watch\?.*v=/;

// ---------------------------------------------------------------------
// 탭 전환 (히스토리 / 사용량)
// ---------------------------------------------------------------------

function switchTab(tabName) {
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabName);
  });
  document.querySelectorAll(".panel").forEach((panel) => {
    panel.classList.toggle("active", panel.dataset.panel === tabName);
  });
}

function setupTabs() {
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });
}

function formatCost(usd) {
  if (typeof usd !== "number" || Number.isNaN(usd)) return "$0.0000";
  return `$${usd.toFixed(4)}`;
}

// ---------------------------------------------------------------------
// 분석 시작 버튼: 항상 새 탭(results.html)에서 스트리밍으로 진행한다
// ---------------------------------------------------------------------

function cleanYoutubeTitle(rawTitle) {
  if (!rawTitle) return null;
  return rawTitle.replace(/\s*-\s*YouTube\s*$/, "").trim() || null;
}

function openResultsTab(params) {
  const url = new URL(chrome.runtime.getURL("results/results.html"));
  Object.entries(params).forEach(([key, value]) => {
    if (value) url.searchParams.set(key, value);
  });
  chrome.tabs.create({ url: url.toString() });
}

async function getActiveYoutubeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url || !YOUTUBE_WATCH_RE.test(tab.url)) return null;
  return tab;
}

async function initAnalyzeButton() {
  const tab = await getActiveYoutubeTab();
  const startBtn = document.getElementById("start-analyze-btn");
  const hint = document.getElementById("idle-hint");

  startBtn.disabled = !tab;
  hint.textContent = tab ? "" : t("popupWatchPageOnly");

  // API 키가 없으면 시작 가이드로 가는 버튼을 함께 보여 준다. 무료 체험이 남아 있으면 키 없이도
  // 분석할 수 있으니 그렇게 안내하고, 아니면 분석해도 실패하므로 키 등록부터 안내한다.
  const hasKey = Boolean(await getApiKey());
  document.getElementById("setup-guide-btn").classList.toggle("hidden", hasKey);
  if (!hasKey) {
    const trial = await getTrialStatus();
    if (trial?.enabled && trial.remaining > 0) {
      hint.textContent = t("popupTrialRemaining", trial.remaining);
      if (tab) showVideoState(tab, startBtn, hint, { showEstimate: false });
    } else {
      hint.textContent = t(trial?.enabled ? "popupTrialUsedUp" : "popupNoKey");
    }
    return;
  }
  if (tab) showVideoState(tab, startBtn, hint);
}

// 지금 탭의 영상을 이미 분석했으면 버튼을 "저장된 요약 보기"로 바꾸고, 아니면 예상 비용을 보여 준다.
let savedEntryId = null;

async function showVideoState(tab, startBtn, hint, { showEstimate = true } = {}) {
  // 영상 길이는 YouTube 탭의 content.js만 안다. 확장 설치 전에 열린 탭이면 답이 없다.
  const info = await chrome.tabs
    .sendMessage(tab.id, { action: "getVideoInfo" })
    .catch(() => null);
  const state = await chrome.runtime
    .sendMessage({ action: "getVideoState", url: tab.url, duration: info?.duration ?? null })
    .catch(() => null);
  if (!state?.success) return;
  if (state.analyzed) {
    savedEntryId = state.entryId;
    startBtn.textContent = t("popupViewSaved");
  } else if (state.estimate && showEstimate) {
    hint.textContent = t("popupEstimate", state.estimate.formatted);
  }
}

function setupAnalyzeButton() {
  document.getElementById("start-analyze-btn").addEventListener("click", async () => {
    if (savedEntryId) {
      openResultsTab({ entryId: savedEntryId });
      window.close();
      return;
    }
    const tab = await getActiveYoutubeTab();
    if (!tab?.url) return;

    openResultsTab({ url: tab.url, title: cleanYoutubeTitle(tab.title) });
    window.close(); // 결과는 새 탭이 보여주므로 팝업은 닫아 자연스럽게 정리한다
  });
}

// ---------------------------------------------------------------------
// 히스토리 탭
// ---------------------------------------------------------------------

// 채널 자동 분석으로 생긴 리포트는 사용자가 그 리포트를 실제로 열어 볼 때까지 "읽지 않음"이다
// (결과 탭이 열릴 때 목록에서 빠진다). 팝업을 열었다는 것만으로는 읽은 것으로 보지 않는다.
// 직접 분석한 리포트는 분석하는 동안 이미 본 것이므로 처음부터 읽음이다.

async function markAllRead() {
  await setUnseenIds([]);
  await refreshBadge();
  await refreshHistory();
}

function textSpan(className, text) {
  const span = document.createElement("span");
  span.className = className;
  span.textContent = text;
  return span;
}

async function refreshHistory() {
  const [history, unreadIds] = await Promise.all([getHistory(), getUnseenIds().then((ids) => new Set(ids))]);
  const list = document.getElementById("history-list");
  const empty = document.getElementById("history-empty");

  list.innerHTML = "";
  empty.classList.toggle("hidden", history.length > 0);
  document.querySelector(".history-header").classList.toggle("hidden", history.length === 0);
  document.getElementById("history-count").textContent = t("popupHistoryCount", history.length);
  const unreadCount = history.filter((entry) => unreadIds.has(entry.id)).length;
  document.getElementById("mark-all-read-btn").classList.toggle("hidden", unreadCount === 0);

  for (const entry of history) {
    const li = document.createElement("li");
    const unread = unreadIds.has(entry.id);
    li.className = unread ? "history-item is-unread" : "history-item";

    const main = document.createElement("div");
    main.className = "history-item-main";

    const title = document.createElement("div");
    title.className = "history-item-title";
    title.textContent = entry.title ?? t("untitled");

    const meta = document.createElement("div");
    meta.className = "history-item-meta";
    if (unread) meta.append(textSpan("new-badge", t("popupNewBadge")));
    // 영상 게시일과 분석한 시각을 함께 보여 준다(자동 분석은 며칠 전 영상일 수도 있다).
    const analyzed = formatShortDateTime(entry.createdAt);
    const dates = textSpan(
      "history-item-date",
      entry.publishedAt ? t("historyDates", formatShortDate(entry.publishedAt), analyzed) : t("historyAnalyzed", analyzed)
    );
    dates.title = [
      entry.publishedAt ? t("historyPublishedFull", formatDateTime(entry.publishedAt)) : "",
      t("historyAnalyzedFull", formatDateTime(entry.createdAt)),
    ].filter(Boolean).join("\n");
    meta.append(dates);
    // 채널 이름은 외부(YouTube)에서 온 글자이므로 HTML이 아니라 텍스트로 넣는다.
    if (entry.channelTitle) {
      const channel = textSpan("channel-badge", entry.channelTitle);
      channel.title = entry.channelTitle;
      meta.append(channel);
    }

    main.append(title, meta);

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "history-delete-btn";
    deleteBtn.type = "button";
    deleteBtn.title = t("popupDelete");
    deleteBtn.textContent = "🗑";
    deleteBtn.addEventListener("click", async (e) => {
      e.stopPropagation();
      await deleteAnalysis(entry.id);
      refreshHistory();
    });

    main.addEventListener("click", () => {
      openResultsTab({ entryId: entry.id });
    });

    li.append(main, deleteBtn);
    list.appendChild(li);
  }
}

// 팝업(작은 브라우저 액션 창)에서는 window.confirm()이 포커스를 잃으며 팝업 자체가
// 닫혀버려 제대로 동작하지 않는다. 대신 첫 클릭에 버튼 텍스트를 확인 문구로 바꿔
// 잠깐 대기하고, 그 상태에서 한 번 더 클릭해야 실제로 삭제되는 2단계 확인 방식을 쓴다.
function setupClearHistoryButton() {
  const btn = document.getElementById("clear-history-btn");
  const originalLabel = btn.textContent;
  let armed = false;
  let resetTimer = null;

  function reset() {
    armed = false;
    clearTimeout(resetTimer);
    btn.textContent = originalLabel;
    btn.classList.remove("armed");
  }

  btn.addEventListener("click", async () => {
    if (!armed) {
      armed = true;
      btn.textContent = t("popupClearHistoryConfirm");
      btn.classList.add("armed");
      resetTimer = setTimeout(reset, 3000);
      return;
    }

    reset();
    await clearHistory();
    await refreshHistory();
  });
}

// ---------------------------------------------------------------------
// 사용량 탭
// ---------------------------------------------------------------------

async function refreshUsage() {
  const [stats, rateLimit] = await Promise.all([getUsageStats(), checkRateLimit()]);

  document.getElementById("usage-today-count").textContent = t("popupCount", stats.today.count);
  document.getElementById("usage-month-count").textContent = t("popupCount", stats.month.count);
  document.getElementById("usage-today-cost").textContent = formatCost(stats.today.cost);
  document.getElementById("usage-month-cost").textContent = formatCost(stats.month.cost);

  document.getElementById("rate-limit-text").textContent = `${rateLimit.used} / ${rateLimit.limit}`;

  const fill = document.getElementById("rate-limit-fill");
  const percent = rateLimit.limit > 0 ? Math.min((rateLimit.used / rateLimit.limit) * 100, 100) : 100;
  fill.style.width = `${percent}%`;
  fill.classList.toggle("is-full", rateLimit.dailyLimitReached);

  const status = document.getElementById("rate-limit-status");
  status.textContent = rateLimit.dailyLimitReached
    ? t("popupLimitReached")
    : t("popupRemaining", rateLimit.remaining);

  const budgetStatus = document.getElementById("budget-status");
  budgetStatus.classList.toggle("hidden", rateLimit.budget === null);
  budgetStatus.classList.toggle("is-over", rateLimit.budgetExceeded);
  if (rateLimit.budget !== null) {
    budgetStatus.textContent = t(
      rateLimit.budgetExceeded ? "popupBudgetReached" : "popupBudgetStatus",
      formatUsd(rateLimit.monthCost),
      formatUsd(rateLimit.budget)
    );
  }
}

// ---------------------------------------------------------------------
// 백그라운드에서 오는 브로드캐스트 (채널 자동 분석, results 탭 완료 등)
// ---------------------------------------------------------------------

function setupBackgroundListener() {
  chrome.runtime.onMessage.addListener((message) => {
    if (message?.action === "analysisComplete") {
      refreshBadge().then(refreshHistory);
      refreshUsage();
    }
  });
}

// ---------------------------------------------------------------------
// 초기화
// ---------------------------------------------------------------------

document.addEventListener("DOMContentLoaded", () => {
  setupTabs();
  setupAnalyzeButton();
  setupClearHistoryButton();
  setupBackgroundListener();

  document.getElementById("open-options-btn").addEventListener("click", () => {
    chrome.runtime.openOptionsPage();
  });
  document.getElementById("setup-guide-btn").addEventListener("click", () => {
    chrome.tabs.create({ url: chrome.runtime.getURL("welcome/welcome.html") });
    window.close();
  });

  document.getElementById("mark-all-read-btn").addEventListener("click", markAllRead);
  // 다른 탭에서 리포트를 열어 읽음이 되면 열려 있는 팝업에도 바로 반영한다.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.unseenAutoAnalysisIds) refreshHistory();
  });

  initAnalyzeButton();
  refreshBadge().then(refreshHistory);
  refreshUsage();
});
