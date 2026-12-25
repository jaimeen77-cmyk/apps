# jaimeen77-cmyk/apps 작업 규칙

이 저장소의 Cluster Redline(`apps/cluster_redline`)과 앞차 도우미(`native/redline-lead`)를 이어서 작업한다면
**먼저 `docs/HANDOFF.ko.md`를 읽으세요.** 그 문서에 다음이 있습니다.

- 사용자와 정한 규칙
- 빌드와 테스트 방법(`tools/dev-test.sh`)
- 차에서 확인된 값
- 다음 할 일

요점:

- 사용자에게는 한국어로 답합니다. 새 기능은 시안(그림)을 먼저 보여 줍니다. 차가 무엇을 보내는지 모르면 값 확인 버전을 먼저 만듭니다.
- 세션이 정해 준 개발 브랜치(예: `claude/hud-animation-move-size-bug-xds3lo`, `ccr-6d4b7b1c-u4rdw4`)에 커밋하고 푸시합니다. **main 병합은 사용자가 "병합" 또는 "배포"라고 말할 때만** 합니다. PR과 병합은 `gh api` REST로 합니다.
- 앱이 바뀌면 앱 버전을 올리고 CHANGELOG를 씁니다. 도우미가 바뀌면 도우미 버전과 앱의 `requires`를 같이 올립니다(`tests/store.test.js`가 확인합니다).
- app.json의 `signals`에 인터페이스를 추가한 뒤에는 `python3 tools/store-template-signals.py cluster_redline`을 실행합니다. 이 환경에는 SDK가 없습니다.
- 커밋하거나 푸시하기 전에 `tools/dev-test.sh`로 테스트를 돌립니다.
- **배포 전 검증**: 사용자가 "배포"나 "병합"이라고 하면 병합하기 전에 `release-check` 에이전트(`.claude/agents/release-check.md`, 사용자는 "에이전트 잼"이라고 부릅니다)를 부를지 먼저 묻습니다. 안 부른다고 하면 검증 없이 사용자가 직접 보고 정한 대로 배포합니다. 부른다고 하거나 사용자가 먼저 "에이전트 잼"을 부르면 사용자의 요청을 그대로 적어 에이전트를 부르고, 통과하면 다시 묻지 않고 바로 배포한 뒤 알립니다. 불합격이거나 확인 못 한 것이 있으면 배포하지 않고 먼저 알립니다. 에이전트가 목록에 없으면 그 파일의 순서를 직접 따릅니다.
- PDC 레이더 계획은 `docs/PDC-RADAR-PLAN.md`에 있습니다.
