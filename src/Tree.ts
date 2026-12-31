import type { ConfigInfo } from '@t/ConfigInfo';
import type { NodeButton, Options, ToolbarItem } from '@t/Options';
import type { TreeNode } from '@t/TreeNode';
import type { SearchMoveResult } from './plugins/Search';
import type { TreeView } from './view/TreeView';
import { addAttr, hasProperty, isArray, isBlank, isNumeric, isUndefined, uuid } from '@daracl/core';
import { CHECK_STATE, DEFAULT_ROOT_NODE_ID } from './constants';
import { buttonClick, expanderClick, focusEvent, focusEventOff, textClick } from './event/initEvents';
import { Checkbox } from './plugins/Checkbox';
import { Dnd } from './plugins/Dnd';
import { Keydown } from './plugins/Keydown';
import { Request } from './plugins/Request';
import { Search } from './plugins/Search';
import { TreeDataManager } from './service/TreeDataManager';
import { TreeNodeInfo } from './TreeNodeInfo';
import { TreeNodeRenderer } from './TreeNodeRenderer';
import nodeUtils from './util/nodeUtils';
import { objectMerge } from './util/utils';
import { createView } from './view/createView';
import { isToolbarEnabled, Toolbar } from './view/toolbar/Toolbar';

declare const APP_VERSION: string;

let defaultOptions = {
  style: {
    width: '',
    height: '',
    paddingLeft: 12,
  },
  selectOnWholeRow: false,
  multiple: false,
  rootNode: {
    id: '',
    text: 'Root',
  },
  enableRootNode: false,
  itemKey: {
    id: 'id',
    pid: 'pid',
    text: 'text',
    icon: 'icon',
  },
  plugins: {
    keydown: {},
  },
  enableIcon: true,
  buttons: [] as NodeButton[],
  buttonViewMode: 'hover',
  items: [],
  openDepth: 0,
  click: (nodeItem) => {},
  dblclick: (nodeItem) => {},
} as Options;

interface ComponentMap {
  [key: string]: Tree;
}

// all instance
const ALL_INSTANCE: ComponentMap = {};

// edit default option
const EDIT_DEFAULT_OPTIONS = {
  before: false,
  after: false,
};

const ETC_NODE_ID = '$__etc';

/**
 * Tree class
 *
 * @class Tree
 * @typedef {Tree}
 */
export class Tree {
  public static VERSION = `${APP_VERSION}`;

  public options: Options;

  private orginStyle;
  private orginStyleClass;

  private selector: string;

  private containerElement: HTMLElement;

  private rootElement: HTMLElement;

  // 스크롤 영역. toolbar 를 쓰면 tree 영역 안의 .dt-body, 아니면 tree 영역 자신이다.
  private scrollElement: HTMLElement;

  // 위쪽 도구 모음 (toolbar 옵션). 쓰지 않으면 없다.
  private toolbar?: Toolbar;

  // 키 입력을 받는 화면에 보이지 않는 요소. tree 를 누르면 focus 를 이 요소로 모은다.
  private focusTargetElement: HTMLElement;

  public config: ConfigInfo;

  private treeNodeRenderer: TreeNodeRenderer;

  /**
   * 화면. tree 를 그리고 바꾸는 일은 모두 화면이 한다. (기본 화면 NestedView, virtual 옵션이면 VirtualView)
   *
   * @internal
   */
  public view: TreeView;

  // 부모가 아직 추가되지 않은 item (부모 id → item 목록). 부모가 추가될 때 붙인다.
  private pendingItems = new Map<string, any[]>();

  // addNode 로 표시 내용(이름 · 아이콘 등)이 바뀐 기존 node. 화면이 다시 만든다.
  private updatedNodes = new Set<TreeNode>();

