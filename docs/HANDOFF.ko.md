# 작업 인계 노트 (Cluster Redline · 앞차 도우미)

다른 세션이 이 문서만 읽고 이어서 작업할 수 있게 정리했습니다. 기준은 2026-12-02이고, main은 **Cluster Redline 1.4.41(병합 후), 앞차 도우미(redline-lead) 0.11.5**입니다.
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

- **브랜치**: `claude/hud-animation-move-size-bug-xds3lo`에 커밋하고 푸시합니다.
  - force push는 하지 않습니다.
  - main에 새 커밋이 있으면 병합(merge)합니다.
- **main 병합은 사용자가 "병합"(또는 "배포")이라고 말할 때만** 합니다. 말하지 않았는데 병합하면 자동 분류기가 거부합니다.
- **PR과 병합 방법** (`gh pr`는 GraphQL이라 안 되고 REST만 됩니다):
  ```sh
  n=$(gh api repos/jaimeen77-cmyk/apps/pulls -f title="…" -f head=claude/hud-animation-move-size-bug-xds3lo -f base=main -F body=@pr.md --jq .number)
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
for f in README.md README.ko.md apps/cluster_redline/README.md apps/cluster_redline/README.ko.md docs/CLUSTER-REDLINE.md docs/CLUSTER-REDLINE.ko.md docs/INSTALL.md docs/INSTALL.ko.md; do sed -i '0,/1\.4\.40/s//1.4.41/' $f; done
sed -i '41s/v1\.4\.40/v1.4.41/' docs/CLUSTER-REDLINE.ko.md docs/CLUSTER-REDLINE.md
sed -i 's/"version": "1.4.40"/"version": "1.4.41"/' apps/cluster_redline/app.json store/apps/cluster_redline_en/app.json
```

그다음 `CHANGELOG.md` 맨 위에 `## Cluster Redline 1.4.41 (…)` 항목을 영어로 씁니다. 사용자의 말과 차에서 확인된 값을 근거로 적습니다.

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
tools/dev-test.sh /tmp/redline-dev          # 전부(현재 120개 + store.test.js)
tools/dev-test.sh /tmp/redline-dev gong      # 일부만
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

- 저장소 최상위 `tests/*.test.js` 중 metadata, renderer-dependencies, seats-screen, storage-names, storage-process는 원래부터 실패합니다(다른 인자 필요). 회귀가 아닙니다.
- 테스트 후 `storage.log` / `storage_en.log`가 바뀌면 `git checkout -- storage.log storage_en.log`로 되돌립니다. 스크립트가 해 줍니다.
- 새 모듈을 `worker.js`에서 `require`하면 `tests/cluster_redline/worker.test.js`와 `worker-navigation.test.js`의 의존성 허용 목록에 추가합니다(`'./gong','./sound-alerts',` 등).
- 화면 문구를 추가하면 `apps/cluster_redline/strings.js`에 한국어를 넣습니다. `korean-ui` 테스트가 번역 안 된 영어를 잡습니다. 파일 이름 같은 영어는 테스트의 허용 목록에 추가합니다.
- 화면 스크린샷 그리기: 빌드된 `dist/cluster_redline/source/javascript`에서 `SettingsPage`와 `kit/canvas`의 `Canvas(1600,520)`를 쓰고 `page.draw(cv,'',liveState)` 뒤 `cv.png()`. 색은 `'#rrggbb'` 문자열로 씁니다(`rgb()`는 안 됨).

## 3. 구조 요약

### 앱 (`apps/cluster_redline`, Node 8, 헤드유닛)

- **`worker.js`**: 백그라운드 루프. 차 신호 구독(`signals.watch`), 앞차 도우미 소켓(`shareHelper`), HUD와 계기판 오버레이, QR 로그 상태(`status()`).
  - 루프 순서가 중요합니다. aux 값을 다시 만든 뒤 `controller.tick`이 오고, 그 뒤가 도우미 블록입니다.
  - 그림에 쓸 값은 `controller.tick` 전에 넣습니다(1.4.25 나침반 `--` 버그).
