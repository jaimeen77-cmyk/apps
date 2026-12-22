# 레드라인 카메라 확인 (안드로이드, 0.1.0)

카카오내비 SDK의 안전운행(목적지 없는 주행)이 앞쪽 단속카메라를 알려 주는지, 그동안 휴대폰이 차의 도우미에 닿는지 **확인만** 하는 앱입니다. 차에는 아무것도 보내지 않습니다.

- 카카오에서 받은 정보는 화면에만 보여 주고 저장하지 않습니다(카카오 조건).
- 카카오 네이티브 앱 키는 앱에서 입력하고 그 휴대폰에만 남습니다. **이 공개 저장소에 키를 넣지 마세요.**
- 차 확인: 휴대폰 Wi-Fi로 `http://<차 주소>:18889/`를 5초마다 엽니다(차에서 QR 켜짐이어야 함).

## 빌드

JDK 17 이상, Android SDK 35, Gradle 8.14. 네트워크: `dl.google.com`, `devrepo.kakaomobility.com`.

    REDLINE_CAM_KEYSTORE=<서명 키 파일> gradle testDebugUnitTest assembleDebug

서명 키(별칭 `redline`)는 저장소에 없습니다. 카카오에 등록한 키 해시가 이 서명 키에서 나오므로 같은 키를 계속 써야 합니다.

## 알려진 것

- SDK(`knsdk_ui` 1.12.7)는 `constraintlayout`과 `viewbinding`을 쓰지만 의존성에 적지 않아 직접 더했습니다.
- 참고한 공개 프로젝트: `endofday-hub/DayzHUD`(라이선스 표시 없음). 코드는 가져오지 않았고 SDK를 부르는 순서만 참고했습니다.
