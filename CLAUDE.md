<!-- managed by ui-common-harness (생성일 2026-10-27). 이 파일은 템플릿에서 생성되었습니다. 프로젝트 고유 내용은 맨 아래 "프로젝트 고유 지침" 구역에만 추가하세요. 하네스를 다시 적용(--update)하면 그 구역 위쪽은 갱신됩니다. -->
# CLAUDE.md

이 파일은 Claude Code 가 `@daracl/tree` 에서 작업할 때 따르는 지침이다.

## 응답 언어 · 스타일

- 모든 응답과 코드 주석은 한국어로 작성한다. 코드, 변수명, API 명칭, 에러 메시지 원문은 그대로 둔다.
- 간결하게 답하고, 변경 후에는 **무엇을 어떻게 검증했는지**를 함께 알린다. 검증하지 못한 것은 못 했다고 적는다.
- 커밋 · 푸시 · 파일 삭제 · 배포는 사용자가 요청할 때만 한다.

## 프로젝트 개요

- 패키지 `@daracl/tree` v0.0.13 · 빌드 vite · 패키지 관리자 npm
- 디렉터리: `src/`, `style/`, `tests/`, `uitest/`, `example/`, `public/`, `docs/`
- 같은 Daracl 프로젝트 의존: 없음
- git: 이 폴더는 **독립된 저장소**다 (main 브랜치). 다른 `ui-*` 프로젝트와 저장소가 다르다.

## 명령어

| 명령 | 내용 |
| --- | --- |
| `npm run dev` | 개발 서버 (장시간 실행) |
| `npm run build` | 배포용 전체 빌드 |
| `npm run build:escjs` | ESM / CJS 빌드 |
| `npm run build:umd` | UMD 빌드 |
| `npm run build:tsc` | 타입 선언(.d.ts) 생성 |
| `npm run test` | 단위 / 통합 테스트 |
| `npm run pwtest` | Playwright 테스트 |
| `npm run docs:gen` | 문서(typedoc) 생성 |

- `build` 는 ESM/CJS → UMD → `mergenclean`(타입 선언 생성 · 파일 복사) 순서로 실행되며 `dist/` 를 지우고 다시 만든다.

## 코드 스타일

- 포맷 설정(`eslint.config.mjs` 의 `format`): **tab 2 · 작은따옴표 · 세미콜론 있음 · 여러 줄 끝 쉼표**. 이 프로젝트의 설정을 따르고, 다른 프로젝트의 규칙을 가져오지 않는다 (Daracl 프로젝트마다 설정이 다르다).
- 작업과 관계없는 파일을 재포맷하지 않는다. 기존 파일의 줄바꿈(LF/CRLF)을 유지한다.
- 새 기능을 추가하면 이 프로젝트의 수동 / 시각 테스트 관례(`tests/`, `uitest/`, `example/`)를 따른다.

## 스타일(SCSS)

- 진입 파일: `style/daracl.tree.scss` (SCSS 3개)
- 공통 색상 · 간격 · z-index 는 `@daracl/ui-style` 을 사용한다 (현재 `^0.0.1`). 컴포넌트 색은 `themes.themed(키)` → `var(--dui-키, light값)`.
- 클래스 접두사 `dt`, 이 프로젝트 전용 CSS 변수 접두사 `없음`, keyframes `dt-spinner-loader`.
- 이 프로젝트에서만 쓰는 값은 자기 접두사 변수로 두고, 접두사 없는 CSS 변수(`--border-color` 등)를 선언하지 않는다. 컴포넌트 루트에서 `--dui-*` 를 다시 선언하지 않는다 (앱의 테마 값을 덮어쓴다).
- hover / selected / active 는 `*-bg` 와 `*-color` 를 **쌍으로** 쓴다. 입력 요소 · 버튼 테두리는 `input-border-color`, 패널 · 표 · 탭은 `border-color`.
- 테마 전환은 `data-daracl-theme` 속성과 OS 설정뿐이다. `body.dark` 같은 클래스 방식을 추가하지 않는다. dark 는 앱이 `@daracl/ui-style/theme-vars.css` 를 로드해야 동작한다.
- JS 에서 CSS 변수를 읽으면 비어 있을 수 있으므로 **fallback 을 둔다**.
- 자세한 규칙과 변수 목록: `ui-style/docs/guide.html`, 규칙 전문: `ui-style/CLAUDE.md`. 적용 절차는 하네스의 `/migrate-project` 스킬.