- **`settings-ui.js`**: 설정 화면.
  - 탭별 목록은 `GROUPS`, 하위 메뉴(HUD 표시등)는 `SUBMENUS.hudLamps`.
  - 화면은 `this.open`으로 고르고 `draw…` 함수가 그립니다. 뒤로가기는 `back()`.
  - schema에 없는 설정 키는 `config()`의 키 목록에 넣어야 읽힙니다.
  - HUD 기능 키는 `LIGHT_KEYS` 정규식.
- **`policy.js`**: 설정 기본값(`DEFAULTS`)과 정리(`settings()` 안 normalize).
- **`display-config.js`**: HUD와 계기판 표시 설정 기본값, 각 HUD 요소의 위치(`lightRect`, `weatherRect` …), 위치/크기 편집 부품(`*_PARTS`), `STRETCH` 목록.
- **`data-demand.js`**: 지금 화면에 필요한 차 신호를 고릅니다(구독 결정). 새 기능이 차 값(예: 외기)을 쓰면 여기에 넣습니다. worker에서 나중에 넣으면 구독되지 않습니다(1.4.33 버그).
- **`strings.js`**: 한국어.
- 오버레이 패턴: `light-overlay.js`와 `weather-overlay.js`는 그림 모듈(`*-draw.js`의 `drawSized`/`key`/`SAMPLE`)을 레이어로 띄웁니다.

**최근 기능 모듈**

| 기능 | 파일 |
|---|---|
| 날씨 네모 | `weather-hud.js`, `weather-draw.js`, `weather-overlay.js` |
| 날씨 원래 값 | `weather-recognition.js` |
| 주차 거리 값 | `park-distance.js` |
| 공 플레이어 | `gong.js` |
| 인사 소리 | `sound-alerts.js` |
| 나침반 | `compass-heading.js` |
| 신호등 | `traffic-light.js`, `light-draw.js` |
| 차선 | `lane-lines.js` |
| 끼어들기·보행자 | `road-alerts.js` |
| 경고 기록 | `road-log.js` |
| 운전자 인사 | `driver-greeting.js` |

### 앞차 도우미 (`native/redline-lead`, 루트, systemd)

- `redline-someip`(직접 만든 vsomeip 구독기, 읽기만)를 띄우고 소켓 `/run/redline-lead/lead.sock`으로 앱과 JSON을 주고받습니다.
  - 앱의 명령: `{t:'cmd', share, position, acc, probe}`
  - 명령은 매초 다시 보내고, 5초 동안 오지 않으면 멈춥니다.
- **spec 형식**: `0xSID:instance:major:eventgroup:0xEVENT[,…][:f]`. `:f`는 필드라는 뜻입니다. 줄 형식은 `ev 0xSID 0xEVT HEX`, `av 0xSID inst 0|1`, `ok`.
- **이벤트 그룹은 차의 설명 파일의 `"groups"`에서 읽습니다**(`{"event":{"id":32772,"groups":[2]}}`). id에서 짐작하면 틀립니다(0.11.2 수정).
- `probe.js`: 날씨, PDC 값 확인. `explore.js`: 차의 전체 인터페이스 목록(`/etc/oap/someip/someip-interfaces.json`, 2810개)에서 주차 관련 서비스를 찾아 구독합니다.
  - 결과는 QR 페이지의 **probe.txt**에 나옵니다. QR 로그 수집이나 경고 기록이 켜져 있을 때, 또는 HUD 날씨가 켜져 있을 때 동작합니다.
- `services.js`: services.txt(앱용 인터페이스 목록). `share.js`: QR 페이지(포트 18889).
- 차의 앱 권한(uid)으로는 막히고 루트로만 받아지는 것이 많습니다. 앞차, 차선, 위치, ACC, 날씨, PDC가 그렇습니다.

## 4. 차에서 확인된 사실 (사용자 차 기준, 2026-11~12)

