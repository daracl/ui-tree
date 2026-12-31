# DaraTree (@daracl/tree)

폴더 구조 · 메뉴 · 조직도처럼 계층이 있는 데이터를 표시하고 편집하는 JavaScript tree 라이브러리입니다.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/daracl/ui-tree/blob/main/LICENSE)
[![npm version](https://badge.fury.io/js/@daracl%2Ftree.svg)](https://badge.fury.io/js/@daracl%2Ftree)
[![npm](https://img.shields.io/npm/d18m/%40daracl%2Ftree)](https://github.com/daracl/ui-tree/releases)
[![minzipped size](https://img.shields.io/bundlephobia/minzip/@daracl%2Ftree)](https://bundlephobia.com/package/@daracl%2Ftree)

| light | dark |
| --- | --- |
| ![light 테마의 tree : 체크박스, 선택한 node, node 버튼](./screenshots/tree-light.png) | ![dark 테마의 tree](./screenshots/tree-dark.png) |

## 주요 기능

- flat 데이터(`id` · `pid`)와 중첩 데이터(`children`)
- 단일 · 다중 선택, 줄 전체 선택, 키보드 조작
- [node 오른쪽 버튼](#node-버튼)
- [체크박스](#checkbox), [drag & drop](#dnd), [이름 편집](#edit), [검색](#search), [지연 로딩과 서버 연동](#request)
- 수십만 개 node 를 위한 [가상 화면](#가상-화면-대량-데이터)
- light · dark [테마](#테마)

| 줄 전체 선택 | drag & drop | 검색 |
| --- | --- | --- |
| ![selectOnWholeRow 옵션](./screenshots/whole-row.png) | ![drag 중 놓을 위치 표시](./screenshots/drag-drop.png) | ![검색 결과 강조](./screenshots/search.png) |

## Browser Support

![Chrome](https://raw.github.com/alrra/browser-logos/master/src/chrome/chrome_48x48.png) | ![Firefox](https://raw.github.com/alrra/browser-logos/master/src/firefox/firefox_48x48.png) | ![Safari](https://raw.github.com/alrra/browser-logos/master/src/safari/safari_48x48.png) | ![Opera](https://raw.github.com/alrra/browser-logos/master/src/opera/opera_48x48.png) | ![Edge](https://raw.github.com/alrra/browser-logos/master/src/edge/edge_48x48.png)  
--- | --- | --- | --- | --- |  
Latest ✔ | Latest ✔ | Latest ✔ | Latest ✔ | Latest ✔ |

## 설치

```sh
pnpm add @daracl/tree @daracl/core
# 또는
npm install @daracl/tree @daracl/core
```

## 빠른 시작

```html
<div id="tree"></div>
```

```js
import { Tree } from '@daracl/tree';
import '@daracl/tree/dist/daracl.tree.css';

const tree = Tree.create('#tree', {
  style: { height: '300px' },
  openDepth: 1,
  items: [
    { id: 'docs', pid: '', text: '문서', state: { folder: true } },
    { id: 'guide', pid: 'docs', text: '시작 가이드' },
    { id: 'readme', pid: '', text: 'README.md' },
  ],
  click: ({ item }) => console.log(item.id, item.text),
});
```

script 태그로 쓰면 `Daracl.tree` 로 접근합니다.

```html
<link rel="stylesheet" href="./dist/daracl.tree.min.css" />
<script src="./dist/daracl.tree.min.umd.js"></script>
<script>
  Daracl.tree.create('#tree', { items: [] });
</script>
```

## 데이터

| 항목 | 설명 |
| --- | --- |
| `id` | node id |
| `pid` | 부모 node id. 최상위 node 는 root node 의 id(기본값 `''`)를 넣는다 |
| `text` | 이름. HTML 로 해석하지 않는다 |
| `icon` | 아이콘 class. 없으면 폴더 · 파일 아이콘을 쓴다 |
| `children` | 자식 목록. 자식의 `pid` 는 생략할 수 있다 |
| `state.folder` | 자식이 없어도 폴더로 표시 |
| `state.opened` | 열린 상태로 표시 |
| `state.checked` | 체크한 상태로 표시 (`checkbox` 플러그인) |

자식이 부모보다 먼저 와도 됩니다. 원본 item 은 `node.orgin` 에 있습니다. `id` · `pid` · `text` · `icon` 의 이름은 `itemKey` 로 바꿀 수 있습니다.

## 옵션

| 옵션 | 설명 | 기본값 |
| --- | --- | --- |
| `items` | node 목록 | `[]` |
| `style.width` · `style.height` | tree 크기. 숫자는 px | `''` |
| `style.paddingLeft` | 깊이마다 들여 쓰는 크기(px) | `12` |
| `openDepth` | 처음에 열어 둘 깊이. `-1` 은 전체 | `0` |
| `selectOnWholeRow` | 줄 전체에 hover · 선택 색을 표시 | `false` |
| `multiple` | Ctrl + 클릭 다중 선택 | `false` |
| `rootNode` | root node 정보 | `{ id: '', text: 'Root' }` |
| `enableRootNode` | root node 표시 | `false` |
| `enableIcon` | 아이콘 표시 | `true` |
| `itemKey` | item 의 속성 이름 | `{ id: 'id', pid: 'pid', text: 'text', icon: 'icon' }` |
| `nodeStyleClass` | node 이름에 붙일 class 를 돌려주는 함수. `(node) => string` | |
| `buttons` | [node 오른쪽 버튼](#node-버튼) 목록 | `[]` |
| `buttonViewMode` | 버튼 표시 방식. `'always'` · `'hover'` · `'none'` | `'hover'` |
| `virtual` | [가상 화면](#가상-화면-대량-데이터). 보이는 줄만 그린다 | `false` |
| `plugins` | [플러그인](#플러그인) | `{ keydown: {} }` |

### 콜백

| 옵션 | 호출 시점 | 파라미터 |
| --- | --- | --- |
| `click` | node 이름 클릭 | `{ item, evt }` |
| `dblclick` | node 이름 더블 클릭. `false` 를 돌려주면 이름 편집을 시작하지 않는다 | `{ item, evt }` |
| `selectNode` | node 가 선택됨 | `{ item, element }` |
| `focusNode` | 방향키 등으로 focus 가 이동함 | `{ item, element }` |

## node 버튼

node 오른쪽에 버튼을 표시합니다.

<img src="./screenshots/node-buttons.png" alt="buttonViewMode always 로 모든 node 에 표시한 버튼" width="420" />

```js
Tree.create('#tree', {
  buttonViewMode: 'hover',
  buttons: [
    {
      name: 'add',
      title: '하위 추가',
      className: 'icon-plus',
      visible: (node) => node.stateFolder,
      click: ({ name, item, evt }) => {},
    },
    { name: 'remove', title: '삭제', className: 'icon-trash', click: ({ item }) => item.remove() },
  ],
});
```

| 옵션 | 설명 | 기본값 |
| --- | --- | --- |
| `buttonViewMode` | `always` 항상 표시, `hover` 마우스를 올린 node 와 선택 · focus node 에만 표시, `none` 표시하지 않음 | `hover` |
| `buttons[].name` | 버튼 이름. `click` 에 전달된다 | |
| `buttons[].title` | 툴팁. `className` 이 없으면 버튼 글자로도 쓴다 | `name` |
| `buttons[].className` | 아이콘 class. 아이콘 모양은 앱의 CSS(아이콘 글꼴 등)로 정한다 | |
| `buttons[].visible` | node 별 표시 여부. `(node) => boolean` 또는 `boolean` | 모두 표시 |
| `buttons[].click` | 클릭 callback. `{ name, item, evt }` 를 받는다 (`item` 은 node) | |

- `node.stateFolder` 는 item 에 `state: { folder: true }` 를 지정한 node 만 `true` 입니다. 자식이 있는 node 도 포함하려면 `node.stateFolder || node.getChildLength() > 0` 을 씁니다.
- `visible` 은 node 를 그릴 때와 자식이 추가 · 삭제될 때 다시 확인합니다. 그 밖의 값이 바뀌었으면 `tree.changeNodeInfo(node)` 를 호출합니다.

## 가상 화면 (대량 데이터)

`virtual: true` 를 주면 펼쳐진 node 가운데 화면에 보이는 줄만 그립니다. node 가 수십만 개여도 그려지는 줄은 수십 개입니다.

```js
Tree.create('#tree', {
  items, // 예: 500,000개
  virtual: true,
  style: { height: 420 }, // tree 영역에 높이가 있어야 한다
});
```

옵션 · 플러그인 · API 는 기본 화면과 같게 씁니다. 다음은 다릅니다.

- tree 영역(`#tree`)이 스크롤 영역이 됩니다. 높이를 지정해야 합니다.
- 줄 높이는 모두 같아야 합니다 (기본 28px).
- node 를 중첩하지 않고 `ul.dt-root` 아래에 한 줄씩 둡니다 (`.dt-children` 이 없다). 깊이는 왼쪽 여백으로 표시합니다.
- 화면 밖의 node 는 element 가 없습니다. `selectNode` · `focusNode` 콜백의 `element` 가 `null` 일 수 있습니다.
- 열기 · 닫기 애니메이션은 하지 않습니다.
- 닫힌 node 안의 선택 · 체크 상태도 데이터에 남아 있어 다시 열면 표시됩니다.

## 플러그인

`plugins` 에 이름을 넣으면 켜집니다. `keydown` 만 처음부터 켜져 있습니다.

```js
Tree.create('#tree', {
  items,
  plugins: { checkbox: {}, dnd: {}, edit: {}, search: {} },
});
```

### checkbox

부모 · 자식의 체크 상태를 함께 바꿉니다. 체크한 node 는 `tree.getCheckValues()` 로 얻습니다.

### dnd

| 옵션 | 설명 | 기본값 |
| --- | --- | --- |
| `inside` | 다른 node 안에 놓을 때의 위치. `'last'` · `'first'` | `'last'` |
| `start` | drag 시작. `{ item, selectNodes, evt }`. `false` 를 돌려주면 취소한다 | |
| `drop` | 옮기기 직전. `{ item, dropItem, position, evt }`. `position` 은 `'prev'` · `'next'` · `'child'`. `false` 를 돌려주면 옮기지 않는다 | |
| `allow` | drag 중에 놓을 수 있는 위치인지 물어본다. `{ item, dropItem, position, selectNodes }`. `false` 를 돌려주면 ✖ 로 표시하고, 놓아도 옮기지 않으며 `drop` 도 호출하지 않는다 | |
| `marginTop` · `marginLeft` | 마우스와 drag 표시의 간격(px) | `10` |

`allow` 는 마우스를 움직일 때마다 호출될 수 있으므로 가벼운 판단만 합니다. 예를 들어 같은 부모 안에서 순서만 바꾸게 하려면 다음과 같이 씁니다.

```js
dnd: {
  // 다른 부모로 옮기기와 자식으로 넣기를 막는다.
  allow: ({ item, dropItem, position }) => position !== 'child' && item.pid === dropItem.pid,
}
```

drag 중에 tree 영역의 위 · 아래 끝에 대고 있으면 자동으로 스크롤됩니다(tree 영역을 더 스크롤할 수 없으면 화면 끝에서 페이지를 스크롤합니다). 끝에 가까울수록 빨라집니다.

터치 화면에서는 node 를 0.3초 누르고 있으면 drag 가 시작됩니다. 누르자마자 움직이면 화면 스크롤로 처리하고, drag 중에는 화면이 스크롤되지 않습니다.

drag 표시(`.dt-drag-helper`)는 `document.body` 에 `position: fixed` 로 그리므로 문서 크기를 바꾸지 않습니다. `tree.destroy()` 를 호출하면 함께 지워집니다.

### edit

더블 클릭이나 F2 로 이름을 편집합니다.

| 옵션 | 설명 |
| --- | --- |
| `width` | 입력창 너비. 예: `'160px'` |
| `before` | 편집 시작 전. `{ item }`. `false` 를 돌려주면 시작하지 않는다 |
| `after` | 편집을 끝낼 때. `{ item, orginText, text }`. `false` 는 편집을 유지하고, 문자열을 돌려주면 그 값을 이름으로 쓴다 |

### keydown

| 키 | 동작 |
| --- | --- |
| ↑ · ↓ | 이전 · 다음 node 로 이동 |
| ← · → | 닫기 · 열기. 이미 닫혔거나 열렸으면 부모 · 첫 자식으로 이동 |
| Home · End | 처음 · 마지막 node 로 이동 |
| PageUp · PageDown | 한 화면 위 · 아래 node 로 이동 |
| Enter · Space | 선택 |
| F2 | 이름 편집 (`edit` 플러그인) |
| Delete | node 삭제 |

| 옵션 | 내용 |
| --- | --- |
| `keyNavHandler` | 키보드로 focus 를 다른 node 로 옮기기 전. `{ code, item, evt }` — `code` 는 `'ArrowUp'` · `'Home'` 등 키 코드, `item` 은 이동할 node. `false` 를 돌려주면 옮기지 않는다 |
| `remove` | Delete 키로 node 를 지우기 전. `{ item, evt }`. `false` 를 돌려주면 지우지 않는다. 없으면 바로 지운다 |

```js
keydown: {
  // 확인한 뒤에 지운다. 나중에 결정하는 확인 창이면 false 를 돌려주고, 확인된 뒤 item.remove() 를 호출한다.
  remove: ({ item }) => confirm(`"${item.text}" 을(를) 삭제할까요?`),
}
```

### search

`tree.search('검색어')` 로 찾은 node 를 강조하고 상위 node 를 엽니다. 대소문자는 구분하지 않습니다. `callback: (searchText, node) => boolean` 으로 찾는 방식을 바꿀 수 있습니다.

### request

node 를 처음 열 때 자식을 불러오고, 생성 · 이름 수정 · 삭제를 서버에 알립니다. 방식마다 콜백과 `url` 중 하나를 지정하며, 둘 다 있으면 콜백을 씁니다. 지정하지 않은 방식은 요청하지 않습니다.

```js
Tree.create('#tree', {
  plugins: {
    request: {
      searchNode: async (node) => {
        const response = await fetch(`/api/nodes?pid=${encodeURIComponent(node.id)}`);
        return response.json(); // 자식 목록
      },
      url: { create: '/api/nodes/create', modify: '/api/nodes/modify', remove: '/api/nodes/remove' },
      error: (error, mode, node) => console.error(mode, node.id, error),
    },
  },
});
```

| 방식 | 콜백 | 호출 시점 | 응답(콜백이 돌려준 값) |
| --- | --- | --- | --- |
| `search` | `searchNode` | node 를 처음 열 때 | 자식 배열. `pid` 가 없으면 연 node 의 자식이 된다 |
| `create` | `createNode` | `tree.createNode()` | `{ id, text }` 를 돌려주면 그 값으로 바꾼다. 서버가 정한 id 도 반영된다 |
| `modify` | `modifyNode` | 이름 편집으로 이름이 바뀐 뒤 | `create` 와 같다 |
| `remove` | `removeNode` | node 삭제 직전 | 콜백이 `false` 를 돌려주면 삭제하지 않는다 (Promise 는 기다리지 않는다) |

콜백은 `({ id, pid, text, depth, origin }, mode)` 를 받고 값이나 Promise 를 돌려줍니다. `tree.addNode()` 를 직접 호출해도 됩니다.

| 옵션 | 설명 | 기본값 |
| --- | --- | --- |
| `url` | `search` 만 쓰면 문자열, 아니면 `{ search, create, modify, remove }`. 값은 문자열 또는 `(node) => string` | |
| `method` | 문자열 또는 방식별 객체 | `search` 는 `GET`, 나머지는 `POST` |
| `headers` · `timeout` · `credentials` | 요청 header, 제한 시간(ms), 인증 정보 포함 여부 | |
| `parameters` | 보낼 값. `(node, mode) => object`. `GET` 은 query string, 나머지는 JSON 본문으로 보낸다 | node 정보 |
| `success` | `url` 응답을 직접 처리. `(response, mode, node)`. 지정하면 자동으로 반영하지 않는다 | |
| `error` | 실패 처리. `(error, mode, node)` | `console.error` |

- `url` 요청은 `@daracl/core` 의 `Ajax` 로 보내며 `X-Client-Type: Web` header 가 붙습니다. 다른 도메인의 서버는 CORS 에서 이 header 를 허용해야 합니다. `error` 에는 `AjaxError`(`type` · `status` · `responseText`)가 전달됩니다.
- 자식을 불러올 node 는 item 에 `state: { folder: true }` 가 있어야 화살표가 나옵니다.
- 조회에 실패하면 node 가 닫히고, 다시 열면 다시 요청합니다.
- 삭제 요청이 실패해도 node 는 이미 화면에서 지워진 상태입니다. 되돌리려면 `error` 에서 `tree.addNode(node.orgin, node.pid)` 를 호출합니다.
- 조회 방법을 지정하지 않으면 `items` 를 그대로 표시합니다.

## 주요 API

| 메소드 | 설명 |
| --- | --- |
| `Tree.create(selector, options)` | tree 생성 |
| `Tree.instance(selector)` | 만들어 둔 tree 얻기 |
| `Tree.setOptions(options)` | 기본 옵션 변경 |
| `addNode(item \| items, parentId?)` | node 추가. 이미 있는 id 면 이름 · 부모를 바꾼다 |
| `createNode(item)` | 선택한 node 아래에 새 node 생성 |
| `remove(...ids)` | node 삭제 |
| `getNodeInfo(id)` | node 얻기 |
| `getNodeList(id?)` | 하위 node 를 포함한 목록 |
| `getTreeNodeCount(id?)` | node 수 |
| `setSelectNode(id)` · `getSelectNodes()` | 선택 · 선택한 node 얻기 |
| `getCheckValues()` | 체크한 node 얻기 |
| `openNode(id)` · `closeNode(id)` | 열기 · 닫기 |
| `allOpen()` · `allClose()` | 전체 열기 · 닫기 |
| `search(text, id?)` | 검색 |
| `changeNodeInfo(node)` | node 의 이름 · 아이콘 · 버튼 표시를 다시 맞춘다 |
| `refresh(id)` | 하위 node 를 다시 그린다 |
| `destroy()` | tree 제거 |

node 에는 `open()` · `close()` · `select()` · `remove()` · `setEdit()` · `move('prev' \| 'next' \| 'child', 대상 id)` 가 있습니다.

## 테마

색상 값은 [`@daracl/ui-style`](https://www.npmjs.com/package/@daracl/ui-style) 의 테마 변수(`--dui-*`)를 사용합니다.
light 값이 기본값으로 들어 있어 별도 설정 없이도 표시되지만, **dark 테마를 쓰려면 테마 변수 CSS 를 함께 로드**해야 합니다.

```js
import '@daracl/ui-style/theme-vars.css';

// dark 로 전환
document.documentElement.setAttribute('data-daracl-theme', 'dark');
```

> 이전 버전의 `body.dark` / `.daracl-tree.dark` 클래스 방식은 지원하지 않습니다.

## 개발

```sh
pnpm install
pnpm run dev         # http://127.0.0.1:4173/uitest/ 예제 탐색기
pnpm test            # 단위 테스트
pnpm run pwtest      # 화면 테스트 (Playwright)
pnpm lint
pnpm run build
```

화면 테스트를 처음 실행할 때는 `pnpm exec playwright install chromium` 으로 브라우저를 설치합니다. 개발 서버는 자동으로 실행됩니다.

## 보안

- node `text` 는 글자 그대로 표시한다 (HTML 로 해석하지 않는다). icon · `nodeStyleClass` 는 class 로만 쓴다.
- node id 에는 어떤 문자든 쓸 수 있다. 선택자에 넣을 때 escape 한다.
- 점검 기록 : [REPORT-SECURITY.md](./REPORT-SECURITY.md)

## License
Darainfo is under [MIT License](./LICENSE).
