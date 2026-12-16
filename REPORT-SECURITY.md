# 보안 점검 보고서 — @daracl/tree

- 점검일: 2026-12-16, 기준 커밋 `0584039` (변경 전)
- 기준: OWASP (XSS · HTML Injection, 선택자 / 스타일 주입, Prototype Pollution, 취약한 구성요소), GitHub Actions 보안 권장 사항
- 구분: **확인됨** = 테스트나 실행으로 실제 동작을 확인함 / **잠재** = 앱이 신뢰하지 않는 값을 넣어야 성립함

## 요약

| ID | 항목 | 심각도 | 구분 | 수정 |
| --- | --- | --- | --- | --- |
| SEC-01 | node id 가 선택자 문자열에 그대로 들어감 (선택자 주입 · 예외) | Medium | 확인됨 | 수정 |
| SEC-02 | node id / pid 가 프로토타입 키일 때 `Object.prototype` 을 node 로 읽음 | Medium | 확인됨 | 수정 |
| SEC-03 | `style.width` · `height`, edit `width` 로 다른 CSS 선언 주입 | Low | 확인됨 | 수정 |
| SEC-04 | `objectMerge` 가 `__proto__` · `constructor` 키를 병합 | Low | 잠재 | 수정 (방어) |
| SEC-05 | 런타임 `dependencies` 에 개발 도구 — 취약점 30건 (high 12) | High | 확인됨 | 수정 |
| SEC-06 | 개발 의존성 취약점 108건 (critical 2, high 53) | Medium | 확인됨 | 수정 — moderate 3건 남음 |
| SEC-07 | 개발 서버 `host: "0.0.0.0"` | Low | 확인됨 | 수정 |
| SEC-08 | 워크플로 : PR 검증 없음, 배포 전 테스트 · 게시 여부 확인 없음 | Low | 확인됨 | 수정 |

HTML 주입(XSS)은 발견되지 않았다. node text 는 `textContent`, icon · `nodeStyleClass` 는 `className` 으로만 쓰이고 `innerHTML` 을 쓰는 곳이 없다 (`test/security.test.ts` 가 계속 검사한다). 검색어는 `escapeRegExp` 를 거쳐 정규식으로 만든다.

## SEC-01 선택자 주입