- **ACC 표시** (FASuS 0xb50e, 0x8002 그룹 2, 바이트 3·4·5)
  - 사용자 차: 꺼짐 `00 00 00`, 켜짐 `13 00 20`
  - 다른 분 차: 꺼짐 `00 40 00`, 켜짐 `13 40 80`
  - **첫째와 셋째 바이트로만 판단합니다**(1.4.34). 앱도 직접 다시 판단합니다.
- **날씨 인식** (`environmentalconditions.Weather` 0xd028, `RecognitionWeather` 0x8001 그룹 1): 앱에는 안 오고 루트로만 옵니다. 3바이트: 시야, 날씨, 강도.
  - 시야: 0 SIGHT_0, 1 1–50 m, 2 50–100 m, 3 100–150 m, 4 150–300 m, 5 300 m+, 255 모름
  - 날씨: 0 비, 1 눈, 2 안개, 3 눈부심, 4 맑음, 255 모름
  - 확인된 값은 `ff 04 00`(맑음)뿐입니다. 비나 눈일 때의 강도 범위는 아직 모릅니다.
- **PDC**: `docs/PDC-RADAR-PLAN.md`에 자세히 있습니다.
  - 앞·뒤: ParkDistanceInformation 0x3532의 8구간. 옆: FASuS `statusDistanceSideProtectionLeft/Right`의 6구간.
  - 단위는 cm, 253은 감지 없음, 254는 측정 안 함.
- **공 플레이어** (`gp.gongplayer.IGPCommand` 0xb028): **앱 권한으로 됩니다.** 소리가 나는 것도 확인했습니다(1.4.39).
  - `getAllSampleSets` 결과: `{"listSampleNames":[{"sample":"SET1","sampleName":"SampleSET1"}]}`
  - `requestGong` schema: `{location UInt8, identifier UInt8, handle UInt8, duration Enum {SINGLE 0, INTERMITTENT 1}, type Enum {…약 55개: ASILAGONG 0, CWA 1, ETC_SUCCESS 3, ETC_FAILURE 4, ETC_STOP 5, DIW 10, POC 12, REV 13, SAMPLE_GONG 16, FBS 22, SIO 24, SIC 25, GEN 27, GEP 28, OBS 31, SAMPLE_PDC 33, DEA 34, ACT 35, HAD_* 36–42, PAF_* 43–46, ATR 47, REC 48, IWS 49, SCL 50, LCO 52, PB1 53, PB2 54, FBS_M 55 …}, distance…}`
  - **Enum은 이름(문자열)으로 보내야 합니다**. 숫자로 보내면 "duration: Not a string" 오류가 납니다.
- **신호등 화살표**: 카메라의 arrow가 1이면 좌회전 화살표입니다(1.4.23).
- **나침반**: 도우미의 위치(Positioning 0xfb0c 인스턴스 128)로 방향을 계산합니다. 차에서 잘 됩니다.
- **깜빡이**: `de.bmw.body.Light` StatusFunctionsIndicators. 다른 바디에서는 안 나온다는 제보가 있고, 진단 화면이 있습니다(1.4.22).
- **다른 분 차 (ID6.5 5시리즈 + ID7, 2026-12-02)**: `tests/cluster_redline/fixtures/cars/id65-g30-2026-12-02/`
  - 날씨 0xd028은 제공되지 않음(날씨 표시 불가). `BlockageAndWeatherFrontCameraMain` 0xd103은 아직 확인 안 함.
  - 깜빡이: StatusFunctionsIndicators/2가 안 옴. 순서 기록(probe-turns.txt)으로 확정: 레버 `IndicatorSteeringColumn`(앱이 읽을 수 있음)은 **4/8 왼쪽, 1/2 오른쪽**(1.4.49에서 바로잡음), `Indicators` 0x8001(루트만)은 둘째 바이트 1 왼쪽 2 오른쪽 3 비상등. 비상등은 레버에 안 나오므로 HUD에 띄우려면 도우미가 Indicators를 전달해야 함.
  - 날씨는 0xd103도 제공 안 됨: 이 차는 날씨 불가.
  - 주차 거리는 정상으로 옴.
