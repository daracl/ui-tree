import type { TreeNode } from './TreeNode';
import type { Tree } from '@/Tree';

export interface OptionCallback {
  (...params: any[]): any;
}

/**
 * node 버튼 클릭 callback 파라미터
 */
export interface NodeButtonClickInfo {
  name: string; // 버튼 이름
  item: TreeNode; // 버튼이 있는 node
  evt: Event;
}

/**
 * node 오른쪽 버튼
 */
export interface NodeButton {
  name: string;
  /**
   * 툴팁. className 이 없으면 버튼 글자로도 쓴다.
   */
  title?: string;
  /**
   * 버튼 아이콘 class
   */
  className?: string;
  /**
   * node 별 표시 여부. 없으면 모든 node 에 표시한다.
   */
  visible?: boolean | ((node: TreeNode) => boolean);
  click?: (info: NodeButtonClickInfo) => void;
}

/**
 * toolbar 버튼 클릭 callback 파라미터
 */
export interface ToolbarClickInfo {
  name: string; // 항목 이름
  tree: Tree;
  evt: Event;
}

/**
 * toolbar 항목
 *
 * name 이 기본 항목('search' · 'expandAll' · 'collapseAll' · 'divider' · 'spacer')이면 그 항목의 기본값에 덮어쓴다.
 * (예: { name: 'expandAll', title: '모두 펼치기' })
 */
export interface ToolbarItemOptions {
  name: string;
  /**
   * 항목 종류. 기본 항목이 아니면 default 'button'
   *
   * button : 버튼, search : 검색어 칸(이전 · 다음 · 위치 표시 포함), divider : 구분선, spacer : 남는 폭을 채우는 빈 칸(뒤의 항목을 오른쪽으로 민다)
   */
  type?: 'button' | 'search' | 'divider' | 'spacer';
  /**
   * 툴팁. className 과 label 이 없으면 버튼 글자로도 쓴다.
   */
  title?: string;
  /**
   * 버튼 글자 (아이콘 옆에 표시)
   */
  label?: string;
  /**
   * 버튼 아이콘 class
   */
  className?: string;
  /**
   * 검색어 칸의 placeholder (type 'search')
   */
  placeholder?: string;
  click?: (info: ToolbarClickInfo) => void;
}

export type ToolbarItem = string | ToolbarItemOptions;

/**
 * toolbar 옵션
 */
export interface ToolbarOptions {
  /**
   * 사용 여부 default false
   */
  enabled?: boolean;
  /**
   * 항목 목록 default ['search', 'expandAll', 'collapseAll']
   */
  items?: ToolbarItem[];
}

/**
 * options
 */
export interface Options {
  style: {
    width: string | number;
    height: string | number;
    paddingLeft: number;
  };

  /**
   * 노드 행 선택할지 여부 default false
   *
   * false : node name select
   * true : node row select
   */
  selectOnWholeRow: boolean;

  /**
   * 다중선택 여부
   *
   * @type {boolean}
   */
  multiple?: boolean;

  /**
   * root node info
   *
   * @type {*}
   */
  rootNode: any;
  enableIcon?: boolean;
  /**
   * root node 활성화 여부
   */
  enableRootNode?: boolean;
  // node style class
  nodeStyleClass?: OptionCallback;

  /**
   * 가상 화면 사용 여부 default false
   *
   * true 면 보이는 줄만 그린다. (node 가 아주 많을 때 사용)
   * tree 영역에 높이가 있어야 하고, 줄 높이는 모두 같아야 한다. 열기 · 닫기 애니메이션은 하지 않는다.
   */
  virtual?: boolean;

  /**
   * node 오른쪽 버튼 목록
   */
  buttons?: NodeButton[];

  /**
   * 버튼 표시 방식 default 'hover'
   *
   * always : 항상 표시
   * hover : 마우스를 올린 node 와 선택 · focus node 에만 표시
   * none : 표시하지 않음
   */
  buttonViewMode?: 'always' | 'hover' | 'none';

  /**
   * tree 위쪽의 도구 모음 (검색 · 전체 펼치기 · 전체 접기 · 사용자 버튼). true 면 기본 항목으로 표시한다.
   *
   * 켜면 tree 영역이 toolbar(.dt-toolbar)와 스크롤 영역(.dt-body)으로 나뉜다.
   * 스크롤 위치는 tree 영역이 아니라 tree.getScrollElement() 에서 읽고 바꾼다.
   */
  toolbar?: boolean | ToolbarOptions;

  /**
   * tree item key
   *
   * @type {{
   *     id: string;
   *     pid: string;
   *     text: string;
   *     icon: string;
   *   }}
   */
  itemKey: {
    id: string;
    pid: string;
    text: string;
    icon: string;
  };
  plugins?: Plugins;
  items: Array;
  openDepth: number;
  click: OptionCallback | undefined; // click callback
  dblclick: OptionCallback | undefined; // double click callback
  /**
   * node 의 아이콘 class 를 돌려주는 함수. `(node) => string`
   * 문자열을 돌려주면 item 의 icon 보다 먼저 쓰고, 값을 돌려주지 않으면 item 의 icon → 기본 아이콘(폴더 · 파일) 순서로 정한다.
   * node 를 그릴 때와 node 정보 · 자식 목록이 바뀔 때 호출한다. (열고 닫을 때는 호출하지 않는다. 열린 상태의 그림은 CSS 의 li.dt-open 으로 구분한다)
   */
  getIcon?: OptionCallback;
  selectNode: OptionCallback | undefined; // node 선택시 이벤트
  focusNode: OptionCallback | undefined; // node focus 이벤트
}

