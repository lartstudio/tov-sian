# 토브 홈페이지 (tovarchive.com)

Cloudflare Pages + Pages Functions + D1 + R2 (모두 무료 한도).

## 구조
- `public/` 화면 (정적). 데이터는 `/api/site` 한 번에 받아 그린다
- `functions/api/site.js` 공개 데이터 (30초 캐시)
- `functions/api/admin/[[path]].js` 관리자 API (로그인·저장·삭제·사진 올리기)
- `functions/img/[[path]].js` R2 사진 보내기
- `src/` 표 정의·검사(db.js), 첫 내용(seed.js), 쿠키·응답(http.js)
- 표는 첫 요청 때 자동으로 만들어지고 첫 내용이 들어간다

## Cloudflare 설정 (대시보드)
1. Workers & Pages → Create → Pages → Connect to Git → 이 저장소
2. Build command: 비움 · Build output directory: `public`
3. D1 데이터베이스 `tov-db` 만들기 · R2 버킷 `tov-img` 만들기
4. 프로젝트 Settings → Bindings: D1 → 이름 `DB` / R2 → 이름 `IMG`
5. Settings → Variables and Secrets (Secret으로):
   - `ADMIN_PASSWORD` 관리자 비밀번호
   - `SESSION_SECRET` 32자 이상 아무 글자
6. 다시 배포 → `/admin` 로그인
7. Custom domains → tovarchive.com (호스팅케이알에서 네임서버를 Cloudflare 것으로 변경)

## 로컬 시험
```
npm i
printf 'ADMIN_PASSWORD=test\nSESSION_SECRET=0123456789abcdef0123456789abcdef\n' > .dev.vars
npx wrangler pages dev public --d1 DB --r2 IMG --compatibility-date 2026-11-01
```

## 네이버페이
관리 → 기본정보 → 구매 → "네이버페이 연결됨"을 켜기 전까지 버튼은 안내 문구만 보여준다.
실제 주문형 버튼 스크립트는 가맹 심사 후 `public/object.html`의 구매 버튼에 붙인다.