  constructor(selector: string, options: Options) {
    const containerElement = document.querySelector<HTMLElement>(selector);
    if (!containerElement) {
      throw new Error(`${selector} tree selector not found`);
    }

    this.options = objectMerge({}, defaultOptions, options) as Options;

    this.orginStyleClass = containerElement.className;

    if (this.options.style) {
      this.orginStyle = containerElement.getAttribute('style');

      // style 속성 문자열을 만들지 않고 CSSOM 으로 지정한다. (width · height 값으로 다른 선언을 끼워 넣을 수 없다)
      const width = this.options.style.width;
      if (width) {
        containerElement.style.width = isNumeric(width) ? `${width}px` : String(width);
      }
      const height = this.options.style.height;
      if (height) {
        containerElement.style.height = isNumeric(height) ? `${height}px` : String(height);
      }
    }

    this.selector = selector;
    containerElement.classList.add('daracl-tree');

    this.containerElement = containerElement;
    this.initContainerElement();

    const rootElement = document.createElement('ul');

    const rootClass = ['dt-root'];
    if (this.options.selectOnWholeRow) rootClass.push('dt-whole-row');
    if (nodeUtils.isButtonView(this.options)) {
      rootClass.push(this.options.buttonViewMode === 'always' ? 'dt-button-always' : 'dt-button-hover');
    }

    addAttr(rootElement, {
      class: rootClass.join(' '),
      tabindex: '-1',
    });

    // toolbar 를 쓰면 tree 영역을 toolbar 와 스크롤 영역(.dt-body)으로 나눈다. (toolbar 가 node 와 함께 스크롤되지 않게)
    const isToolbar = isToolbarEnabled(this.options);
    containerElement.classList.toggle('dt-has-toolbar', isToolbar);
    let scrollElement = containerElement;
    let toolbarElement: HTMLElement | null = null;
    if (isToolbar) {
      toolbarElement = document.createElement('div');
      toolbarElement.className = 'dt-toolbar';
      scrollElement = document.createElement('div');
      scrollElement.className = 'dt-body';
      containerElement.append(toolbarElement, scrollElement);
    }
    this.scrollElement = scrollElement;

    scrollElement.append(rootElement);
    this.rootElement = rootElement;

    const focusTargetElement = document.createElement('div');
    addAttr(focusTargetElement, { class: 'dt-focus-target', tabindex: '-1' });
    // Tab 으로 첫 node 의 버튼부터 이동할 수 있게 목록 앞에 둔다.
    rootElement.before(focusTargetElement);
    this.focusTargetElement = focusTargetElement;

    this.initConfig();

    this.treeNodeRenderer = new TreeNodeRenderer(this, this.options);

    this.view = createView(this);

    if (toolbarElement) {
      this.toolbar = new Toolbar(this, toolbarElement);
    }

    this.init();

    // destroy 하지 않고 같은 영역에 다시 만든 경우, 이전 tree 가 document.body 에 둔 drag 표시를 지운다.
    ALL_INSTANCE[selector]?.config?.dnd?.destroy();

    ALL_INSTANCE[selector] = this;
  }

  /**
   * get container element
   *
   * @returns tree container element
   */
  public getContainerElement() {
    return this.containerElement;
  }

  /**
   * 스크롤 영역. toolbar 를 쓰면 tree 영역 안의 `.dt-body`, 쓰지 않으면 tree 영역(container)이다.
   * 스크롤 위치(scrollTop)를 읽거나 바꿀 때는 이 element 를 쓴다.
   *
   * @returns scroll element
   */
  public getScrollElement() {
    return this.scrollElement;
  }

  /**
   * get tree root element
   *
   * @returns tree root element
   */
  public getRootElement() {
    return this.rootElement;
  }

  /**
   * node 한 줄을 만드는 renderer
   *
   * @internal
   */
  public getNodeRenderer() {
    return this.treeNodeRenderer;
  }

  /**
   * 여러 변경을 묶어 처리한다. 가상 화면은 끝난 뒤 한 번만 그린다.
   *
   * @internal
   */
  public batch<T>(fn: () => T): T {
    return this.view.batch(fn);
  }

  /**
   * tree 가 키 입력을 받게 focus 를 준다. 스크롤 위치는 바꾸지 않는다.
   *
   * @internal
   */
  public setFocusIn() {
    this.focusTargetElement.focus({ preventScroll: true });
  }

  /**
   * tree 생성
   *
   * @public
   * @static
   * @param {string} selector
   * @param {Options} options
   * @returns {Tree}
   */
  public static create(selector: string, options: Options): Tree {
    return new Tree(selector, options);
  }

  /**
   * tree instance 얻기
   *
   * @public
   * @static
   * @param {?string} [selector]
   * @returns {Tree}
   */
  public static instance(selector?: string) {
    if (isUndefined(selector) || isBlank(selector)) {
      const keys = Object.keys(ALL_INSTANCE);
      if (keys.length > 1) {
        throw new Error(`selector empty : [${selector}]`);
      }
      selector = keys[0];
    }

    return ALL_INSTANCE[selector];
  }