## 공통 규칙 (모든 Daracl UI 프로젝트)

1. **작업 전에** `git status`, `git log -3` 로 현재 상태를 확인한다. 원격 변경과 충돌한 상태(`<<<<<<<`)가 커밋되어 있을 수 있다.
2. **생성물은 직접 수정하지 않는다**: `dist/**`, 빌드가 만든 `style/*.css`, 문서 생성 결과.
3. **의존성 설치(`npm install` 등)와 `package.json` 의 의존성 변경은 사용자 확인 후** 한다. 설치되지 않은 도구가 있으면 "검증하지 못함"으로 보고한다.
4. `file:` 로 연결된 의존(없음)은 배포 전에 버전 범위로 바꿔야 한다. 배포는 하지 않는다.
5. 빌드 검증은 가능하면 **임시 사본**에서 한다 (`ui-common-harness/scripts/temp-build.mjs`). 이 프로젝트의 `dist` 와 작업 트리를 덮어쓰지 않는다. `vite.config` 의 `visualizer({ open: true })` 는 빌드할 때마다 브라우저를 연다.
6. 공개 API(옵션 이름, CSS 클래스, CSS 변수, 내보내기 경로)를 바꾸면 소비하는 앱이 깨진다. 이름을 바꾸기 전에 사용자에게 알린다.
7. 변경을 마친 뒤 `node ../ui-common-harness/scripts/audit.mjs ui-tree` 로 점검할 수 있다.

## 프로젝트 고유 지침

<!-- ui-common-harness:custom-start -->
(여기에 이 프로젝트에만 해당하는 규칙을 적는다. 이 구역은 하네스를 다시 적용해도 유지된다.)

