// View Digest - 스토어 그래픽(스크린샷·프로모션 타일) 만들기
//
// 실제 확장프로그램 화면을 라이트 모드로 찍고, 스토어 규격에 맞춰 설명 문구와 함께 합성한다.
//   스크린샷 1280×800 ×4, 작은 프로모션 타일 440×280, 마키 1400×560 (한국어·영어)
// 결과는 store-assets/에 쓴다. 화면에 보이는 영상·채널은 모두 예시(가상)다.
//
// 실행: node scripts/store-assets.mjs   (Playwright와 Chromium이 필요. 네트워크는 쓰지 않는다)

import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
let playwright;
try {
  playwright = require("playwright");
} catch {
  playwright = require("/opt/node22/lib/node_modules/playwright");
}
const { chromium } = playwright;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "store-assets");
const { getSampleReport } = await import(path.join(ROOT, "utils/sample-report.js"));
const { buildShareUrl } = await import(path.join(ROOT, "utils/share.js"));

// ── 문구 ────────────────────────────────────────────────────────────────
const COPY = {
  ko: {
    shots: [
      { title: "긴 영상을 챕터 노트로", sub: "목차와 챕터별 핵심 정리. 소제목 옆 ▶를 누르면 그 장면으로 이동해요." },
      { title: "구독 채널 새 영상, 자동으로 요약", sub: "새 영상이 올라오면 분석해 두고 알림과 배지로 알려 줘요." },
      { title: "설치 안 한 사람도 링크로 바로", sub: "🔗 공유 링크 하나로 리포트를 보내세요. 서버에 저장되지 않아요." },
      { title: "비용은 미리, 한도는 내 마음대로", sub: "분석 전 예상 비용, 하루 횟수 제한과 월 예산. Notion·Obsidian 내보내기까지." },
    ],
    tagline: "유튜브 AI 요약 & 챕터 노트",
    promo: "긴 강의·팟캐스트·인터뷰를\n안 보고도 핵심만",
    badge: "API 키 없이 3회 무료 체험",
  },
  en: {
    shots: [
      { title: "Turn long videos into chapter notes", sub: "A table of contents and key points per chapter. Click ▶ to jump to that moment." },
      { title: "New uploads, summarized for you", sub: "Follow channels and new videos are analyzed automatically, with a notification and a badge." },
      { title: "Share a link anyone can open", sub: "Send the report with one 🔗 link, no install needed. Nothing is stored on a server." },
      { title: "Know the cost, set your limits", sub: "Estimated cost before you analyze, daily limits and a monthly budget. Export to Notion and Obsidian." },
    ],
    tagline: "AI YouTube Summary & Chapter Notes",
    promo: "Long lectures, podcasts and\ninterviews — just the key points",
    badge: "3 free analyses, no API key",
  },
};

// 화면에 채울 예시 기록(가상의 영상·채널)
const VIDEOS = {
  ko: [
    ["vdSample001", null, null, ["#7c3aed", "#db2777"]],
    ["vdSample002", "금리 인하 이후 집값, 어디로 갈까", "머니 브리핑 (예시)", ["#0ea5e9", "#2563eb"]],
    ["vdSample003", "파이썬 데이터 분석 1시간 완성", "코딩 클래스 (예시)", ["#10b981", "#0d9488"]],
    ["vdSample004", "AI 에이전트는 일을 어떻게 바꿀까 — 대담", "테크 토크 (예시)", ["#f59e0b", "#ea580c"]],
    ["vdSample005", "행복의 과학 — 심리학 공개 강의 1강", "마음 연구소 (예시)", ["#ec4899", "#8b5cf6"]],
  ],
  en: [
    ["vdSample001", null, null, ["#7c3aed", "#db2777"]],
    ["vdSample002", "Where Housing Goes After Rate Cuts", "Money Briefing (sample)", ["#0ea5e9", "#2563eb"]],
    ["vdSample003", "Python Data Analysis in One Hour", "Code Class (sample)", ["#10b981", "#0d9488"]],
    ["vdSample004", "How AI Agents Will Change Work — A Conversation", "Tech Talk (sample)", ["#f59e0b", "#ea580c"]],
    ["vdSample005", "The Science of Happiness — Lecture 1", "Mind Lab (sample)", ["#ec4899", "#8b5cf6"]],
  ],
};

const COLORS = { bg: "#f6f4fb", ink: "#1f1b2a", muted: "#5b556b", accent: "#6d28d9", line: "#e4e0ee" };

