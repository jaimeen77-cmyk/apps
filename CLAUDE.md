# jaimeen77-cmyk/apps 작업 규칙

이 저장소의 Cluster Redline(`apps/cluster_redline`)과 앞차 도우미(`native/redline-lead`)를 이어서 작업한다면
**먼저 `docs/HANDOFF.ko.md`를 읽으세요.** 그 문서에 다음이 있습니다.

- 사용자와 정한 규칙
- 빌드와 테스트 방법(`tools/dev-test.sh`)
- 차에서 확인된 값
- 다음 할 일

요점:

- 사용자에게는 한국어로 답합니다. 새 기능은 시안(그림)을 먼저 보여 줍니다. 차가 무엇을 보내는지 모르면 값 확인 버전을 먼저 만듭니다.
- 세션이 정해 준 개발 브랜치(예: `claude/hud-animation-move-size-bug-xds3lo`, `ccr-6d4b7b1c-u4rdw4`)에 커밋하고 푸시합니다. **main 병합은 사용자가 "병합" 또는 "배포"라고 말할 때, 또는 "검증 후 문제 없으면 배포"라고 한 작업이 검증을 통과했을 때만** 합니다. PR과 병합은 `gh api` REST로 합니다.
- 앱이 바뀌면 앱 버전을 올리고 CHANGELOG를 씁니다. 도우미가 바뀌면 도우미 버전과 앱의 `requires`를 같이 올립니다(`tests/store.test.js`가 확인합니다).
- app.json의 `signals`에 인터페이스를 추가한 뒤에는 `python3 tools/store-template-signals.py cluster_redline`을 실행합니다. 이 환경에는 SDK가 없습니다.
- 커밋하거나 푸시하기 전에 `tools/dev-test.sh`로 테스트를 돌립니다.
- **배포 전에 검증할지 먼저 묻습니다.** 검증 담당의 이름은 **에이전트잼**입니다(`verifier` 에이전트, `.claude/agents/verifier.md`). 하겠다고 하면 사용자의 요청 문장과 바꾸기 전 커밋을 주고 맡깁니다. 사용자가 "문제 없으면 바로 배포"라고 했으면 판정이 **통과**일 때 다시 묻지 않고 배포하고, 그 말이 없었으면 결과를 알리고 배포할지 묻습니다. `verifier`가 에이전트 목록에 없으면(저장소가 여러 개인 세션) 일반 에이전트에게 이 파일을 읽고 그대로 따르라고 맡깁니다. 불합격이거나 확인 못 한 것이 있으면 배포하지 않고 먼저 알립니다. 안 한다고 하면 검증 없이 진행합니다. 묻지 않고 자동으로 돌리지 않습니다. 위의 `tools/dev-test.sh` 테스트는 이것과 별개로 늘 돌립니다.
- PDC 레이더 계획은 `docs/PDC-RADAR-PLAN.md`에 있습니다.