  /**
   * default options 셋팅
   *
   * @static
   * @typedef {Object} defaultOptions
   */
  public static setOptions(options: Options) {
    defaultOptions = objectMerge({}, defaultOptions, options);
  }

  private initConfig() {
    const plugins = this.options.plugins;
    this.config = {
      startPaddingLeft: this.options.enableRootNode ? this.options.style.paddingLeft : 0,
      rootDepth: this.options.enableRootNode ? 0 : 1,
      // 프로토타입이 없는 맵. node id / pid 가 constructor, __proto__ 같은 값이어도 Object.prototype 의 속성을 node 로 읽지 않는다.
      allNode: Object.create(null),
      selectedNode: null,
      focusNode: null,
      isFocus: false,
      rootNode: {},
      isCheckbox: false,
      isDnd: false,
      isContextmenu: false,
      isEdit: false,
      isKeydown: false,
      isNodeDrag: false,
      isRequest: false,
    } as ConfigInfo;

    this.config.rootNode = new TreeNodeInfo(objectMerge({}, this.options.rootNode), DEFAULT_ROOT_NODE_ID, this);
    this.config.allNode[this.config.rootNode.id] = this.config.rootNode;
    this.config.selectedNode = this.config.rootNode;

    if (plugins?.edit) {
      this.config.isEdit = true;
      plugins.edit = objectMerge({}, EDIT_DEFAULT_OPTIONS, plugins.edit);
    }

    this.config.dataManager = new TreeDataManager(this);
    this.config.request = new Request(this);
    this.config.checkbox = new Checkbox(this);
    this.config.search = new Search(this);
  }

  public init() {
    this.initEvt();
    this.request();
  }

  private initEvt() {
    this.config.keydown = new Keydown(this);

    focusEvent(this);

    expanderClick(this, this.rootElement);

    this.config.dnd = new Dnd(this);

    textClick(this, this.rootElement);

    buttonClick(this, this.rootElement);
  }

  public request(id?: any) {
    const opts = this.options;

    if (this.config.isRequest) {
      id = !isUndefined(id) ? id : this.config.rootNode.id;
      this.config.request.search(this.config.allNode[id]);
    } else if (isArray(opts.items)) {
      this.addNode(opts.items);
    }
  }

  public refresh(id: any) {
    const refreshNode = this.config.allNode[id];

    if (!refreshNode) {
      throw new Error(`node not found : [${id}] `);
    }

    refreshNode.isLoaded = false;

    this.render(id);
  }

  /**
   * tree node 추가.
   *
   * @param nodeItem {object|array} add node items
   * @param parentId {any} parent id
   * @param options {Object} add options
   */
  public addNode(nodeItem: any[] | any, parentId?: any, options?: any) {
    this.batch(() => this.addNodeItems(nodeItem, parentId));
  }

  private addNodeItems(nodeItem: any[] | any, parentId?: any) {
    const nodeArr = isArray(nodeItem) ? [...nodeItem] : [nodeItem];
    const rootNode = this.config.rootNode;

    // 자식 목록이 바뀐 node (다시 그릴 대상)
    const changedNodes = new Set<TreeNode>();
    this.updatedNodes = new Set<TreeNode>();
    for (const node of nodeArr) {
      this.treeGrid(node, parentId, changedNodes);
    }

    // 처음에는 root 부터 전체를 그린다.
    if (!this.view.isRendered()) {
      this.render(rootNode.id);
      rootNode.open();
      return;
    }

    // 자식 목록이 바뀐 node 를 다시 그린다.
    this.view.renderChanged(changedNodes, this.updatedNodes);

    // 추가한 node 가 보이도록 부모를 연다. (이번에 함께 추가한 node 는 자신의 열림 상태를 따른다)
    const addIds = new Set(nodeArr.map((node) => String(node[this.options.itemKey.id])));
    const openNodes = new Set<TreeNode>();
    for (const node of nodeArr) {
      const addNode = this.config.allNode[node[this.options.itemKey.id]];
      const parentNode = addNode ? this.config.allNode[addNode.pid] : undefined;
      if (parentNode && !addIds.has(String(parentNode.id))) {
        openNodes.add(parentNode);
      }
    }
    if (openNodes.size < 1 && !isUndefined(parentId)) {
      this.config.allNode[parentId]?.open();
    }
    for (const node of openNodes) {
      node.open();
    }
  }

