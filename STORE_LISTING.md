# Chrome 웹 스토어 등록정보 (제출용 초안)

개발자 대시보드에 붙여넣을 문구 모음입니다. 배포되는 확장 패키지에는 포함되지 않습니다.

---

## 이름

패키지의 `extName`(`_locales/*/messages.json`)에서 언어별로 읽어 옵니다(v1.4.0부터). 브랜드 뒤에 검색어를 붙여
"유튜브 요약", "YouTube summary"로 찾는 사람에게 걸리게 했습니다. 툴바 등 짧게 보이는 곳은 `short_name`인
`View Digest`를 씁니다. 최대 75자.

| 언어 | 이름 |
|---|---|
| ko | `View Digest – 유튜브 AI 요약 & 챕터 노트` |
| en | `View Digest – AI YouTube Summary & Chapter Notes` |
| ja | `View Digest – YouTube AI要約&チャプターノート` |
| es | `View Digest – Resumen de YouTube con IA y notas por capítulos` |

## 간단한 설명 (132자 제한)

`_locales/ko/messages.json`의 `extDescription`과 같은 문장입니다(대시보드가 패키지에서 읽어 옵니다).
검색에 잘 걸리도록 "유튜브 요약", "AI", "Gemini" 같은 검색어를 앞쪽에 넣었습니다.

```
유튜브 영상 AI 요약: Gemini로 목차·챕터별 핵심 정리, 3줄 요약, 영상에 질문하기, 장면 바로가기까지 (본인 API 키 사용)
```

## 자세한 설명

```
긴 강의·팟캐스트·인터뷰를 챕터 노트로 바꿔, 안 보고도 핵심을 파악하세요.
View Digest는 YouTube 영상을 Google Gemini로 분석해 목차·챕터별 요약 리포트를 만드는 유튜브 AI 요약 도구입니다.

🔒 내 API 키는 내 브라우저에만 저장되고, 분석 요청은 브라우저에서 Google로 직접 갑니다. 개발자는 API 키도
분석 내용도 받지 않습니다. (키 없이 쓰는 무료 체험만 개발자의 체험 서버를 거치며, 영상 주소와 리포트는
저장하지 않습니다.)

■ 단순 요약과 다른 점
- 📺 채널 자동 다이제스트: 관심 채널을 등록하면 새 영상이 올라올 때마다 자동으로 분석해 알림과 툴바
  아이콘 숫자로 알려 줍니다. 매번 영상을 찾아 들어갈 필요가 없습니다. (내 API 키 필요)
- 📝 Obsidian·Notion으로 내보내기: Notion에 서식 그대로 붙는 복사, Obsidian 노트·Markdown 다운로드, PDF 저장,
  설치하지 않은 사람도 바로 열어 보는 🔗 공유 링크
- 💰 비용 추정과 예산 제한: 분석 전에 예상 비용을 보여 주고, 하루 분석 횟수 제한(기본 20회)과 월 예산
  한도를 걸 수 있습니다. 오늘·이번 달 사용량은 팝업에서 확인합니다.

■ 사용 방법
1. 설치하면 바로 쓸 수 있습니다. API 키 없이도 내가 고른 영상 3개를 무료로 분석해 볼 수 있습니다.
2. YouTube 영상 페이지에서 "⚡ 영상 분석" 버튼을 누르면 새 탭에 리포트가 실시간으로 작성됩니다.
3. 마음에 들면 시작 가이드를 따라 Google AI Studio에서 본인의 Gemini API 키(무료)를 발급받아 붙여 넣으세요.
   내 키로는 횟수 제한 없이 계속 쓸 수 있습니다.
4. 추천 영상·검색 결과의 썸네일을 오른쪽 클릭해 "View Digest로 이 영상 분석"을 골라도 됩니다.

■ 리포트 구성
- 목차와 대주제(1.) → 소주제(1-1.) 계층 구조, 소주제마다 발언·경위·수치를 담은 핵심 정리
- 분량 선택: 3줄 요약 / 보통 / 상세
- 소제목 옆 ▶ 시각을 누르면 영상의 그 장면으로 바로 이동
- 💬 영상에 질문하기: 리포트를 바탕으로 궁금한 점에 답하고, 필요하면 영상 전체에서 찾아 답합니다
- 리포트 언어: 한국어·영어·일본어·스페인어 (영상 언어와 관계없음)
- 이미 분석한 영상은 버튼이 "📄 요약 보기"로 바뀌어 같은 영상에 비용을 두 번 쓰지 않습니다

■ 개인정보 표시에 대해
스토어의 개인정보 항목은 다음을 뜻합니다. 어느 것도 판매하거나 광고에 쓰지 않습니다.
- 인증 정보: 내가 넣은 Gemini API 키. 내 브라우저에만 저장되고 개발자에게 보내지 않습니다.
- 웹 기록: 분석하려고 고른 영상의 주소. Gemini로 보내 분석하며, 분석 기록은 내 브라우저에만 남습니다.
- 웹사이트 콘텐츠: "영상에 질문하기"에서 내 질문과 그 영상의 리포트를 Gemini로 보냅니다.
- 위치: 무료 체험을 쓸 때만, 남용을 막으려고 IP 주소를 해시로 바꿔 하루 동안 셉니다.

■ 주의사항
- 내 키로 분석하면 API 비용은 사용자 본인의 Google 계정으로 청구됩니다. 표시되는 금액은 추정치입니다.
- 무료 체험은 40분 이하 영상만 분석하며, 하루 체험 수가 정해져 있고 EEA·영국·스위스에서는 제공되지 않습니다.
  질문하기·채널 자동 분석은 내 API 키가 있어야 쓸 수 있습니다.
- 비공개·연령 제한 영상은 분석이 제한될 수 있습니다.
- 리포트는 원본 영상의 2차 저작물이므로, 외부 공유 시 원저작권을 준수하세요.
```

## 영어 등록정보 (English listing)

v1.1.0부터 화면이 한국어·영어를 지원합니다. 대시보드의 **스토어 등록정보** 탭 상단 언어 선택에서
English를 고르고 아래 문구를 넣습니다. 이름은 위 "이름" 표처럼 패키지에서 언어별로 읽어 옵니다.

### Short description (132자 제한)

`_locales/en/messages.json`의 `extDescription`과 같은 문장입니다. 대시보드는 이 값을 패키지에서 읽어
오므로, 문구를 바꾸려면 messages.json을 고쳐 새 버전을 올려야 합니다.

```
AI YouTube video summary with Gemini: chapter notes, 3-line summaries, Q&A about the video and timestamps. Uses your own API key.
```

### Detailed description