- **패키지 매니저는 pnpm** 이다(`packageManager`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`). 위 템플릿 구역의 `npm run ...` 은 `pnpm run ...` 으로 읽는다. `npm install` / `yarn` 을 쓰지 않는다. CI 는 `pnpm install --frozen-lockfile` 이므로 의존성을 바꾸면 lockfile 도 같이 갱신한다.
- **lint / 포맷**: `pnpm lint`(ESLint + Stylelint, 공통 규칙은 `@daracl/lint-config`), 자동 수정은 `pnpm lint:fix`, 타입 검사는 `pnpm run typecheck`. Prettier 는 쓰지 않는다(`.prettierrc` · `.prettierignore` 는 제거했다). 포맷은 `eslint.config.mjs` 의 `format`(2칸 · 작은따옴표 · 세미콜론 · 여러 줄 끝 쉼표)을 따른다.
- `src` 의 기존 `==` / `!=`, 안 쓰는 변수, `hasOwnProperty` 직접 호출 등은 `warn` 으로 낮춰 두었다(63건, `eslint.config.mjs` 마지막 블록). 요청 없이 일괄 정리하지 않는다. `style/` 의 6자리 색상값, `:before` 표기는 출력 CSS 를 유지하려고 규칙을 꺼 둔 것이다(`stylelint.config.mjs`).
- **배포**: `.github/workflows/publish-npm.yml` 이 `main` 에 push 될 때 `package.json` 의 `version` 이 바뀌었으면 lint → typecheck → test → build 후 배포하고, `release.yml` 이 GitHub Release 를 만든다(ui-grid 와 같은 구성).
- **테스트**: `pnpm test`(jest + ts-jest + jsdom, `test/`, 설정은 `jest.config.js` · `tsconfig.test.json`). `tests/` 는 Playwright 용이다. `pnpm run pwtest` 는 개발 서버(4179 포트)를 띄워 uitest 예제 페이지를 검사하고, 공통 조작은 `tests/treePage.ts` 에 있다. 예제의 데이터 · 버튼(`data-action`) · 로그 문구를 바꾸면 테스트도 함께 고친다. README 의 화면 이미지는 `screenshots/` 에 있다.
- **보안 규칙**: node text 는 `textContent`, class 는 `className` 으로만 넣고 HTML 문자열을 DOM 유틸(`append` 등)에 넘기지 않는다. `data-dt-id` 선택자는 `nodeIdSelector(id)` 로만 만든다(node id 는 서버 값). inline style 은 문자열을 만들지 않고 `element.style.*` 로 지정한다. `config.allNode` 는 프로토타입 없는 맵(`Object.create(null)`)이다. `test/security.test.ts` 가 검사한다. 점검 기록은 `REPORT-SECURITY.md` (`docs/` 는 typedoc 생성물이라 쓰지 않는다).
- **의존성**: 런타임 `dependencies` 는 `@daracl/ui-style` 만, `@daracl/core` 는 peerDependency. 빌드 · lint 도구를 `dependencies` 에 넣지 않는다. 빌드 파일 복사는 `scripts/build-files.mjs` 가 한다 (cpx · rimraf 를 쓰지 않는다).
- **공통 기능**: ajax(`Ajax`) · 이벤트(`EventManager`, `src/util/eventUtils.ts` 가 감싼다) · DOM class · 타입 확인은 `@daracl/core` 를 쓰고 다시 만들지 않는다. `objectMerge` 만 core 와 동작이 달라(배열 안의 객체를 복사하지 않음) 직접 둔다.
- **스타일 구성**: `style/daracl.tree.scss` 는 조립만 한다. 규칙은 역할별 partial 의 mixin 에 둔다(ui-grid 와 같은 방식) — `base/`(tree 영역 기본), `components/`(icon · checkbox · expander · loader), `views/`(children · node · wholerow · dnd).
- **열기 · 닫기 애니메이션**: `src/util/animateUtils.ts` 의 `slide()`(Web Animations API). 닫는 동안에는 `li.dt-closing` 으로 자식 영역을 표시한다. `element.animate` 가 없거나(jsdom) OS 의 동작 줄이기가 켜져 있으면 바로 처리한다. 전체 열기 · 닫기는 애니메이션을 하지 않는다. 가상 화면은 `slideRows()` 를 쓴다: 펼칠 때는 새로 그린 하위 줄의 높이를 늘리고, 접을 때는 줄을 바로 다시 그린 뒤 사라진 줄의 사본(`li.dt-closing-row`, `data-dt-id` 없음)을 그 자리에 두고 줄였다가 지운다. 줄이 다시 그려지면(`renderWindow` 에서 범위가 바뀌거나 rebuild) 진행 중인 애니메이션을 바로 끝낸다.
- **uitest (수동 화면 테스트)**: `pnpm dev` → `uitest/index.html` 이 예제 탐색기다(ui-grid 와 같은 구성). 예제 하나는 `uitest/<이름>.html` + `uitest/asset/pages/<이름>.js` 이고, 공통 데이터는 `uitest/data/treeData.js`, 로그 · node 정보 표시 · 버튼 연결은 `uitest/asset/common.js`(`uitest.*`)다. HTML 을 추가하면 탐색기 목록에 자동으로 나온다(제목은 `.page-header h1`). 각 예제의 "확인할 내용" 목록이 수동 테스트 항목이다.
- **화면(view)**: 그리기와 화면 상태 변경은 모두 `src/view` 에 있다. `TreeView.ts`(interface — `Tree` · `TreeNodeInfo` · 플러그인은 `tree.view` 의 이 메소드만 쓴다), `BaseView.ts`(추상 클래스 — node element 찾기 · 내용 갱신 · focus 지우기 · 이름 편집 input 등 두 화면이 같이 쓰는 부분), `NestedView.ts`(기본 화면, 중첩 목록 · 열기 닫기 애니메이션 · 상태를 element class 에 둔다), `VirtualView.ts`(`virtual: true`), `createView.ts`(옵션으로 화면 선택). `Tree` · `TreeNodeInfo` 는 데이터와 콜백, 플러그인은 입력 처리만 하고 DOM 을 직접 그리지 않는다. 줄 하나를 만드는 것은 `TreeNodeRenderer.createNodeElement`(두 화면 공용)다. 화면에 따라 달라지는 동작은 `if (virtual)` 분기를 넣지 않고 interface 에 메소드를 추가해 각 화면에서 구현한다.
- **성능 규칙 (기본 화면)**: node 의 element 는 `NestedView.getNodeElement(node)`(li 를 만들 때 넣는 색인)로 찾는다. 반복문 안에서 `querySelector('[data-dt-id=…]')` 로 찾지 않는다(node 수의 제곱으로 느려진다). node 추가 · 이동은 `view.renderChanged(자식 목록이 바뀐 node, 내용이 바뀐 기존 node)` 로 바뀐 자식만 넣고 빼며 형제의 element 는 다시 만들지 않는다. 전체 열기 · 닫기는 데이터를 먼저 모두 바꾼 뒤 한 번만 그린다. 열고 닫을 때 이미 그린 element 는 다시 만들지 않는다: 기본 화면은 열림 class 만 바꾸고 자식을 그린 적이 없는 node 만 그리며(`openSubtree`), 가상 화면은 범위에 남는 줄을 다시 쓴다(`openChanged` → `syncRows`, 추가 · 삭제 · 이동은 `dataChanged` 로 모두 다시 만든다). 가상 화면의 줄 번호는 node 의 `viewIndex` · `viewVersion` 에 적는다(Map 을 쓰지 않는다). 모두 펼친 상태의 생성 · 전체 열기는 DOM 크기에 비례하므로(10만 개 약 7초, 대부분 브라우저의 style · layout) 큰 tree 는 `virtual: true` 를 쓴다.
- **데이터 service**: `src/service/TreeDataManager.ts`(`config.dataManager`, ui-grid 의 `service` 와 같은 구성)는 DOM 없이 펼쳐진 node 목록(view items)과 열림 · 선택 · focus · 검색 강조 · 체크 상태를 관리한다. `VirtualView` 만 쓰고, `NestedView` 는 쓰지 않는다(기존 동작 유지). 테스트는 `test/dataManager.test.ts`.
- **가상 화면**: `VirtualView` 는 view items 가운데 보이는 줄만 `ul.dt-root.dt-virtual` 아래에 그리고 상태 class 는 데이터에서 넣는다. 줄 영역(`ul.dt-root`)은 보이는 높이만큼만 차지하는 `position: sticky` 이고 전체 길이는 뒤의 `.dt-virtual-spacer` 가 만든다(스크롤이 다시 그리기보다 먼저 화면에 반영되어도 빈 영역이 깜박이지 않게). 첫 줄 위치는 음수 `margin-top` 으로 맞춘다. 줄의 `offsetTop` 은 tree 영역 기준이 아니므로 위치는 `getBoundingClientRect` 로 계산한다. 여러 번 그리게 되는 동작은 `tree.batch()` / `view.batch()` 로 묶는다. 스크롤 영역 높이는 1,000만 px 로 제한하고 넘으면 위치를 비율로 환산한다. 비율은 줄 수에 따라 달라지므로 줄 수가 바뀌어 다시 그릴 때는 보고 있던 줄 위치(`lastView`)를 유지한다(접거나 펼칠 때 node 가 다른 곳으로 가지 않게). 접고 펼칠 때 화면에 보이는 node 는 제자리에 둔다: 펼칠 때 node 가 보이고 있으면 스크롤하지 않고, 화면 밖의 node 를 열 때만 자식이 보이게 옮기며(애니메이션을 했으면 끝난 뒤에 `smoothScroll` 로), 맨 아래에서 접어 내용이 내려올 때는 `slideRows` 의 `shift` 로 접히는 만큼만 내려오게 한다. 스타일은 `style/views/_virtual.scss`, 테스트는 `test/virtual.test.ts` · `tests/virtual.spec.ts`, 예제는 `uitest/virtual.html`.
- **drag 표시**: `.dt-drag-helper` 는 `document.body` 에 `position: fixed` 로 두고 화면 기준 좌표(`clientX` · `clientY`)로 옮긴다(문서 크기를 늘리지 않게). drop 위치 판정은 문서 기준 좌표(`eventPosition`)를 그대로 쓴다. 보이게 하기 전에 위치를 먼저 준다. `Dnd.destroy()` 가 표시 · 위치 선 · document 이벤트를 지우며 `tree.destroy()` 와 같은 영역에 다시 만들 때 호출된다. 터치는 브라우저의 `dragstart` 를 쓰지 않고 길게 누르기(`TOUCH_HOLD_DELAY` 300ms)로 시작한다: 누르는 동안 node 의 `draggable` 을 `false` 로 두고, `document` 의 `touchmove`(passive 아님, `.dndtouch` 네임스페이스)에서 `elementFromPoint` 로 대상 node 를 찾은 뒤 mouse 와 같은 `mousemove` · `mouseup` 처리를 탄다. 테스트는 `test/dnd.test.ts`(터치) · `tests/dndTouch.spec.ts`(CDP 터치 이벤트). drag 중에 tree 영역(없으면 페이지)의 위 · 아래 끝 30px 안에 있으면 자동으로 스크롤한다(시간 기준 30 ~ 240px/초, 스크롤한 뒤 `elementFromPoint` 로 놓을 위치를 다시 계산). 화면 테스트에서 같은 node 를 300ms 안에 두 번 click 하면 더블 클릭으로 처리된다.
- **검색 결과 이동**: `Search` 플러그인이 마지막 검색 결과와 현재 위치를 기억하고 `tree.searchNext()` · `tree.searchPrev()` 로 옮긴다(끝에서 돌아감, 삭제된 node 는 건너뜀, 닫힌 상위 node 는 다시 엶). 결과 전체는 `dt-highlight`, 현재 결과는 `dt-highlight-current` 로 표시하며 화면이 `setHighlightNodes` · `setHighlightCurrent` 로 그린다. 기본 화면은 강조 node 를 `NestedView` 가 기억해 나중에 그려지는 node 에도 표시하고, 가상 화면은 `TreeDataManager` 에 둔다. 테스트는 `test/tree.test.ts`(두 화면 공통) · `tests/plugins.spec.ts` · `tests/virtual.spec.ts`, 예제는 `uitest/search.html`.
- **toolbar**: `toolbar` 옵션(`true` 또는 `{ enabled, items }`)을 켜면 `Tree` 생성자가 tree 영역을 `div.dt-toolbar` + `div.dt-body`(스크롤 영역)로 나누고 `.dt-focus-target` · `ul.dt-root` · 위치 선을 `.dt-body` 안에 둔다(tree 영역에는 `dt-has-toolbar`). 켜지 않으면 구조가 이전과 같다. **스크롤 위치 · 보이는 높이 · 키 입력 · focus 이벤트는 `tree.getContainerElement()` 가 아니라 `tree.getScrollElement()` 를 쓴다**(화면은 `BaseView.scrollElement`). toolbar 높이를 빼는 계산을 넣지 않는다. 그리기는 `src/view/toolbar/Toolbar.ts`: 기본 항목은 `BUILTIN_ITEMS`(프로토타입 없는 맵, 새 기본 항목은 여기에 추가)이고 항목은 이름 또는 `{ name, type, title, label, className, placeholder, click }` 객체(기본 항목과 같은 name 이면 덮어쓴다), `tree.setToolbarItems()` 로 바꾼다. 동작은 tree 의 공개 메소드만 쓰고, `Tree` 의 `search` · `searchNext` · `searchPrev` 가 끝난 뒤 `toolbar.refresh()` 로 위치 표시를 맞춘다(검색 상태는 `Search.getState()`). 버튼은 `mousedown` 의 기본 동작을 막아 focus 를 옮기지 않는다. `keyboardEventKey` 는 소문자(`enter` · `escape`)를 돌려준다. 스타일은 `style/views/_toolbar.scss`(기본 아이콘은 mask + `currentColor`), 테스트는 `test/toolbar.test.ts` · `tests/toolbar.spec.ts`, 예제는 `uitest/toolbar.html`.
- **워크플로**: `ci.yml`(검증, 배포 안 함) · `publish-npm.yml` · `release.yml`.
<!-- ui-common-harness:custom-end -->
