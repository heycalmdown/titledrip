# active-title-collector (POC)

macOS에서 현재 포그라운드 앱 제목을 수집하고,
브라우저인 경우 활성 탭 제목/URL까지 수집하는 작은 TypeScript Node 스크립트입니다.

## 수집 데이터

- `app`: 현재 포그라운드 앱 이름
- `windowTitle`: 현재 포그라운드 윈도우 제목
- `tabTitle` / `tabUrl`: 브라우저일 경우 활성 탭 정보
- `ts`: ISO 타임스탬프

출력은 `NDJSON`(한 줄에 한 JSON)으로 저장됩니다.

## 지원 브라우저

- Safari
- Google Chrome
- Arc
- Brave Browser
- Microsoft Edge

## 실행

```bash
cd poc/active-title-collector
npm install
cp .env.example .env
npm run start
```

기본 출력 파일: `./events.ndjson`

## 환경변수

- `POLL_MS` (기본 `2000`)
- `OUTPUT_FILE` (기본 `./events.ndjson`)
- `WEBHOOK_URL` (선택)

## macOS 권한

초기 실행 시 아래 권한을 요청받을 수 있습니다.

- 시스템 설정 → 개인정보 보호 및 보안 → 손쉬운 사용(Accessibility)
- 자동화(Automation): 터미널/Node가 브라우저 제어 허용

권한이 없으면 앱/탭 제목 조회가 비어 있을 수 있습니다.

## 참고

POC 용도라 에러는 최대한 무시하고 계속 수집합니다.
중복 이벤트(동일 app/window/tab)는 저장하지 않습니다.
