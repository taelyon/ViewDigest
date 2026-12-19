// View Digest - 리포트 공유 링크 (설치 없이 보는 페이지)
//
// 리포트를 압축해 링크의 # 뒤(조각)에 통째로 담는다. 조각은 브라우저가 서버로 보내지 않으므로
// 공유 페이지(GitHub Pages의 정적 파일)는 리포트를 받지도 저장하지도 않는다. 링크를 가진 사람만 본다.
//
// 이 파일은 확장프로그램(링크 만들기)과 공유 페이지(docs/assets/share.js, 링크 풀기)가 함께 쓴다.
// chrome.* API를 쓰지 말 것. 고친 뒤에는 scripts/sync-docs.sh로 docs/assets/에 복사한다.

export const SHARE_VIEWER_URL = "https://taelyon.github.io/ViewDigest/r.html";

const FORMAT_VERSION = 1;
const MAX_MARKDOWN_CHARS = 200_000;
const MAX_INFLATED_BYTES = 1_000_000;
export const SHARE_LANGUAGES = ["ko", "en", "ja", "es"];

const VIDEO_ID_RE = /^[\w-]{11}$/;
const STORE_PAGE_RE =
  /^https:\/\/(chromewebstore\.google\.com\/detail\/[a-p]{32}|microsoftedge\.microsoft\.com\/addons\/detail\/[a-z]{32}|store\.whale\.naver\.com\/detail\/[a-p]{32})$/;

/** 유튜브 주소에서 영상 ID. 알아볼 수 없으면 null. */
export function youtubeVideoId(url) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^(www|m|music)\./, "");
    let id = null;
    if (host === "youtube.com") {
      id = u.pathname === "/watch" ? u.searchParams.get("v") : u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]{11})/)?.[1];
    } else if (host === "youtu.be") {
      id = u.pathname.slice(1);
    }
    return id && VIDEO_ID_RE.test(id) ? id : null;
  } catch {
    return null;
  }
}

function toBase64Url(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text) {
  const base64 = text.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function deflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** 압축을 푼다. 아주 작은 링크가 거대한 데이터로 풀리는 것(압축 폭탄)을 막으려고 크기를 제한한다. */
async function inflate(bytes) {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > MAX_INFLATED_BYTES) {
      await reader.cancel();
      throw new Error("shared report too large");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

const text = (value, max) => (typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null);

/** 공유 데이터를 믿을 수 있는 모양으로 정리한다. 영상 주소와 리포트가 없으면 null. */
export function normalizeSharedReport(raw) {
  if (!raw || typeof raw !== "object") return null;
  const videoId = youtubeVideoId(String(raw.url ?? ""));
  const markdown = typeof raw.md === "string" ? raw.md.slice(0, MAX_MARKDOWN_CHARS) : "";
  if (!videoId || !markdown.trim()) return null;
  const at = typeof raw.at === "string" && !Number.isNaN(Date.parse(raw.at)) ? raw.at : null;
  return {
    title: text(raw.title, 300),
    url: `https://www.youtube.com/watch?v=${videoId}`,
    videoId,
    channel: text(raw.channel, 200),
    lang: SHARE_LANGUAGES.includes(raw.lang) ? raw.lang : null,
    md: markdown,
    at,
    store: typeof raw.store === "string" && STORE_PAGE_RE.test(raw.store) ? raw.store : null,
  };
}

/**
 * 리포트를 공유 링크로 만든다.
 * @param {{title?: string, url: string, channel?: string, lang?: string, md: string, at?: string, store?: string}} report
 * @returns {Promise<string>} 공유 페이지 주소(# 뒤에 리포트가 담김)
 */
export async function buildShareUrl(report) {
  const normalized = normalizeSharedReport(report);
  if (!normalized) throw new Error("nothing to share");
  const { videoId, ...payload } = normalized;
  const json = JSON.stringify({ v: FORMAT_VERSION, ...payload });
  return `${SHARE_VIEWER_URL}#${toBase64Url(await deflate(new TextEncoder().encode(json)))}`;
}

/**
 * 공유 링크의 # 뒤를 리포트로 되돌린다. 잘렸거나 손상된 링크면 null.
 * @param {string} fragment location.hash (앞의 #는 있어도 된다)
 */
export async function readSharedReport(fragment) {
  const data = String(fragment ?? "").replace(/^#/, "");
  if (!/^[\w-]+$/.test(data)) return null;
  try {
    const raw = JSON.parse(new TextDecoder().decode(await inflate(fromBase64Url(data))));
    return raw?.v === FORMAT_VERSION ? normalizeSharedReport(raw) : null;
  } catch {
    return null;
  }
}