  public createNode(nodeInfo: any) {
    nodeInfo = nodeInfo ?? {};
    nodeInfo['_cud'] = 'C';

    nodeInfo[this.options.itemKey.pid] =
      nodeInfo.pid
      ?? nodeInfo[this.options.itemKey.pid]
      ?? (this.config.selectedNode ? this.config.selectedNode.id : this.config.rootNode.id);

    nodeInfo[this.options.itemKey.id] = nodeInfo.id ?? nodeInfo[this.options.itemKey.id] ?? uuid();

    nodeInfo[this.options.itemKey.text] = nodeInfo.text ?? nodeInfo[this.options.itemKey.text] ?? 'New Node';

    this.addNode(nodeInfo);

    this.config.request.create(this.config.allNode[nodeInfo[this.options.itemKey.id]] ?? new TreeNodeInfo(nodeInfo, nodeInfo[this.options.itemKey.pid], this));

    return nodeInfo;
  }

  private treeGrid(node: any, parentId?: any, changedNodes: Set<TreeNode> = new Set()) {
    const pid = parentId ?? node[this.options.itemKey.pid];
    const id = node[this.options.itemKey.id];

    if (this.config.rootNode.id === id) {
      this.config.rootNode.text = node[this.options.itemKey.text];
      this.config.rootNode.orgin = node;
      changedNodes.add(this.config.rootNode);

      this.addChildItems(node, id, changedNodes);
      return;
    }

    const parentNode = this.config.allNode[pid];

    // 부모가 아직 없으면(자식이 부모보다 먼저 온 flat 데이터) 보관했다가 부모가 추가될 때 붙인다.
    if (!parentNode) {
      const pendingKey = String(pid);
      const items = (this.pendingItems.get(pendingKey) ?? []).filter((item) => String(item[this.options.itemKey.id]) !== String(id));
      items.push(node);
      this.pendingItems.set(pendingKey, items);
      return;
    }

    let addNodeItem;
    let isNewNode = false;
    if (this.config.allNode[id]) {
      addNodeItem = this.config.allNode[id];
      this.updatedNodes.add(addNodeItem);

      // 표시 정보를 새 item 값으로 바꾼다. (열림 · 체크 상태는 유지한다)
      const itemKey = this.options.itemKey;
      addNodeItem.text = node[itemKey.text];
      addNodeItem.icon = node[itemKey.icon];
      addNodeItem.url = node.url;
      addNodeItem.target = node.target;
      if (typeof node.state?.folder === 'boolean') {
        addNodeItem.stateFolder = node.state.folder;
      }

      // 부모가 바뀌면 이전 부모의 자식 목록에서 뺀다. (두 부모에 중복되지 않게 한다)
      const oldParentNode = this.config.allNode[addNodeItem.pid];
      if (oldParentNode && oldParentNode !== parentNode) {
        const idx = oldParentNode.childNodes.indexOf(addNodeItem);
        if (idx >= 0) {
          oldParentNode.childNodes.splice(idx, 1);
        }
        changedNodes.add(oldParentNode);
        addNodeItem.depth = parentNode.depth + 1;
        addNodeItem.setChildNodeDepth();
      }

      addNodeItem.pid = pid;
      addNodeItem.orgin = node;
    } else {
      addNodeItem = new TreeNodeInfo(node, pid, this);
      isNewNode = true;
    }

    parentNode.addChild(addNodeItem, isNewNode);
    changedNodes.add(parentNode);

    if (parentNode.checkState == CHECK_STATE.CHECKED) {
      addNodeItem.checkState = CHECK_STATE.CHECKED;
    }

    this.config.allNode[id] = addNodeItem;

    this.addChildItems(node, id, changedNodes);

    // 이 node 를 기다리던 item 을 붙인다.
    const pendingKey = String(id);
    const pendingItems = this.pendingItems.get(pendingKey);
    if (pendingItems) {
      this.pendingItems.delete(pendingKey);
      for (const pendingItem of pendingItems) {
        this.treeGrid(pendingItem, id, changedNodes);
      }
    }
  }

