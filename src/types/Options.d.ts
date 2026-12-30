import type { TreeNode } from './TreeNode';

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
  getIcon: OptionCallback | undefined; // node icon class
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
}

/**
 * keydown option
 *
 * @export
 * @interface KeydownOption
 * @typedef {KeydownOption}
 */
export interface KeydownOptions {}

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