```
Turn long lectures, podcasts and interviews into chapter notes, and get the key points without watching.
View Digest is an AI YouTube summarizer powered by Google Gemini that writes a summary report with a table of
contents and chapter notes.

🔒 Your API key stays in your browser, and analysis requests go directly from your browser to Google. The
developer never receives your API key or your analyses. (Only the keyless free trial goes through the
developer's trial server, which doesn't store video URLs or reports.)

■ More than a summary
- 📺 Automatic channel digests: add channels you follow, and every new upload is analyzed automatically.
  You're told by a notification and a count on the toolbar icon, so you never have to go looking.
  (Needs your own API key.)
- 📝 Export to Obsidian and Notion: copy that pastes cleanly into Notion, Obsidian note and Markdown
  downloads, PDF, and a 🔗 share link anyone can open without installing anything
- 💰 Cost estimates and budget limits: see the estimated cost before you analyze, and set a daily analysis
  limit (20 by default) and a monthly budget. The popup shows today's and this month's usage.

■ How to use
1. It works right after install: analyze 3 videos of your choice for free, no API key needed.
2. On any YouTube video page, click the "⚡ Analyze video" button. The report is written live in a new tab.
3. If you like it, follow the getting-started guide to get your own free Gemini API key from Google AI
   Studio and paste it in. With your own key there's no limit on the number of analyses.
4. Or right-click any video link or thumbnail and choose "Analyze this video with View Digest".

■ What you get
- A table of contents with chapters (1.) and sections (1-1.), with who said what and the key figures
- Choose the length: 3-line summary, standard or detailed
- Click the ▶ time next to a section to jump to that moment in the video
- 💬 Ask about the video: get answers from the report, or have it search the whole video
- Reports in English, Korean, Japanese or Spanish, whatever language the video is in
- Videos you've already summarized show "📄 View summary", so you never pay twice for the same video

■ About the privacy labels
The privacy items on this store page mean the following. None of it is sold or used for ads.
- Authentication information: the Gemini API key you enter. It's stored only in your browser and never
  sent to the developer.
- Web history: the address of a video you choose to analyze. It's sent to Gemini for analysis, and your
  history stays only in your browser.
- Website content: with "Ask about the video", your question and that video's report are sent to Gemini.
- Location: only for the free trial, your IP address is hashed and counted for one day to prevent abuse.

■ Notes
- With your own key, API usage is billed to your own Google account. The amounts shown are estimates.
- The free trial covers videos up to 40 minutes, has a daily cap, and isn't available in the EEA, UK or
  Switzerland. Questions and channel auto-analysis need your own API key.
- Private or age-restricted videos may not be analyzable.
- Reports are derivative works of the original videos; respect the original copyright when sharing them.
```

### 스크린샷

v1.4.0부터 스토어 그래픽은 `store-assets/`에 있습니다(라이트 모드, `node scripts/store-assets.mjs`로 다시 만듦).
한국어 등록정보에는 `store-assets/ko/`, 영어 등록정보에는 `store-assets/en/`을 올립니다.

| 파일 | 규격 | 대시보드 칸 | 내용 |
|---|---|---|---|
| `screenshot-1.png` | 1280×800 | 스크린샷 | 긴 영상을 챕터 노트로 (리포트, ▶ 장면 이동) |
| `screenshot-2.png` | 1280×800 | 스크린샷 | 구독 채널 새 영상 자동 요약 (팝업 기록, NEW 배지) |
| `screenshot-3.png` | 1280×800 | 스크린샷 | 설치 안 한 사람도 링크로 (공유 페이지, 휴대폰) |
| `screenshot-4.png` | 1280×800 | 스크린샷 | 비용은 미리, 한도는 내 마음대로 (팝업 사용량) |
| `promo-small-440x280.png` | 440×280 | 작은 프로모션 타일 | 이름, 한 줄 소개, "API 키 없이 3회 무료 체험" |
| `promo-marquee-1400x560.png` | 1400×560 | 마키 프로모션 타일 | 위 내용 + 리포트 화면 |

화면 속 영상·채널은 모두 가상의 예시("(예시)" 표기)입니다. 기존 스크린샷(다크 모드)은 모두 이 파일로 바꿉니다.

### 개인정보처리방침 (영어판)

```
https://taelyon.github.io/ViewDigest/privacy-policy.en.html
```

대시보드의 개인정보처리방침 URL 칸은 하나이므로 기존 한국어 주소를 그대로 둡니다. 두 페이지 맨 위에
서로를 가리키는 언어 전환 링크가 있습니다.

## 단일 목적 설명

```
YouTube 영상 페이지에서 해당 영상을 Google Gemini API로 분석해 요약 리포트를 생성하고 보관하는
단일 목적의 확장프로그램입니다.
```

## 권한별 사유

| 항목 | 대시보드에 입력할 사유 |
|---|---|
| `storage` | 사용자의 Gemini API 키, 분석 히스토리, 구독 채널, 일일 사용량 기록을 브라우저에 저장하기 위해 필요합니다. |
| `tabs` | 분석 결과를 표시할 새 탭을 열고, 현재 열려 있는 YouTube 탭의 URL과 제목을 읽어 분석 대상을 식별하기 위해 필요합니다. |
| `alarms` | 구독한 채널에 새 영상이 올라왔는지 주기적으로 확인하기 위해 필요합니다. |
| `notifications` | 채널 자동 분석이 완료되거나 실패했을 때 사용자에게 알리고, 알림을 누르면 해당 리포트나 설정 페이지를 열기 위해 필요합니다. |
| `contextMenus` | YouTube 영상 링크·썸네일과 영상 페이지의 오른쪽 클릭 메뉴에 "View Digest로 이 영상 분석" 항목을 추가해, 영상을 열지 않고도 바로 분석을 시작할 수 있게 하기 위해 필요합니다. 메뉴는 YouTube 영상 주소에서만 나타납니다. |
| 호스트 `https://www.youtube.com/*` | 영상 시청 페이지에 분석 버튼을 삽입하고, 구독 채널의 공개 RSS 피드(피드를 쓸 수 없을 때는 채널의 공개 동영상 페이지)를 조회해 새 영상을 확인하며, 분석 기록에 표시할 영상의 채널 이름과 게시일을 공개 페이지에서 읽기 위해 필요합니다. |
| 호스트 `https://generativelanguage.googleapis.com/*` | 사용자의 API 키로 Gemini API에 분석을 요청하기 위해 필요합니다. |
| 원격 코드 사용 | 사용하지 않습니다. 모든 코드가 패키지에 포함되어 있습니다. |

## 데이터 사용 공시

수집/전송 항목으로 신고할 내용:

- **웹 방문 기록** — 사용자가 분석을 요청한 YouTube 영상의 URL이 Gemini API로 전송됩니다.
  내 키로 분석하면 개발자 서버를 거치지 않습니다. 키 없이 무료 체험을 쓰면 개발자의 체험 서버를 거쳐
  전송되지만 서버에 저장되지 않습니다. 분석 기록은 사용자 브라우저 로컬에만 저장됩니다.
- **인증 정보** — 사용자가 입력한 Gemini API 키를 `chrome.storage.sync`에 저장합니다.
  개발자에게 전송되지 않습니다.