  /**
   * item 의 children 을 추가한다. children 의 item 에 pid 가 없으면 감싸고 있는 node 를 부모로 한다.
   */
  private addChildItems(node: any, id: any, changedNodes: Set<TreeNode>) {
    if (node.children && node.children.length > 0) {
      for (const childNode of node.children) {
        this.treeGrid(childNode, childNode[this.options.itemKey.pid] ?? id, changedNodes);
      }
    }
  }

  /**
   * node 의 id 를 바꾼다. (서버가 id 를 새로 정한 경우)
   *
   * @internal
   */
  public changeNodeId(node: TreeNode, id: string | number) {
    const allNode = this.config.allNode;
    // 이미 다른 node 가 쓰는 id 면 바꾸지 않는다.
    if (node.id === id || (allNode[id] && allNode[id] !== node)) return;

    this.view.updateNodeId(node, id);
    delete allNode[node.id];
    node.id = id;
    allNode[id] = node;
    for (const childNode of node.childNodes) {
      childNode.pid = id;
    }
  }

  /**
   * 하위 node 를 다시 그린다.
   *
   * @internal
   */
  public render(id: any) {
    this.view.render(id);
  }

  /**
   * node 정보 변경.
   *
   * @public
   * @param {TreeNode} changeNodeInfo
   */
  public changeNodeInfo = (changeNodeInfo: TreeNode) => {
    this.view.updateNode(changeNodeInfo);
  };

  /**
   * 설정 옵션 얻기
   */
  public getOptions = () => {
    return this.options;
  };

  /**
   * Tree node 정보
   *
   * @param id {any} node id
   * @returns {TreeNode} 트리 노드 정보
   */
  public getNodeInfo = (id: string | number): TreeNode => {
    return this.config.allNode[id];
  };

  public getNodeList = (id: string | number, options: any): TreeNode[] => {
    const nodeId = id ?? this.config.rootNode.id;

    const nodeInfo = this.config.allNode[nodeId];

    const result: TreeNode[] = [];

    if (!nodeInfo) {
      return [];
    }

    const exportkeys = ['orgin', 'id', 'pid', 'text', 'depth'];

    function pickKeys(node: TreeNode) {
      // keys 옵션 없으면 전체 반환
      if (exportkeys.length === 1) {
        return node;
      }

      const filtered: any = {};
      for (const key of exportkeys) {
        if (key in node) {
          filtered[key] = (node as any)[key];
        }
      }
      return filtered;
    }

    function traverse(node: TreeNode) {
      result.push(pickKeys(node));

      if (node.childNodes && node.childNodes.length > 0) {
        for (const childNode of node.childNodes) {
          traverse(childNode);
        }
      }
    }

    traverse(nodeInfo);

    return result;
  };

  /**
   * check 아이템 얻기
   *
   * @returns check tree nodes
   */
  public getCheckValues() {
    return this.config.checkbox.getCheckValues();
  }

  /**
   * 전체 노드 열기
   */
  public allOpen() {
    this.config.rootNode.open(true);
  }

  /**
   * 전체 노드 닫기
   */
  public allClose() {
    this.config.rootNode.close(true);
  }

  /**
   * 노드 열기
   */
  public openNode(id: string | number) {
    this.batch(() => this.openNodeAndParents(id));
  }

  private openNodeAndParents(id: string | number) {
    const node = this.config.allNode[id];
    if (!node) {
      return;
    }

    node.open();

    let pid = node.pid;
    for (let depth = node.depth; depth > 0; depth--) {
      const pNode = this.config.allNode[pid];
      if (pNode && !pNode.isOpen) {
        pNode.open();
        pid = pNode.pid;
      } else {
        break;
      }
    }
  }

  /**
   *  노드 닫기
   */
  public closeNode(id: string | number) {
    const node = this.config.allNode[id];

    if (node) {
      node.close();
    }
  }

  /**
   * 트리 노드 정보 얻기
   *
   * @param id tree id
   * @returns  tree node 정보
   */
  public getNodes(id: string | number): TreeNode {
    if (isUndefined(id)) {
      return this.config.rootNode;
    }
    return this.config.allNode[id];
  }

  /**
   * 노드 선택하기
   *
   * @param id tree id
   */
  public setSelectNode(id: string | number, isOpen: boolean = true) {
    const node = this.config.allNode[id];

    if (node) {
      if (isOpen) {
        this.openNode(id);
      }

      node.select();
    }
  }

