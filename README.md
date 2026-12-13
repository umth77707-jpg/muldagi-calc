# 물타기 계산기

평단가·목표 평단 역산·본전 매도가를 한 번에 계산하는 정적 웹사이트입니다.
같은 사이트에 수익률·손절가, 분할매수 계획, 미국주식(환율 포함) 계산기도 함께 있습니다.
프리랜서 3.3% 실수령·2027 최저임금·퇴직금 계산기(https://umth77707-jpg.github.io/freelancer-33-calc/)와 서로 링크되어 있습니다.
HTML/CSS/바닐라 JS만 사용하고, 서버·DB·외부 라이브러리·외부 요청이 없습니다.

## 파일 구성

| 파일 | 설명 |
|---|---|
| `index.html` | 물타기 계산기 `/` (인라인 CSS·JS, 외부 요청 0개) |
| `profit/index.html` | 주식 수익률·손절가 계산기 `/profit/` |
| `split/index.html` | 분할매수 계획 계산기 `/split/` |
| `us/index.html` | 미국주식 물타기 계산기(환율 포함) `/us/` |
| `tax/index.html` | 해외주식 양도소득세 계산기 `/tax/` |
| `dividend/index.html` | 배당금 계산기 `/dividend/` |
| `404.html` | 없는 주소로 들어왔을 때 보여 줄 페이지 |
| `robots.txt` | 검색엔진 전체 허용 + 사이트맵 위치 |
| `sitemap.xml` | `/`, `/profit/`, `/split/`, `/us/`, `/tax/`, `/dividend/` |
| `og*.jpg` | 페이지별 SNS 공유 미리보기 이미지 (1200×630, 페이지 자체는 불러오지 않음) |
| `googlea357d43407d2019e.html`, `naver57f4904524bda5871978ac0ce6b478d9.html` | Google Search Console·네이버 서치어드바이저 소유확인 파일 (지우지 마세요) |
| `34b275c51cd447b184ed19ad05d8f4f8.txt` | IndexNow 키 파일 (지우지 마세요) |
| `.nojekyll` | GitHub Pages에서 Jekyll 처리를 끄는 빈 파일 |
| `tests/*.test.mjs` | 페이지별 계산 함수 단위 테스트 (`calc`=물타기, `profit`, `split`, `us`, `tax`, `dividend`) |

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
for f in tests/*.test.mjs; do node "$f"; done   # 전체
node tests/calc.test.mjs                        # 하나만
```

Node 18 이상이 필요합니다. 각 테스트의 0번은 해당 페이지 `index.html` 안의 계산 로직(`// ==CALC-START==` ~ `// ==CALC-END==`)과
테스트 파일의 복사본이 같은지 확인합니다. 한쪽만 고치면 실패하니 **두 곳을 함께** 고치세요.

## 배포 (GitHub Pages 무료 호스팅)

- 저장소: https://github.com/umth77707-jpg/muldagi-calc
- 배포 주소: **https://umth77707-jpg.github.io/muldagi-calc/**
- Pages 설정: 저장소 **Settings → Pages → Build and deployment** 에서 Source `Deploy from a branch`, Branch `main`, 폴더 `/ (root)`. `.nojekyll` 파일이 있어 Jekyll 처리를 건너뜁니다.

### 이 저장소는 프로젝트 하위 경로에 배포됩니다

주소에 저장소 이름이 들어가므로(`/muldagi-calc/`), 내부 링크와 메타 태그는 **`/muldagi-calc/...` 기준**으로 적혀 있습니다.

- 페이지 간 링크: 각 페이지 하단 `다른 계산기` (`href="/muldagi-calc/profit/"` 등)
- `canonical`, `og:url`, `og:image`, JSON-LD의 `url`: `https://umth77707-jpg.github.io/muldagi-calc/...`
- `robots.txt`의 `Sitemap:`, `sitemap.xml`의 `<loc>`: 같은 주소 기준

루트 기준(`/profit/`)으로 적으면 `https://umth77707-jpg.github.io/profit/`(404)로 가므로, 페이지를 추가·수정할 때도 `/muldagi-calc/` 접두어를 유지하세요.

CLI로 Pages를 켜려면:

```bash
gh api -X POST repos/umth77707-jpg/muldagi-calc/pages \
  -f 'source[branch]=main' -f 'source[path]=/'
```

### 배포 후 확인

```bash
for u in "" profit/ split/ us/ tax/ dividend/ sitemap.xml robots.txt; do
  printf "%s  %s\n" "$(curl -s -o /dev/null -w '%{http_code}' "https://umth77707-jpg.github.io/muldagi-calc/$u")" "$u"
done
curl -s https://umth77707-jpg.github.io/muldagi-calc/ | grep -o "<title>[^<]*</title>"
```

### 원본(Vercel 미러)과의 관계

원본 개발은 `umth77707-jpg/flet-app` 저장소의 `claude/adoring-brown-aevfyg` 브랜치 `muldagi-calc/` 폴더에서 하고,
그 폴더를 이 저장소로 옮길 때 위 `/muldagi-calc/` 접두어와 주소를 맞춰 줍니다.

```bash
git -C flet-app archive origin/claude/adoring-brown-aevfyg muldagi-calc | tar -x --strip-components=1
grep -rl "muldagi-calc.vercel.app" . | xargs sed -i 's#https://muldagi-calc.vercel.app/#https://umth77707-jpg.github.io/muldagi-calc/#g'
sed -i 's#href="/profit/"#href="/muldagi-calc/profit/"#g; s#href="/split/"#href="/muldagi-calc/split/"#g; s#href="/us/"#href="/muldagi-calc/us/"#g; s#href="/"#href="/muldagi-calc/"#g' index.html profit/index.html split/index.html us/index.html 404.html
```

Vercel(`https://muldagi-calc.vercel.app`)은 같은 내용의 미러로 계속 떠 있습니다. 한쪽 주소만 고치면 canonical이 엇갈리므로,
검색에 노출할 대표 주소는 이 저장소(GitHub Pages)로 두고 canonical을 위 주소로 유지하세요.

## 수정 방법

| 바꾸고 싶은 것 | 위치 |
|---|---|
| 계산식 | `index.html` 의 `// ==CALC-START==` 블록 → `tests/calc.test.mjs` 에도 같은 내용 붙여넣기 → `node tests/calc.test.mjs` |
| 수수료·세율 기본값 | `index.html` 의 `id="bf"`, `id="sf"`, `id="tx"` 입력칸 `value` 와 스크립트의 `DEFAULTS` (두 곳) |
| 다른 계산기 | `profit/`, `split/`, `us/` 의 `index.html` 도 각각 독립 파일입니다. 계산식은 같은 방식으로 `==CALC-START==` 블록과 `tests/<이름>.test.mjs` 를 함께 고치세요 |
| 계산기 목록 링크 | 각 페이지 하단 `다른 계산기` (`class="calc-nav"`) — 페이지를 추가하면 네 파일 모두와 `sitemap.xml` 을 고치세요 |
| 최대 회차 수 | 스크립트의 `MAX_ROWS` |
| 색상 (라이트/다크) | `<style>` 맨 위 `:root` 변수 |
| 제목·설명·FAQ | `<head>` 의 `title`/`meta description`/JSON-LD, 본문 `자주 묻는 질문` 섹션 (JSON-LD와 본문을 함께 수정) |
| 광고 | `<!-- 광고 자리 ... -->` 주석 위치에 애드센스 승인 후 코드 삽입 (현재 광고 코드 없음) |

### 저장 방식

- 입력값은 브라우저 `localStorage`(`muldagi-calc:v1`)에만 저장되고 서버로 전송되지 않습니다.
- **결과 링크 복사**는 입력값을 `#a=...`(base64url JSON) 해시로 만들어 복사합니다. 해시가 있는 링크로 들어오면 그 값으로 복원합니다.

## 면책

이 계산기는 참고용입니다. 세율·수수료는 증권사·시장에 따라 다르며, 투자 판단과 책임은 본인에게 있습니다.

## 검색엔진 등록

- **Google Search Console**: `https://umth77707-jpg.github.io/muldagi-calc/` URL 접두어 속성, HTML 파일(`googlea357d43407d2019e.html`)로 소유확인, `sitemap.xml` 제출
- **Bing Webmaster Tools**: 같은 주소 등록 + `sitemap.xml` 제출
- **네이버 서치어드바이저**: `naver57f4904524bda5871978ac0ce6b478d9.html` 파일 + `naver-site-verification` 메타 태그

## 검색엔진 알림 (IndexNow)

`34b275c51cd447b184ed19ad05d8f4f8.txt` 는 IndexNow 키 파일입니다(네이버·Bing 등에 새 페이지를 알리는 공개 키, 비밀값 아님). 지우지 마세요.
페이지를 크게 고친 뒤 다시 알리려면:

```bash
curl -X POST https://api.indexnow.org/indexnow -H 'Content-Type: application/json' \
  -d '{"host":"umth77707-jpg.github.io","key":"34b275c51cd447b184ed19ad05d8f4f8","keyLocation":"https://umth77707-jpg.github.io/muldagi-calc/34b275c51cd447b184ed19ad05d8f4f8.txt","urlList":["https://umth77707-jpg.github.io/muldagi-calc/","https://umth77707-jpg.github.io/muldagi-calc/profit/","https://umth77707-jpg.github.io/muldagi-calc/split/","https://umth77707-jpg.github.io/muldagi-calc/us/","https://umth77707-jpg.github.io/muldagi-calc/tax/","https://umth77707-jpg.github.io/muldagi-calc/dividend/"]}'
```
