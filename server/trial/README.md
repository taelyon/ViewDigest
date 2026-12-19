# View Digest 무료 체험 서버

API 키가 없는 사용자도 설치하자마자 **내가 고른 영상 몇 개를 바로 분석**해 볼 수 있게 하는 서버입니다.
개발자의 **무료 등급 Gemini API 키**로 대신 분석하고, 남용되지 않도록 횟수를 셉니다. Cloudflare Workers
(무료 플랜)에서 돌아가므로 **서버도 API 사용료도 0원**입니다.

```
확장프로그램 ── (API 키 없음) ──▶ 체험 서버(이 폴더) ── 개발자 키 ──▶ Gemini API
            └─ (API 키 있음) ─────────────────────────── 사용자 키 ──▶ Gemini API
```

- 확장프로그램은 `utils/trial-config.js`의 `TRIAL_ENDPOINT`가 비어 있으면 체험 기능을 숨깁니다. 이 서버를
  배포한 뒤 그 주소를 넣어야 체험이 켜집니다.
- 사용자가 API 키를 등록하면 체험 서버는 쓰지 않습니다. 질문하기와 채널 자동 분석은 체험에 포함되지 않습니다.

## 남용 방지와 비용 상한

| 한도 | 기본값 | 설정 이름 |
|---|---|---|
| 설치(브라우저)마다 평생 | 3회 | `TRIAL_LIMIT` |
| 같은 IP에서 하루 | 10회 | `IP_DAILY_LIMIT` |
| 서버 전체 하루 (태평양 시간 자정 초기화) | 18회 | `DAILY_TRIAL_LIMIT` |
| 서버 전체 하루 예상 비용 (결제를 켠 키일 때만 적용) | $3 | `DAILY_BUDGET_USD` |
| 영상 길이 | 40분 이하 | `MAX_VIDEO_MINUTES` |

- 서버가 프롬프트와 모델을 직접 정합니다. 확장프로그램은 영상 주소·리포트 언어·분량만 보낼 수 있어서,
  이 서버를 공짜 Gemini 프록시로 쓸 수 없습니다.
- `chrome-extension://` 출처의 요청만 받습니다. 스토어에 올라간 뒤에는 `ALLOWED_EXTENSION_IDS`로
  내 확장프로그램만 받게 좁히세요(아래 5단계).
- 리포트를 한 글자도 못 받고 실패하면(영상 접근 불가, Gemini 오류 등) 횟수와 비용을 되돌립니다.
- 하루 체험 수에 닿으면 그날 남은 시간 동안 체험을 멈추고, 확장프로그램은 "지금은 무료 체험을 쓸 수 없어요"와
  키 등록 안내를 보여 줍니다.

### 무료 등급 키로 운영하기 (기본값 `GEMINI_FREE_TIER = "true"`)

무료 등급 키는 청구되지 않는 대신, 키 하나의 한도를 모든 체험 사용자가 나눠 씁니다. 서버가 이렇게 맞춥니다.