  /**
   * 선택된 tree node 값 얻기.
   *
   * @returns {TreeNode} 선택된 tree node
   */
  public getSelectNodes(): TreeNode[] {
    return this.view.getSelectedNodes();
  }

  /**
   *
   * @returns {TreeNode[]} check된 tree node 값
   */
  public getCheckNodes(): TreeNode[] {
    return this.config.checkbox.getCheckValues();
  }

  /**
   * 노드 삭제 하기.
   *
   * @param id tree node id
   * @returns 삭제된 노드 값
   */
  public remove(...ids: string[] | number[]) {
    return this.batch(() => this.removeNodes(ids));
  }

  private removeNodes(ids: string[] | number[]) {
    const reval = [];
    for (const id of ids) {
      const removeNode = this.config.allNode[id];

      if (removeNode) {
        reval.push(removeNode.remove());
      } else {
        reval.push(`id not found [${id}]`);
      }
    }
    return reval;
  }

  /**
   * node count
   *
   * @public
   * @param {?(string|number)} [id] node id
   * @returns {number} count
   */
  public getTreeNodeCount(id?: string | number) {
    if (!id) {
      return nodeCount(this.config.rootNode) + (this.options.enableRootNode ? 1 : 0);
    } else {
      return nodeCount(this.config.allNode[id]) + 1;
    }
  }

  /**
   * tree node search
   *
   * @public
   * @param {string} searchText search text
   * @param {?(string|number)} [id] node id 가 있을 경우 하위 노드 검색
   */
  public search(searchText: string, id?: string | number) {
    const result = this.config.search.search(searchText, id);
    this.toolbar?.refresh();
    return result;
  }

  /**
   * 마지막 검색 결과에서 다음 결과로 옮긴다. 마지막 결과에서는 첫 결과로 돌아간다.
   * 옮겨 간 node 는 focus 되고(화면 밖이면 스크롤) 현재 결과로 표시된다(dt-highlight-current).
   *
   * @returns {{ item, index, total }} 옮겨 간 node · 위치(0 부터) · 결과 수. 결과가 없으면 null
   */
  public searchNext(): SearchMoveResult | null {
    const result = this.config.search.move(1);
    this.toolbar?.refresh();
    return result;
  }

  /**
   * 마지막 검색 결과에서 이전 결과로 옮긴다. 첫 결과에서는 마지막 결과로 돌아간다.
   *
   * @returns {{ item, index, total }} 옮겨 간 node · 위치(0 부터) · 결과 수. 결과가 없으면 null
   */
  public searchPrev(): SearchMoveResult | null {
    const result = this.config.search.move(-1);
    this.toolbar?.refresh();
    return result;
  }

  /**
   * toolbar 의 항목을 바꾼다. (toolbar 옵션을 켠 경우에만 동작한다)
   *
   * @param items 항목 목록. 기본 항목은 이름('search' · 'expandAll' · 'collapseAll' · 'divider' · 'spacer'), 버튼은 객체로 넣는다.
   */
  public setToolbarItems(items: ToolbarItem[]) {
    this.toolbar?.setItems(items);
  }

  public destroy = () => {
    // drag 표시는 document.body 에 있어 컨테이너를 비워도 남으므로 플러그인이 지운다.
    this.config.dnd?.destroy();
    this.view.destroy();
    this.toolbar?.destroy();
    focusEventOff(this);
    this.containerElement.classList.remove('dt-has-toolbar');
    addAttr(this.rootElement, { class: this.orginStyleClass, style: this.orginStyle });
    this.initContainerElement();

    for (const key in this) {
      if (hasProperty(this, key)) {
        delete this[key];
        delete ALL_INSTANCE[this.selector];
      }
    }
  };

  private initContainerElement() {
    const el = this.containerElement;
    while (el.firstChild) {
      if (typeof el.firstChild.remove === 'function') {
        el.firstChild.remove(); // DOM에서 제거
      } else {
        el.removeChild(el.firstChild);
      }
    }
  }
}

/**
 * node count 얻기
 *
 * @param {TreeNode} node tree
 * @returns {number} node count
 */
function nodeCount(node: TreeNode): number {
  if (node) {
    const childNodes = node.childNodes;
    if (childNodes && childNodes.length > 0) {
      let childNodeCount = childNodes.length;
      for (const treeNode of childNodes) {
        childNodeCount = childNodeCount + nodeCount(treeNode);
      }
      return childNodeCount;
    }
  }
  return 0;
}
