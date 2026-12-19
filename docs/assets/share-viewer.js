// View Digest 공유 페이지: 링크의 # 뒤에 담긴 리포트를 풀어 보여 준다.
// markdown.js와 share.js는 확장프로그램의 utils/에서 복사한 것이다(scripts/sync-docs.sh).
import { renderMarkdown } from "./markdown.js";
import { readSharedReport, SHARE_LANGUAGES } from "./share.js";

const STORE_SEARCH_URL = "https://chromewebstore.google.com/search/View%20Digest";

const STRINGS = {
  ko: {
    loading: "리포트를 불러오는 중…",
    pageTitle: (title) => `${title} - 요약 | View Digest`,
    channelDate: (channel, date) => [channel, date && `${date} 분석`].filter(Boolean).join(" · "),
    aiNote: "AI(Google Gemini)가 영상을 보고 만든 요약입니다. 틀린 내용이 있을 수 있으니 중요한 내용은 원본 영상으로 확인하세요.",
    errorTitle: "리포트를 열 수 없어요",
    errorBody: "링크가 잘렸거나 올바르지 않아요. 공유한 분께 링크 전체를 다시 보내 달라고 해 주세요.",
    ctaTitle: "이 리포트는 View Digest로 만들었어요",
    ctaBody: "긴 강의·팟캐스트·인터뷰를 챕터 노트로 바꿔 주는 무료 Chrome 확장 프로그램이에요. API 키 없이 바로 3개 영상을 체험해 볼 수 있어요.",
    install: "Chrome에 무료로 추가",
    installShort: "무료로 추가",
    privacy: "개인정보처리방침",
    untitled: "유튜브 영상 요약",
  },
  en: {
    loading: "Loading the report…",
    pageTitle: (title) => `${title} - Summary | View Digest`,
    channelDate: (channel, date) => [channel, date && `Analyzed ${date}`].filter(Boolean).join(" · "),
    aiNote: "This summary was written by AI (Google Gemini) from the video. It may contain mistakes, so check anything important against the original video.",
    errorTitle: "Can't open this report",
    errorBody: "The link is cut off or invalid. Ask the person who shared it to send the full link again.",
    ctaTitle: "This report was made with View Digest",
    ctaBody: "A free Chrome extension that turns long lectures, podcasts and interviews into chapter notes. Try 3 videos right away, no API key needed.",
    install: "Add to Chrome, free",
    installShort: "Add free",
    privacy: "Privacy policy",
    untitled: "YouTube video summary",
  },
  ja: {
    loading: "レポートを読み込んでいます…",
    pageTitle: (title) => `${title} - 要約 | View Digest`,
    channelDate: (channel, date) => [channel, date && `${date} に分析`].filter(Boolean).join(" · "),
    aiNote: "AI(Google Gemini)が動画をもとに作成した要約です。誤りを含む場合があるので、重要な内容は元の動画で確認してください。",
    errorTitle: "レポートを開けません",
    errorBody: "リンクが途中で切れているか、正しくありません。共有した方にリンク全体をもう一度送ってもらってください。",
    ctaTitle: "このレポートは View Digest で作成しました",
    ctaBody: "長い講義・ポッドキャスト・インタビューをチャプターノートに変える無料の Chrome 拡張機能です。APIキーなしで3本の動画をすぐ試せます。",
    install: "Chrome に無料で追加",
    installShort: "無料で追加",
    privacy: "プライバシーポリシー",
    untitled: "YouTube 動画の要約",
  },
  es: {
    loading: "Cargando el informe…",
    pageTitle: (title) => `${title} - Resumen | View Digest`,
    channelDate: (channel, date) => [channel, date && `Analizado el ${date}`].filter(Boolean).join(" · "),
    aiNote: "Este resumen lo escribió una IA (Google Gemini) a partir del vídeo. Puede contener errores: comprueba lo importante en el vídeo original.",
    errorTitle: "No se puede abrir este informe",
    errorBody: "El enlace está cortado o no es válido. Pide a quien lo compartió que te envíe el enlace completo.",
    ctaTitle: "Este informe se hizo con View Digest",
    ctaBody: "Una extensión gratuita de Chrome que convierte clases, pódcasts y entrevistas largas en notas por capítulos. Prueba 3 vídeos ya, sin clave de API.",
    install: "Añadir a Chrome gratis",
    installShort: "Añadir gratis",
    privacy: "Política de privacidad",
    untitled: "Resumen de vídeo de YouTube",
  },
};

const $ = (id) => document.getElementById(id);

function browserLanguage() {
  const preferred = (navigator.language || "en").slice(0, 2).toLowerCase();
  return SHARE_LANGUAGES.includes(preferred) ? preferred : "en";
}

function formatDate(iso, lang) {
  if (!iso) return null;
  try {
    return new Intl.DateTimeFormat(lang, { year: "numeric", month: "long", day: "numeric" }).format(new Date(iso));
  } catch {
    return null;
  }
}

function applyChrome(lang, storeUrl) {
  const s = STRINGS[lang];
  document.documentElement.lang = lang;
  for (const [id, key] of [
    ["install-top", "installShort"],
    ["install-bottom", "install"],
    ["cta-title", "ctaTitle"],
    ["cta-body", "ctaBody"],
    ["privacy-link", "privacy"],
  ]) {
    $(id).textContent = s[key];
  }
  for (const id of ["install-top", "install-bottom", "brand-link"]) $(id).href = storeUrl;
  $("privacy-link").href = lang === "ko" ? "privacy-policy.html" : "privacy-policy.en.html";
}

async function show() {
  const fallbackLang = browserLanguage();
  $("loading").textContent = STRINGS[fallbackLang].loading;
  const report = await readSharedReport(location.hash);
  $("loading").hidden = true;

  if (!report) {
    applyChrome(fallbackLang, STORE_SEARCH_URL);
    const s = STRINGS[fallbackLang];
    $("report").hidden = true;
    $("error").hidden = false;
    $("error-title").textContent = s.errorTitle;
    $("error-body").textContent = s.errorBody;
    document.title = "View Digest";
    return;
  }

  // 화면 글자는 리포트 언어를 따른다(받는 사람이 그 언어로 읽는다).
  const lang = report.lang ?? fallbackLang;
  const s = STRINGS[lang];
  applyChrome(lang, report.store ?? STORE_SEARCH_URL);

  const title = report.title ?? s.untitled;
  document.title = s.pageTitle(title);
  $("title").textContent = title;
  $("meta").textContent = s.channelDate(report.channel, formatDate(report.at, lang));
  $("ai-note").textContent = s.aiNote;
  $("video-link").href = report.url;
  // 썸네일을 못 불러오면 깨진 그림 대신 검은 바탕의 ▶만 남긴다(제목은 바로 아래에 있다).
  $("thumb").addEventListener("error", () => ($("thumb").hidden = true), { once: true });
  $("thumb").hidden = false;
  $("thumb").src = `https://i.ytimg.com/vi/${report.videoId}/hqdefault.jpg`;
  // renderMarkdown은 글자를 모두 이스케이프하고 http(s) 링크만 만든다.
  $("content").innerHTML = renderMarkdown(report.md);
  $("error").hidden = true;
  $("report").hidden = false;

  $("content").onclick = (event) => {
    const button = event.target.closest(".timestamp-link");
    if (!button) return;
    const seconds = Math.max(0, Math.floor(Number(button.dataset.seconds) || 0));
    window.open(`https://www.youtube.com/watch?v=${report.videoId}&t=${seconds}s`, "_blank", "noopener,noreferrer");
  };
}

window.addEventListener("hashchange", show);
show();