- **하루 한도:** `DAILY_TRIAL_LIMIT`를 [ai.dev/rate-limit](https://ai.dev/rate-limit)에 나오는 `TRIAL_MODEL`의
  하루 요청 한도(RPD)보다 조금 낮게 잡으세요(RPD 20 → 18. 다시 시도한 요청 몫으로 2를 남김).
  Google과 같이 미국 태평양 시간 자정에 초기화됩니다. 그래도 Google이 하루 한도가 끝났다고 알려 오면
  그날 체험을 바로 멈춥니다. 체험이 설치마다 3회이므로 하루 약 6명이 체험할 수 있습니다. 더 많은 사람에게
  맛보기를 주려면 `TRIAL_LIMIT`를 2로 줄이는 방법도 있습니다.
- **분당 토큰 한도(TPM):** 영상은 1초에 약 100토큰이라, 한 번의 분석이 TPM을 넘으면 그 영상은 무료 키로
  분석할 수 없습니다. `MAX_VIDEO_MINUTES`를 TPM ÷ 6,000 정도 이하로 두세요
  (`gemini-3.8-flash` 무료 TPM 250,000 → 40분).
- **분당 한도:** 여러 명이 동시에 분석해 분당 한도에 걸리면, Google이 알려 준 시간(45초 이내)만큼 기다렸다가
  한 번 다시 시도합니다. 다시 실패하면 그 사용자의 횟수를 되돌리고 잠시 뒤 다시 하라고 안내합니다.
- **지역:** Gemini API 약관상 무료 등급은 EEA·영국·스위스 사용자에게 제공할 수 없어, 그 지역에서는 체험을
  숨기고 키 등록을 안내합니다(Cloudflare의 `CF-IPCountry` 기준).
- **데이터:** 무료 등급으로 보낸 내용은 Google이 제품 개선에 쓸 수 있습니다. 체험은 공개 영상 주소와 고정 지침만
  보내고, 개인정보처리방침 2-1항에 이 사실을 적어 두었습니다.
- **모델:** 무료 한도는 모델마다 다릅니다. 체험 사용자가 많아 자주 마감되면 무료 한도가 넉넉한 모델(대개
  Flash-Lite 계열)로 `TRIAL_MODEL`을 바꾸세요. 리포트 품질은 조금 낮아집니다.
- **한도를 늘리려고 무료 키·프로젝트를 여러 개 만들지 마세요.** 한도 회피로 약관 위반이 될 수 있습니다.

사용자가 늘어 하루 한도로 부족해지면, 같은 프로젝트에 결제를 켜고 `GEMINI_FREE_TIER = "false"`,
`DAILY_TRIAL_LIMIT`를 더 크게(또는 `0`) 바꿔 배포하면 됩니다. 확장프로그램은 다시 제출할 필요가 없습니다.
그때의 **비용 감각** (Gemini 3.8 Flash): 10분 영상 보통 분량 한 번에 약 $0.08~0.15이고, `DAILY_BUDGET_USD`가
하루 상한입니다(기본 $3, 한 달 최대 약 $90).

설치 ID와 IP는 원래 값을 저장하지 않고 비밀 값(`HASH_SALT`)을 섞은 해시로만 셉니다. IP 기록은 매일 자정(UTC)
직후 지웁니다. 영상 주소와 리포트 내용은 저장하지 않습니다. 개인정보처리방침 2-1항에 같은 내용이 있습니다.

## 배포하기 (처음 한 번, 약 15분)

Windows의 PowerShell 기준입니다. macOS·Linux 터미널에서도 명령은 같습니다.

### 0. 준비물

- [Node.js](https://nodejs.org/) LTS 버전과 [Git](https://git-scm.com/)을 설치합니다.
- [Cloudflare](https://dash.cloudflare.com/sign-up) 계정을 만듭니다(무료, 카드 등록 필요 없음).
- 저장소를 내려받습니다.
  ```powershell
  git clone https://github.com/taelyon/ViewDigest.git
  cd ViewDigest\server\trial
  npm install
  ```

### 1. 체험 전용 무료 Gemini API 키 만들기

내 개인 키와 **다른 Google Cloud 프로젝트**에 키를 만드세요. 체험 사용량이 따로 보이고, 내 개인 키의 한도를
체험이 잡아먹지 않으며, 문제가 생기면 그 키만 지우면 됩니다.

1. [Google AI Studio → API 키](https://aistudio.google.com/apikey)에서 **Create API key** → **새 프로젝트에서
   만들기**(예: `viewdigest-trial`).
2. 이 프로젝트에는 **결제를 설정하지 않습니다.** 그래야 무료 등급으로 남아 요금이 청구되지 않습니다.
3. [ai.dev/rate-limit](https://ai.dev/rate-limit)에서 이 프로젝트의 `gemini-3.8-flash`(또는 쓰려는 모델) 하루
   요청 한도(RPD)를 확인하고, `wrangler.toml`의 `DAILY_TRIAL_LIMIT`를 그보다 조금 낮게 고칩니다.
   무료 한도가 없는 모델이면 무료 한도가 있는 모델로 `TRIAL_MODEL`을 바꿉니다.

### 2. Cloudflare에 로그인하고 비밀 값 넣기

```powershell
npx wrangler login
npx wrangler secret put GEMINI_API_KEY
```
`GEMINI_API_KEY`를 물으면 1단계에서 만든 키를 붙여 넣습니다. **키를 파일이나 저장소에 쓰지 마세요.**
이 저장소는 공개입니다. 비밀 값은 Cloudflare에만 저장됩니다.

```powershell
npx wrangler secret put HASH_SALT
```
`HASH_SALT`에는 아무도 모르는 긴 무작위 문자열을 넣습니다. PowerShell에서 하나 만들려면:
```powershell
-join ((1..48) | ForEach-Object { '{0:x}' -f (Get-Random -Maximum 16) })
```
한 번 정한 뒤에는 바꾸지 마세요. 바꾸면 모든 설치의 체험 횟수가 처음부터 다시 셉니다.

### 3. 배포

```powershell
npx wrangler deploy
```
끝나면 `https://viewdigest-trial.<내 계정 이름>.workers.dev` 같은 주소가 나옵니다.

확인(남은 횟수 3이 나오면 정상):
```powershell
curl.exe -H "Origin: chrome-extension://abcdefghijklmnopabcdefghijklmnop" "https://viewdigest-trial.<내 계정 이름>.workers.dev/v1/trial/status?installId=00000000-0000-4000-8000-000000000000"
```
```
{"enabled":true,"limit":3,"remaining":3}
```

### 4. 확장프로그램에 주소 넣기

`utils/trial-config.js`를 열어 주소를 넣습니다(끝에 `/` 없이).
```js
export const TRIAL_ENDPOINT = "https://viewdigest-trial.<내 계정 이름>.workers.dev";
```
`scripts/package.sh`로 zip을 만들면 `· 무료 체험 서버: …`가 출력됩니다. 비어 있으면 경고가 나옵니다.

### 5. 스토어에 올라간 뒤: 내 확장프로그램만 받기

스토어마다 확장프로그램 ID(32자, a~p)가 다릅니다. Chrome 웹 스토어 개발자 대시보드의 항목 ID, Edge
Add-ons의 ID, 웨일 스토어에서 설치한 뒤 `whale://extensions`에 보이는 ID를 `wrangler.toml`에 쉼표로
넣고 다시 배포합니다.
```toml
ALLOWED_EXTENSION_IDS = "abcdefghijklmnopabcdefghijklmnop,ponmlkjihgfedcbaponmlkjihgfedcba"
```
```powershell
npx wrangler deploy
```

지금은 Chrome 웹 스토어 ID `pfkdgapkkojndepdniffopnpeipdnknl` 하나가 들어 있습니다. Edge·웨일에 올리면 그 ID를
쉼표로 덧붙이세요. main에 병합하면 Workers Builds가 자동으로 다시 배포합니다. 압축 해제로 설치한 개발 버전은
ID가 달라 체험이 막히니, 개발 중에 체험을 시험하려면 그 ID도 잠시 덧붙이세요.
압축을 풀어 직접 올린(개발자 모드) 확장프로그램은 ID가 달라 이 뒤로는 체험이 거절됩니다. 개발할 때는
`wrangler dev`를 쓰세요(아래).

## 운영

- **한도·모델 바꾸기:** `wrangler.toml`의 `[vars]`를 고치고 `npx wrangler deploy`. 확장프로그램은 다시
  제출할 필요가 없습니다.
- **체험 끄기:** `TRIAL_ENABLED = "false"`로 배포하면 확장프로그램이 체험을 숨기고 키 등록만 안내합니다.
- **실시간 로그:** `npx wrangler tail`
- **사용량:** Cloudflare 대시보드 → Workers → `viewdigest-trial` → 지표. Gemini 사용량과 남은 한도는
  [ai.dev/rate-limit](https://ai.dev/rate-limit).
- **결제를 켜게 되면:** 위 "무료 등급 키로 운영하기"의 마지막 문단, 그리고 Google Cloud 결제에 월 예산 알림
  (예: $30)을 거세요.
- **Cloudflare 비용:** 무료 플랜(하루 요청 10만 건, Durable Objects 포함)으로 충분합니다.

### 문제가 생겼을 때

먼저 아래처럼 상태를 확인합니다(체험 횟수를 쓰지 않습니다). 확장프로그램 ID는 아무 32자(a–p)나 됩니다.

```powershell
curl.exe -H "Origin: chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" "https://<주소>/v1/trial/status?installId=00000000-0000-4000-8000-000000000000"
```

| 결과 | 뜻과 해결 |
|---|---|
| `{"enabled":true,"limit":3,"remaining":3}` | 정상 |
| `{"enabled":false,"limit":0,"remaining":0}` | 서버에 `GEMINI_API_KEY`가 없습니다. 대시보드 **Settings → Variables and Secrets**에서 이름을 정확히, 유형을 **Secret**으로 넣으세요. 유형을 Text로 넣으면 다음 배포 때 지워질 수 있습니다. |
| `"reason":"REGION"` | 요청한 곳이 EEA·영국·스위스라 무료 등급 키로는 체험을 줄 수 없습니다. |

확장프로그램에서 "무료 체험 서버에 연결하지 못했어요"가 나오고 개발자 도구(F12) 콘솔에
`No 'Access-Control-Allow-Origin' header`가 보이면, 서버가 응답을 만들기 전에 Cloudflare가 요청을 끊은
것입니다(요청당 CPU 한도 초과, 배포 중 등). 대시보드의 **Observability(Workers Logs)**에서
`Exceeded CPU`나 오류 내용을 확인하세요.

## 개발과 테스트

```powershell
npm test            # 서버 단위 테스트 (Node 20 이상)
npx wrangler dev    # http://127.0.0.1:8787 에서 실행
```
`wrangler dev`에서 실제 Gemini 대신 가짜 서버를 쓰려면 `--var GEMINI_API_BASE:http://127.0.0.1:8788/v1beta`처럼
주소를 바꿉니다(시청 페이지 길이 확인은 기본으로 꺼져 있습니다). 압축을 푼
확장프로그램의 `utils/trial-config.js`를 `http://127.0.0.1:8787`로 바꾸면 브라우저에서 끝까지 시험할 수 있습니다.

| 파일 | 하는 일 |
|---|---|
| `src/index.js` | Cloudflare 진입점, 한도 카운터(Durable Object)와 매일 정리 알람 |
| `src/handler.js` | 요청 검증, CORS, Gemini 호출과 스트림 전달, 예약·정산 |
| `src/limiter.js` | 설치·IP·하루 예산 한도 계산 (Cloudflare API를 쓰지 않아 Node에서 테스트) |
| `../../utils/prompt.js` | 확장프로그램과 같은 프롬프트를 그대로 가져다 씀 |