- 위치: `nodeUtils.nodeIdTo*Element`, `Tree#changeNodeInfo` · `setNodeContent`, `Checkbox#setCheckBox` — `` querySelector(`[data-dt-id="${id}"]`) ``.
- 영향: node id 는 서버 응답(`plugins.request`)이나 앱 데이터에서 온다. id 에 `"` 나 `\` 가 있으면 `querySelector` 가 `SyntaxError` 를 던져 열기 · 선택 · 포커스 · 체크가 중단된다. `x"],[data-dt-id="1` 같은 값은 다른 node 를 고르게 한다.
- 개선: `nodeIdSelector(id)` 한 곳에서 선택자를 만든다. 영문 · 숫자 · `_` · `-` 가 아닌 ASCII 문자는 모두 CSS escape 로 바꾼다.
- 검증: `security.test.ts` › "선택자 주입" 8건 (따옴표, 대괄호, 역슬래시, 줄바꿈, 한글 id).

## SEC-02 프로토타입 키

- 위치: `config.allNode` 가 일반 객체(`{}`)였다. `allNode[pid]` 를 부모 node 로 읽는다.
- 영향: `pid: "constructor"` 인 node 가 오면 `Object` 함수를 부모로 읽어 `depth` 가 `NaN` 이 되거나 `childNodes` 접근에서 예외가 난다. `id: "__proto__"` 는 맵의 프로토타입을 바꾼다.
- 개선: `Object.create(null)` 로 만든다. (맵은 index 접근과 `delete` 로만 쓴다)
- 검증: 4건 (`constructor`, `toString`, `__proto__`, `hasOwnProperty`).

## SEC-03 style 주입

- 위치: `Tree` 생성자가 `` `width:${width};` `` 문자열을 만들어 `setAttribute('style', …)`, edit 입력창이 `` `width:${editWidth}` ``.
- 개선: `element.style.width` / `height` 로 지정한다. 잘못된 값은 브라우저가 버리고 다른 선언을 끼워 넣을 수 없다. 기존 inline style 은 그대로 유지된다.
- 검증: 2건.

## SEC-04 objectMerge

- `__proto__` 키는 새 객체의 프로토타입만 바꾸고 `Object.prototype` 을 오염시키지는 않았다. 방어적으로 `__proto__` · `constructor` · `prototype` 키를 병합하지 않게 했다. 검증 1건.

## SEC-05 런타임 의존성

- `dependencies` 에 `init`, `ink-docstrap`, `tslint`, `tslint-config-prettier` 가 있어 **이 패키지를 설치하는 모든 앱에 함께 설치됐다**. `pnpm audit --prod` 30건 (high 12, moderate 17, low 1)이 여기서 나왔다. 소스에서 쓰지 않는다.
- 개선: `dependencies` 는 `@daracl/ui-style` 만 남겼다.
- 검증: `pnpm audit --prod` 0건.

## SEC-06 개발 의존성

- 변경 전 `pnpm audit` 108건 (critical 2, high 53, moderate 47, low 6).
- 개선: ui-grid · ui-dialog 기준으로 정리. 쓰이지 않는 `@babel/*` 3개, `material-icons`, `rollup-plugin-postcss`, `rollup-plugin-visualizer` 제거. `cpx` · `rimraf` 는 `scripts/build-files.mjs` 로, `vite-plugin-banner` 는 rollup `output.banner` 로 대체. vite 5 → 7. 테스트용으로 `jest` · `ts-jest` · `jest-environment-jsdom` 추가.
- 남은 3건 (moderate, 개발 도구): `minimatch@10.2.6`(eslint 10.6.0 하위) 2건, `glob@7.2.3`(jest 29 하위) 1건. major 가 달라 범위 안에서 올릴 수 없다. ui-grid · ui-dialog · ui-toast 와 같은 상태다.

## SEC-07 개발 서버

- `server.host: "0.0.0.0"` → `127.0.0.1`, `server.fs.strict`. `visualizer({ open: true })` (빌드할 때마다 브라우저 실행)도 제거했다.

## SEC-08 GitHub Actions

기존 `publish-npm.yml` · `release.yml` 은 ui-grid 방식(version 이 바뀐 push 만 배포, OIDC, 최소 권한, `persist-credentials: false`)이라 구조는 그대로 두고 빠진 것을 더했다.

| 항목 | 이전 | 변경 후 |
| --- | --- | --- |
| PR · push 검증 | 없음 | `ci.yml` : lint · typecheck · test · build · audit (배포 안 함) |
| 배포 전 검증 | lint · typecheck · build | + 이미 게시된 버전인지 확인, + jest |
| 런타임 취약점 게이트 | 없음 | `pnpm audit --prod --audit-level=high` 실패 시 CI 실패 |

- 액션은 태그(`@v5`, `@v6`)로 고정돼 있다. 커밋 SHA 고정은 적용하지 않았다.
- **GitHub Actions 실제 실행은 하지 않았다** (push 안 함).

### 배포 설정

- 기본은 OIDC Trusted Publishing 이다. npmjs.com 의 `@daracl/tree` **Settings → Trusted Publisher** 에 저장소와 workflow 파일 이름 `publish-npm.yml` 을 등록한다.
- `package.json` 의 `repository.url` 은 `https://github.com/daracl/ui-tree.git` 인데 이 폴더의 git remote 는 `https://github.com/darainfo/daracl.tree.git` 이다. Trusted Publishing 은 **워크플로가 실제로 도는 저장소**와 등록 정보 · `repository.url` 이 맞아야 하므로 어느 쪽이 맞는지 확인이 필요하다.
- 토큰 방식은 저장소 변수 `NPM_AUTH_MODE=token` 과 secret `NPM_TOKEN` 을 등록한다. 토큰은 publish 단계에만 전달된다.

## 위험으로 분류하지 않은 것

- `click` · `nodeStyleClass` · `plugins.edit.before/after` 등 callback 은 앱 코드 (신뢰 경계 안).
- `plugins.request` 의 url · headers 는 앱 설정이다. 응답은 JSON 으로만 해석하고 node 로 추가한다.
- `@daracl/core` peerDependency 는 `^0.0.13` 인데 0.0.x 의 `^` 는 해당 patch 버전만 허용한다. ui-dialog · ui-toast 가 요구하는 core 0.0.15 와 같은 앱에서 peer 경고가 날 수 있다 (보안 문제는 아니라 바꾸지 않았다).