- **웹사이트 콘텐츠** (v1.3.0부터) — "영상에 질문하기"를 쓰면 사용자가 입력한 질문과 그 영상의 리포트
  내용이 사용자의 API 키로 Gemini API에 전송됩니다. 개발자 서버로는 전송되지 않습니다.
- **위치** (v1.4.0부터) — API 키 없이 무료 체험을 쓰면 개발자의 체험 서버가 요청의 IP 주소를 받습니다.
  같은 네트워크의 하루 체험 횟수를 세려고 솔트를 넣은 해시로만 하루 보관하고 다음 날 지웁니다.
  (같은 때 영상 URL도 체험 서버를 거쳐 Gemini로 가므로 "웹 방문 기록" 설명도 아래처럼 고칩니다.)

체크해야 하는 인증 항목:

- [x] 승인된 용도 외에 제3자에게 데이터를 판매하지 않습니다
- [x] 핵심 기능과 무관한 목적으로 데이터를 사용하거나 전송하지 않습니다
- [x] 신용도 판단 또는 대출 목적으로 데이터를 사용하거나 전송하지 않습니다

개인정보처리방침 URL:

> ⚠️ **로그인하지 않은 상태에서 열리는 주소여야 합니다.**
> 첫 제출은 이 항목 때문에 거부됐습니다(위반 참조 ID: Purple Nickel).
> 저장소가 비공개라서 `github.com/taelyon/ViewDigest/blob/...` 링크가 심사자에게 404로
> 보였기 때문입니다. 저장소 안의 파일 경로를 그대로 쓰면 안 되고, 공개 호스팅 주소를
> 넣어야 합니다.
>
> **제출 직전에 반드시 시크릿 창(로그아웃 상태)에서 링크를 열어 확인하세요.**

확정된 주소:

```
https://taelyon.github.io/ViewDigest/privacy-policy.html
```

이 주소가 살아나려면 저장소를 공개로 전환하고 GitHub Pages를 켜야 합니다(아래 "거부 후 재제출 절차" 참고).
페이지 원본은 `docs/privacy-policy.html`이며, 외부 CSS/JS 없이 자체 완결되어 있어 다른 호스팅으로 옮겨도
그대로 동작합니다.

## 심사자 노트 (테스트 안내)

```
이 확장프로그램은 사용자가 직접 발급한 Google Gemini API 키가 있어야 동작합니다.

테스트 방법:
0. (v1.4.0부터) API 키 없이 바로 시험할 수 있습니다. 아무 YouTube 영상에서 "⚡ 영상 분석"을 누르면
   개발자의 체험 서버가 대신 분석합니다(설치마다 3회). 리포트 위에 남은 횟수가 표시됩니다.
   질문하기와 채널 자동 분석은 아래처럼 키를 등록해야 쓸 수 있습니다.
1. 설치하면 시작 가이드 탭이 열립니다. "예시 리포트 보기"로 키 없이 결과 화면을 볼 수 있습니다.
2. https://aistudio.google.com/apikey 에서 무료로 API 키를 발급받아 시작 가이드 2단계에 붙여넣고
   "저장하고 확인"을 누릅니다. (확인은 영상 분석을 하지 않는 가벼운 요청입니다.)
   확장프로그램 아이콘 → ⚙ → 옵션 페이지에서도 같은 일을 할 수 있습니다.
3. 아무 YouTube 영상 페이지(youtube.com/watch?v=...)를 열면 제목 아래와 우측 추천
   영상 목록 위에 "⚡ 영상 분석" 버튼이 나타납니다. 버튼을 누르면 새 탭에서 분석
   리포트가 생성됩니다. YouTube의 영상 링크·썸네일을 오른쪽 클릭해
   "View Digest로 이 영상 분석"을 골라도 됩니다(contextMenus 권한).
4. 리포트 아래 "영상에 질문하기"에 질문을 입력하면 리포트를 바탕으로 답합니다.

무료 체험을 다 쓴 뒤 API 키가 없으면 키 등록을 안내하는 메시지가 표시됩니다.
```

## 거부 후 재제출 절차

2026-09-21 첫 제출이 개인정보처리방침 링크 문제로 거부되었습니다(위반 참조 ID: Purple Nickel).
원인은 정책 내용이 아니라 **링크가 비공개 저장소를 가리켜 심사자에게 404로 보인 것**이므로,
이의신청이 아니라 링크를 고쳐 재제출하는 것이 맞습니다.

1. **저장소를 공개로 전환**
   GitHub 저장소 → Settings → General → 맨 아래 Danger Zone → *Change repository visibility* →
   Make public.

2. **GitHub Pages 켜기**
   Settings → Pages → Source를 *Deploy from a branch*로 두고, Branch를 `main` / 폴더를 `/docs`로
   지정한 뒤 Save. 첫 배포까지 1~2분 걸립니다.

3. **로그아웃 상태에서 링크 확인** ← 이번 거부의 핵심
   시크릿 창(또는 로그아웃한 브라우저)에서 아래 주소를 열어 페이지가 실제로 보이는지 확인합니다.
   방침 안의 문의 링크(GitHub 이슈)도 같이 열어봅니다.
   ```
   https://taelyon.github.io/ViewDigest/privacy-policy.html
   ```

4. **대시보드에서 URL 교체**
   개발자 대시보드 → 해당 항목 → 개인정보 보호 탭 → 개인정보처리방침 URL을 위 주소로 교체합니다.

5. **재제출**
   빌드 → 패키지 탭에서 심사 제출. 패키지 자체는 바뀐 것이 없으므로 zip을 다시 올릴 필요는 없지만,
   그 사이 코드가 변경됐다면 새 zip을 올리고 버전을 올립니다.

## 제출 자산 체크리스트

- [x] 패키지 zip (`manifest.json`이 최상위)
- [x] 스크린샷 1280×800 4장 (`store-assets/ko|en/screenshot-1~4.png`, 라이트 모드)
- [x] 작은 프로모션 타일 440×280, 마키 1400×560 (`store-assets/ko|en/`)
- [x] 스토어 아이콘 128×128 (`icons/icon128.png`)
- [x] 개발자 계정 등록 및 최초 등록비 결제
- [x] EEA 판매자(trader) 여부 신고
- [x] 저장소 공개 전환 + GitHub Pages 활성화
- [x] 개인정보처리방침 URL이 **로그아웃 상태에서** 열리는지 확인
- [x] 대시보드에 URL 교체 후 재제출 → 게시됨 (v1.0.0)

## v1.1.0 제출 메모 (한국어·영어 지원)

일반 업데이트 절차(아래)에 더해 이번에만 확인할 것:

1. **패키지 업로드 후 언어 목록 확인.** 이번 버전부터 `manifest.json`에 `default_locale: "en"`과
   `_locales/`가 생깁니다. 업로드한 뒤 **스토어 등록정보** 탭 상단의 언어 선택에 한국어와 English가
   모두 보이는지 확인합니다. 기본 언어가 English로 바뀌어 보이더라도 한국어 등록정보는 그대로
   남아 있어야 합니다. 비어 있다면 이 문서의 한국어 문구를 다시 넣습니다.
2. **English 등록정보 채우기.** 위 "영어 등록정보" 섹션의 자세한 설명과 영어 스크린샷 3장을 넣습니다.
3. **한국어 스크린샷은 선택.** 기존 3장도 여전히 정확합니다. 설정 페이지 사진에 새 "리포트 언어"
   항목이 없을 뿐입니다.
4. **권한 변경 없음.** 기존 사용자에게 권한 경고가 뜨지 않습니다.

## v1.4.0 제출 메모 (API 키 없이 무료 체험)

API 키를 받기 전에 내 영상으로 먼저 써 볼 수 있게, 키가 없으면 개발자의 체험 서버(`server/trial/`)가
설치마다 3회까지 대신 분석합니다. 체험 서버는 개발자의 **무료 등급** Gemini 키를 쓰므로 비용이 들지 않고,
하루 체험 총량은 그 키의 무료 한도에 맞춥니다. 무료 등급 약관상 EEA·영국·스위스에서는 체험을 숨깁니다.
업로드할 파일은 `dist/viewdigest-1.4.0.zip`입니다.

### 제출 전에 꼭 할 일

**0. 체험 서버 배포** — `server/trial/README.md`의 1~3단계(결제를 켜지 않은 체험 전용 무료 키,
하루 한도 확인 후 `DAILY_TRIAL_LIMIT` 조정, `wrangler secret put`, `wrangler deploy`). 나온 주소를 `utils/trial-config.js`의 `TRIAL_ENDPOINT`에 넣고 main에 반영한 뒤
`scripts/package.sh`로 zip을 만듭니다. 출력에 `· 무료 체험 서버: https://…`가 보여야 합니다.
주소가 비어 있으면 체험이 꺼진 채(지금까지와 같은 동작) 패키징되고 경고가 나옵니다.

**1. 개인정보처리방침 확인** — 시크릿 창에서 최종 수정일 2026년 12월 19일, "2-1. API 키 없이 무료 체험을
쓸 때" 항(무료 등급 데이터 활용, 제외 지역 포함)과 "2-2. 공유 링크"가 보이는지 확인합니다. https://taelyon.github.io/ViewDigest/privacy-policy.html

### 대시보드

- **패키지 탭:** `viewdigest-1.4.0.zip` 업로드. **권한 변경 없음**(체험 서버는 CORS로 호출하므로
  호스트 권한을 더하지 않음). 기존 사용자에게 권한 경고가 뜨지 않습니다.
- **스토어 등록정보 탭:** 한국어·English·日本語·Español의 자세한 설명을 이 문서의 새 블록으로 통째로 바꿉니다.
  - 첫 문장: 대상을 좁힌 한 줄("긴 강의·팟캐스트·인터뷰를 챕터 노트로…").
  - 그 아래 🔒 한 문단: 키는 브라우저에만, 요청은 Google로 직접(스토어의 개인정보 표시가 무섭게 보이지 않게).
  - "단순 요약과 다른 점": 채널 자동 다이제스트, Obsidian·Notion 내보내기, 비용 추정·예산 제한을 맨 위로.
  - "개인정보 표시에 대해": 인증 정보·웹 기록·웹사이트 콘텐츠·위치가 각각 무엇인지.
  - 이름은 패키지의 `extName`에서 바뀝니다(위 "이름" 표). 대시보드에서 따로 고칠 필요가 없습니다.
  - 그래픽: 스크린샷·프로모션 타일을 `store-assets/ko/`(한국어)와 `store-assets/en/`(English)의 라이트 모드
    새 파일로 모두 바꿉니다(위 "스크린샷" 표).
- **공유 링크(🔗):** 리포트를 링크의 `#` 뒤에 압축해 담고 `docs/r.html`(GitHub Pages)이 브라우저 안에서 풀어
  보여 줍니다. 서버로 보내지 않으므로 데이터 사용 공시는 바뀌지 않습니다. 개인정보처리방침에 "2-2. 공유 링크"를
  추가했으니(최종 수정일 2026-12-19) 시크릿 창에서 보이는지 확인하세요. 공유 페이지가 뜨려면 이 변경이 main에
  들어가 GitHub Pages가 다시 배포돼야 합니다: https://taelyon.github.io/ViewDigest/r.html
- **개인정보 보호 관행 탭:**
  - 데이터 사용 공시에 **"위치"(IP 주소)**를 추가로 체크하고, 위 "데이터 사용 공시"의 문구를 참고합니다.
  - 인증 3개는 그대로 체크합니다(체험 서버도 판매·무관한 용도·신용 판단에 쓰지 않음).
  - 원격 코드 사용: 여전히 "사용하지 않음"입니다(서버는 데이터만 돌려주고 코드는 보내지 않음).
- **심사자 노트:** 위 "심사자 노트 (테스트 안내)" 블록으로 바꿉니다(0번: 키 없이 바로 시험).

### 게시된 뒤