/**
 * tree plugin option
 *
 * @export
 * @interface Plugins
 * @typedef {Plugins}
 */
export interface Plugins {
  checkbox?: CheckboxOptions;
  dnd?: DndOptions;
  edit?: EditOptions;
  contextmenu?: any;
  keydown?: KeydownOptions;
  search?: SearchOptions;
  request?: string | RequestOptions;
}

export type RequestMode = 'search' | 'create' | 'modify' | 'remove';

/**
 * 요청 콜백에 전달되는 node 정보
 */
export interface RequestNode {
  id: string | number;
  pid: string | number;
  text: string;
  depth: number;
  origin: any; // 원본 item
}

export type RequestUrl = string | ((node: RequestNode) => string);

/**
 * request plugin options
 *
 * 방식마다 콜백(searchNode 등)이 있으면 콜백을, 없으면 url 을 쓴다.
 */
export interface RequestOptions {
  /**
   * 자식 조회. 자식 목록(또는 Promise)을 돌려주거나 직접 tree.addNode 를 호출한다.
   */
  searchNode?: (node: RequestNode, mode: RequestMode) => any;
  /**
   * node 생성. 서버가 정한 값({ id, text ... } 또는 Promise)을 돌려주면 node 에 반영한다.
   */
  createNode?: (node: RequestNode, mode: RequestMode) => any;
  /**
   * 이름 수정
   */
  modifyNode?: (node: RequestNode, mode: RequestMode) => any;
  /**
   * node 삭제. false 를 돌려주면 삭제하지 않는다.
   */
  removeNode?: (node: RequestNode, mode: RequestMode) => any;

  /**
   * 문자열 · 함수 하나만 지정하면 search 에 쓴다.
   */
  url?: RequestUrl | Partial<Record<RequestMode, RequestUrl>>;
  /**
   * default : search GET, 나머지 POST
   */
  method?: string | Partial<Record<RequestMode, string>>;
  headers?: Record<string, string>;
  timeout?: number; // ms
  credentials?: RequestCredentials;
  /**
   * 서버로 보낼 값. default : RequestNode
   */
  parameters?: (node: RequestNode, mode: RequestMode) => any;
  /**
   * parameters 와 같다.
   */
  getParam?: (node: RequestNode, mode: RequestMode) => any;

  /**
   * url 요청의 응답을 직접 처리한다. 지정하면 tree 에 자동으로 반영하지 않는다.
   */
  success?: (response: any, mode: RequestMode, node: TreeNode) => void;
  error?: (error: any, mode: RequestMode, node: TreeNode) => void;

  /**
   * 요청 전 · 후 처리. default 는 로딩 표시. url 요청은 beforesend 가 false 를 돌려주면 보내지 않는다.
   */
  beforesend?: (options: any) => any;
  completed?: (result: { status: 'success' | 'error'; options: any; response: any }) => void;
}

/**
 * edit plugin options
 */
export interface EditOptions {
  width: string;
  before: OptionCallback;
  after: OptionCallback;
}

/**
 * checkbox option
 *
 * @export
 * @interface CheckboxOption
 * @typedef {CheckboxOption}
 */
export interface CheckboxOptions {}

/**
 * drag and drop option
 *
 * @export
 * @interface DndOptions
 * @typedef {DndOptions}
 */
export interface DndOptions {
  /**
   * drag helper margin top
   *
   * @type {number}
   */
  marginTop: number;

  /**
   * drag helper margin left
   *
   * @type {number}
   */
  marginLeft: 10;

  /**
   * add postion
   *
   * @type {('last'|'first')}
   */
  inside: 'last' | 'first';

  /**
   * drag object drop callback
   *
   * @type {(item: any) => {}}
   */
  drop: OptionCallback;

  /**
   * drag start callback
   *
   * @type {OptionCallback}
   */
  start: OptionCallback;

  /**
   * drag 중에 놓을 수 있는 위치인지 물어본다. false 를 돌려주면 ✖ 로 표시하고, 놓아도 옮기지 않으며 drop 도 호출하지 않는다.
   * 파라미터 : { item: drag 한 node, dropItem: 대상 node, position: 'prev' | 'next' | 'child', selectNodes: 함께 옮기는 node }
   * 마우스를 움직일 때마다 호출될 수 있으므로 가벼운 판단만 한다.
   *
   * @type {?OptionCallback}
   */
  allow?: OptionCallback;
}

/**
 * keydown option
 *
 * @export
 * @interface KeydownOption
 * @typedef {KeydownOption}
 */
export interface KeydownOptions {
  /**
   * 키보드로 focus 를 다른 node 로 옮기기 전에 호출한다. false 를 돌려주면 옮기지 않는다.
   * 파라미터 : { code, item: 이동할 node, evt: keydown event }
   * code : 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight' | 'Home' | 'End' | 'PageUp' | 'PageDown'
   *
   * @type {?OptionCallback}
   */
  keyNavHandler?: OptionCallback;

  /**
   * Delete 키로 node 를 지우기 전에 호출한다. false 를 돌려주면 지우지 않는다. 없으면 바로 지운다.
   * 파라미터 : { item: 지울 node, evt: keydown event }
   * 확인 창처럼 나중에 결정할 때는 false 를 돌려주고, 확인된 뒤 item.remove() 를 직접 호출한다.
   *
   * @type {?OptionCallback}
   */
  remove?: OptionCallback;
}

/**
 * search option
 *
 * @export
 * @interface SearchOptions
 * @typedef {SearchOptions}
 */
export interface SearchOptions {
  callback: SearchCallback;
}

export interface SearchCallback {
  (searchText: string, node: TreeNode): boolean;
}
