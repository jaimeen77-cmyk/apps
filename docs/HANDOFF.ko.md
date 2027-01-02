# 작업 인계 노트 (Cluster Redline · 앞차 도우미)

다른 세션이 이 문서만 읽고 이어서 작업할 수 있게 정리했습니다. 기준은 2026-12-02이고, main은 **Cluster Redline 1.4.52, 앞차 도우미(redline-lead) 0.12.1**입니다(PR #174까지 병합).
변경 이력은 `CHANGELOG.md`, 사용자 설명서는 `docs/CLUSTER-REDLINE.ko.md`, PDC 레이더 계획은 `docs/PDC-RADAR-PLAN.md`에 있습니다.

## 1. 작업 규칙 (사용자와 정한 것)

### 사용자와 대화할 때

- **답은 한국어로** 합니다. 커밋 메시지, 코드 주석, CHANGELOG, 영어 설명서는 영어로 씁니다.
- 새 기능은 **"시안 먼저"** 보여 줍니다. 그림은 앱 코드로 그린 PNG를 SendUserFile로 보냅니다. 사용자가 "ㄱ"이나 "만들어줘"라고 해야 만듭니다.
- 차가 무엇을 보내는지 모르는 기능은 **값 확인 버전**을 먼저 만듭니다. 받은 값을 그대로 QR 로그 화면이나 probe.txt에 보여 주고, 사용자의 차 사진이나 로그를 받은 뒤에 실제 기능을 만듭니다.
  - 날씨, PDC, ACC 바이트, 공 플레이어가 모두 이 순서로 진행됐습니다.
- 사용자는 기록이 쌓이길 원합니다("너는 기록을 모아야지"). 차에서 받은 값과 로그에서 알아낸 것은 문서와 테스트 자료로 남깁니다.
  - 예: `tests/cluster_redline/fixtures/road-scenes`, 이 문서.

### 브랜치와 배포

- **브랜치**: 세션이 정해 준 개발 브랜치에 커밋하고 푸시합니다. 지금까지 `claude/hud-animation-move-size-bug-xds3lo`와 `ccr-6d4b7b1c-u4rdw4`를 썼습니다. 세션 지시와 이 문서가 다르면 세션 지시를 따릅니다.
  - force push는 하지 않습니다.
  - main에 새 커밋이 있으면 병합(merge)합니다.
- **main 병합은 사용자가 "병합"(또는 "배포")이라고 말할 때만** 합니다. 사용자가 부른 에이전트잼(`verifier`)의 검증이 통과이고 확인 못 한 것이 없으면, 다시 묻지 않고 병합한 뒤 배포했다고 알립니다. "둘 다 해줘"나 "만들어줘"는 배포가 아닙니다. 말하지 않았는데 병합하면 자동 분류기가 거부합니다.
- 작업이나 배포 전에 사용자에게 먼저 묻습니다("항상 작업하기전에 배포하기전에 물어봐").
- 시안만 만든 상태에서 끝낼 때는 커밋하지 않습니다. stop 훅이 커밋을 요구하면 `git diff > <스크래치>/x.patch`로 남기고 작업 트리를 되돌립니다.
- **PR과 병합 방법** (`gh pr`는 GraphQL이라 안 되고 REST만 됩니다):
  ```sh
  n=$(gh api repos/jaimeen77-cmyk/apps/pulls -f title="…" -f head=<브랜치> -f base=main -F body=@pr.md --jq .number)
  gh api -X PUT repos/jaimeen77-cmyk/apps/pulls/$n/merge -f merge_method=merge --jq .merged
  ```
  - "Base branch was modified"(405)가 나오면 몇 초 뒤 다시 시도합니다.
  - PR 본문은 `## Summary` / `## Tests` 순서로 쓰고, 끝에 아래 두 줄을 넣습니다.
    - `🤖 Generated with [Claude Code](https://claude.com/claude-code)`
    - 세션 링크
- **커밋 메시지 끝** (세션 지시에 따라 바뀔 수 있음):
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_…
  ```
  모델 ID는 커밋이나 PR에 쓰지 않습니다.
- 저장소는 **공개**입니다. API 키를 넣지 않고, 사용자 이메일은 쓰지 않습니다.

### 앱 버전 올리기 (앱이 바뀔 때마다)

```sh
for f in README.md README.ko.md apps/cluster_redline/README.md apps/cluster_redline/README.ko.md docs/CLUSTER-REDLINE.md docs/CLUSTER-REDLINE.ko.md docs/INSTALL.md docs/INSTALL.ko.md; do sed -i '0,/1\.4\.52/s//1.4.53/' $f; done
sed -i 's/\*\*v1\.4\.52\*\*/**v1.4.53**/' docs/CLUSTER-REDLINE.ko.md docs/CLUSTER-REDLINE.md
sed -i 's/"version": "1.4.52"/"version": "1.4.53"/' apps/cluster_redline/app.json store/apps/cluster_redline_en/app.json
```

그다음 `CHANGELOG.md` 맨 위에 `## Cluster Redline 1.4.53 (…)` 항목을 영어로 씁니다. 사용자의 말과 차에서 확인된 값을 근거로 적습니다.

### 도우미 버전 올리기 (redline-lead가 바뀔 때)

다음을 모두 바꿉니다. 하나라도 빠뜨리면 `tests/store.test.js`가 실패합니다.

- `native/redline-lead/redline-lead.js`의 `VERSION`
- `native/redline-lead/component.json`의 `version`. 새 파일이 생기면 `files`에도 추가합니다.
- `mgu-repo.json`
  - redline-lead 항목의 `version`
  - Cluster Redline 두 항목(한국어 / 영어)의 `requires["redline-lead"]`. 이게 같이 올라가야 Store가 앱 업데이트 때 도우미도 함께 받습니다(1.4.35에서 고침).
- `docs/INSTALL*.md` 34번 줄
- `tests/cluster_redline/park-distance.test.js`의 `lead.VERSION` / `comp.version` 확인
- `native/redline-lead/README.md`의 버전별 설명
- 설명서 두 개(`docs/CLUSTER-REDLINE*.md`) 1장의 "(`redline-lead`) 0.x"
- 도우미만 바뀌어도 앱 버전을 하나 올려야 사용자가 Store에서 함께 받습니다.

### app.json의 `signals`를 바꿀 때 (SDK 없음)

- Store 템플릿 `store/runtime/cluster_redline[.en].tgz.part-*`의 `ui_sha256`이 달라져서 Store 빌드가 거부됩니다.
- **새 인터페이스를 추가한 것뿐이면** `python3 tools/store-template-signals.py cluster_redline`을 실행합니다. 템플릿의 manifest.json에 proxy만 추가하고 기록을 갱신합니다.
- 다른 것(화면, 설정, 기존 인터페이스)이 바뀌면 이 도구는 거부합니다. 그때는 SDK 빌드(`tools/prepare-store.py`)가 필요한데, 이 환경에는 SDK가 없습니다. 사용자에게 먼저 묻습니다("왜 sdk없이 했어"라고 물은 적이 있습니다).
- 여러 번 추가할 때는 `git checkout <이전 커밋> -- store/runtime/`으로 템플릿을 되돌린 뒤 한 번에 다시 실행해도 됩니다.
- HUD 기능 설정(hudWeather 등)은 app.json이 아니라 `display-config.js` 기본값에 있어서 템플릿과 상관없습니다.

## 2. 빌드와 테스트

`tools/dev-test.sh`를 쓰면 SDK 없이 미리보기를 빌드하고 테스트를 돌립니다.

- `appsKOR_fork`가 옆 폴더에 있어야 합니다(`../appsKOR_fork`). 클라우드 세션이면 `add_repo jaimeen77-cmyk/appsKOR_fork`로 붙여서 `/home/user/appsKOR_fork`에 둡니다.

```sh
tools/dev-test.sh /tmp/redline-dev          # 전부(현재 229개 + store.test.js, 약 3~4분)
tools/dev-test.sh /tmp/redline-dev gong      # 일부만
JOBS=4 tools/dev-test.sh /tmp/redline-dev    # 네 개씩 동시에(약 1분 반). 실패한 것은 혼자 한 번 더 돌립니다
tools/verify-app.sh <바꾸기 전 커밋>          # 바꾸기 전과 비교: 테스트, 화면 약 160장, 프레임 비용, 버전 (verifier 에이전트가 씀)
```

이 스크립트가 하는 일:

1. fork를 복사합니다.
2. Korean 단어를 합칩니다. `install-overlay.py`가 새 fork의 설치기 anchor 때문에 실패하면 단어만 직접 합칩니다.
3. `tools/upstream-integration.py`의 `settings_runtime_source` / `build_source`로 kit의 `mgu.js`와 `build.py`를 고칩니다. 차의 설치기가 하는 것과 같습니다.
4. `apps/cluster_redline`을 넣고 `kit/tools/build.py --preview-only --language ko`로 빌드합니다.
5. 테스트를 돌립니다. 인자 규칙:
   - `profile-settings`, `target-migration`: fork 루트
   - `handoff`: 인자 없음
   - 나머지: `dist/cluster_redline`

**참고**

- 저장소 최상위 `tests/*.test.js` 중 metadata, renderer-dependencies, seats-screen은 원래부터 실패합니다(다른 인자 필요). 회귀가 아닙니다.
- 새 모듈을 `worker.js`에서 `require`하면 `tests/cluster_redline/worker.test.js`와 `worker-navigation.test.js`의 의존성 허용 목록에 추가합니다(`'./gong','./sound-alerts',` 등).
- 화면 문구를 추가하면 `apps/cluster_redline/strings.js`에 한국어를 넣습니다. `korean-ui` 테스트가 번역 안 된 영어를 잡습니다. 파일 이름 같은 영어는 테스트의 허용 목록에 추가합니다.
- 전체를 돌릴 때 부하로 테스트 하나가 가끔 실패할 수 있습니다(1.4.52 때 `redline-1-2-39`). 그 테스트만 다시 돌리고 전체를 한 번 더 돌려 확인합니다.
- 설명서 그림은 `screenshots/cluster_redline/manual/`(t0-*, hud-*-{ko,en}.jpg, 1600×520)입니다. 화면을 바꾸면 한국어 빌드와 영어 빌드(`build.py --preview-only --language en`) 둘 다로 다시 그려 jpg로 바꿉니다.
- 화면 스크린샷 그리기: 빌드된 `dist/cluster_redline/source/javascript`에서 `SettingsPage`와 `kit/canvas`의 `Canvas(1600,520)`를 쓰고 `page.draw(cv,'',liveState)` 뒤 `cv.png()`. 색은 `'#rrggbb'` 문자열로 씁니다(`rgb()`는 안 됨).

## 3. 구조 요약

### 앱 (`apps/cluster_redline`, Node 8, 헤드유닛)

- **`worker.js`**: 백그라운드 루프. 차 신호 구독(`signals.watch`), 앞차 도우미 소켓(`shareHelper`), HUD와 계기판 오버레이, QR 로그 상태(`status()`).
  - 루프 순서가 중요합니다. aux 값을 다시 만든 뒤 `controller.tick`이 오고, 그 뒤가 도우미 블록입니다.
  - 그림에 쓸 값은 `controller.tick` 전에 넣습니다(1.4.25 나침반 `--` 버그).
- **`settings-ui.js`**: 설정 화면.
  - 탭별 목록은 `GROUPS`, 하위 메뉴(HUD 표시등)는 `SUBMENUS.hudLamps`, 차량 설정은 `settings-car.js`.
  - 화면은 `this.open`으로 고르고 `draw…` 함수가 그립니다. 뒤로가기는 `back()`.
  - schema에 없는 설정 키는 `config()`의 키 목록에 넣어야 읽힙니다.
  - HUD 기능 키는 `LIGHT_KEYS` 정규식.
- **`policy.js`**: 설정 기본값(`DEFAULTS`)과 정리(`settings()` 안 normalize).
- **`display-config.js`**: HUD와 계기판 표시 설정 기본값, 각 HUD 요소의 위치(`lightRect`, `weatherRect` …), 위치/크기 편집 부품(`*_PARTS`), `STRETCH` 목록.
- **`data-demand.js`**: 지금 화면에 필요한 차 신호를 고릅니다(구독 결정). 새 기능이 차 값(예: 외기)을 쓰면 여기에 넣습니다. worker에서 나중에 넣으면 구독되지 않습니다(1.4.33 버그).
- **`strings.js`**: 한국어.
- **렌더러**: `cluster-render` 0.4.2부터 앱 하나가 레이어 64개(전에는 8개)를 씁니다. mgu-repo.json이 0.4.2를 요구합니다. 숨긴 레이어는 그리지 않고, 픽셀 메모리 16 MB를 같이 씁니다. 오버레이는 `hide()`에서 `close()`로 레이어를 반납합니다.
- **성능**: `policy.settings()`는 이미 정리된 결과(`RESULTS` WeakSet)를 다시 정리하지 않습니다. 워커 루프 한 번은 약 0.3 ms입니다(1.4.44).
- 오버레이 패턴: `light-overlay.js`와 `weather-overlay.js`는 그림 모듈(`*-draw.js`의 `drawSized`/`key`/`SAMPLE`)을 레이어로 띄웁니다.

**최근 기능 모듈**

| 기능 | 파일 |
|---|---|
| 날씨 네모 | `weather-hud.js`, `weather-draw.js`, `weather-overlay.js` |
| 날씨 원래 값 | `weather-recognition.js` |
| 주차 거리 값 | `park-distance.js` |
| 공 플레이어 | `gong.js` |
| 휴대폰 GIF 올리기 | 도우미 `gifs.js`(받기·목록·삭제·휴대폰 페이지), `share.js`(`/gif` 경로, 로그/내 GIF 탭), 앱 `my-picture-source.js`(`phone:<이름>`), 설정 `drawMyPicQr` |
| 인사·경고 소리 | `sound-alerts.js`(`EVENTS`), 소리 번호 기본값 `policy.js` `SOUND_IDS` |
| 주차 레이더 | `pdc-radar.js`(켜짐/꺼짐 규칙), `pdc-draw.js`, `pdc-overlay.js` |
| 깜빡이 | `turn-signal.js`(도우미 → 레버 → 필드 순서) |
| 나침반 | `compass-heading.js` |
| 신호등 | `traffic-light.js`, `light-draw.js` |
| 차선·옆 차선 | `lane-lines.js` |
| 끼어들기·보행자 | `road-alerts.js` |
| 경고 기록 | `road-log.js` |
| 운전자 인사 | `driver-greeting.js` |

### 앞차 도우미 (`native/redline-lead`, 루트, systemd)

- `redline-someip`(직접 만든 vsomeip 구독기, 읽기만)를 띄우고 소켓 `/run/redline-lead/lead.sock`으로 앱과 JSON을 주고받습니다.
  - 앱의 명령: `{t:'cmd', share, position, acc, probe}`
  - 명령은 매초 다시 보내고, 5초 동안 오지 않으면 멈춥니다.
- **spec 형식**: `0xSID:instance:major:eventgroup:0xEVENT[,…][:f]`. `:f`는 필드라는 뜻입니다. 줄 형식은 `ev 0xSID 0xEVT HEX`, `av 0xSID inst 0|1`, `ok`.
- **이벤트 그룹은 차의 설명 파일의 `"groups"`에서 읽습니다**(`{"event":{"id":32772,"groups":[2]}}`). id에서 짐작하면 틀립니다(0.11.2 수정).
- `redline-lead.js`: `PDC_SPECS`(주차 거리), `TURN_SPECS`(라이트 모듈 `Indicators`, 깜빡이·비상등)를 구독해 앱에 넘깁니다. probe.txt 맨 위에 도우미 구독 요약(제공 여부, 받은 수, 마지막 값이 몇 초 전인지)을 적습니다(`mainText()`, 0.12.1).
- `probe.js`: 날씨, PDC 값 확인. `explore.js`: 차의 전체 인터페이스 목록(`/etc/oap/someip/someip-interfaces.json`, 2810개)에서 주차 관련 서비스를 찾아 구독합니다.
  - 결과는 QR 페이지의 **probe.txt**에 나옵니다. QR 로그 수집이나 경고 기록이 켜져 있을 때, 또는 HUD 날씨가 켜져 있을 때 동작합니다.
- `services.js`: services.txt(앱용 인터페이스 목록). `share.js`: QR 페이지(포트 18889).
- 차의 앱 권한(uid)으로는 막히고 루트로만 받아지는 것이 많습니다. 앞차, 차선, 위치, ACC, 날씨, PDC가 그렇습니다.

## 4. 차에서 확인된 사실 (사용자 차 기준, 2026-11~12)

- **순정 내비 길안내** (2026-12-21, 1.6.39로 확인): 순정 내비로 안내할 때 `Guidance.conclusiveDart`에는 회전 대신 빈 `pointOfInterest`(남은 거리 0 m)가 오고, `guidingProvider`는 `NONE`입니다.
  - 회전은 길안내 이벤트 목록(`GuidanceEventList.queryContent`의 첫 항목)에 옵니다. 1.6.39부터 순정 내비일 때도 이 목록을 읽어 HUD Redline이 그립니다. 사용자 차에서 동작을 확인했습니다.

- **ACC 표시** (FASuS 0xb50e, 0x8002 그룹 2, 바이트 3·4·5)
  - 사용자 차: 꺼짐 `00 00 00`, 켜짐 `13 00 20`
  - 다른 분 차: 꺼짐 `00 40 00`, 켜짐 `13 40 80`
  - **첫째와 셋째 바이트로만 판단합니다**(1.4.34). 앱도 직접 다시 판단합니다.
- **날씨 인식** (`environmentalconditions.Weather` 0xd028, `RecognitionWeather` 0x8001 그룹 1): 앱에는 안 오고 루트로만 옵니다. 3바이트: 시야, 날씨, 강도.
  - 시야: 0 SIGHT_0, 1 1–50 m, 2 50–100 m, 3 100–150 m, 4 150–300 m, 5 300 m+, 255 모름
  - 날씨: 0 비, 1 눈, 2 안개, 3 눈부심, 4 맑음, 255 모름
  - 확인된 값은 `ff 04 00`(맑음)뿐입니다. 강도는 숫자로만 쓰고 약함/보통/강함으로 나누지 않기로 했습니다(2026-12-02).
- **PDC**: `docs/PDC-RADAR-PLAN.md`에 자세히 있습니다.
  - 앞·뒤: ParkDistanceInformation 0x3532의 8구간. 옆: FASuS `statusDistanceSideProtectionLeft/Right`의 6구간.
  - 단위는 cm, 253은 감지 없음, 254는 측정 안 함.
- **공 플레이어** (`gp.gongplayer.IGPCommand` 0xb028): **앱 권한으로 됩니다.** 소리가 나는 것도 확인했습니다(1.4.39).
  - 차마다 안 들리는 소리 번호가 있습니다. 그래서 1.4.52부터 경고 소리도 설정 화면에서 `<` `>`로 번호를 바꿉니다(누르면 바로 저장).
  - `getAllSampleSets` 결과: `{"listSampleNames":[{"sample":"SET1","sampleName":"SampleSET1"}]}`
  - `requestGong` schema: `{location UInt8, identifier UInt8, handle UInt8, duration Enum {SINGLE 0, INTERMITTENT 1}, type Enum {…약 55개: ASILAGONG 0, CWA 1, ETC_SUCCESS 3, ETC_FAILURE 4, ETC_STOP 5, DIW 10, POC 12, REV 13, SAMPLE_GONG 16, FBS 22, SIO 24, SIC 25, GEN 27, GEP 28, OBS 31, SAMPLE_PDC 33, DEA 34, ACT 35, HAD_* 36–42, PAF_* 43–46, ATR 47, REC 48, IWS 49, SCL 50, LCO 52, PB1 53, PB2 54, FBS_M 55 …}, distance…}`
  - **Enum은 이름(문자열)으로 보내야 합니다**. 숫자로 보내면 "duration: Not a string" 오류가 납니다.
- **날씨 인식은 비를 알려 주지 않음 (사용자 차, 2026-12-05)**: 비를 맞고 주행해도 루트 값이 계속 `ff 04 00`(맑음)이었습니다. 그래서 HUD 비 표시는 와이퍼로 판단하기로 했습니다. 1.5.41에 **와이퍼 값 확인**(도우미 0.13.14 explore `WIPER`, probe.txt의 'wiper / rain changes in order')을 넣었습니다. 사용자가 비 오는 날 받아 줄 probe.txt로 어떤 값이 와이퍼 작동인지 정한 뒤 `weather-hud.js`에 비 판단을 추가합니다.
- **와이퍼 (사용자 차, 2026-12-05, probe.txt)**: `de.bmw.body.Wiper` 0x5531 v1 인스턴스 1, 루트로만 받습니다. `wiper` 0x8001(그룹 1)은 쉴 때 `0e`이고 한 번 닦을 때마다 약 1.2초 `0d`가 됩니다(자동 모드, 약한 비에서 8~12초 간격). `rainSensorWiperSpeed` 0x8003(그룹 3)은 닦는 동안 셋째 바이트가 `04`이고 첫 바이트는 빗물 센서 값으로 보입니다. `wiperSteeringColumn` 0x8002는 끝 바이트가 계속 바뀌는 카운터이고 앞 두 바이트는 `01 01`에서 바뀌지 않았습니다(레버를 돌렸는지는 확인하지 못함). 1.5.42(도우미 0.13.15)부터 이 값으로 HUD 비를 판단합니다(`weather-hud.js`: 1분 안에 5초 이상 간격으로 3번 닦으면 비, 2분 동안 안 닦으면 끝).
- **연비 값 (사용자 차, 2026-12-05, economy.log)**: 앱 권한으로는 아무것도 안 옵니다. 루트로는:
  - ResetLogic `currentConsumption`·`averageConsumption`·`statusCoastingIgr`: 시동 때 0으로 한 번만 오고 그 뒤로 오지 않습니다. 쓸 수 없습니다.
  - Efficiencytainment `statusPowerRelativRecuperation`: 엑셀을 떼면 `0a`, 밟으면 `00`. 게이지 오른쪽 충전 칸에 씁니다.
  - Efficiencytainment2 `statusPowerRelativHybrid`: `0f0f`(비어 있음, PHEV가 아닌 차).
  - AcceleratorPedal: 8바이트 `CRC, alive, [값 12비트 + qualifier 4비트] LE, …`. 셋째·넷째 바이트를 LE로 읽어 아래 12비트가 페달 값입니다(쉴 때 0, 가장 크게 밟은 값 0x75f). 단위는 0.025%로 보입니다(약 47%).
  - ResetLogic `bcDataAll`(트립 컴퓨터 목록): 1.5.42에서 확인, 한 번만 오고 리셋 6칸(174바이트) 전부 0. **ResetLogic은 이 차에서 쓸 수 없습니다.**
  - 1.5.43(도우미 0.13.16): ConsumptionHistory2, Range(0x9500), VehicleInformation `Range`·`DataPowerTrain2`, KombiIF `statusRangeTankStatus`, Powertrain `InformationVehicleDrive`를 루트로 읽어 economy.log에 남깁니다. 여기서도 km/L이 없으면 게이지를 엑셀 개도 막대 + 회생 칸으로 바꾸는 시안을 보여 주기로 했습니다.
  - 1.5.43 결과 (economy.log): ConsumptionHistory2도 모두 0, Range(0x9500)는 제공 안 됨, VehicleInformation `Range`는 누적 주행거리(40,793 km), KombiIF `statusRangeTankStatus`는 연료 52 L·주행 가능 542 km(1 L 단위), `DataPowerTrain2`는 **변속 기어**(P·R·N·1~9단). **km/L은 이 차에서 받을 수 없습니다.**
  - 그래서 1.5.44에서 **엑셀 게이지** 레이아웃(`rl-eco`, HUD 전용)을 만들었습니다. 엑셀 개도 막대 + 회생 충전 칸, 기어는 별도 요소(숨김 가능). 글자는 볼드(사용자 요청).
  - 사용자가 BMW 연비 게이지처럼 **실시간 연비 막대 + Ø 평균연비 + 오른쪽 실시간 km/L 숫자(엑셀 off 99)** 그림을 보냈습니다(2026-12-05). 1.5.45(도우미 0.13.17) 값 확인: KombiIF `statusBordcomputerAverage`(트립 평균)와 CDS2 `statusInjectionVolume`(분사량 카운터, Live Data처럼 l/h로 환산)을 앱과 루트로 읽어 economy.log에 남깁니다. 도우미는 필드마다 그 필드를 설명한 첫 oap 폴더의 번호를 씁니다. 값이 오면 그림대로 연비 게이지를 만듭니다. 평균이 안 오면 연료량(1 L)과 누적 주행거리로 계산하는 방법이 있습니다.
  - 1.5.45 결과 (economy.log, 2026-12-05): CDS2 `statusInjectionVolume`은 루트로만 1초에 한 번 옵니다. 3바이트 `[카운터 UInt16 BE][오일 온도+48]`, 카운터는 65536에서 0으로 돌아갑니다(공회전 약 320/초, 엑셀 35% 약 2,400/초). Live Data처럼 1카운트 = 1µL(l/h = 초당 카운트 × 0.0036)로 봅니다. KombiIF `statusBordcomputerAverage`는 앱과 루트 둘 다 옵니다: 10바이트 `속도1, 연비1, 속도2, 연비2(UInt16 BE), 속도 단위, 연비 단위(4 = km/L)`, 연비1 35 = **3.5 km/L**(사용자 계기판과 같음).
  - 1.5.46: **연비 게이지**(`rl-fuel`, HUD 전용). 막대 = 실시간 km/L(0~60), 평균은 흰 선 + Ø 숫자(사용자 사진대로 막대 위), 큰 숫자 = 실시간 km/L(연료 차단 99.9, 정차 --). 엑셀·연비 게이지 모두 부가정보(최대 4개)를 눈금 아래 왼쪽에 보여 줍니다(사용자: 부가정보를 골라도 안 나옴). 카운터 단위(µL)는 실제 주행으로 아직 검증하지 않았습니다. 평균과 비교해 다르면 보정합니다.
  - 1.5.47: QR 로그 수집의 값 확인(연비·와이퍼) 버튼과 화면을 뺐습니다(사용자: 이제 필요 없음). `economy-check.js`는 설치 때 인터페이스 추가(`economy-config.js`)에만 쓰입니다.
  - 1.5.47: 차에서 평균 흰 선은 나왔지만 막대 위 Ø 숫자가 HUD 위로 잘렸습니다(레이아웃 범위가 막대만 잡음). Ø 자리를 `reserve`에 넣고 기본 크기 104 → 86으로 줄였습니다.
  - 1.5.48: 시동 꺼짐·오토 스톱(rpm 없음)일 때 연비 게이지는 막대 가득 + 99.9(사용자 요청, 차의 게이지와 같음). 타이어 트립 HUD: 타이어 글씨 크게, 부가정보 125%, 차 모양 기본 크기를 예전 130%로(`HUD_BASE.tyres.size.RlCar=130`).
  - 1.5.49: 타이어 트립 HUD 가운데 기어·모드를 타이어 온도만큼 크게(`HUD_BASE.tyres.size` RlGear 150, RlMode 130).
- **차의 Node는 8입니다 (앱과 도우미 모두)**: 1.5.50(도우미 0.13.18)의 정규식 `\p{L}`을 Node 8이 읽지 못해 도우미가 시작하지 못했고 QR 페이지가 'null'로 나왔습니다. 1.5.51(0.13.19)에서 고쳤고 `tests/cluster_redline/node8-syntax.test.js`가 `\p{}`, 뒤쪽 검사(lookbehind), 이름 있는 그룹, `?.`, `??`, 바인딩 없는 catch, `flat`, `Object.fromEntries` 등을 막습니다.
- **음악 정보 (사용자 요청, 2026-12-05)**: HUD에 곡 정보를 띄우고 싶다고 함. 1.5.50(도우미 0.13.18) 값 확인: QR 로그 수집이 켜진 동안 도우미가 루트로 HmiMediaState `playerMetadata`·`trackProgress`, MediaPlayer `currentItemMetadata`, TunerFmAmDab `currentStationFmDab`를 읽고 probe.txt의 '## music changes in order'에 바뀐 순서대로 바이트와 글자(UTF-8/UTF-16)를 남깁니다. 블루투스·라디오·USB로 몇 곡 바꿔 본 probe.txt를 받아 어떤 필드에 제목·아티스트가 오는지 정한 뒤 시안을 보여 줍니다.
  - 1.5.51 probe.txt(Android·USB 음악 재생): HmiMediaState는 차에 설명이 없어 구독 못 함, MediaPlayer 인스턴스 1(온라인)은 `00000000`, 라디오는 빈 BOM 문자열(99.7 MHz). MediaPlayer는 음원마다 인스턴스가 따로 있음(2·3 USB, 4·5 블루투스, 7 음악 모음, 10 CarPlay, 33·34 USB, 40 OAP, 41 Android Auto). redline-someip의 `ev` 줄에는 인스턴스가 없어서 1.5.52(0.13.20)는 인스턴스마다 redline-someip를 하나씩 더 띄우고 `currentItemMetadata@4`처럼 기록합니다(`playerState`도 함께).
  - 1.5.52 probe.txt: Android Auto는 41번, USB는 2번으로 곡마다 옴. 항목 형식은 `[u32 길이]` 다음 `[u8 키][u32 길이][u32 형식][값]`이고, 형식 2는 문자열(`[u32 길이]` + BOM 붙은 UTF-16 BE). 키 3은 제목, 5는 가수, 7은 앨범, 0x11은 표지 파일(Android Auto `/var/cache/projectedmodes/aapd-cover-art-<n>.png`, USB `/mnt/share/ent/covers/...`). `playerState` 01은 재생 중. 1.5.53(0.13.21)은 probe.txt에 곡 정보를 풀어 쓰고 표지 파일의 형식과 크기를 남깁니다(probe.js `itemOf`, `coverOf`). 다음 단계: 사용자가 시안을 고르면 표시 구현(표지는 도우미가 읽어 앱에 작은 그림으로 넘기는 방식을 검토).
- 1.5.53(도우미 0.13.22): 음악 레이아웃 `rl-music`(HUD 전용, 표지·제목·가수·음원·기어)과 음악 한 줄(`hudMusic`, music-overlay.js, HUD 기능)을 추가했습니다. 도우미 probe.js `songOf`는 재생 상태 01인 음원을 먼저 고르고, `Cover`는 PNG 표지를 96×96으로 줄여(png.js) 앱이 `cmd.coverSeq`로 가진 번호를 말할 때까지 보냅니다. USB 표지(확장자 없음)는 아직 형식을 모릅니다. 다음 probe.txt의 '## cover pictures'에서 형식을 확인하고, JPEG면 디코더를 추가합니다.
  - 사용자 요청: 곡의 처음부터 끝까지 진행 선(재생 위치). **음악 레이아웃에만** 넣습니다(한 줄 표시에는 넣지 않음). 0.13.22가 값 확인용으로 MediaPlayer `currentItemTime`을 구독합니다. probe.txt에서 형식(현재 위치·곡 길이)을 확인한 뒤 만듭니다.
- 1.5.59(사용자 요청): 영문판도 한글판과 같게 함. 계기판 표시 설정 숨김(숨김 설정 → 계기판 설정 메뉴), 새로 설치하면 계기판 순정, 애니메이션 레이아웃은 숨김 설정에서 켤 때만, 숨김 설정 탭과 운전 중 조작 막기(기본 켜짐), 모든 설정 기본값도 같음. 언어별로 남은 것은 시계 시간대 기본값(한국어 UTC+9), 워터마크, 글자뿐입니다. 영문판 이름은 **HUD Redline**(전 HUD RED LINE PRO).
- 1.5.55(도우미 0.13.23, probe-2): USB 표지는 JPEG 300×300(베이스라인)이라 `jpeg.js`(베이스라인만, 프로그레시브는 오류)를 추가했습니다. `currentItemTime`은 `[u32 위치 ms][u32 곡 길이 ms]`(USB "bad guy" 43.5초/3:14)입니다. probe.js `timeOf`가 읽고, 앱은 재생 중이면 받은 뒤 지난 시간만큼 위치를 앞으로 옮깁니다(music-draw.js `timeNow`). 진행 선은 **음악 레이아웃에만** 나오고, 길이가 0인 음원에는 나오지 않습니다. Android Auto가 길이를 보내는지는 아직 모릅니다(probe-2에서는 멈춘 뒤라 0). 길이가 0이면 선이 나오지 않습니다.
  - 1.5.56에서 진행선을 표지 아래로 내리자 차에서 사라졌습니다(1.5.57에서 고침). HUD는 레이아웃마다 그릴 칸을 곡 없이 한 번 재고(redline-hud.js `bounds`), 그 칸 밖은 그리지 않습니다. 곡이 있을 때만 그리는 것은 `cv.reserve`로 늘 칸에 넣어야 합니다. `drawSized`로 만든 그림은 칸으로 자르지 않으므로, 확인은 `hud-compose`의 `draw`로 합니다(music-layout.test.js).
  - 사용자 요청: probe 로그에 음악 관련 줄을 더 이상 쌓지 않음. probe.js `MUSIC_LOG = false`가 구독·이벤트·변경 순서·표지·곡·redline-someip 줄·설명에서 음악(0xb042, 0xb034, HmiMediaState)을 뺍니다. 값은 계속 읽어 HUD에 씁니다. 다시 값을 봐야 하면 `MUSIC_LOG`를 true로 바꿉니다.
- 1.5.53: 클래식 시계 바늘을 굵고 진하게 바꿈(사용자 요청). QR 로그 화면의 날씨 인식·주차 센서 줄 삭제(사용자 요청).
- **와이퍼 비 표시는 차에서 잘 됨** (사용자, 2026-12-05, 1.5.42).
- **신호등 화살표**: 카메라의 arrow가 1이면 좌회전 화살표입니다(1.4.23).
- **나침반**: 도우미의 위치(Positioning 0xfb0c 인스턴스 128)로 방향을 계산합니다. 차에서 잘 됩니다.
- **깜빡이**: `de.bmw.body.Light` StatusFunctionsIndicators. 이 값이 오지 않는 차(ID6.5)는 도우미의 `Indicators`(1.4.50, 비상등 포함), 그다음 레버 값(1.4.48~49)으로 판단합니다. 설정의 깜빡이 신호 줄에 `도우미로 판단` / `레버로 판단`이 나옵니다.
- **주차 레이더**: 사용자 차에서 좌우와 옆 6칸 순서(1번이 앞쪽)를 확인했습니다. 차가 주차 경고음을 직접 내므로 앱은 소리를 내지 않습니다.
- **다른 분 차 (ID6.5 5시리즈 + ID7, 2026-12-02)**: `tests/cluster_redline/fixtures/cars/id65-g30-2026-12-02/`
  - 날씨 0xd028과 `BlockageAndWeatherFrontCameraMain` 0xd103 모두 제공되지 않음: 이 차는 날씨 불가(설명서 지원 차량 표에 적음).
  - 깜빡이: StatusFunctionsIndicators/2가 안 옴. 순서 기록(probe-turns.txt)으로 확정: 레버 `IndicatorSteeringColumn`(앱이 읽을 수 있음)은 **4/8 왼쪽, 1/2 오른쪽**(1.4.49에서 바로잡음), `Indicators` 0x8001(루트만)은 둘째 바이트 1 왼쪽 2 오른쪽 3 비상등. 비상등은 레버에 안 나오므로 HUD에 띄우려면 도우미가 Indicators를 전달해야 함.
  - 깜빡이·비상등: 1.4.50(도우미 0.12.0)부터 나옴. 사용자가 "ID6.5도 지원됨"이라고 확인(설명서에 지원 차량으로 적음).
  - 주차 거리는 정상으로 옴.
  - 차선·옆 차선: 된다고 사용자가 확인(2026-12-02).
- **끼어들기·보행자 경고**: 녹화된 장면 18개로 기준을 다듬었습니다. 새 로그는 `python3 tools/road-scenes-add.py road-alerts.log`로 넣고 labels.json에 표시합니다.

## 4-1. 앱이 꺼지는 문제: 지금까지 알아낸 것 (2026-12-04, 다른 세션도 읽으세요)

- **사용자 관찰**: 거의 항상 **설정 화면을 왔다 갔다 하다가** 꺼집니다. 설정을 건드리지 않을 때 꺼진 적은 거의 없습니다.
  한 화면에 많이 띄울 때도 꺼지는 느낌이라고 했습니다.
- **PC 모의 실행**(설정 탭 이동 → 레이아웃 목록 → 뒤로 → 설정 하나 바꾸기, 5번 반복. 스크립트는 `controls-size.test.js`를 바탕으로 만듦):
  - 1.5.19: rss 64 → 106 MB로 계속 늘고, 레이아웃 목록 한 프레임에 13~16 ms가 걸렸습니다.
  - 원인 1: 레이아웃 목록의 그림이 지금 설정으로 그려져서, 설정이 바뀔 때마다 그림 전부(GPU 레이어, kit가 120개까지 보관)를 새로 그렸습니다.
  - 원인 2: 목록의 버튼마다 `config()`(설정 약 500개 정리)를 다시 불렀습니다. 한 프레임에 24번, PC에서 약 11.5 ms이고 쓰레기도 그만큼 생깁니다.
  - 1.5.20: 그림은 **고정 샘플**로 한 번만 그리고(`settings-ui.js` `previewBase()`, 키 끝 `|sample`), `config()`는 한 프레임에 한 번만 계산합니다(`draw()`의 `_frameCfg`).
    그 결과 한 프레임이 3 ms이고, rss는 90 MB 근처에서 멈춥니다. 레이어 수는 HUD 22개, 계기판까지 47개에서 변하지 않습니다.
- **V8 new space**는 기본 32 MB를 예약합니다. 차에서는 alloc-watch(1.5.15)가 `--semi_space_growth_factor=1`로 8 MB로 묶습니다. PC 실행의 rss 증가는 대부분 이 공간입니다.
- **앱 로그는 하나도 안 남습니다**: `main.js`의 `quiet(ctx)`가 `ctx.log`와 kit의 `<id>.log`를 끕니다.
  꺼지기 직전 상황을 남기려고 만든 run-log 시도는 되돌렸습니다(커밋 bd98ee6, 되돌림 708f0bd). 참고용으로만 보세요.
- **도우미에 넣으면 좋을 것**(아직 안 함): 재시작 직전 30초의 샘플, 샘플마다 그림(pic)·풀(pool) 크기.
- **다음에 볼 곳**: 설정 화면의 다른 목록(즐겨찾기, 내 사진, BC 페이지)도 버튼마다 `config()`나 그림을 새로 만드는지 같은 방법으로 확인합니다.
  차에서 1.5.20 뒤에도 설정 화면에서 꺼지면 probe.txt의 rss 곡선을 설정 화면을 연 시각과 맞춰 봅니다.

## 5. 다음 할 일 (우선순위)

- **길안내 AR 길안내 HUD 레이아웃** (2026-12-05, 사용자 요청·시안 확정): 계획·시안·결정은 **`docs/NAV-AR-TURN-PLAN.ko.md`**. 1.5.60에 값 확인 버전(NAV 탭 → AR 회전 값 확인)과 레이아웃 `rl-arnav`(`ar-nav.js`, 화살촉 5개, 테스트 `tests/cluster_redline/ar-nav-layout.test.js`)을 넣었습니다. 다음: 사용자가 보낼 **ar.log**(도우미 0.13.24, 루트로 기록)로 핸들 부호, 요 부호, 회전 직선화, 현재 도로명(`currentLocation`/`currentRoad` 안 글자)을 확인.

0. **HUD 연비 게이지 레이아웃** (2026-12-05, 사용자 요청·시안 결정):
   - 사용자가 보낸 BMW 연비 게이지 그림대로 **HUD 레이아웃**으로 넣습니다. 계기판은 이번에 하지 않습니다.
   - 시안 **B(게이지만, 기어 없음)**로 정했습니다.
     - 막대: 0~60 km/L, 15·30·45 눈금
     - 평균: 막대 아래 `Ø` + 숫자. 숫자 글꼴에 Ø가 없어서 동그라미와 사선을 직접 그립니다.
     - 오른쪽 칸: 엑셀을 떼면 하늘색으로 켜지고, 배터리 아이콘과 `99 km/L`가 같이 나옵니다.
   - 차량 종류(가솔린·디젤·M·eDrive)를 따릅니다. eDrive가 전기로만 달릴 때는 EV 표시로 바꿉니다.
   - 먼저 **1.5.40 연비 값 확인**(QR 로그 수집 → 연비 값 확인, `economy-check.js`)으로 차의 사진을 받습니다(주행 중·엑셀 뗌·정차). 그 값으로 막대와 충전 칸을 정합니다.
   - 2026-12-05 결과: km/L 값은 아직 없음(위 3절 '연비 값'). 1.5.42의 `bcDataAll` economy.log를 받아 숫자가 있으면 게이지를 만듭니다. 충전 칸은 `statusPowerRelativRecuperation`(`0a`)로 켭니다.

끝난 것: 휴대폰으로 GIF 올리기(1.4.53, 도우미 0.13.0, 차에서 아직 확인 전), 경고 소리와 번호 고르기(1.4.41, 1.4.52), 주차 레이더(1.4.45), 옆 차선(1.4.46), 렌더러 0.4.2 요구(1.4.47), ID6.5 깜빡이·비상등(1.4.48~1.4.50), probe 요약(1.4.51), 교차로 알림·100기능 목록 삭제. ID6.5 차선·옆 차선 확인됨. 날씨 강도(약함/보통/강함)는 하지 않기로 함. 날씨를 HUD 표시 설정 탭에 넣을지는 넣지 않기로 함(기본설정 → HUD 표시등과 HUD 기능 표시에 이미 있음, 2026-12-02).

1. **끼어들기 정확도 (옆 거리 사용)**: 경고 기록 프레임의 `sp: [왼쪽, 오른쪽]`(FASuS 측면 보호, 6구간, cm)과 속도 `v`로 몇 km/h까지 값이 오는지, 끼어드는 차가 옆 거리에 먼저 잡히는지 보고 `road-alerts.js`에 반영합니다. 사용자에게 막히는 길에서 '놓침 저장'을 부탁해 둔 상태입니다.
2. **G60 5시리즈 깜빡이**: StatusFunctionsIndicators/2가 오지 않는다는 제보가 있었습니다. 1.4.50의 도우미 `Indicators`나 레버 값으로 해결됐을 수 있으니, 그 차의 깜빡이 신호 줄 사진(`도우미로 판단`/`레버로 판단`)이나 probe.txt로 확인합니다.

## 6. 차에서 값을 받는 방법 (사용자에게 안내할 때)

- **QR 로그 수집**(기본설정 → QR 로그 수집 → QR 켜짐): 휴대폰으로 QR을 찍어 같은 Wi-Fi에서 다음 파일을 받습니다.
  - `nav-probe.log`
  - `road-alerts.log`: 경고 기록. '놓침 저장'으로 최근 20초를 남깁니다.
  - `services.txt`
  - `probe.txt`
  - 문제 신고 파일과 함께 체크해서 zip 하나로 받기(1.7.92)
- **화면 사진**: 각 기능 화면에 차가 보낸 원래 값이 나오게 해 두었습니다. 날씨, 주차 센서, ACC, 신호등 카메라 값, 깜빡이, 소리 시험 화면이 있습니다.

## 7. 시트 Easy Access 새로 만들기 (2026-12-12 시작)

- **사용자 요청**: 메모리와 CPU를 적게 쓰는 시트 앱. 기능은 두 개뿐입니다. 문을 열면 하차 위치로, 시동을 걸면 저장된 M1으로 갑니다.
  - Comfort(IterioDev)는 쓰지 않습니다.
  - HUD Redline 앱과 그 도우미(redline-lead)도 쓰지 않습니다(사용자: "아예 seat 앱으로 만들어서 seat 도우미를 만들어줘").
- **구조**
  - 앱: `apps/seats_easy_access` 0.8.0. `main.js`, `seats.js`(도우미 연결), `screen.js`(글자와 QR만)
  - 도우미: `native/seats-helper` 0.1.0(root, systemd). `seats-helper.js`, `seat-check.js`, `seats-someip`
    - `seats-someip`은 redline-lead의 redline-someip와 같은 소스·바이너리를 복사한 것입니다.
    - 소켓 `/run/seats-helper/seats.sock`, 휴대폰 페이지 포트 18890
- **Store 빌드**: SDK 없이 기존 템플릿 `store/runtime/seats_easy_access*`를 씁니다.
  - `app.json`은 **version 말고는 바꾸면 안 됩니다**(화면·버튼·settings·requires·translations가 템플릿 지문에 들어감).
  - 옛 HMI 버튼은 `screen.js`가 숨깁니다. 실제 의존성은 `mgu-repo.json`의 `requires`(mgu-deploy, seats-helper)가 정합니다.
  - 도우미 버전을 올리면 `mgu-repo.json`의 앱 `requires["seats-helper"]`도 같이 올립니다(`tests/seats/seats-app.test.js`가 확인).
- **지금 단계**: 값 확인(seats.txt, 읽기만).
  - 받을 것: 시트·문·시동 인터페이스의 메서드 목록과 값 변화 순서
  - 앱 화면의 "시트 값 확인"을 켜고 문 → 시동 → 시트 스위치 → M1 → 시동 끄기 순서로 한 뒤 QR로 받습니다.
- **다음 할 일**: seats.txt를 받아 시트를 움직이는 메서드가 있는지 봅니다.
  - 있으면: 그 메서드를 부르는 쓰기 기능(도우미 0.2.0)을 사용자 확인 뒤, 사람이 타지 않은 상태에서 짧게 시험합니다.
  - 없으면: SOME/IP로는 안 되므로 다른 길을 사용자와 정합니다.
- 테스트: `node tests/seats/seats-helper.test.js`, `node tests/seats/seats-app.test.js`(dev-test.sh에는 들어 있지 않음)

### 7.1 0.9.0: Comfort를 그대로 쓰기로 바꿈 (2026-12-12)

- **seats.txt 결과**(차, 2026-12-12): 운전석을 움직이는 SOME/IP 메서드는 목록에 있지만(`SeatTargetAdjustment` 0x5013 `setTargetPosition`,
  `SeatCommandProxyCtrl` 0xf90a `startSeatOperation`, `SeatFunction` 0xb547 `controlSeatMemory`) 기록하는 동안 셋 다 **제공 안 됨**(`av … 0`)이었습니다.
  - 값 후보: 운전석 문 = 0x5530 0x8001 3번째 바이트(00/01), 시동 = `Lifecycle.powerStateDetailed`(0xb015 0x8008) 64 꺼짐 / 63 켜짐,
    시트 앞뒤 = 0xb512 0x800a 2번째 바이트, M1 동작 중 = 0xb512 0x8017 10번째 바이트.
- **Comfort 코드를 보고 따라 만들면 안 됩니다.** IterioDev/car-apps는 PolyForm Strict 1.0.0("change them or make new works based on them" 금지)입니다.
  - 사용자 결정: Comfort를 **고치지 않고 IterioDev 소스에서 그대로 설치해 쓰고**, 앱은 Comfort 소켓에 명령만 보냅니다(예전 0.7.x와 같은 방식).
  - 앱 안에 Comfort 코드가 없어야 합니다. 참고한 것은 Comfort 소스 머리말에 공개된 소켓 명령 형식뿐입니다.
- **0.9.0 구조**: `comfort.js`(소켓, 허용 명령 4개: get, exit 저장, easyExit 켜기, 운전석 M1 호출), `m1.js`(시동 M1), `seats.js`(백그라운드 2초 폴링), `screen.js`.
  - Store `requires`: `iteriodev-comfort` 0.6.1, `mgu-deploy`. `seats-helper` 항목은 제거용으로 Store에 남겨 둡니다(앱은 쓰지 않음).
  - 시동 M1: 정차 중 꺼짐을 본 뒤(`m1OffSeen` 설정) 다음 켜짐에서 8초 + Comfort 3초 대기 → 이미 M1이면 안 보냄, 80 카운트 넘게 모자라면 2초 뒤 한 번 더.
  - Comfort의 Easy Access 복귀(문 닫고 시동)와 겹치면 그 작업이 끝나기를 기다립니다.
- **다음 할 일**: 차에서 확인 — 저장 버튼, 문 열기 → 하차 위치, 시동 → (Comfort 복귀) → M1. 메모리·CPU는 아직 재 보지 않았습니다.
- 테스트: `node tests/seats/seats-app.test.js`(가짜 Comfort 소켓)
- **0.9.1**(사용자: "되돌리기 멈추고 바로 M1"): 시동 M1이 켜져 있으면 시동 뒤 60초 안에 시작한 Comfort의 운전석 되돌리기(job `back`, jobSeat `driver`)에 `{op:'stop'}`을 보내고 M1을 부릅니다.
  M1을 마친 뒤 시작해도 같습니다. 한 시동에 최대 3번. 조수석 되돌리기와 옵션 꺼짐일 때는 건드리지 않습니다. Comfort의 job 이름 `back`은 차에서 아직 확인하지 않았습니다(0.7.x 코드 주석 기준).
- **0.9.2**(사용자: "m1 위치는 차량의 m1이 아니라 앱의 m1", "m1 저장도 만들어줘"): 앱의 M1은 Comfort가 자기 `data.json`에 저장하는 M1입니다(차의 M1 버튼과 다름). 화면에 **지금 자리를 M1으로 저장** 버튼(`{op:'memory', seat:'driver', slot:0, save:true}`, 정차 중에만)을 넣었습니다.
- **0.10.0**(사용자: "운전자별로 … 운전자 A는 M1, 운전자 B는 M2", Easy exit 켜짐/꺼짐 버튼): `drivers.js`가 BMW 프로필(SessionManager.currentUserAccountReference, UserAccount 이름)을 화면이 보이거나 시동 이동 준비 중에만 읽습니다.
  - 운전자별 선택(m1/m2/none)은 `drivers.json`(참조값은 SHA-256). 처음 보는 운전자는 none. 프로필 없음·게스트는 움직이지 않음.
  - M2 저장(Comfort slot 1), Comfort Easy Access 켜기/끄기(`set easyExit false`도 허용). 되돌리기 정지는 M1/M2를 고른 운전자일 때만.
  - `m1.js`의 클래스는 `IgnitionMove`. 0.9.2의 `ignitionM1` 켜짐은 처음 알아본 운전자에게 m1으로 넘깁니다.
  - 패키지 manifest에 SessionManager / UserAccount 권한이 이미 있습니다(템플릿 그대로, 테스트가 확인).
- **0.11.0**(사용자: "문열면 하차 위치가 아니라 시동끄면 하차위치", "MSA 일때도 뒤로 가지는 않나"): `offexit.js`. Comfort의 carOn이 켜짐→꺼짐이고 2초 뒤에도 꺼짐·정차이면 `exit {seat:'driver', save:false}`를 한 번 보냅니다.
  - carOn은 Comfort의 VehicleCondition(테스트·주행 준비·주행) 값이라 MSA로 엔진만 멈추면 켜짐으로 남는다고 봅니다(0.7과 같은 값). 차에서 확인하지 않음.
  - 켜짐/꺼짐은 앱의 스위치(`drivers.json`의 `offExit`, 기본 켜짐). Comfort의 문 열림 Easy Access는 처음 연결 때 한 번 끕니다(`doorOff`).

## 8. 시동 끔 값 확인 (HUD Redline 1.5.110, 도우미 0.14.13, 2026-12-12)

- 사용자: "comfort caron 은 hud redline 의 시동끔에 써도 되지않나". 지금 작별 인사는 rpm < 100 + 2초 안에 P, 10분 안 재시동은 MSA로 봅니다.
- 값 확인: 기본설정 → QR 로그 수집 → **시동 끔 값 기록 켜짐**(`powerCheck`, 시동을 꺼도 켜진 채 유지). 도우미가 `power.log`에 바뀐 순간마다 한 줄씩 씁니다(`power-log.js`).
  - 차: Lifecycle `powerStateDetailed`(시트 0.8 seats.txt: 63 켜짐, 64 꺼짐)·`powerStateDetailedExternal`, VehicleCondition(0x1531)의 알림 필드 전부(원래 hex).
  - Comfort: `carOn`·`parked`(소켓에 `{op:'get'}` 한 번만 보냄, Comfort 코드 없음).
  - 앱(`power-check.js`): 엔진 run/stop/none, 기어, HUD·계기판 있음, 인사 마지막.
  - 앱이 마지막으로 요청한 뒤 2분 더 기록합니다(앱과 HUD가 먼저 꺼질 수 있음).
- 다음: 사용자가 MSA 정지와 진짜 시동 끄기를 한 power.log를 받으면 carOn이 MSA에서 켜짐으로 남는지, HUD가 꺼지기 전에 꺼짐이 오는지 보고 작별 인사 판단(`driver-greeting.js`)을 바꿀지 정합니다. 시트 0.11.0의 MSA 가정도 이걸로 확인합니다.
- **결과 (사용자 차, 2026-12-12, power.log)**: VehicleCondition은 이 차에 설명이 없어 구독 못 함. Lifecycle과 Comfort carOn은 옴.
  - 시동: Lifecycle 64→63(18:59:46.998), carOn true(+0.1초), 엔진 run(+0.5초).
  - **MSA**(1단 정지, 19:02:10.990 엔진 stop → 14.351 run, 3.4초): carOn·Lifecycle 모두 바뀌지 않음. carOn은 MSA에 켜짐으로 남습니다(시트 0.11.0 전제 확인).
  - 시동 끔: P(19:02:37.987) → 작별 인사 shown(38.879) → 앱 엔진 stop(39.221) → **carOn false(44.740, 엔진 stop 뒤 5.5초)** → Lifecycle 64(44.906) → 5c(55.151) → 22(57.258) → 5a(03:03.230) → 64(03:05.018).
  - 앱의 hud/cluster는 끝까지 true로만 기록됨(HUD가 실제로 꺼진 시각은 이 값으로 알 수 없음).
  - 판단: 지금 작별 인사(rpm + P)는 MSA에 안 나오고 시동 끔에 제때 나옴. carOn은 5.5초 늦어서 작별 인사 시점으로는 쓰지 않음(사용자 확인 전).
- **1.5.111**(사용자: "hud red line도 caron에 맞춰서 작별인사", "Caron로그 화면빼고", 로그 삭제에 ar·carOn 로그 포함): `comfort-power.js`가 Comfort 소켓을 읽기만 하고(get 한 번), `driver-greeting.js` `power()`가 carOn 켜짐→꺼짐에 작별 인사를 띄웁니다. carOn을 모르면(Comfort 없음) 예전처럼 엔진 + P.
  - 차에서 확인할 것: carOn 꺼짐(엔진 멈춤 +5.5초) 때 HUD가 아직 켜져 있어 작별 인사가 보이는지. 안 보이면 설정 → 운전자별 설정의 마지막 인사 줄이 '작별 인사 놓침(화면 꺼짐)'으로 나옵니다.
  - QR 로그 화면의 시동 끔 값 기록 줄은 뺐습니다(`powerCheck` 항상 꺼짐). 도우미의 power-log.js는 그대로 둡니다.

## 8-1. 시트 0.12.0 (2026-12-18)

- 사용자: 다른 차 키로 타면 차 자체 키 메모리가 시트를 그 키의 자리로 옮기고, 시동을 켜면 앱이 이상한 자리로 옮김.
- 시동을 끌 때 둔 자리(`drivers.json`의 `leftAt`: 시동 끈 때의 카운터, 하차 이동이 끝나면 그 자리)에 시트가 그대로 있을 때만(각 축 80 카운트 안) 시동 이동을 합니다. 옮겨졌으면 'moved'(시트가 옮겨져 있어 그대로 둠). 차에서 확인하지 않음.
- 0.11.2: 시동 직후 운전자를 바로 읽고, 지난번과 같은 운전자면 바로 알아본 것으로 쳐서 Comfort의 되돌리기를 움직이기 전에 멈춤. 최근 운전자 목록이 비어 있던 버그 수정.
- 2026-12-19 차에서(0.11.2): 운전자를 바꾸고 시동을 켜자 차가 그 운전자 자리로 옮기는 중에 시트가 앞으로 갔다 뒤로 갔다 하고 M2와 상관없는 자리에서 멈춤. 시동을 끌 때도 하차 위치가 아닌 곳에서 멈춤.
- 코드로 본 후보: (1) 프로필이 바뀌는 동안 Comfort의 되돌리기(이전 운전자의 자리)가 차의 메모리 이동과 동시에 시트를 움직임. (2) Comfort의 job()은 다른 작업이 도는 중에 온 명령을 '정지'로 받고 버림(앱의 M2 호출이 정지가 될 수 있음). (3) 시동을 끈 직후 Comfort의 정차 판단(속도 신호 끊김, VehicleCondition)이 '정차 아님'이 되면 하차 이동이 중간에 멈춤(parkedOnly). (4) Comfort가 알려 주는 위치는 Comfort가 읽을 때만 바뀌어서 0.12.0의 '옮겨졌는지' 비교는 차가 혼자 옮긴 것을 바로 못 봄.
- 확인: 시트 0.12.0의 seats.log와 Comfort의 comfort.log(시트 앱의 '기록 받기' → 시트 도우미 0.2.0 휴대폰 페이지, 포트 18890)를 받아서 어느 후보인지 보고 고칩니다.
- 시트 도우미 0.2.0: 로그 페이지만(root, nft 규칙 `seats-helper-share`). 앱이 1초마다 데이터 폴더와 함께 요청, 5초 끊기면 닫음, 15분 뒤 앱이 끔. 0.8.0의 시트 값 확인과 seats-someip은 지웠습니다. HUD Redline 쪽 공유는 만들었다가 되돌렸습니다(사용자: "시트앱로그는 시트앱에서 받게 해야지").

### 8-2. 기록으로 찾은 원인과 시트 0.12.1 · HUD 1.6.24 (2026-12-19)

- 사용자 seats.log·comfort.log: 왔다 갔다는 Comfort의 이동 안에서 생김. 게이트웨이가 바쁠 때(`no answer`, `refused by the gateway (25)`, `STOP unconfirmed`) 멈춤이 늦어 20~40 카운트 지나치고, Comfort가 + − + −로 맞추다 71 카운트 어긋난 채 끝남(하차, 등받이 LNV). 키 메모리로 옮겨진 경우는 Comfort·앱 모두 그대로 둠(0.12.0 정상).
- 시트 앱이 키운 것: 지나친 직후 2초 만에 다시 M1(앞→뒤), '이미 M1' 판단 폭 80이 너무 넓음.
- 0.12.1: 그 자리 = 40 카운트 안, 한 번 더는 Comfort가 5초 쉰 뒤, 하차 이동도 끝난 뒤 확인하고 한 번 더(Comfort 상태에 하차 위치 카운터가 있을 때만). 옮겨졌는지(leftAt)는 80 그대로.
- HUD 1.6.24: Comfort가 시트를 움직이는 동안 +3초는 배터리 전압·변속기 온도·사각지대(BDC 300ms) 진단 읽기를 쉼(`comfort-power.js` `seatsBusy()`).
- 확인할 것: 다시 기록을 받아 하차·M1 끝 위치가 목표에서 몇 카운트인지, comfort.log의 `no answer`가 줄었는지.
- 두 번째 기록(16:24~16:33, 0.12.1): 한 번 더는 6초 뒤로 늦춰짐(정상). 하차 확인은 작동 안 함 — Comfort 상태에 하차 위치 카운터가 없음(16:32 하차가 LNV 69 어긋났는데 아무것도 안 보냄). 시동 직후 M1 중에 여전히 `no answer`, `STOP unconfirmed` 두 번(SLV 지나침 → 한 번 더가 반대로 46 모자람).
- 0.12.2: 앱에서 하차 위치를 저장할 때 카운터를 `drivers.json` `exitAt`에 기억하고 그것과 비교. 0.12.2 전에 저장한 사람은 '저장됨(다시 저장)'. seats.log에 Comfort가 주는 하차 위치 값(`exitRaw`)도 남김.
- 0.12.2 기록 지우기(사용자 요청): seats.log 삭제, `drivers.json` `logsSince`를 시트 도우미 0.2.1에 `since`로 보내 comfort.log는 그 뒤 줄만(Comfort 파일은 그대로).
- 세 번째 기록(17:17, HUD 1.6.24 설치됨): 시동 켠 뒤 M1은 세 번 모두 `STOP unconfirmed: no answer`(50~70 지나침), 시동 끈 뒤 이동은 오류 없음. 사용자 결정: **시동 켜기 전에(운전자가 탄 뒤) M1/M2로 이동**.
- 0.12.3 값 확인: 앱은 차의 문 신호를 못 읽음(템플릿 권한). Comfort 상태의 최상위 키(`keys`)와 문 이름 필드(`doors`, ambient 제외)를 seats.log에 남김. 다음: 기록에서 운전석 문 필드를 확인하고, 시동 꺼짐·정차·운전자 알아봄·문 닫힘이면 M1/M2를 보내는 0.13.0. Comfort 상태에 문이 없으면 다른 길을 사용자와 정함.
- 네 번째 기록(17:38, 0.12.3): Comfort 상태에 문 없음(`keys` ambient,carOn,parked,seats,settings, `doors` null). comfort.log에는 `driver door open/closed`, `car off/on (...)`, `car standby, nobody in the car`, `car residing`이 바로 남음. `residing`은 문 열 때(깨어남)와 시동 버튼 직전에도 나와 탑승 판단에 못 씀.
- 0.13.0 · 시트 도우미 0.3.0: 도우미가 시동 꺼진 동안(앱이 `doors:true`로 요청) comfort.log를 따라 읽고 `door`(마지막 문 줄, off/on 시각, 시동 끈 뒤 운전석 문 닫힘 횟수 `closes`, 마지막 열림, 마지막 standby)를 알림. 앱(m1.js `door()`): `closes >= 2`, 열 때 standby가 1초 안에 없음, 30초 안의 줄 → 1.5초 뒤 시동 꺼진 채 M1/M2. 문 열리면 stop, 시동 때는 원래대로. 시동 전에 보냈으면(`earlyRan`) 시동 때 새로 부르지 않음(되돌리기 정지는 그대로). 지난 기록으로 맞춰 보면 시동 183번 중 120번에 적용, 14번쯤은 30분 넘게 앞서 빈 시트가 움직였을 것(짐만 꺼낸 경우).
- 다섯 번째 기록(18:10~18:13, 0.13.0): 시동 전 M1 7.0초, 6 카운트 차이, 오류 없음. 시동 때 되돌리기는 시트가 움직이기 전에 멈춤, 다시 부르지 않음. 단 정지가 1.1초에 3번 나감.
- 0.13.1: 정지 뒤 3초는 다시 안 보냄(`STOP_WAIT_MS`). 시동 전 이동 뒤 시동 때 `check` 대기: 8초 뒤 운전자 다시 읽어 `earlyId`와 같으면 '시동 전 도착', 다르면 그 운전자 선택대로(다른 키: 13:41 기록에서 프로필이 시동 1초 전에 바뀜). 문 줄마다 프로필 강제 읽기(seats.log `driver`로 언제 바뀌는지 확인).
- 0.14.0(사용자: "시동 안 키고 문이 열리면 다시 뒤로", "무게로 사람이 탄 걸 알 텐데"): 시동 전에 앞으로 옮긴 뒤(`earlyTouched`) 시동 꺼진 채 문이 열리면 `onBack` → `offExit.again('문 열림')`. 무게(착석) 값은 Comfort 상태·기록 어디에도 없음. 'nobody in the car'는 문과 시동 버튼으로만 바뀜. 값 확인: `logprobe.js`가 앱 계정으로 comfort.log를 열 수 있는지 seats.log `comfortLog`에 남김(열리면 도우미 없이 문 읽기 가능).
- 사용자: "무게를 hmictl로 읽어봐". hmictl은 Comfort(IterioDev, PolyForm Strict) 것이라 쓰지 않음. 0.1.0의 seats-someip(우리 것, redline-someip와 같음)을 되살려 시트 도우미 0.4.0이 시동 꺼진 동안 `SeatInformation` 0x1030 `seatOccupancyStatusForEachSeat` 0x8001(그룹 1, 필드)을 구독, seats.log `occ`에 원시 바이트. seats.txt(12-12)에서는 '제공 안 됨'이었고 comfort.log에는 Comfort가 같은 것을 구독(`sub 0x1030 1 1 1 0x8001: ok`). 다음: 기록에서 앉음/내림과 바이트를 맞춰 보고, 맞으면 문 닫힘 + 운전석 착석일 때만 이동.
- 여섯 번째 기록(19:25~19:28, 0.14.0): 앱이 comfort.log를 직접 읽음(앱 uid 12214, 파일 root 644). 착석 0x1030은 시동 꺼진 동안 '제공 안 됨' → 못 씀. 다른 운전자(18:30): 프로필이 문 연 지 4초 뒤(닫기 전) 바뀌어 시동 전에 그 운전자 M2로 감. 시동 없이 문 열림 → 하차 위치로 되돌림 정상. 문 닫고 1.5초 만에 시동 켜면 시동 켠 채 이동(STOP unconfirmed) — 피할 수 없음.
- 0.15.0 · 시트 도우미 0.5.0: 앱 `doorlog.js`가 comfort.log를 직접 따라 읽음(시동 꺼짐·정차·이동 준비일 때만). 도우미는 기록 받기 전용·선택 설치(`requires`에서 뺌), 문·착석·seats-someip 제거. 값 확인(`comfortLog`, `occ`, `logprobe.js`) 제거.
- 기록 7(19:34~19:37): 사용자는 타고 닫음 → 앞, 문 열기 → 뒤, **내리고 닫음 → 앞(빈 시트)**, 문 열기 → 뒤를 반복. 문만으로는 타는지 내리는지 모름. 19:35에는 하차 이동 중 문이 닫혀 Comfort가 한 축을 4번 보정(13.3초), 이어 M1이 `NRC 22`로 한 번 거절, 5초 뒤 다시 보내 1.4초에 도착.
- 0.16.0 · 시트 도우미 0.6.0(사용자: "착좌값 확인 버튼 만들어주고 시동끄면 뒤로가고 문닫히면 유지 다시 문열고 닫히면 뒤로 (기본설정) 해주고 착좌 상태 확인 되면 작업하자"):
  - '문 닫히면 시동 전 이동' 스위치(drivers.json `early`, 기본 꺼짐). 꺼짐이면 문으로 움직이지 않음, 시동 켬에 고른 자리.
  - '착좌 확인' 버튼: 도우미 `occ-check.js`가 카탈로그에서 착좌·탑승자·벨트 값을 찾아 `seats-someip`(우리 것, 구독만)로 구독. 앱이 화면과 seats.log(`occ`, `occCheck`)에 남김. 10분 뒤 꺼짐, 기록 받기를 켜면 꺼짐. 그동안 문 줄도 기록.
  - 다음: 사용자가 앉기·내리기·버튼만 켜기·시동 켜기를 해 본 seats.log에서 사람이 앉은 것을 알려 주는 값을 찾으면, 문 닫힘 + 착좌일 때만 시동 전 이동.
- 기록 8(20:27~20:36): 착좌 확인 결과 시동 꺼짐에서 0x3530 `BeltContactSeatOccupancy`는 제공되지만 내리고 타도 값이 그대로(`.. .. f0 e0 f0 f0 a8`). 0x1030·카메라·탑승자 수는 제공 안 됨. 차의 standby/residing은 문 열림 순서로만 바뀜.
- 0.17.0(사용자: "그냥 맨처음처럼 문 닫으면 의자 앞으로가고, 시동끄면 뒤로 가는거로 하고 끝내자"): 문 닫힘 시동 전 이동 기본 켜짐(`doorMove`), 문 열림 되돌리기(0.14.0) 뺌(seats.js가 onBack을 주지 않음). 착좌 확인 버튼과 도우미 0.6.0은 값 확인용으로 둠. 빈 시트가 앞으로 가는 한계는 받아들임.
- 0.18.0(사용자: "착좌 확인, 기록받기 끄기. 그리고 오른쪽 작동버튼은 앱 작동 켜고 끄기로만"): 위쪽 기록 받기·착좌 확인 버튼과 `helper.js` 뺌(앱이 시트 도우미를 쓰지 않음). 오른쪽 스위치는 `앱 작동` 하나(`drivers.json` `appOn`, `offExit()`·`early()`도 이 값). 꺼짐이면 아무것도 안 움직임.
- 확인할 것: seats.log의 `door` 줄과 '시동 전' 이동, comfort.log에서 시동 전 이동에 `STOP unconfirmed`가 없는지, 시동 직후 Comfort 되돌리기가 그래도 시작하는지.

## 9. MSA 버튼 값 확인 계획 (만들지 않음, 2026-12-18)

- 사용자: MSA 버튼 조작. 코딩의 "마지막 상태 기억"은 이제 작동하지 않는다고 함.
- Comfort(comfort.js)에는 MSA가 없습니다.
- 방법 후보: 헤드유닛 SOME/IP에 MSA 설정의 setter나 메서드가 있으면 그것을 씁니다. BDC / DME에 UDS로 버튼을 흉내 내는 방식은 권하지 않았습니다.
- 값 확인 안: 도우미 explore.js가 프로브 동안 차 전체 목록에서 오토 스타트-스톱(인터페이스나 멤버 이름에 start-stop, 대소문자를 가려 MSA)을 가장 먼저 찾아 읽기만 구독하고, probe.txt에 필드의 getter / setter / notifier 번호, 메서드(파라미터), 값이 바뀐 순서를 적는 것(브레이크·와이퍼 기록과 같은 방식). 차에서는 시동 켠 채 D에서 브레이크를 밟고 MSA 버튼을 10초 간격으로 다섯 번, 저절로 멈춤 한 번.
- 2026-12-18에 HUD Redline 1.6.11 / 도우미 0.14.14로 만들었다가 사용자 요청으로 되돌렸습니다(커밋 596c58b에 남아 있음). 다시 하려면 사용자에게 먼저 묻습니다.

## 10. 1.6.44 계기판 '길안내·출발 안내' (rl-guide)

- 사용자: "계기판에 이거 주행중 길안내 정차시 출발안내", "화살표 모양은 hud 길안내랑 싱크 맞춰줘".
- `guide-face.js`: 어느 화면(guide / log / stop / go)인지 정하고 네 자리(그림, 큰 글자, 앞차, 아래 줄)를 그립니다. 화살표는 `nav-draw.js` `turnPicture`(HUD Direction과 같은 코드, navArrowStyle·navColor).
- worker.js는 `controller.aux.guide`로 넘깁니다. 설정의 보기 버튼은 `layoutPreview` 끝의 `!stop` 같은 표시입니다.
- 차에서 확인할 것: 정차 때 속도 값이 끊겨도 정차 화면이 유지되는지, 계기판 레이아웃을 켰을 때 예전처럼 메모리로 앱이 죽지 않는지.

## 11. 1.6.45 HUD 음악 가사 (lyrics.js, lyrics-net.js)

- 사용자: 안드로이드 오토와 애플(CarPlay)의 유튜브 뮤직으로 듣고, 진행 줄이 움직인다고 함(재생 위치가 옴). 화면 여섯 가지(`musicLook`)를 그림으로 고르고, 가사 켜짐·꺼짐 버튼은 없음(가사가 있는 화면을 고르면 켜짐).
- 인터넷은 스토어 업링크(`mguInternet`, 앱 데이터 폴더의 `uplink.json`). app.json에 넣으면 템플릿 지문이 달라지므로 `tools/store-build.js`가 패키지에 씁니다.
- 가사 글은 저작물이라 저장소와 테스트에 넣지 않습니다(테스트의 가사는 지어낸 것).
- 차에서 확인할 것: 설정 화면의 인터넷 상태(연결됨 / 앱은 아직 / 안 됨), Node 8의 인증서 확인, 싱크가 얼마나 어긋나는지, `mguInternet`이 붙은 뒤에도 앱의 다른 기능이 그대로인지.
- 1.6.46: 계기판 음악 레이아웃에도 가사(`clusterMusicLook`, cover-fill.js의 base·words·readoutRow, draw.js `drawWords`). 그림·가사·부가정보를 겹으로 두고 바뀐 겹만 다시 그립니다. 차에서 확인할 것: 앱 꺼짐과 메모리.
- 사용자 확인(1.6.46): 가사가 차에서 잘 됨. BC 모드에서만 안 됨 → 1.6.47에서 음악 화면(`look`)을 BC 페이지와 주행 모드 화면에 함께 저장.
- 1.6.48: 설정 화면의 미리보기(`cached` 레이어)에는 픽셀 그림(`Recorder.image`, `MD.cover`)을 넣으면 차에서 비어 보입니다. 도형과 글자로만 그립니다(`cover-fill.js` `sketch`). 확인은 Canvas가 아니라 `Recorder` + `play()`로 합니다.
- 1.6.50: HUD 음악 화면의 표지 색(`musicTint` off/line/words, `music-draw.js` `hueOf`·`tint`). 곡마다 한 번 계산합니다. 계기판은 배경이 이미 표지 색이라 가사를 흰색으로 둡니다(사용자 결정).

## 12. 1.6.51 길안내 화살표 '가까우면 빨강' (navNear)

- 사용자 결정: 화살표는 전체 색이 조금씩 변함(100 m → 30 m, 노랑 · 주황 거쳐 빨강), 거리 칸은 칸마다 다른 색, 설정은 화살표 고르는 화면. `nav-draw.js` `heatAt`(5 m씩 14단계) · `heated` · `stepColors`.
- 변하는 색의 아이콘은 `hud-art.js`에서 마지막 하나만 남깁니다(`once`). 색마다 남기면 메모리가 늘어납니다.
- 차에서 확인할 것: 내비가 100 m 안에서 거리를 얼마나 자주 보내는지(띄엄띄엄이면 색도 단계적으로 바뀜).

## 13. 1.6.52 과속 알림 60km/h 이상

- 종합 표지 클래스 = 제한속도÷5. 기록으로 확인된 것은 2·6·8·10(10·30·40·50)이고, 12는 들어왔지만 짝은 확인 전. `traffic-signs.js`가 10~130을 받되 카메라 숫자와 같을 때만 씁니다.
- 차에서 확인할 것: 60·80·100 표지를 지날 때 길안내 탭 확인 줄의 괄호 값(예: 12 / 60). 다르면 규칙을 고칩니다. 표지를 지난 뒤 30초까지만 알립니다.
- 공공 카메라 1km 앞 알림(80km/h 이상 주행, 제한속도 70 이상 카메라). 위치는 도우미(root)만 받을 수 있어 도우미 설치는 꼭 필요합니다(1.3.93~96에서 차로 확인). 도우미 기능은 모두 꺼도 됩니다(테스트 있음).

## 14. 1.6.53 연비 막대 · 구간단속 길이

- 연비 막대: 차가 분사량을 1초에 한 번만 보냅니다(더 자주 읽어도 소용없음). `economy-gauge.js` `BarGlide`가 막대만 부드럽게 움직입니다(최대 1초 10번).
- 구간단속: 공공데이터 일부가 길이를 m로 적어 655 km로 들어갔습니다. 30 km 넘으면 모르는 길이로 봅니다(`speed-cams.js`, `build.py`는 m로 보고 환산).
- 공공데이터포털 `www.data.go.kr`은 2026-12-27부터 이 클라우드 환경에서 됩니다(`tools/speed-cams/fetch.py`로 전국 목록을 받음). 연결이 자주 끊겨서 하나씩 천천히, 다시 시도하며 받습니다. `api.odcloud.kr`은 됩니다(한국도로공사 구간단속현황 15104214: 좌표 없음). 인증키는 저장소에 넣지 않습니다.

## 15. 1.6.54 전국 카메라 목록 다시 만듦

- 단속구분 코드: 1 과속, 2 신호(거의 모두 제한속도가 있고 98%가 경찰 관리: 신호·과속 카메라로 봄), 1+2, 3 통행위반(뺌), 4 주정차(뺌: 제한속도가 적힌 1,360대가 1.6.53까지 잘못 들어 있었음), 99 기타(구간 단속이 많음).
- 사용자가 받은 CSV(44,933대)로 `python3 tools/speed-cams/build.py <CSV>`를 실행합니다(cp949). 결과 30,974대.
- 배지 그림: 단속 카메라 = 카메라, 신호·과속 = 카메라 + 신호등(`alert-draw.js` `cameraIcon`, `lightIcon`). 사용자가 고른 시안 C.

## 16. 1.6.55 카메라 방향

- 다시 만들 때: `tools/speed-cams/overture.py`로 네 파일을 받고(여기서 바로 받아짐, 1분) `directions.py` → `build.py <CSV> <directions.json>` 순서로 실행합니다. 방법과 확인값은 `directions.py` 맨 위에 있습니다.
- 목록 한 줄은 13바이트입니다. 마지막이 방향(0 모름, 1~120 확실, 121~240 아마)입니다.
- 거르는 규칙은 `speed-cams.js` `hidden()`에 있습니다. 120도 넘게 다를 때만 반대로 봅니다. 추정: 반대 방향 알림이 전체의 35%에서 15%쯤으로. 차에서 아직 확인 안 됨.
- 도로 방향 번호(원본 1/2/3)는 71~78%만 맞아서 안 씁니다.

## 17. 1.6.56 구간 단속 보충

- 만드는 순서: `overture.py`(네 파일) → `directions.py` → `sections.py` → `build.py <CSV> <directions.json> <sections.json>`.
- 원본의 구간 칸이 비어 있어도 설치장소에 시점/종점이 적혀 있으면 구간으로 봅니다(148건 안팎). 칸과 글이 다르면 글을 따릅니다.
- 고속도로 구간은 `tools/speed-cams/expressway-sections.json`(한국도로공사, 2026-08)과 대조합니다. 거리표로 계산해 넣은 곳 12곳, 못 찾은 곳 20여 곳(당진영덕선 청주~영덕이 가장 많음).
- 구간 이탈: `speed-cams.js` `ends()`, `left()`. 종점까지 직선거리가 남은 거리 + 700m보다 멀면 나간 것으로 봅니다. 목록에 종점이 없는 구간은 확인하지 못합니다. 차에서 아직 확인 안 됨.

## 18. 카카오내비 연결은 하지 않음 (사용자 결정, 2026-12-23)

- 휴대폰 앱으로 카카오내비 SDK의 앞쪽 카메라를 받아 HUD로 보내는 방법을 살펴보고 시험용 앱(0.1.0)까지 만들었지만, 사용자가 쓰지 않기로 했습니다. 다시 권하지 않습니다.
- 단속 카메라는 앱 안의 전국 목록(`speed-cams-data.js`)을 계속 씁니다. 반대 방향이 뜨는 곳은 사용자의 신고를 받아 고칩니다.
- 시험용 앱의 코드는 이 브랜치의 커밋 ae9581d8에만 있습니다.

## 19. 환영 인사와 차선 겹침 신고 (고치지 않음)

- 신고한 사람의 앱이 1.6.43보다 옛 버전이었습니다(인사 중 다른 그림 숨김은 1.6.43부터). 업데이트로 해결.
- 코드에는 인사 글자가 남은 채 10 km/h를 넘으면 그림이 돌아오는 드문 경우가 있습니다. 고친 것을 사용자가 빼기로 했습니다(커밋 7d9861c2에만 있음).

## 20. 1.6.57 카메라 방향 보강

- 새 단서 셋(`directions.py` `clues()`): 신호 카메라는 교차로를 지난 쪽에 있음(8~25 m에서 약 85 %), "건너편·맞은편" 건물, 목록의 도로노선방향 칸(혼자서는 69 %). 무게는 글로 방향이 확실한 카메라에서 배웁니다.
- `--check`: 배우지 않은 지역에서 방향 글을 가리고 맞힙니다. 확실(95 % 이상)이 91.9 → 95.9 %, 전체 81.8 → 84.3 %. 다음에 고칠 때도 이걸로 비교합니다.
- `build.py`의 '아마' 기준 85 → 80 %(과속이면 뜨므로). '확실'은 글이 있는 카메라만 그대로입니다. 아는 비율 71.5 → 80.3%, 모름 6,095대.
- 이름 찾기 보강(`look()`): 지도가 조금 다르게 적은 이름(부안IC ↔ 부안IC교)을 5 km 안에서 찾고, 60 km 넘는 도시도 씁니다. 양끝을 다 찾은 카메라가 약 3,500대 늘었습니다.
- 안 된 것: 서울 TOPIS(과속·신호 카메라 없음), 네이버·아틀란·지니(공개된 방법 없음), data.go.kr 지역 파일(울산경찰청 15007049는 전국 목록과 같은 칸이고 울산은 이미 다 들어 있음, 성남시 15111663과 아산시 15040494는 방향 칸 없음).
- 제안만 함: 앱에서 최근에 뜬 카메라를 "반대 방향"으로 표시해 차가 기억하기(시안 필요).

## 21. 1.6.58 양방향 카메라

- 설치장소에 `↔`·`양방향`이 있거나, 도로노선방향이 3이고 한쪽 방향 글이 없으면 방향을 0(모름)으로 둡니다(`build.py` `both_ways()`). 1.6.55부터 약 100대를 한쪽으로 잘못 봤습니다.
- 3이라도 87 %는 `A→B`가 적혀 있어 글을 우선합니다. "안양방향"·"밀양방향"은 양방향이 아닙니다.
- '조용히'에서는 방향 모름과 같아 과속일 때만 뜹니다.

## 전화기 연동 (옛 이름 메시지·전화, 메시지 알림, 1.6.65, 도우미 0.15.0)

- 앱 `phone-message.js`, 도우미 `messages.js`, 안드로이드 앱 `native/hud-message`(빌드 `build.sh`, 결과 `native/redline-lead/hud-message.apk`).
- 안드로이드 앱의 서명 키는 저장소에 없습니다(공개 저장소). 프로젝트 파일 `messages/signing/`에 있고, 같은 키로 서명해야 설치된 앱이 업데이트됩니다.
- 차에서 확인할 것: 롤러(`0xb505`) 값이 오는지와 방향, 무선 안드로이드 오토 중에 폰이 차 주소에 닿는지, 순정 목록이 같이 열리는지. 먼저 설정 화면의 **시험 메시지**로 롤러부터 봅니다.
- 차에서 확인(1.6.69): 카톡은 HUD에 뜸, 일반 전화는 안 뜸. 원인: 사용자의 삼성폰은 울리는 일반 전화도 `android.callType` 2(통화 중)로 줍니다. 소리 상태(sound mode 1 = 울림)를 먼저 보도록 폰 앱 1.1(도우미 0.15.3)에서 고침. 보이스톡은 1로 옵니다.
- 1.6.70(사용자: 로그 안 쌓이게): `message.log`는 차의 문자·카톡·전화 확인(`phoneCheck`)이 켜졌을 때만, 폰 앱 기록은 앱의 **문제 찾기 기록**이 켜졌을 때만 남고, 끄면 지웁니다. 로그를 부탁할 때는 둘 다 켜 달라고 합니다.
- 1.6.71(폰 앱 1.2, 도우미 0.15.4): 이모지는 폰이 그려서 보내고(`Emoji.java`, 차 `phone-emoji.js`), 알림에 그림이 있으면 같이 보냅니다(`Photo.java`). 카톡이 사진과 이모티콘을 알림에 그림으로 넣는지는 확인 전: 폰 앱 최근 기록의 "a picture" / "picture: 190 x …" 줄을 봅니다. 시험 자료 `tests/cluster_redline/phone-picture.json`은 `OUT=파일`로 `PictureTest`를 돌려 만듭니다.
- 1.6.72(폰 앱 1.3, 도우미 0.15.5): 카카오 이모지는 알림에 "(슬픔)" 같은 이름으로만 와서 비슷한 이모지로 바꿉니다(`Kakao.java`, 공식 목록이 없어 모르는 이름은 글로 둡니다). 사진과 이모티콘 그림은 1.6.71에서 HUD에 나옵니다(사용자 확인). 안 나오는 그림이 있으면 최근 기록의 "pictures in it:" 줄에서 알림 어디에 그림이 있는지 봅니다.
- 1.6.73(폰 앱 1.4, 도우미 0.15.6): 인사 아래 오늘 일정(사용자가 시안 A 선택). 폰 `Plan.java`가 8일치를 보내고 앱 `phone-plan.js`가 데이터 폴더의 `phone-plan.json`에 저장합니다. 차에서 확인할 것: 무선 안드로이드 오토로 연결될 때 폰 앱이 Wi-Fi 연결을 알아채는지(폰 앱 화면의 "일정: …에 차로 보냄" 시각), 안 되면 다른 알림이 올 때 보냅니다(5분 간격). `tests/cluster_redline/phone-plan.json`은 `OUT=파일`로 `PlanTest`를 돌려 만듭니다.
- 1.6.74(폰 앱 1.5, 도우미 0.15.7): 롤러를 길게 눌러 답장(사용자: "길게 누르고 고르기", 문자도). 폰 `Reply.java`가 알림의 답장 액션으로 보내고, 폰이 메시지 뒤 3분 동안 `/msg/wait`로 차에 답장이 있는지 묻습니다. 차에서 확인할 것: 카톡·문자 알림에 답장 액션이 있는지(폰 앱 최근 기록의 "can be answered" / "no reply action"), 길게 누른 시간이 맞는지(`message.log`의 "let go after … ms"), 길게 누를 때 순정 기능이 반응하는지. 차 화면의 시험 메시지로 보내지 않고 연습할 수 있습니다.
- 1.6.77(폰 앱 1.6, 도우미 0.15.8): 답장 문구를 폰 앱에서 고칩니다(`Phrases.java`). 기본은 사용자가 정한 전화할게요 / 운전 중이에요 / 10분 뒤 도착해요. 바꾼 문구만 메시지와 함께 `replies`로 옵니다.
- 1.6.80: 주행 모드별 즐겨찾기(HUD·계기판). `mode-fav.js`가 지금 주행 모드의 설정을 만들어 워커의 `config`로 씁니다(저장된 설정은 그대로). `hudModeSetup`/`clusterModeSetup`의 `out`이 `fav1`~`fav5`입니다. 실차 확인 전.
- 1.6.78(폰 앱 1.7, 도우미 0.15.9): 폰 앱을 메시지 / 일정 / 연결 탭으로 나눴고(사용자가 시안 확인), 앱이 스스로 업데이트합니다(`Update.java`). 설치된 앱은 main의 `native/hud-message/latest.json`(`build.sh`가 씀)과 `native/redline-lead/hud-message.apk`를 봅니다. **main에 병합하는 순간 폰 앱이 배포되므로**, 폰 앱을 바꾸면 `versionCode`를 올리고 `build.sh`로 빌드한 두 파일을 같이 커밋합니다. 폰이 차의 도우미보다 먼저 새 버전이 될 수 있으니 옛 도우미와도 통해야 합니다. 폰에서 확인할 것: 묻지 않고 설치되는지, 삼성 보안 위험 자동 차단이 막는지, 업데이트 뒤 알림 접근이 이어지는지.
- 1.6.81(폰 앱 1.8, 도우미 0.15.10): 폰 앱의 "차와 연결됨"은 등록 여부가 아니라 차가 지금 답하는지입니다(`Car.reach`, 없는 페이지 `/msg/here`를 물어 404면 연결, 403 `off`면 차에서 꺼짐. 도우미는 바꾸지 않아도 됩니다).
- 1.6.83(폰 앱 1.9, 도우미 0.15.11): 메뉴 이름을 전화기 연동으로 바꾸고(사용자가 시안과 "차 위치 사용"을 고름) `linkKakao/Sms/Tel/Weather/Battery`로 하나씩 켭니다. 폰 `Link.java`가 3분마다 `/msg/link`로 배터리를 보내고, 답으로 받은 0.05도 단위 차 위치로 Open-Meteo에 물어 날씨를 보냅니다(20분마다). 앱 `phone-link.js`가 비·눈 소식과 배터리를 정합니다. 날씨는 위치가 밖으로 나가므로 기본 꺼짐이고 설정 내보내기에서도 뺐습니다. Open-Meteo의 기상청 모델은 2026-12 현재 중단이라 다른 모델이 쓰입니다. 비로 보는 기준은 1시간 0.2 mm·확률 50 % 이상(`WET_MM`, `WET_CHANCE`)이며 실제와 비교해 다듬어야 합니다. 차에서 확인할 것: 폰 앱 알림 탭의 "마지막으로 받은 때", 화면이 꺼진 폰에서도 3분마다 오는지.
- 1.6.85(폰 앱 1.10, 도우미 0.15.12): 사용자가 시동 후 연결까지 약 3분이라고 함. 폰의 재시도 간격을 5초·10초로 고정하고 앱이 도우미를 찾는 간격도 3초로 줄임. 폰 앱 연결 탭의 '마지막 연결'(차 Wi-Fi 시각 → 차 응답 시각)로 남은 지연이 차 Wi-Fi 쪽인지 우리 쪽인지 가른다. `lead-helper.js`가 `link` 줄을 버려 1.6.83·1.6.84에서 폰 날씨·배터리가 안 나오던 것도 고침: 새 이벤트 종류를 만들면 그 목록에도 넣을 것.
- 1.6.84: HUD 배치(`settings-ui.js` `arranging`). 레이아웃 요소와 HUD 기능을 한 화면에 두되 `layoutKind`(null / features)를 고른 쪽으로 바꿔 각자의 규칙을 그대로 씁니다. 사용자 결정: MGU에는 HUD 그림 없이 버튼만, 처음에는 하나씩만 보이기, 켜진 기능 보이기에서 고르지 않은 것은 흐리게(`dimon`) / 윤곽만(`boxon`, `arrange-boxes.js`), 저장 / 불러오기 대신 처음 위치로, 기능 버튼은 모두 보이고 꺼진 것은 회색, `기능 켜고 끄기` 버튼 하나로 기능 설정 자체를 켜고 끄기(`arrange-boxes.js` `switched`, 전 값은 `arrangeWas`). BC 페이지와 주행 모드의 마지막 단계도 같은 버튼을 쓰되 기능을 옮기는 버튼은 없습니다(기능은 공통 설정). 실차 확인 전. M 마크와 옆의 선은 사용자 결정으로 HUD와 계기판에서 완전히 뺐습니다(`*Mark*` 설정 키만 app.json에 남음). 기본 디자인도 텍스트 부가정보가 3~4개면 `RlReadA..D`로 하나씩 옮깁니다(`ownReads`, `readPlace`: 옆쪽 `AuxLeft/Right` 자리에 더함). 흐리게 / 윤곽만은 켜진 기능 보이기 전에는 흐리게 덮고 누를 수 없습니다.
- 1.6.89: M 마크 복원(사용자 요청, 1.6.84에서 뺀 것). 레이아웃 고르는 화면의 버튼 하나로 화면(HUD / 계기판)마다 켜고 끕니다. 스위치는 모든 디자인이 `<display>RlMarkHidden` 하나이고(`display-config.js` `markOn`), 기본 디자인의 `*MarkHidden`은 저장된 값이 모두 "보임"이라 읽지 않습니다. 옆의 선은 되살리지 않았습니다. 실차 확인 전.
- **새 설정 키는 `display-config.js`의 `defaults`에도 넣습니다.** 워커는 `DEFAULTS`에 있는 키만 읽어서, 빠지면 설정 화면에서는 바뀌어도 HUD에는 적용되지 않습니다(1.6.90의 `hudLaneArrows`, 1.6.97에서 고침). `lane-looks` 테스트가 확인합니다.
- 1.6.90: 차선 표시 자세히 설정에 깜빡이 화살표 켜짐 / 꺼짐(`hudLaneArrows`, 카페 사용자 요청을 사용자가 전함). 기본+와 8비트의 화살표만 없애고 뒤 램프는 남깁니다. 실차 확인 전.
- 1.6.91(폰 앱 1.12, 도우미 0.15.14): QR 없이 등록(사용자 요청, 카페 사용자가 등록에서 막힘). 전화기 연동 화면의 숫자 6자리(`share.msg.digits`)와 폰 앱의 차 찾기(`Pair.java`: 게이트웨이 먼저, 그다음 같은 대역 /24의 18889 포트 `/msg/find`). 숫자만으로는 같은 Wi-Fi의 남이 맞혀 볼 수 있으므로 키는 SPEKE(`pair.js`, `Digits.java`, RFC 3526 group 14)로 넘깁니다. 두 쪽의 계산은 `phone-pair.test.js`와 `DigitsTest.java`가 같은 값으로 확인합니다. 차의 Node 8은 `createDiffieHellman`이 소수 검사로 느려질 수 있어 `getDiffieHellman('modp14')`의 `computeSecret`만 씁니다. 실차 확인 전: 차 Wi-Fi에서 찾는지, 무선 안드로이드 오토 중에도 찾는지.
- 1.6.92: eDrive 프리셋이면 전기로 달릴 때도 측후방·위험 알림·주행 요약이 됩니다(카페 PHEV 사용자 제보, `electric-drive.js` `driveOn`: 3 km/h부터, 3분 서 있을 때까지, rpm 0이 계속 올 때만). 엔진이 꺼져 있을 때 BDC가 D347에 답하는지는 PHEV 실차 확인 전. 전기 출력 게이지는 시안 단계이고, 값은 Efficiencytainment2 `statusPowerRelativHybrid`(원본 `apps/edrive`가 앱 권한으로 읽음)입니다.
- 1.6.93: 전기 출력 값 확인(`electric-check.js`, QR 로그 수집, eDrive 프리셋만). 사용자가 게이지 시안 B(가운데 0, 왼쪽 충전, 오른쪽 출력)를 골랐고, PHEV 사용자의 화면 사진(지금 값·최대값, 전기 주행 중 측후방 응답 수)을 받은 뒤 게이지를 만듭니다. 켠 동안에는 문자 확인·길안내 로그의 안내 줄 자리에 값이 나옵니다.
- 1.6.94: BC 모드 화면 섞임 수정(1.6.89 검증에서 찾음). `driver-profiles.json`에는 늘 공통 화면만 저장하고(BC 페이지 값은 기록하지 않음) 마지막 운전자를 `last`로 남깁니다. `bcCommon`은 여전히 차 하나에 하나이고, 운전자가 바뀔 때 `BC.forDriver`가 새 운전자 것으로 바꿉니다. BC 페이지 설정은 `bcBegin` / `editEnd`가 전후 설정을 되돌리고, 설정 중 앱이 꺼지면 저장해 둔 `bcEditBefore`로 다음 시작 때 되돌립니다(`recover`). 테스트 `bc-mix`. 실차 확인 전.
- 1.6.95: QR 로그 화면에서 문자·카톡·전화 확인(`phoneCheck`)과 길안내 로그(`phoneCapture`)를 뺐습니다(사용자). `display-config.js`가 늘 꺼짐으로 정리하고 앱·도우미 코드는 남아 있습니다. `message.log`는 이제 경고 기록(`roadLog`)을 켜면 남습니다(1.6.70의 `phoneCheck` 대신). 로그를 부탁할 때는 경고 기록과 폰 앱의 문제 찾기 기록을 켜 달라고 합니다. 도우미의 휴대폰 페이지(`share.js`)에는 두 로그 줄이 아직 있으니 다음 도우미 버전에서 뺍니다.
- 1.6.98(폰 앱 1.13, 도우미 0.15.15): 폰에서 HUD 화면 6개를 만들어 저장하고 차에서 받아오기(사용자 요청: 즐겨찾기, BC 모드, 모든 주행 모드에 버튼, 연결된 동안에만, 작은/큰 HUD 구분). 차는 폰을 부를 수 없어 폰이 `/msg/screens`로 물어보고 차가 10초까지 붙잡아 둡니다(`screens.js`, 폰 `Screens.java`). 차 앱은 `phone-screens.js`(어떤 설정이 화면인지, 값 검사)와 `settings-ui.js`의 `phoneGet`. 폰 배터리로 자는 동안에는 연결이 끊긴 것으로 보일 수 있습니다(충전 중에만 깨어 있음). 실차·실제 폰 확인 전.
- 1.6.99: BC 화면의 받아오기는 기능까지(사용자 결정: 공통 / 이 화면만 버튼 시안은 거절, "설정한 거 그대로 저장되어 노출, 다른 BC는 이전 설정, 즐겨찾기 모드랑 비슷하게"). `bcHudPages`의 페이지에 `features: {v, places}`(기본값과 다른 것만)를 두고, `bc-features.js`의 `PageFeatures`가 HUD가 BC 모드로 그 페이지일 때만 설정 위에 겹칩니다(`mode-fav.js`처럼 저장된 설정은 안 바뀜). `features`가 없는 페이지는 공통 기능. 차에서 그 페이지를 설정할 때는 `bcBegin`이 기능을 실제 설정에 잠깐 올리고 `editEnd`가 되돌립니다. 경고와 전화/메시지도 폰에서 정한 대로 하기로 함(제 판단). BC 페이지는 누른 횟수로 세므로 어긋나면 다른 페이지의 기능이 나옵니다. 실차 확인 전.
- 1.6.100: AR 길안내 부가정보 3·4 겹침(사용자 제보). `rl-hud-x.js` `arPlaces`가 한쪽의 둘을 가장 넓은 값(88.88과 단위) 기준으로 놓아 값이 바뀌어도 움직이지 않습니다. 순정 ACC 자리(`PS.ACC`)는 폰에서 정했을 때만 화면에 들어가고, BC 페이지와 주행 모드는 공통 자리를 씁니다. 폰 앱 1.14는 1.6.103(도우미 0.15.16)로 나갑니다. 추천 배치는 `spread.js` `all`(계속 떠 있는 기능 8가지를 모두, 60 %까지 줄여 가며 놓음. 겹침이 없으면 예전 `small-hud.js` `arrange` 결과 그대로), 처음 켠 기능의 빈자리는 `one`이고 폰 앱도 같은 코드를 씁니다. 가끔 뜨는 것(문, 메시지, 주차 레이더, 경고)은 옮기지 않습니다. PC에서 가장 느린 경우 약 0.35초이고 차에서는 재지 않았습니다. 폰의 배치 규칙은 `engine.js` `grab`(손가락이 잡는 것) / `tapped` / `sides`. 실차 확인 전.
- 1.6.102: 차선 표시 자세히 설정에 앞차 속도 차이 켜짐 / 꺼짐(`hudLaneClosing`, 사용자 요청). `LaneOverlay.tick`에서 `lead.closing`만 지우므로 거리·경고색·소리는 그대로입니다. 1.6.101은 서명을 기다리던 폰 앱 1.14(PR 423)의 번호라 건너뛰었습니다. 실차 확인 전.
- 1.6.104(도우미 0.15.17): QR 로그 화면에서 경고 기록·놓침 저장을 뺐습니다(사용자). `policy.js`가 `roadLog`를 늘 꺼짐으로 정리하므로 road-alerts.log와 message.log는 더 쌓이지 않습니다. 코드는 남아 있어, 끼어들기 기준을 다시 맞추거나 메시지 문제를 찾아야 하면 그 줄과 화면의 줄을 되살립니다. 그전에는 사용자에게 이 로그를 부탁하지 않습니다.
- 1.6.105(폰 앱 1.15, 도우미 0.15.18): 숫자 닉시관(사용자가 시안을 보고 고름, 버튼은 M 마크처럼). `nixie.js`가 글자를 한 번 그려 두고 다시 씁니다. `bold-text.js`의 `look`이 기어·회전수·시계·속도 중 **흰색** 숫자만 바꾸므로 경고색은 원래 굵은 숫자입니다. 스위치는 `hudRlNixieHidden`(false가 켜짐)이고 M 마크와 함께 `display-config.js` `SWITCHES`에 있어 BC 페이지와 주행 모드마다 따로 저장됩니다. 낮/밤은 `evening.js` `night`(저녁 모드와 무관, 위치가 없으면 서울). 저녁 모드의 B / RB / GB는 주황에 파랑이나 초록을 더하므로 닉시관 색도 바뀝니다. 폰 앱에 M 마크 켜기·옮기기도 넣음(`engine.js` `extras`). 실차 확인 전: 맑은 낮에 회전수가 읽히는지. AR 길안내 자리는 300 × 200에서 빈 둘레를 뺀 212 × 142입니다(`ar-nav.js` `BOX`, 화살표와 동 이름의 자리는 그대로). 회전 화살표 모양을 바꾸면 `ar-nav-layout` 테스트가 자리를 벗어나는지 봅니다.
- 1.6.106: 길안내 로그를 다시 넣었습니다(사용자: 순정 안내에 다다음 안내를 넣으려는 값 확인). 스위치는 새 키 `navLog`이고 `display-config.js`가 `phoneCapture`를 여기에 맞춥니다. 받은 nav-capture.log에서 볼 것: `event turn`에 회전이 둘 이상 오는지와 `d`(목적지까지 거리)의 차이가 두 회전 사이 거리인지, `camera full`에 좌표·방향·종류가 있는지(없으면 `here`의 차 위치 + 거리로 추정). 값이 맞으면 `route-events.js`의 `nextTurn`(250 m)을 순정 내비에만 다시 쓰고 `worker.js`의 `thenTurn`에 넣습니다. 시안을 먼저 보여 줍니다. 위치가 든 로그이니 저장소에 올리지 않습니다.
- 1.6.107(폰 앱 1.16, 도우미 0.15.19): 순정 속도·표지·ACC 자리를 사용자의 HUD 격자 사진(2026-12-26)으로 쟀습니다. `spread.js` `stockSpeed`(222, 328, 124 × 52), `stockSign`(153, 325, 55 × 55), `display-config.js` `ACC_AREA`(228, 173, 112 × 155). `hudAccOffset*`는 여전히 가운데(344, 145) 기준이고 기본값만 -116, 28이라, 전에 저장한 자리는 그대로입니다. ACC 그림은 대기 상태만 찍혀 있어 앞차 그림이 더 위로 가는지는 확인 전입니다. 폰 앱의 고르기는 `engine.js` `grab`(누른 곳의 것)과 `tapped`(다시 누르면 다음 것), 목록에서 고르면 `held`로 통째로 끌립니다.
- 1.6.108(폰 앱 1.17, 도우미 0.15.20): 폰 배치 화면의 목록에서 고르면 누른 단추가 손가락 아래에 그대로 있습니다(`app.js` `choose`, 사용자 요청). 그림에서 고르면 전처럼 맨 위(크기)로 갑니다.
- 1.6.109(폰 앱 1.18, 도우미 0.15.21): 폰 꾸미기의 탭 순서를 디자인, 표시 항목, 배치로 바꿨습니다(사용자 요청, `app.js` `DESIGN`/`ITEMS`/`PLACE`).
- 1.6.110: 즐겨찾기가 전화·카톡·문자(`linkTel/linkKakao/linkSms`) 켜짐도 저장합니다(사용자 요청). 등록할 때 켜짐도 늘 적으므로(`settings-ui.js` `FAV_LINKS`), 값이 없으면 1.6.110 전에 등록한 칸이고 지금 설정을 그대로 씁니다. `hudMsg`, 날씨, 폰 배터리는 공통이고 운전자별 설정과 기본값 되돌리기는 이 세 값을 건드리지 않습니다. 실차 확인 전.
- 1.6.111: 처음 설정 도우미(사용자가 시안을 보고 고름). 질문과 답이 뜻하는 설정, 그림은 `first-setup.js`, 화면과 적용·되돌리기는 `settings-ui.js`의 `helper...`. 새로 설치할 때만 `migrate.js`가 `_setupHelper`를 `new`로 두고 `main.js`가 한 번 엽니다. 되돌릴 값은 `helperUndo`(바뀐 키의 전 값만, 마지막 한 번). HUD가 BC 페이지를 보이는 중이면 적용 전에 그 페이지를 저장하고 `bcFollow.stale`로 표시합니다. 안 그러면 BC 모드를 나갈 때 도우미가 고른 화면이 그 페이지에 저장됩니다. 설정 화면은 HUD 전체를 그리는 코드를 불러오지 않으므로 그림은 선으로 따로 그립니다(`sketch`). 새 HUD 기능을 도우미에 넣으려면 `FEATURES`에 한 줄을 더합니다. 실차 확인 전.
- 1.6.112(폰 앱 1.19, 도우미 0.15.22): 저장한 화면을 QR 사진이나 코드로 나눕니다(사용자 요청, 시안 확인). 코드는 `native/hud-message/web/share.js`(`#hr1.`): 기본값과 다른 값만 담으므로 **설정의 기본값을 바꾸면 이미 올라간 코드의 뜻이 바뀝니다.** `phone-share` 테스트가 막고, 바꿔야 하면 옛 값을 `WAS`에 넣습니다. 공유하는 설정이 새로 생기면 `fixtures/share-hr1-defaults.json`에 추가합니다. 차의 **받기 전으로**는 `screen-undo.json`(`settings-ui.js` `screenTaken`/`screenBack`)이고 HUD 위치·크기에서 받아온 것만 해당합니다. 폰과 실차 확인 전입니다.
- 1.6.113: 카페의 530e 사용자 의견(사용자가 시안을 보고 고름). `hv-battery.js`가 배터리 유닛(0x07, 읽기 전용 `22 DDBC`, 없으면 `E5CE`)이 잔량을 답하면 eDrive 차로 기억합니다(`<data>/edrive.json`, 최대 4번 묻고 그만둠). 차량 종류 설정은 바꾸지 않습니다. `electric-power.js`가 순정 eDRIVE 바늘 값을 막대로 바꿉니다: 15는 빈 값, 10 또는 지금까지 가장 큰 값이 가득. **눈금은 추정이라 530e에서 전기 출력 값 확인 화면의 최대값을 받으면 `FULL`을 맞춥니다.** 48V 마일드 하이브리드도 잔량을 답할 수 있어, 바늘 값이 온 적이 있어야 파란 막대가 나옵니다. 순정 내비 차선은 `Guidance.currentLaneGuiding`이며 앱이 회전을 그릴 때만 옆에 붙입니다. 모두 실차 확인 전. 폰 앱은 다시 만들지 않았습니다(폰 그림에는 새 항목이 없음).
- 1.6.114(도우미 0.15.23, 값 확인): 아이폰에서 계기판 음악 화면에 음표만 나옴(사용자). 음표는 곡은 왔지만 표지가 없을 때 나옵니다(`cover-fill.js` `note`). 도우미가 표지를 읽는 폴더는 Android Auto와 USB 두 곳뿐이고(`probe.js` `COVER_DIRS`) CarPlay 표지의 위치와 형식은 확인된 적이 없습니다. `cover-log.js`가 프로브 로그가 켜진 동안 probe.txt의 *album cover check*에 곡마다 항목 길이(1024바이트에서 잘리는지), 표지 파일 위치·크기·형식, 읽기 결과를 남깁니다. 블루투스(4·5)는 사용자 결정(0.14.22)대로 읽지 않으므로 음표가 나왔다면 CarPlay일 가능성이 큽니다. probe.txt를 받으면 원인에 맞게 고칩니다.
- 1.6.115(도우미 0.15.24): 사용자의 probe.txt(2026-12-26)로 CarPlay 표지는 `/tmp/mediaramdisk_hu/covers/cover_MGU_MediaEngineWifi_<n>.jpg`(베이스라인 JPEG 544 × 544)로 확인해 `COVER_DIRS`에 넣었습니다. CarPlay는 새 곡의 제목을 먼저, 표지를 약 1초 뒤에 보내므로 표지가 없거나 오류여도 `COVER_WAIT_MS`(1.5초) 동안 앞 표지를 둡니다(`worker.js`). 차에서 확인할 것: 표지가 나오는지, 곡이 바뀔 때 음표가 끼지 않는지.
- 1.6.116(폰 앱 1.20, 도우미 0.15.25): 부가정보 `phoneCharge`(사용자가 시안에서 앞면이 차오르는 휴대폰을 고름). 값은 `phone-link.js` `charge()`(30분 안에 들은 것만, 전화기 연동이 꺼지면 없음)이고 그림은 `aux-draw.js` `phoneGauge`입니다. 다른 레이아웃은 각자의 막대로 그립니다. 아이폰은 폰 앱이 없어 안 됩니다. 차 목록의 `ProjectedModesProperties.batteryStatusUpdate`가 폰 배터리인지는 확인된 적이 없습니다.
- 1.6.117: 다다음 안내(사용자가 시안 A를 고름)를 순정 내비에만 다시 넣었습니다. 값은 `route-events.js` `nextTurn`, 자리는 `display-config.js` `navRect('Then')`(방향 파트를 따라감, 새 파트 아님), 스위치는 새 키 `navThen`(`hudNavThen`은 계속 꺼짐). 앞유리에 보이는 범위(x 681까지)가 방향 파트의 오른쪽 끝과 같아서 "그다음"을 거리 위에 올렸습니다. 순정 내비는 회전을 5~6개, 카메라는 거리와 제한속도만(좌표·방향·종류 없음), 차선은 차선별 방향과 추천 차선까지 보냅니다(2026-12-26 기록). 길안내 로그의 `event tunnel`은 `INCLUDE_TUNNELS`로 따로 묻는 값 확인용입니다. 차에서 확인할 것: 다다음 안내가 나오는지, `event tunnel`에 터널이 오는지(거리, 길이).
- 1.6.119: 끼어들기, 보행자·자전거 경고를 차선 표시에서 떼어 위험 알림에 넣었습니다(`hudCutin`, `hudVru`, 사용자 말대로 기본 켜짐). 차선 그림이 보이면 거기에, 아니면 `danger-hud.js`의 `road` 배지로 나옵니다. 끄면 판단하지 않으므로 소리도 없습니다. 예전 `hudRoadAlerts`가 꺼짐이던 사용자는 둘 다 꺼짐으로 시작합니다. 앱이 이 값 때문에 기본으로 속도(`statusCarSpeed2`)를 구독합니다.
- 1.7.0(폰 앱 1.21, 도우미 0.15.26): 폰 꾸미기의 표시 항목에서 기능의 자세한 설정까지 합니다(사용자가 시안 확인, "폰앱으로 설정 자체를 다 해버리게"). 기능별 줄은 `native/hud-message/web/options.js`, 펼치는 목록은 `app.js` `feature()`. 새 설정을 기능에 넣으면 `options.js`에도 넣습니다. 공기압·온도 같은 기준값(`phone-screens.js` `LIMITS`)은 폰에서 고른 것만 화면에 담기고, 없으면 차의 값이 남습니다. 공유 코드에는 넣지 않습니다. `arrangeWas`(끈 기능이 기억하는 값)도 화면에 담깁니다. 즐겨찾기에는 담기지 않습니다. BC 화면의 `features.left`는 그 화면이 갖지 않고 공통 설정을 따르는 키입니다(`limits`는 `LIMITS` 전부, 없으면 1.7.0 전에 만든 화면). `hudCarAlerts`는 `speed+camera`처럼 섞을 수 있습니다(`display-config.js` `alertHas`). 실차·실제 폰 확인 전입니다.
- 1.6.122: 카페 사용자가 스포츠·컴포트·에코를 모두 순정 표시로 두었는데 "HUD 지금: 레드라인 표시 중"이라고 제보. 설정대로 움직인 두 경우에서 재현됩니다: 길안내 중(`navDisplayMode` 기본 `all`이라 순정 모드에서도 길안내는 레드라인, `renderRpm` false)이거나, 어댑티브처럼 '그 외' 모드가 레드라인일 때. 어느 쪽인지는 모릅니다. `settings-ui.js` `hudStatus`가 지금 주행 모드와 길안내만인지를 말하고, 즐겨찾기는 사용자 결정으로 **HUD 표시 설정 창(디자인은 제외)과 계기판을 빼고** 모두 불러옵니다(`mode-fav.js` `STAY`). HUD 모양은 등록할 때 보이던 화면입니다: `favNowValues`(지금 모드의 화면·즐겨찾기·BC 페이지, 순정이면 공통 화면), 저장은 `favText`(version 2, `hudModeSetup`은 모두 redline), 불러오기는 `favChanges`. 계기판 값은 계기판 모드별 즐겨찾기용으로 저장만 합니다. 예전 칸(version 1)을 모드에 쓰면 예전처럼 그 칸의 모드별 표시를 따릅니다. 실차 확인 전.
- 1.7.1: 에이전트잼이 1.6.122에서 찾은 문제. 즐겨찾기를 불러온 직후 미리보기(`hud:Design@…~on`)를 `faintPart`가 "옮기는 중인 부분"으로 봐서 HUD 전체가 35 %로 흐렸습니다. `Design`도 `Screen`·`Grid`처럼 화면 전체 미리보기로 봅니다. 새 전체 화면 미리보기를 만들면 `faintPart`의 목록에도 넣으세요.
- 1.7.2(폰 앱 1.22, 도우미 0.15.27): 끼어들기, 보행자·자전거 경고는 최대 2초(`road-alerts.js` `SHOW_MS`). 공기압, 빙판·타이어 차가움의 기본값을 10초로 바꾸고(공유 코드는 `share.js` `WAS`가 옛 기본값을 지킴) 엔진 예열에 `hudWarmShow`를 넣었습니다(기본 10초, 배지만 사라지고 레드존은 데워질 때까지). 엔진 예열은 위험 알림 안으로, 신호등은 길안내 표시 설정 탭으로 옮겼습니다. 폰의 묶음은 `engine.js` `GROUPS`(위험 알림, 길안내): 묶음 스위치는 켜져 있던 것만 되살립니다. 길안내 네 가지는 `hudNavigationEnabled`로 함께 끕니다(모두 사용자가 정함). 언제 켜지는지 한 줄 설명은 `when.js`에 모았습니다(차 앱과 폰 앱이 같이 씀, 기능을 더하면 여기도). 겹치는 표시 가려짐: `hudPdcClear`, `hudCarAlertClear`(기본 켜짐), `hudDoorClear`, `hudDangerClear`(기본 꺼짐, `controller.overAvoid`). 깜빡이와 측후방은 주차 레이더일 때만 가려집니다.
- 1.7.3(폰 앱 1.23, 도우미 0.15.28): 폰에서 바꾼 기능 설정은 저장할 때 모든 화면과 새 화면에 들어갑니다(사용자가 카드에서 고름). `engine.js` `Engine.common` / `withCommon`, `app.js` `save()`. 디자인, 부가정보, 위치·크기는 화면마다 따로입니다. 폰을 눕히면 그림만 전체 보기: `app.js` `turned()`, `MainActivity.full()`.
- 1.7.4: 주행 모드 화면(`hudModeSetup`의 `screen.features`)과 BC 페이지(`bcHudPages`의 `features`)가 **완료**를 누를 때의 기능까지 저장합니다(사용자 요청: 설정할 때의 기능을 물고 와서 저장). 형식은 1.6.99와 같고 `bc-features.js` `PageFeatures`가 겹칩니다. 다시 열면 저장된 기능이 나오고, 메뉴에서 정한 기능은 **공통 기능 가져오기**(`featTake`)로 넣습니다. 예전에 저장한 것은 `features`가 없어 공통 기능을 씁니다. `phone-screens.js` `OWN`의 설정(단속 카메라 목록, `navThen` 등)과 소리는 화면마다 저장되지 않습니다.
- 1.7.5(도우미 0.15.29): 직접 받은 단속 카메라 파일을 폰에서 올려 그 차에서만 목록을 채웁니다(사용자가 시안 확인). 도우미 `cams.js`(`/cams`, `speedcam.bin` 또는 zip을 읽어 앱 데이터 폴더의 `my-cams.bin`으로 저장), 앱 `speed-cams.js` `Merge`(100 m 안에 없는 카메라 추가, 방향 모름은 25 m 안 값으로 '아마'), 화면 `carCams`·`carCamsQr`·`carCamsFile`. **화면, 문서, 파일 이름에 회사 이름을 쓰지 않습니다(사용자 요청). 이런 파일이나 거기서 옮긴 값은 저장소, 테스트 자료, 배포 목록에 넣지 않습니다.** 배포 목록은 공공데이터와 지도로만 고칩니다: `tools/speed-cams/places.py`가 도로에서 30 m 넘게 떨어진 카메라를 목록의 도로 이름으로 옮깁니다. 만드는 순서는 `fetch.py`/CSV → `overture.py` → `places.py` → `directions.py` → `sections.py` → `build.py`.
- 1.7.6(폰 앱 1.24, 도우미 0.15.30): 같은 파일을 폰 앱의 연결 탭에서 올립니다(사용자 요청). 폰 `Cams.java`, 도우미 `messages.js` `/msg/cams`: 본문은 base64가 아닌 바이트이고, 첫 줄이 `{id, cams}` JSON, 그 뒤가 파일입니다. 등록한 폰의 키로 확인하므로 차 화면이 닫혀 있어도 받습니다.
- 1.7.7(폰 앱 1.25, 도우미 0.15.31): 폰 배치에 X·Y 좌표와 상하좌우 버튼, 눕힌 화면에는 그림 밑 한 줄에 크기·좌표·버튼(사용자 요청: 눕혀도 보이게, 버튼이 자리를 많이 차지하지 않게). `engine.js` `spot()`/`nudge()`, `app.js` `sizeRow`/`moveRow`/`lowBar`, 줄 높이는 `BAR`(app.css `.bar`와 같게). 좌표는 차의 배치 화면과 같은 값(OffsetX/Y)입니다. `policy.js`가 길안내 화살표(`hudNavOffset*`)만 10 단위로 맞추던 것을 1로 바꿨습니다(전체 HUD와 계기판 위치는 그대로 10).
- 1.7.8(폰 앱 1.26, 도우미 0.15.32): 폰 앱이 없어도 공유받은 화면을 넣습니다(사용자가 시안 확인, 버튼 이름 "화면 받기"도 사용자가 정함). 도우미 `screen-in.js`(`/screen`, 폰이 `jsqr.js`로 사진의 QR을 직접 읽고 코드만 보냄, 앱 데이터 폴더의 `screen-in.txt`), 앱 `share-code.js`(`hr1` 코드, 폰 앱의 `web/share.js`와 같이 씀), 화면 `drawPhoneGet`(`drawQrCode`·`drawQrGot`·`drawPhoneList`). 공유 코드는 **기본값과 다른 값만** 담으므로 앱의 기본값을 바꾸면 전에 공유한 사진도 그 값이 달라집니다. 페이지는 PC의 Chromium에서만 확인했고 아이폰과 실차는 확인 전입니다.
- 1.7.9: HUD·계기판 표시 설정을 "화면 먼저 고르기"로 바꿨습니다(사용자가 시안을 보고 "둘 다 만들기"를 고름). 첫 화면과 메뉴는 `settings-deco.js`(설정 화면에 섞어 넣음), 모드가 공통과 다른 것만 저장하는 규칙은 `mode-own.js`(`hudModeSetup`의 `over`). 1.7.4~1.7.8의 통째 저장(`screen.features`)과 폰에서 받은 화면(`from`)은 통째로, 1.7.3까지의 레이아웃만 있는 `screen`은 공통 기능을 따릅니다. **계기판에는 공통이 없고, 웨이즈 양보는 계기판에만 모드마다 있습니다(사용자가 정함).** 테스트에서 메뉴를 여는 방법은 `tests/cluster_redline/screens-menu.js`. 폰 앱은 바꾸지 않았습니다(사용자 결정). 실차 확인 전입니다.
- 1.7.10(폰 앱 1.27, 도우미 0.15.33): 카톡, 문자, 전화가 기능 줄과 폰의 표시 항목에 따로 있습니다(사용자 요청: "그냥 기능들이랑 동일하게 동작하게"). `arrange-boxes.js` `FEATURE_PARTS`의 `Kakao`·`Sms`·`Tel`(종류 `msg`)이 자리 하나(`hudMsg*`)를 같이 쓰고, 미리보기 표시는 셋 다 `hud:Msg@`입니다. 전화기 연동(`hudMsg`) 자체는 화면마다 저장되지 않습니다. 그래서 연동이 꺼진 채 주행 모드 하나에서 켜면 다른 모드에도 공통 설정대로 나옵니다.
- 1.7.11(폰 앱 1.28, 도우미 0.15.34): 위험 알림을 한자리로 합쳤습니다(사용자가 정함: 엔진 예열은 합치고, 과속·카메라와 문 열림은 따로. 둘은 두 줄, 셋부터 두 줄씩 번갈아. 끼어들기·보행자·자전거는 바로 끊고 혼자). `danger-hud.js`의 `itemsOf`(두 개씩 묶음), `choose`, `hold`, `beside`. 겹치는 표시 숨김은 새 설정 `hudDangerHides`(기본 켜짐)이고 `hudDangerClear`와 `hudWarmOffset*`은 이제 쓰지 않습니다. 기능 줄 묶음은 `settings-ui.js`의 `FEAT_ROWS`, 폰은 `engine.js`의 `HEADS`입니다. 실차 확인 전입니다.
- 1.7.11의 나머지: M 마크는 꺼져 있어도 배치 화면의 레이아웃 줄에 있습니다(`isMark`, `withMark`). 위치·크기 미리보기는 가끔만 나오는 표시를 흐리게 같이 그립니다(`faint.js`, 각 오버레이의 `faint`). 새 기능에 가끔만 나오는 글씨가 있으면 미리보기에도 흐리게 넣습니다(사용자 요청). 저장·공유 그림은 `faint.without`으로 뺍니다.
- 폰 앱 1.28의 표시 항목은 차의 기능 배치 화면과 묶음·순서가 같아야 합니다(사용자 요청). `engine.js`의 `FEATURES`와 `HEADS`. 길안내 전체 스위치는 없앴습니다. 차에만 있는 설정: 앞차 거리 보정·레이더 단위, 단속 카메라 출처, 경고 소리, 가운데 수납함 USB, 전화기 연동의 날씨·배터리, Waze 가리기.
- 1.7.12(폰 앱 1.29, 도우미 0.15.35): 폰 앱 꾸미기 → 배치(사용자 요청). 여러 개 선택은 `engine.js` `several/pick/groupMove`(간격 유지, 먼저 끝에 닿는 것에서 멈춤), 가로·세로 크기는 `setAxis`(차의 `sizeAxis` 규칙 그대로), 카톡·문자·전화는 `movable()`에서 하나. 알림 배지의 테두리와 배경은 위험 알림 `hudDangerBox`, 과속·카메라 `hudCarAlertBox`로 따로(`badge-box.js`, 처음 값 `same`은 예전 `hudBadgeBox`를 따름. 날씨는 모양에서). 자동 회전이 꺼져 있어도 **가로모드 전환** / **세로모드 전환** 버튼으로 돌립니다("가로로 크게"는 크기로 읽혀서 바꿈). `app.js` `lay()`, `MainActivity.turn()`: 화면을 나가거나 폰을 세워 들면 폰 설정대로 돌아갑니다.
- 1.7.13(폰 앱 1.30, 도우미 0.15.36): HUD 레이아웃 **선택 안 함**(사용자 요청, `rl-none`, HUD만). 요소가 없는 레이아웃이라 `faceVisible`이 거짓이고 HUD는 순정 그대로, 기능 오버레이만 나옵니다. 배치의 레이아웃 줄과 M 마크·닉시·부가정보 버튼은 나오지 않습니다.
- 1.7.14: 순정 표시인 주행 모드에서는 앱 표시를 HUD에 하나도 띄우지 않습니다(카페 제보 뒤 사용자가 카드에서 "순정이면 모두 숨기기"를 고름). `display-config.js` `stockHud`, `worker.js` `stockOnly`가 `overlay-hold.js`로 모든 오버레이를 숨기고 `outputs.js` `hudStock`이 길안내를 막습니다. 새 HUD 오버레이는 `hudClient`로 만들어야 같이 숨습니다. 소리와 값 읽기는 그대로입니다. 처음 설정 도우미의 순정 표시도 순정만입니다(사용자: 순정 표시면 순정이라는 뜻). 알림 질문을 건너뛰고 기능 설정은 건드리지 않습니다. 순정 HUD에 기능만 띄우는 길은 `rl-none`(선택 안 함)입니다. 테스트 `stock-only`. 실차 확인 전.
- 1.7.15(폰 앱 1.31, 도우미 0.15.37): 엑셀 게이지(`eco`)를 연비 게이지(`fuel`)와 같은 크기와 자리로(사용자 요청). `rect`가 `fuel`의 `extent`로 놓습니다(`fitted`).
- 1.7.16(폰 앱 1.32, 도우미 0.15.38): 디젤 DPF(카페 요청, 사용자가 시안 확인). `dpf.js`가 엔진 유닛(0x12)에 22로 물어 읽기만 합니다. 디젤 인식은 F150의 SGBD 번호(`DIESEL` 목록, `diesel.json`에 기억), 앱 안에서는 `D.isDiesel()`/`setDiesel`(`setSmallHud`처럼 모듈 값)로 알림·부가정보·설정 줄을 거릅니다. 저장된 값은 거르지 않습니다(`auxConfig(value, true)`). 부가정보 화면의 순서 번호는 `D.METRICS`가 아니라 `D.metricsNow()`입니다. 폰에는 `screenNow`의 `diesel`로 알립니다. **실차 확인 필요**: 디젤 차의 재생 전후 문제 신고 파일(`dpf:` 줄)이 있으면 됩니다. 목록에 없는 엔진 번호면 차량 종류를 디젤로 고르면 나옵니다.
- 1.7.17: 추천 차선 바탕색(카페의 카플레이 사용자 요청, 사용자가 시안 A를 고름). `currentLaneGuiding`의 `recommendedCarPositionLaneIndex`(0이 맨 왼쪽)를 `lane-guidance.js`가 읽어, 갈 수 있는 차선이 둘 이상일 때만 그 차선에 `best`를 붙입니다. `lane-draw.js`와 내비 집중 레이아웃(`rl-hud-x.js`)이 바탕을 칠합니다. 순정 내비는 번호가 늘 255이고 추천 차선 하나에만 `isHighlighted`가, 갈 수 있는 다른 차선에는 `directionsToFollow`만 옵니다(2026-12-24·26 nav-capture.log의 179개). 그래서 그 차선들도 밝게 켭니다. 카플레이 근거 기록은 appsKOR_fork의 `redline-nav-carplay-2026-11-09.txt`입니다. **차에서 확인할 것: 이 번호가 카플레이 화면의 추천 차선과 같은지.** 폰 앱과 도우미는 그대로입니다.
- 1.7.18: 카페 PHEV 사용자 제보(가속 중 4단에서 막대가 가득 찼다가 5단 60 km/h에서 사라짐). 원인 값은 모름: 0, 15, 눈금이 10에서 100으로 바뀐 것이 후보입니다. 사진의 EV 글자가 하늘색이라 마지막 유효 값은 충전이었고, 회생 막대는 약 0.46이라 가득=10과 맞지 않습니다. 추정으로 막대를 붙잡아 두지 않고 `electric-check.js`가 `gone`(사라진 순간)과 `recent`를 남깁니다. **사진을 받으면 `electric-power.js`의 `FULL`과 15 처리를 맞춥니다.** 음악 한 줄: 'change'에서 가려진 순간(null)마다 같은 곡이 새 곡이 되던 것을 소스별로 기억하게 고쳤습니다(`music-overlay.js`). 재생 중(01)을 본 적 있는 소스만 멈추면 숨깁니다(1.5.79: 음악 중에도 '재생 안 함'인 차가 있음). 실차 확인 전.
- 1.7.19(폰 앱 1.33, 도우미 0.15.39): 배치에서 고른 것의 크기 줄(전체·가로·세로)은 `app.js` `edit.fit`으로 `.top`에 고정(목록에서 고르면 그림 뒤로 숨던 문제). 다다음 안내 화살표는 글로우면 `nav-glow.js` `figure`로 그립니다.
- 1.7.20(폰 앱 1.34, 도우미 0.15.40): 즐겨찾기 줄의 화면 받기를 뺐습니다(사용자가 시안 확인). `FAV_COLS` 3, `phoneOpen`의 대상은 hud·mode·bc만. 글로우 다다음 안내 화살표는 0.38배(칸 아래가 잘리던 것).
- 1.7.21: 카페 제보(시동 인사에 493 psi). 차는 공기압을 **차에 설정된 단위**로 0.1씩 보냅니다(psi 차는 340 = 34.0 psi). 늘 bar로 읽던 것을 `aux-info.js` `toBar`가 네 바퀴 중 가장 큰 값으로 단위를 가려(6.5 이하 bar, 90 이하 psi, 그 위 kPa) bar로 바꿉니다. 포크의 `redline/tyres.js`, `car_vitals`와 같은 근거입니다. 부스트(`displayBoostPressure`)도 psi 차는 0.1 psi씩 온다고 Car Vitals에 적혀 있으나(issue #186) 아직 그대로입니다.
- 1.7.22(폰 앱 1.35, 도우미 0.15.41): 폰 앱의 저장한 화면을 0.5초 누르면 지울지 묻습니다(`onHold`, 손을 뗄 때의 click은 버립니다). 배치 중 선택을 풀면 HUD가 모드의 것(다른 점, 통째 화면, 즐겨찾기, BC 기능)으로 돌아가던 문제. 백그라운드가 `bcEditBefore`를 읽지 않던 것이 원인(`SETTING_KEYS`는 `DEFAULTS`만). `worker.js`가 표시만 읽고 `mode-fav.js` `Editing`이 꾸미는 동안 설정대로 보이게 합니다. 기본설정의 HUD 배치는 `shownOwn()`으로 지금 HUD에 나오는 화면(모드의 것, BC 페이지)을 꾸밉니다. 즐겨찾기 모드는 안내만 합니다. 테스트 `edit-shown`.
- 1.7.23(폰 앱 1.36, 도우미 0.15.42): 휴대폰 배터리가 안 나온다는 사용자 제보. 폰 `Link.java`가 배터리 알림 스위치가 꺼지면 잔량도 안 보내던 것을 고쳤습니다(이제 항상 보내고 `quiet`로 알림만 끔). 잔량이 바뀌면 바로 보내고, 차와 있는 동안 알람으로 깨어납니다. 도우미 `messages.js` `known()`이 마지막 값을 늦게 붙은 앱에 줍니다. 사용자 폰에서 이것이 원인이었는지는 확인 전입니다.
- 1.7.24(폰 앱 1.37, 도우미 0.15.43): 폰 앱 목록의 새 화면 만들기 밑에 기존 화면 복사(`askCopy`, `copy`). 차 앱 코드는 그대로입니다.
- 1.7.25(폰 앱 1.38, 도우미 0.15.44): 저장한 화면 6개 → 8개(사용자 요청). 한도는 `phone-screens.js`, `redline-lead/screens.js`, `Screens.java`의 `MOST` 세 곳입니다. 차 목록은 7개부터 네 칸씩(`drawPhoneList`).
- 1.7.26(폰 앱 1.39, 도우미 0.15.45): 1.7.3의 "모든 화면에 똑같이"를 되돌려 기능 설정을 화면마다 따로 저장합니다(사용자 요청). 새 화면만 마지막 설정(`common`)으로 시작합니다. `app.js` `save()`. 차 앱도 같은 규칙입니다(사용자가 카드에서 "따로 꾸민 모드는 완전히 따로"를 고름): HUD 주행 모드를 꾸미면 `hudModeSetup[모드].screen`에 기능까지 통째로 저장합니다(`modeEditEnd`). 1.7.9~1.7.25의 `over`(다른 것만)와 1.7.3까지의 기능 없는 `screen`은 설정 화면을 처음 그릴 때 보이는 모습 그대로 옮깁니다(`settings-deco.js` `modesApart`). 그 전까지 그리는 코드(`mode-own.js` `lay`)는 남겨 두었습니다.
- 1.7.27(폰 앱 1.40, 도우미 0.15.46): 부가정보 `gear`(사용자 요청 "D4 S1 M1"). 글자는 `aux-draw.js` `gearText`가 `state.gear`에서 만들고, `data-demand.js`가 이 항목만 있어도 기어를 구독합니다. 눈금이 없는 항목은 `display-config.js` `NO_SCALE`(시계, 기어)이고 세로 게이지 레이아웃에서 빠집니다. 숫자 닉시관은 부가정보만(`rl-aux`)의 값에도 적용됩니다(`bold-text.js`의 `values`, `nixie.js` `VALUE`). 이름 글자는 그대로(사용자가 카드에서 "숫자만"을 고름), 뜨겁고 차가운 값은 원래 색 숫자입니다.
- 1.7.28: 주차 레이더가 안 뜬다는 카페 제보(G30 LCI). 렌더러가 거절한 HUD 오버레이를 `overlay-hold.js` `tick`이 `cluster_render_client.js` `renew`로 다시 만듭니다(2·5·10초, 그 뒤 30초마다, 보여야 할 때만). 레이더 자리 비우기는 `pdcUp`(`pdc-overlay.js` `usable`)일 때만 합니다. 그 차에서 실제로 거절됐는지는 모르며, 문제 신고의 `pdc.refused`에 이유와 다시 요청한 횟수가 나옵니다.
- 1.7.29(폰 앱 1.41, 도우미 0.15.47): 폰 꾸미기의 배치에 잼상단알림선·잼원형알림의 **전체 레이아웃**(사용자 제보). `engine.js` `whole()`은 `chips()`에 없는 가상 항목(`l:Whole`)이고, 옮기기는 여러 개 선택의 `groupStart`/`groupMove`, 크기는 차의 `adjust`를 그대로 씁니다. 차의 버튼(`part-all`)은 전부터 있었고 그대로입니다.
- 1.7.30: BC 줄의 **지금 1번으로 맞추기**(`settings-deco.js` `bc-sync`, `bcFollow.here`). `bc-start`(`bcStart`)는 `BcFollow`가 만들어질 때만 쓰이는 설정이라 눌러도 지금 화면이 바뀌지 않습니다(사용자 제보). 차가 잠들었다 깰 때 앱이 다시 켜지는지는 확인하지 못했습니다. **경고 소리**(`alertSounds`)는 HUD 표시등과 알림 두 메뉴에 있습니다(사용자가 알림에서 찾음). 알림 창마다의 소리 줄은 `settings-ui.js` `soundRow`이고(끼어들기, 보행자·자전거, 공기압, 빙판, 휴식, 배터리, 문), 경고 소리 화면과 같은 설정(`soundX`, `soundXId`)을 씁니다. 예열, DPF, 과속·카메라에는 소리가 없습니다.
- 1.7.31(폰 앱 1.42, 도우미 0.15.48): 등록한 주소로 차가 답하지 않으면 폰이 지금 네트워크에서 차를 다시 찾습니다(사용자 제보: 차 찾기로는 나오는데 "차와 연결 안 됨"). `Moved.java`가 찾고, `Pair.ours`가 `/msg/link`로 같은 열쇠인지 확인한 뒤에만 새 주소를 저장합니다. 백그라운드에서는 Wi-Fi를 주는 쪽과 폰 핫스팟의 이웃만 묻습니다. 주소가 바뀐 것은 화면과 코드로 추정한 것이고 차에서 재지 않았습니다.
- 1.7.32(폰 앱 1.43, 도우미 0.15.49): 공공데이터 CSV도 같은 버튼으로 올립니다(사용자 요청, 종류는 `cams.js`가 구분). `pub-cams.bin`으로 따로 두고 `speed-cams.js` `Update`가 앱 목록을 갱신한 뒤 `Merge`가 `my-cams.bin`을 더합니다. **앱 목록을 다시 만들 때는 `build.py`의 네 번째 인자로 `places.py` 전의 CSV를 꼭 줍니다**(안 주면 옮긴 카메라가 없어진 것과 새것으로 둘 다 잡힙니다). 아이폰은 QR 페이지로 올립니다(실제 아이폰에서는 미확인).
- 1.7.33: 파인뷰 단속 카메라 데이터(출처 표시와 비영리 무료 조건으로 파인뷰가 메일로 승인, 사용자가 메일 화면을 올림)를 앱에 넣었습니다. `tools/speed-cams/fill.js`가 `speedcam.zip`에서 앱 목록이 쓰는 카메라만 골라 `fine-cams-data.js`를 만듭니다. **`speed-cams-data.js`를 다시 만들면 이것도 다시 만들어야 하고, 원본 파일은 저장소에 올리지 않습니다.** 출처 '파인뷰' 표시(단속 카메라 화면, NOTICE, README, 설명서)는 승인 조건이라 빼면 안 됩니다. `speed-cams.js` `fine()`이 읽고, 운전자가 올린 `my-cams.bin`이 있으면 그것만 씁니다.
- 1.7.34: 신호등 화면에 값이 다른 화면의 이름과 한 번에 맞추는 버튼을 넣었다가 1.7.35에서 사용자 요청으로 뺐습니다. 다시 넣지 마세요. 공통 화면의 기능 설정이 따로 꾸민 모드와 BC 화면에 들어가지 않는 것은 정한 대로입니다(1.7.26). 계기판의 길안내·정차 레이아웃은 신호등 설정과 관계없이 신호등을 그립니다.
- 1.7.35: 기능 목록과 기능 화면에 "BC 모드와 따로 꾸민 모드는 HUD 표시 설정에서 따로 설정해야 합니다"(사용자 요청, `settings-ui.js` `apartNote`, 화면 목록 `APART_NOTE`). 기능 화면을 새로 만들면 여기에도 넣습니다.
- 1.7.38(폰 앱 1.44, 도우미 0.15.50): 핫스팟 없이 폰 앱의 인터넷으로 가사(사용자 제보: 안드로이드 오토 연결, 핫스팟 꺼짐). 앱 `cmd.lyrics`(`needPhone`) → `/msg/link` 답의 `lyrics: true` → 폰 `Lyrics.java`가 `/msg/lyrics`로 기다림(25초) → 앱 `lyricsGet` → 폰이 lrclib.net 검색 → 앱 `t: 'lyrics'`. `lead-helper.js`가 넘기는 종류에 새 이름을 꼭 넣어야 합니다. 전화기 연동이 켜져 있어야 합니다. 차에서 확인할 것: 폰이 차 Wi-Fi에 있을 때 폰의 데이터로 나가는지, 폰 화면이 꺼져 있을 때도 받는지.
- 1.7.39: 위험·차량 알림, 문 열림, 주차 레이더, 환영·작별 인사 동안 HUD의 다른 앱 그림 가리기(사용자 요청). `others-off.js`가 검은 점 몇 개짜리 `exclusive` 레이어(overlay z 5)를 띄우고, 그동안 HUD 레이아웃(원래 content z 100)을 `controller.js` `lift`로 그 위(overlay z 6)에 올립니다. **새 HUD 오버레이는 z를 7보다 크게** 해야 같이 숨지 않습니다. 순정 표시는 렌더러의 레이어가 아니라 가릴 수 없습니다. 계기판 인사는 z 900. 차에서 확인할 것: Waze가 숨고 돌아오는지, 그동안 우리 레이아웃이 그대로인지.
- 1.7.45: 전기 막대를 배터리의 실제 출력으로(사용자가 ghidorsi/bmw-330e-themes의 방식을 적용해 달라고 함, MIT). `hv-power.js`가 배터리 유닛(0x07, 읽기 전용)의 전압(`DDB4` 등 5개 후보)과 전류(`DD69`, 4바이트)를 읽어 kW를 구합니다. 그 저장소에서는 2022년식 330e에서 답이 왔습니다. 정차 중 소비(에어컨 등)를 배워 주행 중에 뺍니다(최대 절반). 가득은 80 kW(더 큰 출력을 0.6초 유지하면 올라감), 충전 40 kW. 답이 없으면 순정 바늘 값으로 돌아갑니다. 전기로 달릴 때만 0.3초마다 묻습니다. 전기 주행 가능 거리, eBOOST, 충전 화면은 넣지 않았습니다. 실차 확인 전.
- 1.7.63(폰 앱 1.54, 도우미 0.15.62): 과속·카메라 배지에서 현재 속도 줄을 빼고 나머지 글자를 키움(사용자 요청). 과속 알림(카메라 아님)은 숫자가 현재 속도뿐이라 그대로. `alert-draw.js`의 `TWO`, `THREE`가 줄 크기. 차에서 확인 전.
- 1.7.58(폰 앱 1.50, 도우미 0.15.57): 정각 알림(사용자 요청). `hour-chime.js`가 시계 설정의 시각으로 정각을 판단하고, `aux.hour`가 켜진 1분 동안 시계 글자가 `HOUR` 색이 됩니다. 새 레이아웃에 시계나 부가정보를 그릴 때는 `it.tone==='hour'`도 칠해야 합니다(`hour-chime` 테스트가 모든 레이아웃을 확인). 소리는 `sound-alerts.js`의 마지막 항목 `soundHour`. 폰 앱의 정각 알림은 날씨 아래 항목이고, 값은 `phone-screens.js`의 `HOUR` 키입니다. 화면에서 직접 고른 것만 화면에 담기고 아니면 차의 설정을 따릅니다. 차에서 확인 전.
- 1.7.61(폰 앱 1.53, 도우미 0.15.60): 차선 기본+, 8비트와 측후방 그림을 새로 그림(사용자가 시안을 보고 고름. 차선 기본과 앞차 간격은 아직 안 고름). 기본+는 `lane-plus.js`가 따로 그리고 `lane-lines.js`는 기본만 그립니다. 차 그림은 `tools/hud-art/lane/*.png`를 `make-lane.py`가 `hud-art-lane.js`로 만듭니다. `make.py`는 손으로 고친 `hud-art.js`를 덮어쓰니 같이 돌리지 않습니다. 처음 설정의 작은 HUD 그림은 픽셀을 못 받는 캔버스라 전 측후방 그림(`paint`)을 씁니다. 차에서 확인 전.
- 1.7.60(폰 앱 1.52, 도우미 0.15.59): 레이아웃 9개를 새로 그림(사용자가 글자 크기를 M 시프트 라이트에 맞춰 달라고 했고, 시안을 보고 9개 모두 고름). 8개는 `rl-hud-new.js`가 1100x375 칸에 그리고, 음영은 `lit.js`가 칠하며, 1분 안 쓰면 비웁니다. 측정할 때는 픽셀이 없으니 `box()`로 자리를 알려야 하고, 그 자리를 벗어난 그림은 타일에서 잘립니다(`lit-layouts` 테스트가 확인). 8개는 HUD y 98~238을 씁니다. 아크는 `rl-hud-m.js`에서 자리와 크기를 그대로 두고 칠만 바꿨습니다. 차 그림은 `car-top.js`. 차에서 확인 전.
- 1.7.59(폰 앱 1.51, 도우미 0.15.58): 숫자 닉시관이 80년대 디지털, 램프, 다이얼에도 됨(사용자 제보). 앞의 둘은 숫자를 글자가 아니라 막대로 그려서, 다이얼은 기어가 주황색이라 `bold-text.js`가 바꾸지 않았습니다. 켜져 있으면 흰 글자(`h.ink`)로 그려 닉시관이 되게 하고, 빨간 기어는 원래대로 그립니다. 새 레이아웃의 기어는 `nixie` 테스트가 확인합니다. 차에서 확인 전.
- 1.7.62(도우미 0.15.61): ACC 값 확인 버전(카페 제보: G30에서 ACC를 켜도 그림이 안 숨음, 사용자는 ID6.5로 봄). "지금 ACC"가 받은 값이 없을 때 `ACC 신호 없음`으로 나오고, 프로브 로그를 켜면 `acc-check.js`가 probe.txt의 *ACC check*에 제공 여부, 인스턴스, 바이트 변화, 다른 크루즈 값을 남깁니다. 그분 probe.txt를 받으면 이 칸을 보고 다른 값으로 판단할지 정합니다. 핸들 경고·전조등·벨트 기록은 probe.txt에 안 나오던 것이라 앱이 더는 켜지 않습니다. 차에서 확인 전.
- 1.7.65(도우미 0.15.64): 그 G30(20년식)의 probe.txt에서 ACC를 켰는데도 0x8002가 제공만 되고 한 번도 안 옴. *ACC check*를 넓혀(`acc-check.js` `WIDE`, 최대 150개) FASuS 나머지, 앞차 간격 상태, 운전자 보조, 핸들 버튼을 기록합니다. 다음 probe.txt에서 ACC를 켜고 끈 시각에 맞춰 바뀌는 값을 찾습니다. `bus.js`는 다시 붙은 읽기에 등록, 제공 여부, 필드의 마지막 값을 다시 알려 줍니다(`tell`).
- 1.7.67(도우미 0.15.65): 1.7.65 기록에서도 ACC 값을 못 찾아, 차 목록의 서비스를 묶음으로 물어 제공하는 것을 모두 읽습니다(`acc-sweep.js`). 자주 오거나 큰 값, 글자가 든 값, 개인·전화·위치 이름은 뺍니다. probe.txt의 *every offered service*에서 ACC를 켜고 끈 시각에 바뀐 값을 찾고, *the drive*(속도, 페달, 앞차 간격, 제동)에서 페달 0으로 속도를 유지한 구간을 ACC로 맞춰 봅니다. 여기서도 없으면 그 차는 ACC 상태를 직접 알 수 없는 것으로 봅니다.
- 1.7.102(폰 앱 1.64, 도우미 0.15.78): 사용자가 비교 그림을 보고 고름. 굵은 한글(`font:'bold'`)은 `crisp-text.js`가 `more-glyphs.pack`의 Noto Sans CJK KR Black으로 한 번만 그립니다(전에는 보통 글꼴을 2~12번 겹쳐 그림). 두 번째로 겹쳐 그리는 호출에는 `pair: 2`를 주면 한글일 때 건너뜁니다. 반투명 글자는 겹쳐 그렸을 때의 밝기로 올립니다. 폰 앱은 `web/bundle.js`가 앱 문구에 나오는 글자만 넣습니다. 글꼴 파일은 `tools/more-glyphs/build.py`로 만듭니다. 과속카메라 배지는 보이는 것이 바뀔 때만 다시 그립니다(`alert-draw.js` `key`). 차에서 확인 전.
- 1.7.99(폰 앱, 도우미 그대로): 1.7.98의 카페 분이 계기판을 레드라인으로 바꿨다가 순정으로 되돌리니 HUD가 나옴. 계기판이 토크를 요청해 `FES` 구독이 새로 열린 것으로 봄. `demand-signals.js` `revive`: 주행 모드(`FES`)와 회전수(`CDS`) 값이 15초 안 오면 구독을 새로 엶(30, 60, 120, 240초로 늘어남). 차에서 확인 전.
- 1.8.12(폰 앱, 도우미 그대로): CPU 줄이기(사용자 요청, 기능은 그대로). `redline-hud.js` `bounds`는 설정값으로 만든 키(`boundsNear`)로 먼저 찾습니다. 요소 크기가 새 설정에 따라 달라지게 만들면 그 설정을 키에 넣어야 합니다. QR은 주소마다 한 번(`settings-ui.js` `qrOf`), 워커 상태는 `status()`를 부를 때 만듭니다. 차에서 확인 전.
- 1.8.15(폰 앱 그대로, 도우미 0.15.85): 전화기 연동을 처음부터 켬(사용자가 카드에서 고름). 직접 끈 `hudMsg: 'off'`만 꺼짐입니다. 도우미는 30초마다 페이지의 방화벽 규칙이 있는지 보고 없으면 다시 만듭니다(`share.js` `keepRule`). 차가 실제로 규칙을 지우는지는 모릅니다. 지워졌으면 message.log에 `firewall: the way in was gone`이 남습니다. 켜고 끄는 버튼은 안드로이드 앱 다운로드 화면으로 옮겼습니다(차량 설정의 전화기 연동에는 날씨, 폰 배터리, QR만 남음).
- 1.8.16(폰 앱, 도우미 그대로): 주차 레이더 칸 모양을 한 번만 계산합니다(사용자 요청). `pdc-draw.js` `stamp`가 모양마다 덮는 픽셀과 정도를 보관합니다. 모양의 이름(id)에 크기가 들어 있으니, 모양을 바꾸는 값을 새로 넣으면 이름에도 넣어야 합니다. 차에서 확인 전.
- 1.8.13(폰 앱, 도우미 그대로): BC 연타 때 메모리와 CPU 줄이기(사용자 요청, 기능은 그대로). 200 MB를 넘은 상태에서 10초 안에 10 MB 늘면 바로 정리합니다(`alloc-watch.js` `jumped`). 레드라인 디자인의 키에는 부가정보의 보이는 값만 들어갑니다(막대는 1/400 단계). 부가정보를 안 그리는 디자인을 새로 만들면 `readsKey`에 넣습니다. 주차 레이더는 차와 칸을 보관하므로, 거기에 그림을 더하면 `pdc-draw.js` `bodyKey`에도 넣어야 합니다. 부분별 CPU 측정은 프로브 로그를 켰을 때만 합니다(`work-meter.js` `setOn`). HUD의 AR 내비 디자인은 키를 따로 만듭니다(`render-state.js` `arface`). 글자 부가정보가 빠져 있어 숫자가 늦게 바뀌던 것을 넣었습니다. 차에서 확인 전.
- 1.8.11(폰 앱, 도우미 그대로): 시동 알림(공기압, 빙판, 차가운 타이어, 예열, 배터리)의 새 주행 판단도 Comfort carOn으로(`drive-start.js`). 모르면 엔진 멈춤 5분(사용자, 전에는 1분). 휴식 알림(15분), 시동 바늘, 주행 요약은 그대로. 차에서 확인 전.
- 1.8.10(폰 앱 1.70, 도우미 0.15.84): 앞차 간격 **간단히**는 초 없이 가운데 차, 차 너비의 선(길이는 늘 같고 색으로만 가까움 표시, 빨강은 아래로 갈수록 길어지는 세 줄, 차마다 `LINE`), 그 밑에 거리(사용자 요청, `headway-overlay.js`의 `one`, `under`). 출발 알림은 자세히와 같은 그림입니다(차가 왼쪽, 오른쪽에 "출발"). 배지의 자리와 크기(112x60)는 그대로입니다. 색은 계속 시간 간격으로 정합니다. 차에서 확인 전.
- 1.8.9(폰 앱 1.69, 도우미 0.15.83): 앞차 간격의 "구버전 그림" 버튼을 "차 고르기" 화면으로 바꿈(사용자가 시안을 보고 순서와 단색의 색 바뀜을 정함, `hudHeadwayLook` `new`/`old`/`flat`/`basic`/`plus`/`8bit`). 새 차는 `headway-overlay.js`의 `paintCar`가 차선 표시의 그림(`lane-lines.js` `whiteCar`, `hud-art-veh`, `hud-art-lane`, `lane-8bit.js` `SPRITE`)으로 그립니다. 평소 색도 이 화면으로 옮김. 차에서 확인 전.
- 1.8.7(폰 앱 1.68, 도우미 0.15.82): 끼어들기, 보행자·자전거는 차선 표시와 상관없이 항상 위험 알림 자리에 뜹니다. 겹치면 과속·카메라 알림이 맨 위이고 떠 있는 동안 계속 자리를 지킵니다. 그동안 새로 뜬 위험 알림은 2초만 보이고 다시 과속·카메라입니다(사용자가 정함, 나란히 비키지 않음). 위험 알림끼리는 새것이 2초 덮고 그 뒤 번갈아(`itemsOf`), 과속·어린이보호구역·카메라끼리도 같습니다(`vehicle-alerts.js` `AlertTurns`, 전에는 카메라 먼저 하나만). 덮인 알림의 시간은 그대로 흐릅니다. "겹칠 때"가 안 가려짐이면 덮지 않고 전처럼 옆으로 비킵니다(`hudDangerHides`, `hudCarAlertClear`, `beside`). `danger-hud.js` `Newest`, `alert-overlay.js` `under`. 차에서 확인 전.
- 1.8.5(폰 앱 1.67, 도우미 0.15.81): 과속·카메라에 "모양: 기본 / 간소화"(사용자 요청, `hudCarAlertLook` `new`/`simple`, 처음은 `new`, "요것만 바뀌고 다른 건 안 바뀌게"). 간소화는 `alert-simple.js`, 글꼴은 Asta Sans ExtraBold의 글자 121개(`asta-glyphs.js`, `tools/asta-glyphs/build.py`). 배지의 낱말이 바뀌면 그 도구의 `WORDS`에 넣고 다시 만듭니다(없는 글자가 든 낱말은 앱 글꼴로 나옴). 차에서 확인 전.
- 1.8.8(도우미와 폰 앱 그대로): 차선 값 확인을 뺌(사용자 결정). 2027-01-02 카플레이 주행 기록의 `currentLaneGuiding` 1,319개를 끝까지 풀었지만 갈 수 있는 차선끼리 구분하는 값이 없고, 번호는 20장면 모두 맨 오른쪽, `LaneGuiding.laneGuiding`은 비어 있었음. **카플레이 추천 차선은 차에 오지 않으니 다시 찾지 말 것.** 도우미의 `only: 'lanes'`는 남아 있지만 쓰는 곳이 없음.
- 1.8.6(카페 댓글 "HUD 시계가 UTC"): `clockZone`의 기본값 `auto`는 '고르지 않음 = 그 판의 시간'(한국어판 UTC+9, 영문판 헤드유닛)이고, 손으로 고른 헤드유닛 시간은 `unit`입니다. 전에는 초기화·즐겨찾기·설정 파일이 기본값 `auto`를 저장해 한국어판이 UTC로 나왔습니다. 헤드유닛 프로세스의 시계는 UTC입니다. 계기판에 보이는 시각(`KombiIF.statusShowTimeDate`, appsKOR_fork의 `kit/runtime/carclock.js`)을 읽으면 차의 시간대를 알 수 있지만 우리 Store 템플릿에는 아직 없습니다. 차에서 확인 전.
- 1.8.4(폰 앱 1.66, 도우미 0.15.80): HUD 깜빡이 표시 화면의 측후방 색 옆에 "구버전 그림" 버튼(사용자 요청, `hudTurnBlindLook` `new`/`old`, 처음은 `new`). 1.7.61 전의 그림은 `blind-spot-overlay.js`의 `paint`이고 처음 설정의 작은 그림도 이것을 쓰니, 측후방을 또 새로 그릴 때도 그대로 둡니다. 차에서 확인 전.
- 1.8.3(폰 앱 1.65, 도우미 0.15.79): 앞차 간격 화면에 "구버전 그림" 버튼(사용자 요청, `hudHeadwayLook` `new`/`old`, 처음은 `new`). `headway-overlay.js`의 `paintOld`가 1.7.64 전의 그림입니다. 앞차 간격을 또 새로 그릴 때도 `paintOld`와 `hud-art-cars.js`의 `ok`/`amber`/`red`는 그대로 둡니다. 차에서 확인 전.
- 1.8.2(폰 앱, 도우미 그대로): 계기판 주행 모드를 순정으로 새로 고르면 Map on cluster가 켜짐으로 시작(`settings-deco.js` `outSet`, 사용자 요청). 1.7.89~1.8.1에서 꺼짐으로 저장된 모드는 그대로 둠. 레드라인 화면의 양보도 처음 값을 켜짐으로(`clusterYieldGuidance` 기본 `phone`). 즐겨찾기를 불러온 적이 있으면 예전 기본값이 `off`로 저장돼 있을 수 있고, 직접 끈 것과 구분되지 않아 그대로 둠. 1.8.1은 다른 작업(환영인사)의 버전.
- 1.8.1(폰 앱, 도우미 그대로): 환영 인사도 Comfort carOn으로 판단(사용자: Comfort 있는 차는 carOn, 없는 차는 RPM 방식). `driver-greeting.js` `power()`가 켜짐을 한 번으로 세고, 인사한 것은 앱 폴더 `greeted.json`에 남겨 앱이 다시 켜져도 반복하지 않음. carOn을 모르거나 시동이 걸렸는데 꺼짐인 차는 예전 방식. 시동 바늘(`sweep.js`)과 주행 요약은 10분 기준 그대로. 차에서 확인 전.
- 1.8.0(폰 앱, 도우미 그대로): 앱의 파인뷰 데이터 날짜(`date` 또는 `received`)보다 먼저 올렸거나 자료 날짜가 이른 `my-cams.bin`은 앱이 지우고 앱 데이터를 씀(`speed-cams.js` `older`, `drop`). 버전 끝자리가 100을 넘으면 한 단계 올림(사용자: 1.7.102 다음은 1.8.0).
- 1.7.101(폰 앱, 도우미 그대로): 파인뷰 단속 카메라 데이터를 사용자가 올린 새 `speedcam.bin`으로 바꿈. `.bin`만 받으면 자료 날짜가 없어 `node tools/speed-cams/fill.js <파일> <받은 날>`로 만듦. 1.7.102은 다른 작업(PR 560)의 버전.
- 1.7.98(폰 앱, 도우미 그대로): 카페 제보(아이폰 네이버 지도, 디자인을 "선택 안 함"으로 해야 길안내가 나옴). 디자인과 길안내가 한 그림이라 디자인을 못 그리면 길안내도 사라졌음. 회전수가 없을 때(`outputs.js` `rpmMissing`, `policy.js` `rpmWhy`)와 메모리로 작은 그림까지 거절될 때(`controller.js` `leanFor`) 길안내만 그림. 이유는 `faceOff`로 **HUD 지금** 줄에 나옴. 그 차가 둘 중 어느 쪽인지는 모름. 차에서는 확인 전. 시동이 걸렸는데 주행 모드를 못 읽는 차(카페 사진 `mode_unknown`, 320i 21년식)는 `policy.js` `guessMode`가 5초 뒤 컴포트로 봄. 값이 왜 안 오는지는 모름(`signals.js` `watch`는 처음에 실패하면 다시 시도하지 않음).
- 1.7.97(폰 앱, 도우미 그대로): 계기판 *차선 표시*에 부가정보(사용자 질문 "얘만 없나?"). 위치·크기는 1.7.66부터 있었고 부가정보만 없었습니다. `cluster-lanes.js` `readout`, 파트는 `readA`~`readD`, 메뉴는 `settings-deco.js`의 `deco-aux`. 저장된 부가정보가 바로 보입니다(고른 적 없으면 부스트·토크). 1.7.96은 쓰지 않은 번호입니다(1.7.98로 나감). 차에서 확인 전.
- 1.7.95(폰 앱 1.63, 도우미 0.15.77): 안드로이드 오토의 아틀란·카카오내비·티맵 디폴트값(`FIRST`)을 사용자가 차에서 찍어 준 사진(1.7.94) 값으로 바꿈. 사용자는 **디폴트값**이라고 부름. `hudZoomMapAt`에 1000. 차에서는 확인 전.
- 1.7.94(폰 앱, 도우미 그대로): 사용자 제보. 확대지도 칼리브레이션은 **차 전체에 하나**라서, 화면을 연 동안은 주행 모드·즐겨찾기·BC 화면의 크기 대신 그 화면에서 고른 크기(`zoomMapCalSize`, `ZM.calCfg`)로 HUD에 나옴. 순정 표시 모드에서도 나오게 그동안 `stockOnly`를 풂(위치 미리보기와 같음). 이 화면의 크기 버튼은 공통 크기를 바꾸지 않음. 움직이기 버튼은 지도 끝에서 멈춤(`reach`, `moved`, `ends`). 차에서는 확인 전.
- 1.7.93(폰 앱 1.62, 도우미 0.15.76): 사용자가 시안을 보고 정함. 겹칠 때(`hudDangerHides`, `hudCarAlertClear`, `hudDoorClear`, `hudPdcClear`)와 테두리(`hudDangerBox`, `hudCarAlertBox`)는 **겹칠 때 · 테두리** 화면(`drawOverlap`, 목록은 `OVERLAP`) 한 곳에서만 바꿈. 각 알림 화면의 버튼과 위치·크기의 알림 우선은 뺌. 겹치는 것을 숨기는 알림을 새로 만들면 `OVERLAP`에 넣습니다. 차에서는 확인 전.
- 1.7.92(도우미 0.15.75, 폰 앱 그대로): 사용자 요청으로 폰의 받기 화면을 합침(`native/redline-lead/pick.js`). `/`와 `/report`가 같은 페이지이고, 체크한 파일을 `/pick?f=…`로 zip 하나에 받음. QR 로그 수집이 켜졌거나 문제 신고 화면이 열려 있을 때만 열림. 새 로그를 만들면 `share.js` `FILES`와 `pick.js` `LABELS`에 같이 넣을 것. 차에서는 확인 전.
- 1.7.91(폰 앱, 도우미 그대로): 사용자가 시안을 보고 정함. 화면마다 저장되는데 **기능 상세 설정**(`DETAILS`)에 없던 확대지도, 정각 알림, ACC 양보, 제로백을 넣고, 첫 화면 아래의 제로백·ACC 양보 줄은 뺌. 공통 값을 바꿀 곳이 있도록 모든 모드 공통에도 기능 상세 설정이 있음(`featKept`). 화면마다 저장되는 기능을 새로 만들면 `DETAILS`에도 넣습니다. 차에서는 확인 전.
- 1.7.90(폰 앱 1.61, 도우미 0.15.74): 사용자가 시안을 보고 정함. 디자인 목록에 "구버전 그림" 버튼(`D.oldOn`, `hudRlOldHidden` / `clusterRlOldHidden`, false가 켜짐, M 마크처럼 화면마다 저장되고 예전에 저장한 화면은 꺼짐: `D.OFF_KEYS`). 프레임의 `f.old`가 참이면 1.7.57 전의 그림: 없앴던 코드는 `rl-hud-old.js`(9개)와 `own-old.js`(잼 2개, `band-cache.js`), 나머지는 남아 있던 코드. 크기와 자리는 `redline-hud.js`의 `OLD_HUD`, `OLD_CLUSTER`, `OLD_MARK_HUD`. **디자인을 또 새로 그릴 때는 이 파일들을 건드리지 않아야 구버전이 그대로 남습니다.** 차에서는 확인 전.
- 1.7.89(도우미와 폰 앱 그대로): 계기판 메뉴에서 순정과 Map on cluster를 나눔(`map` 값, `D.mapHidden`, `D.pageMap`, `bcClusterMap`). 지도 숨기기는 cluster-render의 `host` + `hide`라 레드라인이 HUD에 그리는 동안만 됨. 차에서는 확인 전.
- 1.7.88(폰 앱, 도우미 그대로): 사용자가 시안을 보고 정함. HUD 표시 설정 첫 화면 오른쪽 위에 공통 / 개별의 뜻(`settings-deco.js` `homeLegend`), 공통은 진한 초록 채움(`settings-car.js` `MARKS.common`). 폰에서 받은 화면은 폰의 이름으로 나오고(`cardState`, 이름은 전부터 `from`에 있음), 차에서 바꾸면 `mod`가 붙어 "고침"(`editTouched`; 공통은 `commonFrom`이 받은 값과 비교). 첫 화면 아래의 제로백·ACC 양보 줄은 한 번 없앴다가 배포 전에 원래 자리로 되돌림(사용자 결정). 공통 값을 바꾸고, 공통+개별 표시 옆에 그렇게 적혀 있음. 순정 ACC 자리는 차량 설정에서 연 때(`accReturn`)만 옮겨짐(`accLocked`, 사용자: 위치·크기는 전역, 켜고 끄기는 공통+개별). BC 화면의 `kind:'common'`: 공통 화면을 따름(`bc-follow.js` `put`·`follow`, `settings-deco.js` `pageKind`), 안에서 바꾸면 `redline`(개별)으로 저장, 꾸민 것은 칸에 남음. 공통 기능 가져오기(메뉴와 기능 켜기 화면 두 곳)는 없앰(사용자 결정). 폰 앱은 BC를 모르므로 바꿀 것 없음. QR 로그 수집은 기본설정 맨 아래 줄로 옮김(사용자 요청). 계기판 옆 차선은 공통+개별로 바꾸고 차선 모양 고르기 화면 아래로 옮김(사용자 요청): 공통은 `clusterLaneSides`, 개별은 화면의 `sides`(보일 때 `clusterLaneSidesOwn`), 읽을 때는 `D.sidesOn`. 실차 확인 전.
- 1.7.87(도우미와 폰 앱 그대로): 계기판 BC 화면이 "순정 · Map on cluster"일 때 상태가 `stock`으로만 나와 확대지도가 계기판 지도를 HUD로 옮기던 것을 고침(`outputs.js`, `bc_yield`를 먼저 봄). 차에서는 확인 전.
- 1.7.85(도우미와 폰 앱 그대로): 사용자가 고른 SVG 시안대로 계기판 스포츠 다이얼을 새로 그림(`sport-dial.js`, `rl-hud-fine.js`가 부름). 주행 모드 색과 변속 시점 깜빡임은 그대로. 차에서는 확인 전.
- 1.7.84(폰 앱 1.60, 도우미 0.15.73): 사용자 요청으로 HUD와 계기판 디자인을 새로 그림(기본 디자인 두 가지, 스탠다드, 80년대 디지털, 다이얼, 모드 리본, 헥사곤, 클래식 다이얼, 나침반; HUD만 주차 레이더, 문 열림). 부가정보만과 AR 길안내는 그대로 둠(사용자 결정). 레이아웃 7개는 두 화면 모두 `rl-hud-fine.js`, 기본 디자인은 `fine-face.js`(계기판 위치는 `draw.js`), 위에서 본 차는 `car-view.js`(타이어 공기압 경고도 같이 씀). 헥사곤은 사용자 요청으로 가운데를 크게, 게이지는 세워서 육각형 옆에 붙이고 겉테두리 없음. 차에서는 확인 전.
- 1.7.83(도우미 0.15.72): 차선 값 확인(사용자 요청, 카플레이의 추천 차선을 찾는 값 확인용). QR 로그 수집의 `laneCheck` 스위치가 켜진 동안 nav-capture.log에 앱이 받은 차선(`lane-check.js`, `lanes phone`/`lanes car`/`turn`)과 도우미가 루트로 읽은 차선 값 원본(`nav-capture.js` `only: 'lanes'`, `LaneGuiding.laneGuiding` 포함)이 남습니다. **로그를 받으면**: 사진에서 폰이 강조한 차선과 같은 시각의 `LaneGuiding.laneGuiding` 바이트, `lanes phone`의 `more`(모르는 항목 이름)를 비교합니다. 다 알아보면 스위치를 뺍니다.
- 1.7.82: 카페의 카플레이(네이버지도) 사용자 제보. 추천 차선 바탕이 늘 맨 오른쪽에 나옴. `recommendedCarPositionLaneIndex`는 제보 사진과 2026-11-09 기록 모두에서 **갈 수 있는 차선 중 맨 오른쪽**이라 폰의 추천 차선이 아닙니다. `lane-guidance.js`가 번호가 맨 오른쪽이면 `best`를 붙이지 않습니다. 순정 내비(255)는 그대로. 폰의 추천 차선을 담은 다른 값은 아직 모릅니다. 안 읽어 본 후보: `de.bmw.infotainment.LaneGuiding.laneGuiding`(0xb075, 값 확인 필요).
- 1.7.80(폰 앱 1.59, 도우미 0.15.71): 사용자 요청으로 모든 레이아웃 요소를 HUD·계기판·모드/BC 화면·폰 앱에서 하나씩 켜고 끔(`settings-ui.js` `isSwitch`, `partSwitch`; 1.6.84의 "레이아웃 요소는 켜고 끄지 않음"을 바꾼 것). HUD 차분한 시계의 속도와 회전수 막대는 기본 꺼짐이고 전용 키를 씀(`display-config.js` `CALM`, `calmSwitch`, `partHidden`). 숨김을 볼 때는 `…Hidden`을 직접 읽지 말고 `D.partHidden`을 쓸 것. 폰 앱 표시 항목은 이름만 나란히 놓고 빨간불로 표시(`app.js` `lamps`, 사용자가 시안 확인). 실차 확인 전.
- 1.7.79(폰 앱 1.58, 도우미 0.15.70): 사용자 요청으로 순정 ACC 자리(`display-config.js` `ACC_AREA`, `accRect`)의 비어 있던 위쪽 25 px을 줄임(112 × 130, 아래쪽은 그대로, 저장된 위치 값의 뜻도 그대로). 폰 앱에서는 차의 자리를 보여 주기만 하고(`engine.js` `carAcc`, `FIXED`; `app.js`가 마지막에 연결한 차의 값을 기억) 이동·크기 변경을 막음. 차는 폰·QR 화면의 ACC 자리를 무시함(`phone-screens.js` `fitted`). 실차 확인 전.
- 1.7.78(폰 앱, 도우미 그대로): 같은 차의 1.7.77 report.txt에서 주차 레이더가 `the service's pixel memory is full`로 거절됨(메모리 부족 확인). 앱의 그림이 하나라도 메모리로 거절되면 `controller.hud.shrink()`가 HUD 그림을 `hud-box.js` 크기로 다시 만들고 `overlayHold.soon()`이 2초 뒤 다시 요청합니다. 렌더러는 그림을 크기의 2배로 셉니다(16 MB를 모든 앱이 같이 씀). report.txt의 `## pictures at the renderer`에 앱별 그림 수가 나옵니다. 차에서 확인 전.
- 1.7.77(폰 앱, 도우미 그대로): 카페 제보(기능을 많이 켜면 길안내만 안 나옴, report.txt에 `renderer_refused`). HUD 레이아웃과 길안내가 든 800x480 그림이 거절되면 세 번 뒤에 멈추던 것을 30초마다 계속 요청하고(`controller.js` `AGAIN_MS`), 메모리 때문에 거절되면 그리는 곳만큼만 요청합니다(`hud-box.js`, `tight`). 렌더러가 새로 연결되면 다시 전체 크기부터. report.txt의 `failure`에 이유가 나옵니다. 차에서 확인 전.
- 1.7.76(폰 앱, 도우미 그대로): 확대지도의 계기판 지도 숨김 설정(`zoomMapCluster`, `zoomHides`)을 뺌(카페 제보, 사용자: 기본을 켜짐으로 하고 옵션 빼기). 계기판 지도는 늘 계기판 설정대로이고, 저장된 `hide`는 무시합니다. 차에서 확인 전.
- 1.7.75(도우미 0.15.69): 1.7.74를 다시 검증해 나온 것들. 화면 제목 줄 오른쪽에 글자를 그릴 때는 QR(QR 로그 수집, 전화기 연동)과 오른쪽 제목(길안내 색상의 화살표 모양)이 그 자리에 있는지 봐야 합니다. 테스트 `car-settings`가 QR을 띄운 상태로도 확인합니다.
- 1.7.74(폰 앱 1.57, 도우미 0.15.68): 차에 하나뿐인 설정을 **기본설정 → 차량 설정**으로 모음(사용자가 시안을 보고 정함). `settings-car.js`의 `GROUPS`가 묶음, `CHOICES`가 schema에 없는 고르는 줄, `carLink`가 원래 자리의 "차량 설정에서 ›" 버튼입니다(`bcEdit` 중에는 글자만). 설정마다 전역 / 공통+개별 / 개별 표시: `scope(key)`가 정하고 `mark()`가 그립니다. 새 설정을 만들 때 `phone-screens.js` `keys()`에 없는(화면마다 저장되지 않는) 값이면 `GROUPS`에, 있으면 `BOTH`에 넣어야 표시가 나옵니다(테스트 `car-settings`). 제로백과 ACC 양보의 켜짐/꺼짐은 화면마다 따로라 옮기지 않았습니다.
- 1.7.73(도우미 그대로 0.15.67): 변속 알림의 깜빡이는 회전수를 손으로 조절(카페 질문: 가솔린 6000이 이르다). `shift-alert.js`의 `range`·`ownAt`·`atWord`, 설정 값은 `shiftAtEco`·`shiftAtAccel`에 `petrol:6400`처럼 차량 종류와 함께 저장. 가속에서 바꾸면 `policy.js`가 `redlineRpm`도 그 값으로 둡니다. 폰 앱에는 없음(사용자가 차에만 넣기로 고름).
- 1.7.72(도우미 그대로 0.15.67): 주행 모드·BC 화면 꾸미기에 **기능 상세 설정**(사용자가 카드에서 화면마다 따로 저장을 고름). 목록은 `settings-deco.js`의 `DETAILS`, 상세 화면은 기본설정의 것을 `bcEdit` 안에서 그대로 엽니다(`featOpen`, `featBack`). 차 전체에 하나인 값은 1.7.74부터 차량 설정에 있습니다. 확대지도와 정각 알림은 공통을 따라가므로(`bc-features.js` `FOLLOW`) 목록에 없습니다. 새 기능의 상세 화면을 만들면 `DETAILS`에도 넣어야 합니다. 테스트 `mode-details`.
- 1.7.71(도우미 그대로 0.15.67): ACC 양보가 순정 ACC 자리에 닿는 것을 모두 숨김(사용자가 정함: 위험·알림·주차 레이더·문 열림 같은 알림만 남김). 전에는 레이아웃과 길안내가 안 비켰습니다(사용자 차의 연비 화면, ACC 값 `13 00 32`는 켜짐으로 읽힘). `worker.js`가 `controller.accAvoid`(자리 상자 또는 null)를 넘기고, 레이아웃 조각은 `hud-compose.js`의 `underAcc`가 하나씩 거릅니다. 측후방 경고도 "같은 알림"으로 보고 남겼습니다. 순정 ACC 자리는 BC·주행 모드 화면에서도 옮겨지고 값은 공통 하나입니다(저장 안 하고 나가면 `featBegin`의 `snap`으로 되돌림). 차에서 확인 전.
- 1.7.70(도우미 0.15.67): 프로브 로그를 1.7.62 전처럼 CPU·메모리만 남기게 되돌림(사용자). `acc-check.js`, `acc-sweep.js`와 테스트를 지웠습니다. 결론: 20년식 G30은 ACC를 켜고 끈 시각과 맞춰 봐도 ACC 표시(0x8002)가 안 오고, 변화가 기록된 값 중 켜짐과 꺼짐을 가르는 것이 없으며 페달과 속도로도 못 가립니다. 이름으로 거르는 넓은 수집은 GPS 원본 값(`NMEARawData`)을 놓쳤으니 다시 만들 때 주의합니다. 길안내 로그(`navLog`)도 버튼을 빼고 늘 꺼짐으로 정리합니다(캡처 코드는 남아 있음, 로그 삭제는 그대로). "ACC 신호 없음" 표시와 `bus.js`의 `tell`은 그대로입니다. 차에서 확인 전.
- 1.7.66(도우미 그대로 0.15.64): 계기판 전용 레이아웃 *차선 표시*(`rl-lanes`, `cluster-lanes.js`). HUD 차선 그림을 계기판 가운데 전체에, 모양은 `clusterLaneLook`(기본/기본+/8비트), 옆 차선은 `clusterLaneSides`. 사용자가 정함: 계기판에서는 길을 휘지 않고, HUD 목록에는 넣지 않음. 도우미가 차선을 주기 전에는 순정 화면(`lanes_wait`). 실차 확인 전: 그리는 시간, 순정 화면에서 넘어오는 모습.
- 1.7.64(폰 앱 1.55, 도우미 0.15.63): 앞차 간격 그림을 새로 그림(사용자가 시안 1번 "입체"를 고름. 차선 기본은 지금 그림 그대로 두기로 함). 차 그림은 `tools/hud-art/lane/lead-*.png`, 그리는 곳은 `headway-overlay.js`의 `paint`입니다. 아래 막대는 간격 길이(2.4초에 가득, 12 km/h 미만은 40 m에 가득)입니다. 차에서 확인 전.
- 1.7.57(폰 앱 1.49, 도우미 0.15.56): 램프를 입체로 새로 그림(사용자가 피그마 시안 1번과 2번을 합치고, 낮은 rpm은 살짝 파랗게, 크기는 그대로로 정함). `ramp-lit.js`가 픽셀마다 칠하고, `rl-hud-m.js` `drawRamp`의 전 그림은 파트 크기를 재는 데(`f.measure`)만 씁니다. 전 그림을 고치면 저장된 자리가 어긋나니 그대로 둡니다. 음영은 크기마다 한 번 만들어 두고, 마지막으로 그린 뒤 1분이 지나면 비웁니다(사용자: 안 쓸 때는 메모리를 쓰지 않기). 차에서 확인 전.
- 1.7.56: 과속·카메라 배지를 입체로 새로 그림(사용자가 시안 5개 중 1번 "입체"를 고르고, 글자를 진하게 해 달라고 함). 설정과 동작은 그대로이고 `alert-draw.js`의 그림만 바꿈. 안 바뀌는 부분(테두리, 표지, 그림)은 `ground()`가 최근 4개를 기억합니다. 차에서 확인 전.
- 1.7.55: 길안내 화살표를 새로 그림(사용자가 피그마 시안 4개 중 2번 "도로 위 입체"를 고르고, 기본은 1번 "입체"로 정함). `nav-road.js`가 모든 회전을 세 모양으로 그립니다. 도형은 `SHAPES`에 위에서 본 길로 적혀 있고 3D와 글로우만 원근을 줍니다. 회전에는 `nav`·`neon` 아이콘 그림을 더 쓰지 않고 차선의 작은 화살표에만 씁니다. 차에서 확인 전.
- 1.7.54: 차선 안내 화살표를 새로 그림(사용자가 HUD 사진과 참고 그림으로 요청). `lane-draw.js`가 세 모양을 같은 도형(거리 함수)으로 그리고 칠만 다르게 합니다. 여러 방향 차로는 한 몸통에서 갈라짐. 직진과 회전을 나란히 두 개로 그린 시안은 사용자가 물렸습니다. 아이콘 그림 `lg-*`는 이제 차선 안내에 쓰지 않습니다. 차에서 확인 전.
- 1.7.53: 화면과 설명서의 Waze를 모두 Map으로("HUD · Map 가리기", 사용자 요청, 이름만). 설정 키(`hudHideWaze`)와 코드 이름은 그대로.
- 1.7.52: 계기판의 "웨이즈 안내 시 양보" 이름을 "Map on cluster 안내 시 양보"로(사용자 요청, 이름만). 저장 값(`waze`, `clusterYieldGuidance`)은 그대로. "HUD · Waze 가리기"는 바꾸지 않음.
- 1.7.51: 카플레이 네이버 지도(사용자 사진, 1.7.50): 앱의 카플레이 HUD 스위치가 꺼져 있으면 안내 O / 정보 X / 목록 비어 있음, 켜면 `intersection LEFT`에 거리가 비고 단위 NONE. 폰의 이벤트 목록에서만 거리가 없는 회전도 그립니다(`decodeDart(value,true)`, `distanceText` ''). 거리가 있다가 한 번 비면 앞 거리를 2초까지 둡니다. 확대지도는 거리가 없으면 안 나옴(`nodist`). 달릴 때 네이버가 거리를 보내는지는 확인 전.
- 1.7.50: 확대지도의 **계기판 지도**를 숨김(항상 꺼짐) / 켜짐(계기판 설정대로)으로(사용자 요청). 숨김이면 `worker.js` `zoomHides`가 폰 안내에 대한 양보(`guidanceYield`)를 막습니다. 순정 내비(provider NONE)와 BC 화면(`bc_yield`)은 그대로입니다. 실차 확인 전. 카플레이에서 티맵만 안내가 나오고 카카오맵·아틀란·네이버는 안 나온다는 말(원인은 차에서 확인 전): `native-navigation.js`에서 `projectedGuidanceMetadataAvailable`만 켜는 앱도 차가 그 폰을 안내로 부르면 안내 중으로 보고(`metadataOnly`), `guidingProvider`가 NONE/OTHER이고 순정 안내가 INACTIVE이며 한 폰만 안내 중이면 그 폰으로 봅니다(`guide`). "지금 길안내"에 폰의 두 표시(안내, 정보)와, 못 그린 첫 이벤트의 종류·방향·거리(`rawEvent`)가 나옵니다.
- 1.7.49: 확대지도 부하 줄이기(무선 안드로이드 오토에서 칼리브레이션 중 음악이 끊긴다는 말, 원인은 확인 전). `zoomMapRate` 30(기본) / 15: 칸 레이어의 `others_fps`로 지도와 다른 앱 영상을 초당 15장까지로. 칼리브레이션은 값이 0.5초 멈춘 뒤 한 번만 host. `pictures.sock`은 복사할 때, 옵션 화면, 지도가 없을 때만 계속 열고 그 밖에는 5초(회전 전) / 30초마다 확인만. 실차 확인 전.
- 1.7.48(폰 앱, 도우미 그대로): 확대지도 칼리브레이션을 크기마다 저장(`A.atlan.small`. 예전 `A.atlan`은 `FIRST`에 찾은 값이 없는 내비에서만 씀). 안드로이드 오토 아틀란·카카오내비·티맵 값은 사용자가 차에서 찾아 준 것(크게가 100 %, 작을수록 배율이 커짐). 네이버는 사용자 요청으로 같은 칸(전에는 자르지 않고 전체라 납작했음). 안드로이드 오토 네이버의 60 % / +80과 카플레이 값은 아직 어림값.
- 1.7.47(폰 앱 1.48, 도우미 0.15.55): 확대지도 크기를 작게 / 보통 / 크게로 바꿈(사용자 요청: 1.7.46의 작게가 보통, 거기서 20 %씩). 저장 값은 `mini` / `small` / `big`이고 **`small`이 보통**입니다(1.7.46에서 저장한 값이 같은 크기로 남게).
- 1.7.46(폰 앱 1.47, 도우미 0.15.54): 확대지도(`zoom-map.js`). 지도는 Maps on cluster(`robertn_waze_cluster`)가 받은 것이고 그 앱은 고치지 않습니다. 보통은 cluster-render의 `host`(target map, into hud)로 렌더러가 직접 그리고, 계기판에도 지도를 남길 때만 `cluster_map_pictures.js`로 그림을 받아 자릅니다(초당 8장까지). `host`를 바꿀 때마다 지도가 깜빡일 수 있어 확대는 5 % 단계입니다. 지도는 우리 레이어 바로 아래에 붙으므로 테두리 상자(content z 98)를 먼저 띄웁니다. HUD 그림이 `exclusive`면 지도가 그 아래에 가려져서 그동안은 테두리 상자가 `exclusive`를 대신합니다(`outputs.js` `mapExclusive`). 확대지도의 상세 설정과 켜고 끄기는 따로 꾸민 모드와 BC 화면도 공통을 따르고 위치만 따로입니다(사용자가 정함, `bc-features.js` `FOLLOW`. 1.7.26의 "완전히 따로"의 예외는 이 기능뿐). 칼리브레이션(`zoomMapCal`, `A.atlan`처럼 연결.내비)의 처음 값은 어림값이고, 사용자가 차에서 찾은 값을 보내면 `zoom-map.js`의 `FIRST`에 넣습니다. 프로브 로그가 켜져 있으면 app-log에 `zoom map …` 줄(내비별 그림 크기, 안 나오는 이유)이 남습니다. 차에서 확인할 것: 내비별 지도 모양과 차의 자리, 깜빡임, 숨김일 때도 그림이 오는지, 부하.
- 폰 앱의 꾸미기 탭(`native/hud-message/web`)은 **차 앱의 코드를 그대로 묶어** 그립니다(`engine.js`, `bundle.js`). 그래서 `build.sh` 전에 `tools/dev-test.sh`로 스테이지를 만들고, 한 번 `cd native/hud-message/web && npm ci`가 필요합니다. 차 앱의 HUD 디자인이나 기능이 바뀌면 폰 앱도 다시 만들어야 폰 그림이 같아집니다(안 만들어도 받아오기는 됩니다). `hud-art.js`가 그림 파일을 고르는 문장이 바뀌면 `bundle.js`가 멈추고 알려 줍니다.
- 1.6.88(폰 앱 1.11, 도우미 0.15.13): 울리는 전화를 롤러로 거절하고 문자 보내기(사용자가 시안 확인, 거절 문구는 답장과 따로). 폰 `Decline.java`가 할 수 있는 일(`decline`, `answer`, `text`)을 울림 알림에 같이 보내고, 고른 것은 `/msg/wait`의 `act`로 돌아갑니다. 앱은 `phone-message.js`의 `CallBox`. 게이트(`mgu-inputgate` 1.3.0)가 있으면 롤러를 차에서 막고 짧게 누르면 폰이 받습니다. 없으면 누름이 차에도 가서 받아질 수 있으므로 길게 누르는 즉시 거절하고 문구를 고릅니다. 확인할 것: 길게 누를 때 차가 먼저 받는지, 삼성폰에서 `endCall`과 문자 권한(제한된 설정)이 되는지, 폰으로 받았을 때 소리가 차로 나오는지, 보이스톡 알림에 `android.declineIntent`나 거절 버튼이 있는지.
- 폰 앱 버전을 올릴 때는 `AndroidManifest.xml`, `messages.js`의 "HUD 메시지 앱 받기 (버전)", `ScreenTest`의 버전 문구를 같이 바꿉니다. 앞의 둘은 `phone-update` 테스트가 확인합니다. `ScreenTest.decline`은 Robolectric 4.14.1에서 가상 시계가 저절로 흘러 돌릴 때마다 결과가 다릅니다(1.6.103에서 확인, 그 부분의 앱 코드는 1.13과 같음).
- 화면 시험(`ScreenTest`)은 리소스가 필요합니다: `com/android/tools/test_config.properties`에 `android_resource_apk`(aapt2 link 결과), `android_merged_manifest`, `android_custom_package`를 적고 클래스패스에 넣습니다. androidx `monitor`, `tracing`, `core`의 AAR은 `dl.google.com/android/maven2`에서 받아 classes.jar를 씁니다.
- Robolectric의 android-all 파일은 `maven-central.storage-download.googleapis.com`에서 받을 수 있습니다(repo1은 429가 날 수 있음).
- 폰 앱 시험: `native/hud-message/test`(Robolectric 4.14.1, android-all 15). `Car.java`만 시험용으로 바꿔 함께 컴파일합니다.

### 휴대폰 앱 없이 (1.6.66, 도우미 0.15.1)

- 사용자는 처음에 앱 설치를 원하지 않았지만 2026-12-24 저녁에 앱 방식으로 바꿨습니다. 도우미 `phone-check.js`가 차 자체의 문자·알림·전화 값을 찾는 확인 버전입니다(내용은 안 적음).
- 받은 `phone-check.log`에서 볼 것: `word`(시험 문구 `허드시험`)가 있는 줄, 문자·전화가 온 시각에 바뀐 `group` message/notify/call, `system`의 dbus·processes 이름.
- 첫 기록(1.6.66): 전화는 `aggregatedCallState` 1→0으로 울림을 앎(이름 없음). 문자로 보이는 `Message.messageChangeEvent` 28바이트가 옴(번호표만, 내용 없음). 내용은 `queryMessages`로 물어봐야 함. 카톡은 흔적 없음.
- 도우미 0.15.2는 카탈로그(`interfaces`, `datatypes`, `instanceIDs`)에서 문자·통화·통화목록 서비스의 설명을 `description …` 줄로 남깁니다. 이것으로 `queryMessages`를 부르는 버전을 만듭니다(앱의 `signals`에 `_methods`를 선언하고 kit `signals.callMethod`, 또는 도우미).

## 길안내 로그 첫 결과 (1.6.66, 도우미 0.15.1)

- 순정 내비로 안내 중: `speedCamera`가 약 0.7 km 앞부터 0 m까지 거리와 제한속도(`speedLimitAssistInfo`)와 함께 옵니다. 공개 목록의 카메라와 같은 자리에서 맞았습니다.
- 안내가 꺼지면(`INACTIVE`) 바로 비고 다시 오지 않습니다. 그 뒤 공개 목록의 카메라를 여럿 지나는 동안에도 0건입니다. 안내 없는 주행은 공개 목록으로만 알립니다.
- 회전 모양: 일반 교차로(좌·우회전, 유턴)는 `detailedGeometry`가 모두 `UNDEFINED`, 도로 끝점(`roadlinks`)은 없음. 갈림길만 `TWO_WAY_FORK_TAKE_RIGHT` 같은 모양이 옵니다. ㄱ자 길이나 큰 삼거리 모양은 만들 값이 없습니다. 회전교차로는 이번 기록에 없습니다.

## 작은 HUD (1.6.76, G29 Z4 사용자 댓글)

- `cluster-render` 0.8.21부터 작은 HUD(슬롯 0x373, 480 × 240)를 스스로 찾고 hello에 `hud:480x240`이라고 알립니다. 시작할 때는 800 × 480이고 약 10초 뒤 연결을 끊고 바뀝니다.
- 앱은 계속 800 × 480에 배치합니다. `small-hud.js`의 `fit(client)`가 렌더러로 나가는 HUD 레이어의 위치와 크기만 `HUD_VIEW`(562 × 280)가 앞유리에 보이는 범위(`SEEN`) 안에 들어가도록 0.475배로 바꿉니다. 새 HUD 오버레이도 따로 할 일이 없습니다.
- Z4의 HUD 격자 사진(2026-12-24): 480 × 240 가운데 x 36–444, y 53–186이 보입니다. 순정 제한속도 표지는 x 37–83, y 82–131, 속도는 x 148, y 153부터입니다.
- G29 Z4 실차 테스트 완료(2026-12-25, 사용자 확인). 0.73배로 크게 하면 순정 표지·속도와 겹치고 아래 표시끼리도 겹쳐서 쓰지 않았습니다.
- 1.6.82: 작은 HUD에서는 `HUD_VIEW`가 x -29~829(`VIEW_SMALL`)로 넓어집니다(`setSmallHud`가 같은 객체를 바꿈). 배율 0.475와 기존 위치는 그대로입니다. 길안내는 800 px 그림 안에 그려서 0~800입니다. 추천 배치는 x 105부터(왼쪽은 순정 표지 자리). 두 번째 Z4 사진(2026-12-24)으로 고쳤고 실차 확인 전입니다.
- 1.6.79: 작은 HUD에서만 HUD 항목 최대 400 %(`display-config.js` `sizeMax`). 모든 차에 **추천 배치** 버튼(`small-hud.js` `arrange`): 일반 HUD 최대 130 %, 작은 HUD 최대 200 %. 순정 속도 자리(y 310부터)와 ACC 자리는 비웁니다. 회전수 화면을 쓰면 그 아래에 놓아 순정 속도를 가릴 수 있고 메뉴에 그렇게 나옵니다. 실차 확인 전이며, 일반 HUD의 순정 속도 정확한 자리는 HUD 격자 사진으로 재야 합니다.