- `server/trial/README.md` 5단계: 스토어 ID를 `ALLOWED_EXTENSION_IDS`에 넣고 다시 배포합니다.
- 처음 며칠은 Cloudflare 지표와 [ai.dev/rate-limit](https://ai.dev/rate-limit)에서 체험이 하루 한도에 얼마나
  닿는지 확인하고, 필요하면 `DAILY_TRIAL_LIMIT`·`TRIAL_LIMIT`·`TRIAL_MODEL`을 조정합니다(확장프로그램
  재제출 필요 없음). 자주 마감되면 결제를 켜는 방법이 `server/trial/README.md`에 있습니다.
- 태그: 게시한 zip을 만든 main 커밋에 `v1.4.0`. 다음 버전은 1.4.1 이상.

### v1.3.0에서 바뀐 점 (사용자에게 보이는 것)

- API 키가 없으면 YouTube에서 "⚡ 영상 분석"을 눌렀을 때 무료 체험으로 분석합니다(설치마다 3회, 40분 이하 영상).
  리포트 위에 남은 횟수와 "내 API 키 등록하기" 버튼이 보입니다.
- 팝업: 키가 없으면 "API 키 없이 무료 체험 N회가 남았어요". 다 쓰면 키 등록 안내.
- 시작 가이드 맨 위에 "키 없이 바로 써 보기" 카드.
- 질문하기는 키가 있어야 쓸 수 있다는 안내와 키 등록 버튼.
- 체험을 다 썼거나(설치·네트워크 한도), 서버의 하루 체험 수가 찼거나, 체험을 제공하지 않는 지역일 때 각각
  알맞은 안내와 키 등록 버튼.
- 키가 있는 사용자는 바뀌는 것이 없습니다.

## v1.3.0 제출 메모 (게시된 v1.2.2 다음 버전)

v1.3.0은 처음 만들었던 내용(시작 가이드·예시 리포트·한도 초과 안내)에, 제출 전에 더한 기능(분량 선택·
영상에 질문하기·예상 비용과 월 예산·오른쪽 클릭·일본어/스페인어·PDF/Obsidian)을 합친 한 번의 업데이트입니다.
업로드할 파일은 `dist/viewdigest-1.3.0.zip`입니다.

### 제출 순서

**0. 미리 확인**
- 개인정보처리방침 페이지가 새 내용으로 바뀌었는지 시크릿 창에서 엽니다(최종 수정일 2026년 11월 25일,
  2항에 "영상에 질문하기" 줄). main에 병합되면 GitHub Pages에 몇 분 안에 반영됩니다.
  https://taelyon.github.io/ViewDigest/privacy-policy.html

**1. 패키지 탭**
- 개발자 대시보드 → View Digest → **패키지** → **새 패키지 업로드** → `viewdigest-1.3.0.zip`.
- 업로드하면 manifest의 새 권한 `contextMenus`가 인식되고, 스토어 등록정보 언어 목록에 **日本語,
  Español**이 추가됩니다(새 `_locales`).

**2. 스토어 등록정보 탭** (상단 언어 선택으로 언어마다 따로 저장)
- 한국어: "자세한 설명"을 이 문서 위쪽 "## 자세한 설명" 블록으로 통째로 바꿉니다. 간단한 설명은
  패키지에서 자동으로 바뀝니다(대시보드에서 고칠 수 없음).
- English: "### Detailed description" 블록으로 바꿉니다.
- 日本語 / Español: 아래 "일본어·스페인어 등록정보"의 블록을 넣습니다. 비워 두면 영어 설명이 보입니다.
  스크린샷은 언어별로 안 올리면 기본 언어 것이 쓰입니다.
- 스크린샷(권장): 질문하기가 보이는 리포트 화면을 한 장 추가하면 새 기능이 잘 보입니다(1280×800).
- 카테고리·이름·아이콘은 그대로.

**3. 개인정보 보호 관행 탭**
- **권한 사유**: `contextMenus` 칸이 새로 생깁니다. 위 "권한별 사유" 표의 `contextMenus` 문구를 붙여
  넣습니다. 나머지 권한 사유는 그대로입니다.
- **데이터 사용 공시**: 기존 "웹 방문 기록", "인증 정보"에 더해 **"웹사이트 콘텐츠"**를 체크합니다
  (질문하기가 질문과 리포트를 사용자의 키로 Gemini에 보냄). 아래 인증 3개는 그대로 체크.
- 개인정보처리방침 URL은 그대로.

**4. 심사자 노트**(배포 탭 또는 제출 화면의 "심사자에게 전할 내용")
- 위 "심사자 노트 (테스트 안내)" 블록을 새 내용으로 바꿔 붙입니다(시작 가이드, 오른쪽 클릭, 질문하기).

**5. 검토를 위해 제출**
- 제출 화면에 새 권한 때문에 심사가 조금 길어질 수 있다는 안내가 나올 수 있습니다. 보통 며칠 안에
  끝납니다.
- `contextMenus`는 설치 경고가 없는 권한이라, 업데이트되어도 기존 사용자의 확장프로그램이 꺼지거나
  권한 승인 창이 뜨지 않습니다.

**6. 게시된 뒤**
- 태그를 답니다: 게시한 zip을 만든 main 커밋에 `v1.3.0`.
  ```bash
  git tag v1.3.0 <커밋> && git push origin v1.3.0
  ```
- 다음 버전은 1.3.1 이상이어야 합니다(`scripts/package.sh`가 태그로 검사).

### v1.2.2에서 바뀐 점 (사용자에게 보이는 것)
- 처음 설치하면 시작 가이드가 열림: 예시 리포트, AI Studio 키 발급 바로가기, 키 붙여넣기·연결 확인,
  YouTube에서 첫 분석, 사용 한도 오류 대처법. 키가 없으면 팝업에 "API 키 등록하기" 버튼
- Gemini 사용 한도 초과(429)를 알기 쉽게 안내하고, 다시 시도·경제형 모델로 바꿔 다시 시도·사용량 확인·
  결제 설정 버튼 표시. 채널 자동 분석은 한도에 걸리면 멈추고 하루 한 번 알림
- 리포트 분량: 3줄 요약 / 보통 / 상세 (설정, 채널 자동 분석에도 적용)
- 💬 영상에 질문하기: 리포트로 답하기(비용 매우 적음, 일일 횟수에 안 셈) 또는 영상 전체에서 찾기
  (분석 1회만큼, 일일 횟수에 셈). 질문과 답은 리포트와 함께 저장되고 복사·다운로드에 포함
- 분석 전 예상 비용: YouTube 버튼에 마우스를 올리거나 팝업에서 확인, 분석 중에도 표시
- 월 예산(USD): 이번 달 예상 비용이 예산에 이르면 새 분석·질문·채널 자동 분석을 멈춤
- 오른쪽 클릭 "View Digest로 이 영상 분석"(링크·썸네일·쇼츠·youtu.be·영상 페이지)
- 이미 분석한 영상은 YouTube 버튼과 팝업 버튼이 "📄 요약 보기"로 바뀜
- 화면·리포트 언어에 일본어·스페인어 추가
- 내보내기: PDF·인쇄, Obsidian용 Markdown(속성 포함), 복사·다운로드한 리포트의 소제목 시각이
  YouTube 링크로 바뀜
- 리뷰·출처 링크가 설치한 스토어(Chrome 웹 스토어 / Edge 추가 기능 / 웨일 스토어)를 가리킴

### 일본어·스페인어 등록정보 (자세한 설명)

日本語:
```
長い講義・ポッドキャスト・インタビューをチャプターノートに変えて、見なくても要点をつかめます。
View Digest は Google Gemini で YouTube 動画を分析し、目次とチャプター別の要約レポートを作る AI 要約ツールです。

🔒 自分の API キーはブラウザにだけ保存され、分析リクエストはブラウザから Google に直接送られます。開発者が
API キーや分析内容を受け取ることはありません。(キーなしの無料体験だけが開発者の体験サーバーを経由し、
動画URLやレポートは保存しません。)

■ ただの要約との違い
- 📺 チャンネルの自動ダイジェスト:チャンネルを登録すると、新しい動画を自動で分析し、通知とツールバー
  アイコンの数字でお知らせします。(自分の API キーが必要)
- 📝 Obsidian・Notion へ書き出し:Notion にそのまま貼れるコピー、Obsidian ノート・Markdown のダウンロード、PDF、
  インストールしていない人もすぐ開ける 🔗 共有リンク
- 💰 コストの見積もりと予算の上限:分析前の推定コスト表示、1日の分析回数の上限(既定20回)、月の予算

■ 使い方
1. インストールしてすぐ使えます。APIキーがなくても、好きな動画を3本まで無料で分析できます。
2. YouTube の動画ページで「⚡ 動画を分析」ボタンを押すと、新しいタブでレポートがリアルタイムに書かれます。
3. 気に入ったら、ガイドに従って Google AI Studio で自分の Gemini API キー(無料)を取得して貼り付けます。
   自分のキーなら回数制限なしで使えます。
4. 動画のリンクやサムネイルを右クリックして「View Digest でこの動画を分析」を選ぶこともできます。

■ 主な機能
- 目次、チャプター(1.)とセクション(1-1.)、発言・経緯・数値を含む要点
- 分量を選択:3行要約 / 標準 / 詳細
- セクション横の ▶ 時刻をクリックすると動画のその場面へ移動
- 💬 動画に質問する:レポートをもとに回答、必要なら動画全体から探して回答
- レポートの言語:日本語・英語・韓国語・スペイン語(動画の言語に関係なく)

■ プライバシー表示について
ストアのプライバシー項目は次の意味です。どれも販売や広告には使いません。
- 認証情報:入力した Gemini API キー。ブラウザにだけ保存し、開発者には送りません。
- ウェブ履歴:分析する動画のアドレス。分析のため Gemini に送り、履歴はブラウザにだけ残ります。
- ウェブサイトのコンテンツ:「動画に質問する」で、質問とその動画のレポートを Gemini に送ります。
- 位置情報:無料体験を使うときだけ、不正利用防止のため IP アドレスをハッシュにして1日だけ数えます。
自分のキーの API 利用料金はご自身の Google アカウントに請求されます(表示額は推定)。
```

Español:
```
Convierte clases, pódcasts y entrevistas largas en notas por capítulos y capta lo esencial sin verlos.
View Digest es un resumidor de vídeos de YouTube con IA basado en Google Gemini que crea un informe con índice
y notas por capítulos.

🔒 Tu clave de API se guarda solo en tu navegador y las solicitudes van directamente de tu navegador a Google.
El desarrollador nunca recibe tu clave ni tus análisis. (Solo la prueba gratuita sin clave pasa por el
servidor de prueba del desarrollador, que no guarda las URL de los vídeos ni los informes.)

■ Más que un resumen
- 📺 Resúmenes automáticos de canales: añade los canales que sigues y cada vídeo nuevo se analiza solo. Te
  avisa con una notificación y un número en el icono. (Necesita tu propia clave de API.)
- 📝 Exportar a Obsidian y Notion: copia que se pega bien en Notion, descargas de notas de Obsidian y Markdown, PDF
  y un 🔗 enlace para compartir que cualquiera abre sin instalar nada
- 💰 Coste estimado y límites de presupuesto: coste estimado antes de analizar, límite diario (20 por defecto)
  y presupuesto mensual

■ Cómo usarlo
1. Funciona nada más instalarlo: analiza gratis 3 vídeos que elijas, sin clave de API.
2. En cualquier vídeo de YouTube, pulsa «⚡ Analizar vídeo». El informe se escribe en directo en una pestaña nueva.
3. Si te gusta, sigue la guía para conseguir tu propia clave de API de Gemini (gratis) en Google AI Studio y
   pégala. Con tu propia clave no hay límite de análisis.
4. O haz clic derecho en un enlace o miniatura y elige «Analizar este vídeo con View Digest».

■ Funciones
- Índice, capítulos (1.) y secciones (1-1.) con declaraciones, hechos y cifras clave
- Elige la extensión: resumen en 3 líneas, normal o detallado
- Pulsa el tiempo ▶ junto a una sección para saltar a ese momento del vídeo
- 💬 Pregunta sobre el vídeo: respuestas a partir del informe o buscando en todo el vídeo
- Informes en español, inglés, coreano o japonés, sea cual sea el idioma del vídeo

■ Sobre las etiquetas de privacidad
Los apartados de privacidad de esta tienda significan lo siguiente. Nada se vende ni se usa para anuncios.
- Información de autenticación: la clave de API de Gemini que introduces. Se guarda solo en tu navegador y
  nunca se envía al desarrollador.
- Historial web: la dirección del vídeo que eliges analizar. Se envía a Gemini y tu historial queda solo en
  tu navegador.
- Contenido de sitios web: con «Pregunta sobre el vídeo», tu pregunta y el informe de ese vídeo se envían a Gemini.
- Ubicación: solo en la prueba gratuita, tu IP se convierte en un hash y se cuenta durante un día para evitar abusos.
El uso de la API con tu propia clave se factura a tu cuenta de Google (los importes mostrados son estimaciones).
```

## 다른 브라우저 스토어에 등록하기 (Microsoft Edge·네이버 웨일)

같은 zip(`dist/viewdigest-<버전>.zip`)을 그대로 올릴 수 있습니다. 코드 수정은 필요 없습니다. 리뷰·출처
링크는 설치한 스토어를 알아서 가리킵니다. 각 스토어에서 받은 확장프로그램 ID는 Chrome 웹 스토어와
다르며, 버전을 올릴 때마다 스토어마다 따로 올려야 합니다.

### Microsoft Edge 추가 기능 (Edge Add-ons)
1. Microsoft Partner Center(https://partner.microsoft.com/dashboard/microsoftedge)에 Microsoft 계정으로
   로그인해 Edge 개발자로 등록합니다(무료).
2. **Create new extension** → zip 업로드.
3. **Availability**: 공개(Public), 지역은 전체.
4. **Properties**: 카테고리 "Productivity", 개인정보처리방침 URL(위 주소), 웹사이트·지원 주소
   (GitHub 저장소 주소).
5. **Store listings**: 한국어·English(필요하면 日本語·Español)에 위의 설명과 스크린샷(1280×800), 로고
   (300×300 PNG; `icons/icon128.png`를 키워 쓰거나 새로 만듭니다)를 넣습니다.
6. 심사자 노트(Notes for certification)에 이 문서의 "심사자 노트"를 붙여 넣고 **Publish**. 심사는 보통
   영업일 기준 최대 7일입니다.
7. 게시되면 Edge 등록정보 주소는 `https://microsoftedge.microsoft.com/addons/detail/<Edge 확장 ID>`입니다.

### 네이버 웨일 스토어
1. 웨일 스토어(https://store.whale.naver.com) 아래쪽의 개발자 센터로 들어가 네이버 아이디로 개발자 등록을
   합니다.
2. 새 확장앱 등록 → zip 업로드. 웨일은 Chrome 확장(Manifest V3)을 그대로 지원합니다.
3. 이름·설명(한국어 문구 그대로)·카테고리(생산성)·스크린샷·아이콘·개인정보처리방침 URL을 넣고 심사를
   요청합니다.
4. 웨일 사용자는 Chrome 웹 스토어에서도 설치할 수 있으므로, 웨일 스토어 등록은 검색 노출을 늘리는
   목적입니다.

### 검색어 메모
스토어 검색은 이름·간단한 설명·자세한 설명의 단어를 봅니다. 위 문구에 "유튜브 요약", "AI 요약",
"YouTube summary", "summarizer", "Gemini", "Notion", "Obsidian", "PDF", "강의 정리" 같은 단어를 자연스럽게
넣었습니다. 같은 단어를 반복해 나열하면 스토어 정책(키워드 스팸) 위반이므로 문장 안에서만 씁니다.

## v1.2.2 제출 메모 (이름 변경: ViewDigest → View Digest)

게시된 v1.2.1 위에 올리는 업데이트입니다. 표시 이름 변경과 버그 수정 하나가 들어 있습니다.

- 테마 기본값을 "시스템 설정 따르기"로 변경(운영체제가 라이트 모드인 사용자는 업데이트 후 밝은 화면으로
  바뀜. 테마를 직접 고른 사용자는 그대로)
- 버그 수정: 구독 채널의 기준 영상(라이브 등)이 삭제·비공개되면 며칠 전 영상까지 새 영상으로
  보고 분석하던 문제. 이제 기준 영상 게시 시각 이후에 게시된 영상만 분석합니다.
- 히스토리(팝업)와 분석 페이지에 영상 게시일 표시. 채널 자동 분석은 RSS의 게시 시각을, 직접 분석은
  영상의 공개 시청 페이지(쿠키 없이)에서 읽은 게시일을 씁니다. 예전 기록도 채워 넣습니다.
- **개인정보 보호 관행 탭:** YouTube 호스트 권한 사유를 위 "권한별 사유" 표의 새 문구로 바꿉니다(권한
  자체는 그대로). 개인정보처리방침 3항에 게시일 조회 문단이 추가됐습니다(자동 반영).

- 스토어에 보이는 이름은 패키지의 `manifest.json` `name`에서 오므로, **패키지를 올리면 등록정보 이름도
  "View Digest"로 바뀝니다.** 대시보드에 따로 입력하는 칸은 없습니다.
- 확장프로그램 ID·스토어 주소·저장된 데이터는 그대로입니다. 기존 설치자는 자동 업데이트되고 설정·
  히스토리가 유지됩니다.
- 화면(팝업·결과·설정 머리, 탭 제목, 아이콘 툴팁), 공유 문구(`Made with View Digest`), 리뷰 요청
  카드, 개인정보처리방침(GitHub Pages 자동 반영)의 이름이 바뀝니다.
- **스크린샷 교체 권장**: 기존 스크린샷 머리에 옛 이름(ViewDigest)이 보입니다. 새 이름으로 찍은
  한국어·영어 각 3장으로 바꿉니다.
- 자세한 설명의 이름도 바뀌었으니 한국어·영어 "자세한 설명"을 이 문서의 블록으로 다시 붙여 넣습니다.
- 권한·데이터 사용 공시 변경 없음. 게시 후 태그는 `v1.2.2`.

## v1.2.1 제출 메모 (안정성·비용 표시 수정, 읽음 구분, 라이트 테마)

게시된 v1.2.0 위에 올리는 업데이트입니다. **패키지만 올리면 됩니다.**

- 자동 분석 알림은 최근 5개만 알림 센터에 남기고 오래된 것은 지움(누르지 않은 알림이 끝없이 쌓이던 문제)
- 히스토리가 약 6MB를 넘으면 오래된 항목부터 정리(긴 리포트가 쌓여 저장 한도 10MB에 닿으면 새 분석이
  저장되지 않던 문제)
- 채널 확인이 네트워크 연결 실패로 끝나면(절전 복귀 직후 등) "Failed to fetch" 대신 "네트워크에
  연결하지 못했습니다"로 표시하고 2분 뒤 한 번 더 확인
- 브라우저를 오래 꺼 두었다가 켜면 다음 정기 확인(30분 뒤)까지 기다리지 않고 켠 지 1분쯤 뒤에 확인
- 예상 비용을 현재 Gemini 요금표 단가로 계산하고 사고(thinking) 토큰도 포함(기존 표시는 실제의 약
  1/6이었음). 3.7/3.8 Flash는 2026년 말까지 도입가, 2027년부터 표준가 적용
- 히스토리에서 읽은 리포트와 읽지 않은 리포트를 구분(읽지 않은 자동 분석은 보라색 막대·굵은 제목·NEW,
  "모두 읽음" 버튼). 팝업을 여는 것만으로는 읽음이 되지 않고 리포트를 열어야 읽음이 됨. 아이콘 배지도
  읽지 않은 개수를 표시
- 라이트 테마 추가(설정 → 테마: 다크/라이트/시스템 설정 따르기, 기본값은 기존과 같은 다크)

대시보드: **패키지** 탭에 `dist/viewdigest-1.2.1.zip` 업로드 → 검토를 위해 제출. 권한·설명·스크린샷·
개인정보 보호 관행 변경 없음. 게시 후 태그는 `v1.2.1`.

## v1.2.0 제출 메모 (소제목 → 영상 장면 이동, 공유 출처 표기·리뷰 요청, 안정성)

게시된 v1.1.1 위에 올리는 업데이트입니다.

**이번 버전에서 바뀐 것** (심사 요청 시 참고)

- 리포트 소제목 옆 ▶ 시각을 누르면 열려 있는 YouTube 탭의 재생 위치를 그 장면으로 옮김
- 복사·다운로드한 리포트 끝에 원본 영상 링크와 `Made with View Digest` 출처 표기(설정에서 끌 수 있음)
- 분석이 3번 성공한 뒤 결과 페이지에 웹스토어 리뷰를 부탁하는 작은 카드(한 번 거절하면 다시 묻지
  않거나 한참 뒤에 한 번만 더 물음)
- 채널 자동 분석이 일시적으로 실패한 영상(라이브 중·처리 중 403, 과부하, 네트워크 오류, 응답 시간
  초과)을 24시간 동안 다시 시도하고, 설정 화면에 사유를 표시
- 안정성: 요청 시간 제한, 채널 확인 중복 실행 방지, 버튼 재삽입 반복 방지, 업데이트 뒤 기존 YouTube
  탭의 버튼이 "새로고침 필요"로 바뀜

**대시보드에서 할 일**

1. **패키지** 탭 → 새 패키지 업로드 → `dist/viewdigest-1.2.0.zip`
2. **스토어 등록정보** 탭
   - 한국어·English의 자세한 설명을 이 문서의 "자세한 설명" / "Detailed description" 블록으로
     통째로 바꿔 붙입니다. "리포트 구성"에 ▶ 시각 이동 줄과 출처 표기 설명이 추가됐습니다.
   - 스크린샷(선택, 권장): 1번 리포트 사진에 ▶ 시각 버튼이 보이는 새 사진으로 바꿉니다. 한국어·영어
     각 3장(1280×800): 리포트 / 팝업 / 설정.
3. **개인정보 보호 관행** 탭: 바꿀 것 없음.
   - 권한 변경 없음. ▶ 이동은 기존 `tabs` 권한과 YouTube 콘텐츠 스크립트를, 리뷰 버튼은 새 탭 열기만
     씁니다.
   - 데이터 사용 공시 그대로. 리뷰 요청 상태는 기기 밖으로 나가지 않습니다.
   - 개인정보처리방침(GitHub Pages)은 이미 갱신·배포됨: 1항 표에 "리뷰 요청 상태(로컬 저장)" 행,
     3항에 ▶ 재생 위치 이동 문장.
4. 검토를 위해 제출.

스토어 설치본에서는 확장프로그램 ID가 곧 스토어 항목 ID라서, 출처 링크와 리뷰 버튼이 이 항목의
페이지로 연결됩니다(개발자 모드로 불러온 사본은 ID가 달라 맞지 않음). 게시 후 태그는 `v1.2.0`.

## v1.1.1 제출 메모 (새 분석 알림·배지)

- **권한 변경 없음.** 배지는 manifest에 이미 있는 `action`을, 알림은 기존 `notifications`
  권한을 씁니다.
- **등록정보 설명 갱신.** 한국어·영어 자세한 설명의 "채널 구독" 항목에 알림·배지 문장이
  추가됐습니다(위 문구). 두 언어 모두 대시보드에 다시 붙여 넣습니다.
- **YouTube 호스트 권한 사유 갱신.** RSS가 404일 때 채널의 공개 동영상 페이지를 읽는 예비 경로가
  생겼습니다. 위 "권한별 사유" 표의 새 문구로 바꿔 넣습니다. 권한 자체는 그대로입니다.
- **개인정보처리방침 갱신됨.** 같은 내용이 방침 4항에, 히스토리에 채널 이름을 표시하려고 YouTube
  공개 oEmbed 주소를 조회한다는 내용이 3항에 추가됐습니다(한국어·영어). GitHub Pages에 자동
  반영됩니다. 대시보드에서 할 일은 없습니다.
- `notifications` 권한 사유는 그대로 유효하지만, 더 정확히 하려면 이렇게 바꿉니다:
  "채널 자동 분석이 완료되거나 실패했을 때 사용자에게 알리고, 알림을 누르면 해당 리포트나
  설정 페이지를 열기 위해 필요합니다."

## 업데이트 배포 절차

게시된 확장프로그램을 고칠 때는 새 항목을 만들지 않고, **기존 항목에 더 높은 버전의 zip을 올립니다.**
승인되면 사용자의 Chrome이 몇 시간 안에 알아서 업데이트하므로, 사용자가 할 일은 없습니다.

### 1. 버전 올리기

`manifest.json`의 `version`을 올리고, 코드 변경과 함께 `main`에 병합합니다.

| 변경 종류 | 예 |
|---|---|
| 버그 수정, 문구 수정 | `1.0.0` → `1.0.1` |
| 기능 추가 | `1.0.0` → `1.1.0` |

스토어는 **게시된 버전보다 높은 버전만** 받습니다. 형식은 점으로 구분한 숫자 1~4개이며,
각 숫자는 0~65535이고 `01`처럼 0으로 시작하면 안 됩니다.

### 2. zip 만들기

```bash
scripts/package.sh
```

`dist/viewdigest-<버전>.zip`이 만들어집니다(`dist/`는 커밋되지 않습니다). 스크립트는 다음을 먼저
검사하고, 문제가 있으면 zip을 만들지 않고 멈춥니다.

- `version` 형식이 Chrome 규칙에 맞는지
- `version`이 이미 게시한 버전(가장 높은 `v*` git 태그)보다 높은지
- manifest·HTML·CSS·JS가 가리키는 파일이 모두 패키지 안에 있는지
  (최상위에 새 폴더를 만들고 스크립트의 `INCLUDE`에 넣는 것을 잊은 경우를 잡아냅니다)

커밋하지 않은 변경이 섞여 있으면 경고만 합니다. 게시할 zip은 `main`에 병합된 상태에서 만드세요.
bash와 zip이 필요합니다(macOS/Linux 기본 포함, Windows는 WSL). 직접 실행하기 어려우면 Claude에게
zip을 만들어 달라고 요청해도 됩니다.

### 3. 대시보드에 업로드 → 제출

1. [개발자 대시보드](https://chrome.google.com/webstore/devconsole) → View Digest
2. **패키지** 탭 → **새 패키지 업로드** → zip 선택
3. 바뀐 것이 있으면 함께 수정합니다.
   - 설명·스크린샷 → **스토어 등록정보** 탭
   - 권한 추가·삭제 → **개인정보 보호 관행** 탭의 권한별 사유 (위 "권한별 사유" 표도 같이 고치기)
   - 수집·전송하는 데이터가 바뀜 → 데이터 사용 공시, 그리고 `docs/privacy-policy.html`
4. **검토를 위해 제출**. 승인 즉시 게시하지 않으려면 제출 전에 자동 게시를 끄고, 승인 후 직접
   게시합니다.

심사는 보통 몇 시간에서 며칠 걸립니다. 대기 중에 또 고칠 것이 생기면 제출을 취소하고 새 zip으로
다시 제출합니다.

### 4. 게시되면 태그 달기

```bash
git tag v1.0.1 <게시한 커밋>
git push origin v1.0.1
```

이 태그가 "지금 게시된 버전"의 기록이 되고, 다음 번 `scripts/package.sh`의 버전 검사 기준이
됩니다. 태그는 실제로 게시된 버전에만 답니다. 심사에서 거부된 버전에 태그를 달면, 고쳐서 다시
올릴 때 스크립트가 필요 이상으로 버전을 올리라고 요구합니다. (대시보드가 같은 번호의 재업로드를
받지 않으면 그때 버전을 한 번 더 올리면 됩니다.)

### 주의할 점

- **권한을 추가하면 기존 사용자에게서 확장프로그램이 꺼질 수 있습니다.** 새 권한이 설치 경고를
  늘리면 Chrome이 업데이트 후 확장프로그램을 비활성화하고, 사용자가 새 권한을 승인해야 다시
  켜집니다. 꼭 필요한 권한만 추가하세요.
- **저장 데이터는 업데이트 후에도 남습니다.** API 키, 히스토리, 구독 채널이 그대로 유지됩니다.
  저장 형식을 바꾼다면 `chrome.runtime.onInstalled`(`reason === "update"`)에서 옛 형식을 변환해야
  합니다.
- **되돌리기도 새 버전입니다.** 문제가 생겨 이전 코드로 돌아가려 해도 낮은 버전은 올릴 수 없으므로,
  이전 코드에 더 높은 버전 번호를 붙여 제출합니다.
- **개인정보처리방침 페이지는 재제출이 필요 없습니다.** `docs/privacy-policy.html`을 `main`에
  병합하면 GitHub Pages에 바로 반영됩니다.
