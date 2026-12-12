# 물타기 계산기

평단가·목표 평단 역산·본전 매도가를 한 번에 계산하는 정적 웹사이트입니다.
HTML/CSS/바닐라 JS만 사용하고, 서버·DB·외부 라이브러리·외부 요청이 없습니다.

## 파일 구성

| 파일 | 설명 |
|---|---|
| `index.html` | 앱 전체 (인라인 CSS·JS, 외부 요청 0개) |
| `404.html` | 없는 주소로 들어왔을 때 보여 줄 페이지 |
| `robots.txt` | 검색엔진 전체 허용 + 사이트맵 위치 |
| `sitemap.xml` | `/` 한 개 |
| `og.jpg` | SNS 공유 미리보기 이미지 (1200×630, 페이지 자체는 불러오지 않음) |
| `.nojekyll` | GitHub Pages에서 Jekyll 처리를 끄는 빈 파일 |
| `tests/calc.test.mjs` | 계산 함수 단위 테스트 |

## 로컬 실행

빌드 과정이 없습니다. 아래 중 하나를 쓰세요.

```bash
# 1) 그냥 파일 열기
open index.html            # macOS (Windows는 index.html 더블클릭)

# 2) 로컬 서버 (클립보드 복사가 https/localhost에서 가장 잘 동작)
npx serve .                # 또는
python3 -m http.server 8000   # → http://localhost:8000
```

## 테스트

```bash
node tests/calc.test.mjs
```

Node 18 이상이 필요합니다. 0번 테스트는 `index.html` 안의 계산 로직(`// ==CALC-START==` ~ `// ==CALC-END==`)과
테스트 파일의 복사본이 같은지 확인합니다. 한쪽만 고치면 실패하니 **두 곳을 함께** 고치세요.

## 배포 (GitHub Pages 무료 호스팅)

빌드 과정이 없으므로 저장소 `main` 브랜치 루트를 그대로 올리면 됩니다. `.nojekyll` 파일이 있어 Jekyll 처리를 건너뜁니다.

- 저장소: https://github.com/umth77707-jpg/muldagi-calc
- 배포 주소: https://umth77707-jpg.github.io/muldagi-calc/

Pages 설정: 저장소 **Settings → Pages → Build and deployment** 에서 Source `Deploy from a branch`, Branch `main`, 폴더 `/ (root)`.

CLI로 켜려면:

```bash
gh api -X POST repos/umth77707-jpg/muldagi-calc/pages \
  -f 'source[branch]=main' -f 'source[path]=/'
```

### 배포 후 확인

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://umth77707-jpg.github.io/muldagi-calc/
curl -s https://umth77707-jpg.github.io/muldagi-calc/ | grep -o "<title>[^<]*</title>"
```

### 주소가 `https://umth77707-jpg.github.io/muldagi-calc/` 가 아니라면

개인 도메인을 붙이거나 저장소 이름을 바꿨다면, 아래 파일의 주소를 모두 실제 주소로 바꿔 주세요.

- `index.html`: `canonical`, `og:url`, `og:image`, JSON-LD의 `url`
- `404.html`: 홈으로 가는 링크 `href`
- `robots.txt`: `Sitemap:` 줄
- `sitemap.xml`: `<loc>`

```bash
grep -rl "umth77707-jpg.github.io/muldagi-calc" . | xargs sed -i 's#umth77707-jpg.github.io/muldagi-calc#새주소.com#g'
```

배포 후 [Google Search Console](https://search.google.com/search-console)과 [네이버 서치어드바이저](https://searchadvisor.naver.com)에 사이트를 등록하고 `sitemap.xml` 을 제출하면 색인이 빨라집니다.

## 수정 방법

| 바꾸고 싶은 것 | 위치 |
|---|---|
| 계산식 | `index.html` 의 `// ==CALC-START==` 블록 → `tests/calc.test.mjs` 에도 같은 내용 붙여넣기 → `node tests/calc.test.mjs` |
| 수수료·세율 기본값 | `index.html` 의 `id="bf"`, `id="sf"`, `id="tx"` 입력칸 `value` 와 스크립트의 `DEFAULTS` (두 곳) |
| 최대 회차 수 | 스크립트의 `MAX_ROWS` |
| 색상 (라이트/다크) | `<style>` 맨 위 `:root` 변수 |
| 제목·설명·FAQ | `<head>` 의 `title`/`meta description`/JSON-LD, 본문 `자주 묻는 질문` 섹션 (JSON-LD와 본문을 함께 수정) |
| 광고 | `<!-- 광고 자리 ... -->` 주석 위치에 애드센스 승인 후 코드 삽입 (현재 광고 코드 없음) |

### 저장 방식

- 입력값은 브라우저 `localStorage`(`muldagi-calc:v1`)에만 저장되고 서버로 전송되지 않습니다.
- **결과 링크 복사**는 입력값을 `#a=...`(base64url JSON) 해시로 만들어 복사합니다. 해시가 있는 링크로 들어오면 그 값으로 복원합니다.

## 면책

이 계산기는 참고용입니다. 세율·수수료는 증권사·시장에 따라 다르며, 투자 판단과 책임은 본인에게 있습니다.

## 검색엔진 알림 (IndexNow)

`34b275c51cd447b184ed19ad05d8f4f8.txt` 는 IndexNow 키 파일입니다(네이버·Bing 등에 새 페이지를 알리는 공개 키, 비밀값 아님). 지우지 마세요.
페이지를 크게 고친 뒤 다시 알리려면:

```bash
curl -X POST https://api.indexnow.org/indexnow -H 'Content-Type: application/json' \
  -d '{"host":"umth77707-jpg.github.io","key":"34b275c51cd447b184ed19ad05d8f4f8","keyLocation":"https://umth77707-jpg.github.io/muldagi-calc/34b275c51cd447b184ed19ad05d8f4f8.txt","urlList":["https://umth77707-jpg.github.io/muldagi-calc/"]}'
```
