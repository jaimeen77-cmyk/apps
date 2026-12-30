# 잼님의 iDrive 앱 모음 (MGU Store)

[English](README.md)

**제작: 잼님**

| | |
|---|---|
| MGU Store 소스 | 저장소 **`jaimeen77-cmyk/apps`** · 브랜치 **`main`** |
| 다운로드 (GitHub) | [github.com/jaimeen77-cmyk/apps](https://github.com/jaimeen77-cmyk/apps) |
| 함께 쓰는 소스 | **`jaimeen77-cmyk/appsKOR`** · `main` — GPU 렌더러·컨트롤러 연결 도구와 한국어 앱 15개 ([appsKOR](https://github.com/jaimeen77-cmyk/appsKOR)) |
| 설치 방법 | **[허드레드라인과 폰 앱 설치 (그림 설명)](docs/INSTALL-HUD-REDLINE.ko.md)** · [모든 앱 설치 안내](docs/INSTALL.ko.md) |
| 네이버 블로그 | [blog.naver.com/jaimeen77](https://blog.naver.com/jaimeen77) |

android app(apk) 다운로드.
https://github.com/jaimeen77-cmyk/apps/raw/refs/heads/main/native/redline-lead/hud-message.apk

## 앱 소개

### 허드레드라인 (HUD Redline, 전 계기판 레드라인) 1.7.53 · iDrive 7·8 · 한국어/English

> **내 BMW, 내가 만드는 화면.**
>
> HUD Redline은 HUD와 계기판을 온전히 내 것으로 바꿔 줍니다. RPM, 다음 회전, 주변 상황을 시선을 돌리지 않고 보고, 주행 모드마다 다른 모습으로 꾸밀 수 있습니다.
>
> *디자인을 고르고, 원하는 대로 배치하고, 달리세요.*

| HUD 모든 기능 | AR 길안내 |
|---|---|
| ![HUD 모든 기능](screenshots/cluster_redline/manual/intro-all-ko.jpg) | ![AR 길안내](screenshots/cluster_redline/designs/hud-rl-arnav-ko.jpg) |

| HUD 애니메이션 (자동차 그림) | HUD 애니메이션 (내 GIF) |
|---|---|
| ![HUD 애니메이션 (자동차 그림)](screenshots/cluster_redline/manual/car-animation-hud-ko.gif) | ![HUD 애니메이션 (내 GIF)](screenshots/cluster_redline/manual/face-hud-animation-gif-ko.jpg) |
![계기판 레드라인](screenshots/cluster_redline/manual/face-cluster-gauges-boost-torque-ko.jpg)
계기판과 HUD에 회전수·변속 알림·기어·부가정보(부스트·토크·오일 온도 등)를 그립니다. 디자인은 계기판 19종·HUD 18종(차분한 시계·G-G 궤적·나침반 포함), 애니메이션(내 M3 그림 또는 내 GIF), 주행 모드 묶음별 화면, BC 버튼 따라가기, 3D·형광 아이콘 HUD 길안내, 차량 알림, 앞차 간격과 앞차 출발 알림, 차선 표시, 상황 기록, 운전자별 설정과 즐겨찾기를 지원합니다.
**실차 테스트 완료: G20, G30, G11, G29 Z4 등**

**필요한 앱**

| 앱 | 하는 일 | 설치 |
|---|---|---|
| 계기판 렌더러 `cluster-render` 0.4.2 이상 | HUD와 계기판에 그림을 띄움 | 필수. 함께 설치됨(Store 기본 소스) |
| 앞차 도우미 `redline-lead` 0.15.55 | 앞차, 차선, 위치 같은 차의 값을 읽고 폰과 연결 | 필수. 함께 설치됨(이 소스) |
| `mgu-deploy` 0.7.17 이상 | Store의 설치 도구 | 필수. 함께 설치됨(Store 기본 소스) |
| HUD 메시지 앱 1.48 (안드로이드폰) | 카톡·문자·전화, 일정, 폰 날씨와 배터리, 전화 거절 메시지, HUD 꾸미기 | 선택. 기본설정 → 안드로이드 앱 다운로드의 QR로 폰에 설치 |
| 컨트롤러 게이트 `mgu-inputgate` 1.3.0 이상 | 롤러를 쓸 때 순정 목록이 같이 열리지 않게 하고, 전화를 받거나 거절할 때 롤러를 앱이 쓰게 함 | 선택. Store에 `jaimeen77-cmyk/appsKOR` 소스를 등록하고 **Controller gate**를 설치한 뒤 차 화면을 재시작 |

→ **[업데이트 소개 (스크린샷)](docs/WHATS-NEW.ko.md)** · **[설명서](docs/CLUSTER-REDLINE.ko.md)** · **[폰에서 꾸민 화면을 BC 모드로 불러오기](docs/PHONE-TO-BC.ko.md)**

### 확대지도 (1.7.46부터)

![확대지도: 회전 300 m 전과 100 m 전](screenshots/cluster_redline/manual/hud-zoom-map-normal-ko.jpg)

회전 전에 **폰 내비의 지도를 확대해서 HUD에** 띄웁니다. 처음에는 꺼져 있습니다. 위 그림은 예시이고 지도는 그린 것입니다.

- **나오는 때**: 회전 300 m 또는 500 m 전부터 나오고, 100 m까지 가까워질수록 20 % 더 커집니다.
- **크기와 자리**: 작게, 보통, 크게 중에서 고르고 자리는 옮길 수 있습니다.
- **내비**: 안드로이드 오토와 카플레이의 티맵, 카카오내비, 네이버 지도, 아틀란을 고를 수 있고, 앱마다 지도 위치를 맞추는 칼리브레이션이 있습니다.
- **지도가 안 나올 수 있는 경우**: 순정 내비로 안내받을 때, 내비 앱이 회전 거리를 차에 보내지 않을 때(카플레이의 아틀란 등)는 나오지 않습니다. 안드로이드 오토의 네이버 지도는 지도 대신 화살표가 나옵니다.

**켜는 방법**

1. Store에서 **Maps on cluster**를 설치하고, 그 앱의 **Show on**을 **Cluster**로 바꿉니다.
2. 허드레드라인의 **길안내 표시 설정 → 확대지도**에서 **켜짐**을 누릅니다.
3. 아이폰은 내비 앱의 카플레이 HUD 설정도 켭니다. 네이버 지도는 **설정 → 내비게이션 → 카플레이 HUD**입니다.

→ **[확대지도 설명서](docs/CLUSTER-REDLINE.ko.md#7-4-확대지도)**

### 아이드라이브 회로 1.0.5 · iDrive 7·8 · 한국어/English

<img src="apps/idrive_circuit/screenshots/start-ko.png" width="640" alt="아이드라이브 회로">

주차 중에 즐기는 회로 퍼즐입니다. 타일을 돌려 모든 장치에 전기를 연결합니다. 30개 레벨.
→ **[설명서](apps/idrive_circuit/README.ko.md)**

### 8게임즈 0.2.4 · iDrive 7 · 한국어

<img src="apps/parked_games/screenshots/games-menu.png" width="640" alt="8게임즈">

주차 중에 iDrive 컨트롤러로 하는 게임 8개(차선 러너, 패들 대결, 협곡 비행, 회전 유지, 벽돌 깨기, 블록 드롭, 스케치패드, 체스).
→ **[설명서](apps/parked_games/README.ko.md)**

### GIF 플레이어 0.4.8 · iDrive 7 · 한국어

<img src="apps/gif_home/screenshots/animation-ko.png" width="640" alt="GIF 플레이어">

휴대폰에서 올린 GIF를 홈 화면 위젯과 애니메이션 화면에 재생합니다. 올린 GIF는 계기판 레드라인의 애니메이션 레이아웃에서도 씁니다.
→ **[설명서](apps/gif_home/README.ko.md)**

### 스포티파이 (Spotify 한국어판) 2.0.0 · iDrive 7 · 한국어

<img src="apps/spotify/screenshots/now-playing-ko.png" width="640" alt="스포티파이">

Spotify Connect로 재생 중인 곡을 차에서 보고 조작하며, 플레이리스트와 좋아요 표시한 곡을 커버 아트와 함께 고릅니다. 한글 곡 제목도 표시합니다. 인터넷이 필요합니다. 원본: hexlay/idrive7-custom-apps.
→ **[설명서](apps/spotify/README.ko.md)**

### 사각지대 카메라 (Blind Spot 한국어판) 0.4.1 · iDrive 7 · 한국어

<img src="apps/szs_blindspot/screenshots/left-ko.png" width="640" alt="사각지대 카메라">

D단으로 달리면서 깜빡이를 켜면 그쪽 **측면 카메라 영상을 계기판 지도 자리에** 보여 줍니다. 360° 카메라(위에서 보기)와 계기판 가운데 지도가 필요합니다. 보조 기능일 뿐이니 거울과 어깨 너머를 꼭 보세요. 원본: SzymonStach19/szs-blindspot(G05·G20에서 확인).
→ **[설명서](apps/szs_blindspot/README.ko.md)**

### MSA 값 확인 0.1.0 · iDrive 7 · 한국어 · 확인용

오토 스타트·스톱(MSA)을 앱에서 끌 수 있는 차인지 알아보는 확인용 앱입니다. 값을 읽기만 하며 MSA를 끄거나 켜지 않습니다.
→ **[설명서](apps/msa_check/README.ko.md)**

### 시트 Easy Access 0.20.0 · iDrive 7·8 · 영어·한국어 · Comfort 필요

<img src="apps/seats_easy_access/screenshots/seats-ko.jpg" width="640" alt="시트 Easy Access">

가벼운 시트 앱입니다. 하차 위치·M1·M2를 저장하고, **운전자(BMW 프로필)마다 시동을 켜면 M1 또는 M2로** 가게 고릅니다. 다시 타고 문을 닫으면 시동 전에 갑니다. 시동을 끄면 하차 위치로 갑니다. 오른쪽 **앱 작동** 스위치 하나로 켜고 끕니다. 시트는 IterioDev의 Comfort가 움직입니다(IterioDev 소스에서 함께 설치).
→ **[설명서](apps/seats_easy_access/README.ko.md)**

## 설명서 모음

| 앱 | 한국어 | English |
|---|---|---|
| 설치 | [설치 안내](docs/INSTALL.ko.md) | [Installation](docs/INSTALL.md) |
| 계기판 레드라인 | [설명서](docs/CLUSTER-REDLINE.ko.md) | [User guide](docs/CLUSTER-REDLINE.md) |
| 아이드라이브 회로 | [설명서](apps/idrive_circuit/README.ko.md) | [Guide](apps/idrive_circuit/README.md) |
| 8게임즈 | [설명서](apps/parked_games/README.ko.md) | — |
| GIF 플레이어 | [설명서](apps/gif_home/README.ko.md) | [Guide](apps/gif_home/README.md) |
| 스포티파이 | [설명서](apps/spotify/README.ko.md) | — |
| 사각지대 카메라 | [설명서](apps/szs_blindspot/README.ko.md) | — |
| 시트 Easy Access | [설명서](apps/seats_easy_access/README.ko.md) | [Guide](apps/seats_easy_access/README.md) |

[업데이트 이력](CHANGELOG.md) · [계기판 레드라인 이전 설명서](docs/CLUSTER-REDLINE-HISTORY.ko.md)

설명서의 그림은 모두 실제 앱 패키지의 그리기 코드로 만든 예시 화면입니다(예시 데이터). 차의 화면과 색·위치가 조금 다를 수 있습니다.

## 라이선스

- **계기판 레드라인** 1.3.10부터: **허락 필요** 라이선스([apps/cluster_redline/LICENSE](apps/cluster_redline/LICENSE)). 본인 차량에 설치해 쓰는 것은 자유이고, 복사·재배포·수정·상업적 이용은 허락을 받아야 합니다. 1.3.9까지는 MIT. 다른 사람이 만든 구성 요소는 원래 라이선스를 따릅니다([NOTICE](NOTICE.cluster-redline.md)).
- **GIF 플레이어**: 원본 GIF Home(NamelsMissing/mgu-apps)의 GPL-3.0을 따릅니다([NOTICE](NOTICE.gif-home.md)).
- **스포티파이**: 원본 Spotify(hexlay/idrive7-custom-apps)의 GPL-3.0을 따릅니다([NOTICE](NOTICE.spotify.md)).
- **사각지대 카메라**: 앱은 원본(SzymonStach19/szs-blindspot)의 MIT, 영상 프로그램 `szs-sidecam`은 GPL-3.0-or-later이며 소스가 [native/szs-sidecam](native/szs-sidecam)에 있습니다([NOTICE](apps/szs_blindspot/NOTICE)).
- **8게임즈**: 원작 Parked Games의 MIT([NOTICE](apps/parked_games/NOTICE)).
- `apps/cluster_redline/fine-cams-data.js`: 단속 카메라 데이터, **출처: 파인뷰**. 파인뷰의 승인을 받아 비영리 무료로만 쓰고 출처를 표시합니다. 이 저장소의 라이선스가 적용되지 않습니다.
- 그 밖의 앱과 런타임 킷: MIT([LICENSE](LICENSE)).