// ── 도우미 ──────────────────────────────────────────────────────────────
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const dataUrl = (buf) => `data:image/png;base64,${buf.toString("base64")}`;
// 작은따옴표만 쓴다(style="..." 속성 안에도 들어간다).
const FONT = `-apple-system, 'Segoe UI', 'Apple SD Gothic Neo', 'Noto Sans KR', 'Noto Sans CJK KR', sans-serif`;

async function renderHtml(browser, html, width, height, scale = 1) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: "light" });
  await page.setContent(html, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  const buf = await page.screenshot({ type: "png" });
  await page.close();
  return buf;
}

function thumbnailHtml(title, [from, to]) {
  // 가운데는 ▶ 아이콘이 올라가므로 글자는 아래 왼쪽에 작게 둔다.
  return `<html><body style="margin:0;width:480px;height:270px;position:relative;overflow:hidden;
    background:radial-gradient(circle at 80% 20%,rgba(255,255,255,.28),transparent 45%),linear-gradient(135deg,${from},${to});
    font-family:${FONT};color:#fff">
    <div style="position:absolute;left:24px;right:24px;bottom:20px;font-size:22px;font-weight:800;line-height:1.3;
      text-shadow:0 2px 8px rgba(0,0,0,.25)">${esc(title)}</div></body></html>`;
}