- **끼어들기·보행자 경고**: 녹화된 장면 18개로 기준을 다듬었습니다. 새 로그는 `python3 tools/road-scenes-add.py road-alerts.log`로 넣고 labels.json에 표시합니다.

## 5. 다음 할 일 (우선순위)

1. **경고 소리는 1.4.41에서 완료됐습니다.** `sound-alerts.js`의 `EVENTS`, worker의 `soundAlerts.tick({...})`, 설정 화면 `drawAlertSounds`, 소리 값 `policy.js`의 `SOUND_IDS`(사용자가 고른 것, 화면에서 바꾸지 않음)가 있습니다. 소리를 바꾸려면 사용자가 이름을 주면 SOUND_IDS를 고칩니다. 측후방 29와 앞차 간격 2는 사용자가 'uee', 'wa'라고 했습니다(이름은 차의 목록 기준으로 화면에 나옵니다).
2. **다른 차(G60 5시리즈)의 깜빡이 찾기 (0.11.7):** 그 차는 `de.bmw.body.Light`가 제공되지만 StatusFunctionsIndicators/2 값이 오지 않습니다. 그분의 probe.txt(QR 켜고 좌/우 깜빡이를 켰다 껐을 때)와 services.txt를 받으면, 값이 바뀐 항목을 `turn-signal.js`(앱의 깜빡이 해석)와 app.json signals에 추가합니다. 루트로만 오면 도우미가 깜빡이를 앱에 전달하게 해야 합니다.
2. **옆 거리로 끼어들기 정확도 높이기 (1.4.42에서 값 확인 시작):** 경고 기록 프레임의 `sp: [왼쪽, 오른쪽]`(FASuS 측면 보호, 6구간, cm)과 속도 `v`를 보고, 몇 km/h까지 값이 오는지와 끼어드는 차가 옆 거리에 먼저 잡히는지 확인한 뒤 `road-alerts.js`에 반영합니다. 사용자에게 막히는 길에서 경고 기록을 켜고 '놓침 저장'을 부탁해 둔 상태입니다.
2. **PDC 레이더**: 사용자가 "조만간 할 것, 잊지 말 것"이라고 했습니다. `docs/PDC-RADAR-PLAN.md`의 할 일 순서대로 진행합니다. 시안은 `tools/mockups/pdc-radar.js`에 있습니다.
3. **날씨 강도 기준**: 비나 눈 오는 날 probe.txt나 화면 값을 받으면 '약함/보통/강함'으로 바꿉니다.
4. **아직 답을 못 받은 질문**: "허드 기능에 날씨"를 'HUD 표시 설정' 탭에도 넣을지. 지금은 기본설정 → HUD 표시등 → 날씨에만 있습니다. 질문 도중 사용자가 차 사진을 보내 넘어갔습니다.
5. **확인 필요**
   - 옆 6구간의 순서(1번이 앞인지)
   - 다른 바디의 깜빡이: 그 차 사진이 필요합니다.
   - 앞차 도우미 0.11.5가 사용자 차에 깔렸는지

## 6. 차에서 값을 받는 방법 (사용자에게 안내할 때)

- **QR 로그 수집**(기본설정 → QR 로그 수집 → QR 켜짐): 휴대폰으로 QR을 찍어 같은 Wi-Fi에서 다음 파일을 받습니다.
  - `nav-probe.log`
  - `road-alerts.log`: 경고 기록. '놓침 저장'으로 최근 20초를 남깁니다.
  - `services.txt`
  - `probe.txt`
  - 모두 받기(tar.gz)
- **화면 사진**: 각 기능 화면에 차가 보낸 원래 값이 나오게 해 두었습니다. 날씨, 주차 센서, ACC, 신호등 카메라 값, 깜빡이, 소리 시험 화면이 있습니다.