function serveDocs() {
  const server = createServer(async (req, res) => {
    const file = path.join(ROOT, "docs", decodeURIComponent(new URL(req.url, "http://x").pathname));
    try {
      const body = await readFile(file);
      const type = file.endsWith(".js") ? "text/javascript" : file.endsWith(".css") ? "text/css" : "text/html";
      res.writeHead(200, { "Content-Type": `${type}; charset=utf-8` }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

// ── 확장프로그램 화면 찍기 ──────────────────────────────────────────────
async function captureScreens(browser, lang, thumbs, docsPort) {
  const sample = getSampleReport(lang);
  const ctx = await chromium.launchPersistentContext("", {
    channel: "chromium",
    headless: true,
    locale: lang,
    colorScheme: "light",
    env: { ...process.env, LANGUAGE: lang },
    args: [`--disable-extensions-except=${ROOT}`, `--load-extension=${ROOT}`, `--lang=${lang}`],
  });
  await ctx.route(/^https:\/\/i\.ytimg\.com\//, (route) => {
    const id = route.request().url().split("/vi/")[1]?.split("/")[0];
    return route.fulfill({ contentType: "image/png", body: thumbs.get(id) ?? thumbs.get("vdSample001") });
  });
  // 그 밖의 바깥 요청(유튜브·Gemini 등)은 보내지 않는다.
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|i\.ytimg\.com)/, (route) => route.abort());

  let [sw] = ctx.serviceWorkers();
  if (!sw) sw = await ctx.waitForEvent("serviceworker");
  const id = sw.url().split("/")[2];
  const base = `chrome-extension://${id}`;

  const now = Date.now();
  const history = VIDEOS[lang].map(([videoId, title, channel], i) => ({
    id: `e${i + 1}`,
    videoId,
    url: `https://www.youtube.com/watch?v=${videoId}`,
    title: title ?? sample.title,
    channelTitle: channel ?? sample.channelTitle,
    publishedAt: new Date(now - (i + 1) * 86_400_000).toISOString(),
    markdown: sample.markdown,
    reportLanguage: lang,
    createdAt: new Date(now - i * 5_400_000).toISOString(),
    model: "gemini-3.8-flash",
    estimatedTokens: 58_000 + i * 7_000,
    estimatedCost: 0.021 + i * 0.004,
  }));
  await sw.evaluate(
    async ({ history, lang, now }) => {
      const day = new Date(now);
      const date = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
      const { settings = {} } = await chrome.storage.local.get("settings");
      await chrome.storage.local.set({
        settings: { ...settings, theme: "light", reportLanguage: lang, dailyLimit: 20, monthlyBudget: 5 },
        analysisHistory: history,
        unseenAutoAnalysisIds: ["e2", "e3"],
        usageLog: history.slice(0, 3).map((h, i) => ({ date, tokens: h.estimatedTokens, cost: h.estimatedCost, kind: "analysis", timestamp: now - i * 60_000 })),
        subscribedChannels: [
          [history[1].channelTitle, "UCsampleMoney0000000001"],
          [history[2].channelTitle, "UCsampleCode00000000001"],
          [history[4].channelTitle, "UCsampleMind00000000001"],
        ].map(([title, channelId]) => ({
          channelId,
          title,
          url: `https://www.youtube.com/channel/${channelId}`,
          enabled: true,
          addedAt: new Date(now - 7 * 86_400_000).toISOString(),
          lastCheckedAt: new Date(now - 1_800_000).toISOString(),
        })),
      });
      await chrome.storage.sync.set({ geminiApiKey: "AIzaSy-store-screenshot-example-key00" });
    },
    { history, lang, now }
  );

  async function shot(url, width, height, prepare) {
    const page = await ctx.newPage();
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme: "light" });
    await page.addInitScript(() => localStorage.setItem("viewdigest-theme", "light"));
    await page.goto(url);
    await page.waitForTimeout(700);
    if (prepare) await prepare(page);
    await page.waitForTimeout(300);
    const buf = await page.screenshot({ type: "png" });
    await page.close();
    return buf;
  }

  // 1. 리포트
  const report = await shot(`${base}/results/results.html?entryId=e1`, 1180, 660);
  // 2. 팝업(기록·새 분석 배지). 유튜브 영상 탭에서 연 것처럼 분석 버튼을 켜 둔다.
  const onVideoPage = async (page) => {
    await page.evaluate(() => {
      document.getElementById("start-analyze-btn").disabled = false;
      document.getElementById("idle-hint").textContent = "";
    });
  };
  const popup = await shot(`${base}/popup/popup.html`, 420, 590, onVideoPage);
  // 4. 팝업 사용량 탭(오늘·이번 달 비용, 한도)
  const usage = await shot(`${base}/popup/popup.html`, 420, 560, async (page) => {
    await onVideoPage(page);
    await page.click('[data-tab="usage"]');
  });
  // 3. 공유 페이지(휴대폰)
  const link = await buildShareUrl({
    title: history[0].title,
    url: history[0].url,
    channel: history[0].channelTitle,
    lang,
    md: sample.markdown,
    at: history[0].createdAt,
    store: "https://chromewebstore.google.com/detail/abcdefghijklmnopabcdefghijklmnop",
  });
  const mobile = await browser.newPage({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, colorScheme: "light" });
  await mobile.route(/^https:\/\/i\.ytimg\.com\//, (route) => route.fulfill({ contentType: "image/png", body: thumbs.get("vdSample001") }));
  await mobile.goto(link.replace(/^https:\/\/taelyon\.github\.io\/ViewDigest\//, `http://127.0.0.1:${docsPort}/`));
  await mobile.waitForSelector("#report:not([hidden])");
  await mobile.waitForTimeout(400);
  const share = await mobile.screenshot({ type: "png" });
  await mobile.close();
  await ctx.close();
  return { report, popup, share, usage };
}

// ── 합성 ────────────────────────────────────────────────────────────────
function frame({ title, sub, body, layout }) {
  const text = `<div class="text"><h1>${esc(title)}</h1><p>${esc(sub)}</p></div>`;
  const css = `
    *{box-sizing:border-box} body{margin:0;width:1280px;height:800px;overflow:hidden;font-family:${FONT};
      background:radial-gradient(1200px 600px at 85% 0%, #ede7fb 0%, ${COLORS.bg} 55%);color:${COLORS.ink}}
    h1{margin:0 0 12px;font-size:44px;line-height:1.25;letter-spacing:-0.5px}
    p{margin:0;font-size:21px;line-height:1.55;color:${COLORS.muted}}
    .brand{display:flex;align-items:center;gap:10px;font-weight:700;font-size:18px;color:${COLORS.accent};margin-bottom:22px}
    .brand img{width:30px;height:30px}
    .window{background:#fff;border-radius:14px;box-shadow:0 24px 60px rgba(60,30,120,.18),0 2px 6px rgba(60,30,120,.08);overflow:hidden;border:1px solid ${COLORS.line}}
    .bar{height:30px;background:#f3f1f8;border-bottom:1px solid ${COLORS.line};display:flex;align-items:center;gap:7px;padding:0 12px}
    .bar i{width:11px;height:11px;border-radius:50%;background:#d9d4e5;display:block}
    .shot{display:block;width:100%}`;
  const brand = `<div class="brand"><img src="${ICON}">View Digest</div>`;
  if (layout === "wide") {
    return `<html><head><style>${css}
      .wrap{padding:44px 64px 0} .text{max-width:1100px} .window{margin:28px auto 0;width:1060px}</style></head>
      <body><div class="wrap">${brand}${text}<div class="window"><div class="bar"><i></i><i></i><i></i></div>
      <img class="shot" src="${body}"></div></div></body></html>`;
  }
  const isPhone = layout === "phone";
  return `<html><head><style>${css}
    .wrap{display:flex;align-items:center;gap:56px;height:800px;padding:0 72px}
    .text{flex:1} .side{flex:none;display:flex;align-items:center}
    .popup{width:400px} .phone{width:330px;border-radius:44px;padding:12px;background:#1f1b2a;box-shadow:0 30px 70px rgba(40,20,90,.28)}
    .phone img{display:block;width:100%;border-radius:34px}</style></head>
    <body><div class="wrap"><div class="text">${brand}<h1>${esc(title)}</h1><p>${esc(sub)}</p></div>
    <div class="side">${
      isPhone
        ? `<div class="phone"><img src="${body}"></div>`
        : `<div class="window popup"><img class="shot" src="${body}"></div>`
    }</div></div></body></html>`;
}

function promoTile(copy, width, height) {
  const big = width > 1000;
  return `<html><head><style>*{box-sizing:border-box} body{margin:0;width:${width}px;height:${height}px;overflow:hidden;
    font-family:${FONT};color:${COLORS.ink};background:linear-gradient(135deg,#ffffff 0%,#f1ebfd 60%,#e6dcfb 100%);
    display:flex;align-items:center;padding:0 ${big ? 90 : 30}px;gap:${big ? 60 : 0}px}
    .left{flex:1} .brand{display:flex;align-items:center;gap:${big ? 18 : 10}px}
    .brand img{width:${big ? 76 : 46}px;height:${big ? 76 : 46}px}
    .name{font-size:${big ? 54 : 30}px;font-weight:800;letter-spacing:-0.5px}
    .tag{margin-top:${big ? 14 : 8}px;font-size:${big ? 26 : 16}px;font-weight:700;color:${COLORS.accent}}
    .promo{margin-top:${big ? 26 : 14}px;font-size:${big ? 30 : 17}px;line-height:1.4;white-space:pre-line;color:${COLORS.muted}}
    .badge{display:inline-block;margin-top:${big ? 26 : 14}px;padding:${big ? "10px 18px" : "6px 11px"};border-radius:999px;
      background:${COLORS.accent};color:#fff;font-weight:700;font-size:${big ? 20 : 12}px}
    .card{flex:none;width:520px;border-radius:14px;overflow:hidden;background:#fff;border:1px solid ${COLORS.line};
      box-shadow:0 24px 60px rgba(60,30,120,.18)} .card img{display:block;width:100%}</style></head>
    <body><div class="left"><div class="brand"><img src="${ICON}"><div class="name">View Digest</div></div>
    <div class="tag">${esc(copy.tagline)}</div><div class="promo">${esc(copy.promo)}</div>
    <div class="badge">${esc(copy.badge)}</div></div>
    ${big ? `<div class="card"><img src="${MARQUEE_SHOT}"></div>` : ""}</body></html>`;
}

let ICON = "";
let MARQUEE_SHOT = "";

// ── 실행 ────────────────────────────────────────────────────────────────
const browser = await chromium.launch();
const server = await serveDocs();
const docsPort = server.address().port;
ICON = dataUrl(await readFile(path.join(ROOT, "icons/icon128.png")));

for (const lang of Object.keys(COPY)) {
  const copy = COPY[lang];
  const thumbs = new Map();
  const sample = getSampleReport(lang);
  for (const [videoId, title, , colors] of VIDEOS[lang]) {
    thumbs.set(videoId, await renderHtml(browser, thumbnailHtml(title ?? sample.title, colors), 480, 270));
  }
  const screens = await captureScreens(browser, lang, thumbs, docsPort);
  const dir = path.join(OUT, lang);
  await mkdir(dir, { recursive: true });
  const bodies = [
    [screens.report, "wide"],
    [screens.popup, "popup"],
    [screens.share, "phone"],
    [screens.usage, "popup"],
  ];
  for (const [i, [buf, layout]] of bodies.entries()) {
    const png = await renderHtml(browser, frame({ ...copy.shots[i], body: dataUrl(buf), layout }), 1280, 800);
    await writeFile(path.join(dir, `screenshot-${i + 1}.png`), png);
  }
  MARQUEE_SHOT = dataUrl(screens.report);
  await writeFile(path.join(dir, "promo-small-440x280.png"), await renderHtml(browser, promoTile(copy, 440, 280), 440, 280));
  await writeFile(path.join(dir, "promo-marquee-1400x560.png"), await renderHtml(browser, promoTile(copy, 1400, 560), 1400, 560));
  console.log(`✓ store-assets/${lang}/ (스크린샷 4장, 타일, 마키)`);
}

server.close();
await browser.close();
