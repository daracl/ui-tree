import type { ConfigInfo } from '@t/ConfigInfo';
import type { NodeButton, Options } from '@t/Options';
import type { TreeNode } from '@t/TreeNode';
import { addAttr, addClass, hasProperty, isArray, isBlank, isNumeric, isUndefined, removeClass, uuid } from '@daracl/core';
import { CHECK_STATE, DEFAULT_ROOT_NODE_ID } from './constants';
import { buttonClick, expanderClick, textClick } from './event/initEvents';
import { Checkbox } from './plugins/Checkbox';
import { Dnd } from './plugins/Dnd';
import { Keydown } from './plugins/Keydown';
import { Request } from './plugins/Request';
import { Search } from './plugins/Search';
import { TreeNodeInfo } from './TreeNodeInfo';
import { TreeNodeRenderer } from './TreeNodeRenderer';
import nodeUtils, { nodeIdSelector } from './util/nodeUtils';
import { objectMerge } from './util/utils';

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

  public config: ConfigInfo;

  private isInit: boolean = false;

  private treeNodeRenderer: TreeNodeRenderer;

  // 부모가 아직 추가되지 않은 item (부모 id → item 목록). 부모가 추가될 때 붙인다.
  private pendingItems = new Map<string, any[]>();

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

    containerElement.append(rootElement);
    this.rootElement = rootElement;

    this.initConfig();

    this.treeNodeRenderer = new TreeNodeRenderer(this, this.options);

    this.init();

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
   * get tree root element
   *
   * @returns tree root element
   */
  public getRootElement() {
    return this.rootElement;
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
    const nodeArr = isArray(nodeItem) ? [...nodeItem] : [nodeItem];
    const rootNode = this.config.rootNode;

    // 자식 목록이 바뀐 node (다시 그릴 대상)
    const changedNodes = new Set<TreeNode>();
    for (const node of nodeArr) {
      this.treeGrid(node, parentId, changedNodes);
    }

    // 처음에는 root 부터 전체를 그린다.
    if (!this.isInit) {
      this.render(rootNode.id);
      rootNode.open();
      return;
    }

    // 다시 그릴 node 의 상위 node 도 대상이면 상위 node 를 그릴 때 함께 그려진다.
    const renderNodes = [...changedNodes].filter((node) => !this.hasParentIn(node, changedNodes));
    for (const node of renderNodes) {
      this.render(node.id);
    }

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

  /**
   * 상위 node 가 nodes 에 들어 있는지 여부
   */
  private hasParentIn(node: TreeNode, nodes: Set<TreeNode>): boolean {
    const visited = new Set<TreeNode>();
    let parentNode = this.config.allNode[node.pid];
    while (parentNode && !visited.has(parentNode)) {
      if (nodes.has(parentNode)) return true;
      visited.add(parentNode);
      parentNode = this.config.allNode[parentNode.pid];
    }
    return false;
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
    if (this.config.allNode[id]) {
      addNodeItem = this.config.allNode[id];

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
    }

    parentNode.addChild(addNodeItem);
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

    nodeUtils.nodeIdToElement(this.rootElement, node.id)?.setAttribute('data-dt-id', String(id));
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
    let renderNode: TreeNode;

    if (id === this.config.rootNode.id && !this.isInit) {
      this.isInit = true;
      renderNode = this.config.rootNode;

      const liElement = this.treeNodeRenderer.createNodeElement(
        renderNode,
        this.options.enableRootNode ? '' : 'display:none',
        true,
        true,
      );

      const ulElement = this.treeNodeRenderer.createChildNodeElement(renderNode);
      ulElement.appendChild(this.treeNodeRenderer.getNodeRender(renderNode));

      liElement.appendChild(ulElement);

      // init tree element
      this.rootElement.appendChild(liElement);
    } else {
      // root node 의 id 는 빈 값('')일 수 있으므로 id 가 비었는지가 아니라 node 가 있는지로 판단한다.
      renderNode = this.config.allNode[id];

      if (!renderNode) return;

      const renderNodeElement = nodeUtils.nodeIdToElement(this.rootElement, renderNode.id) as HTMLElement;

      if (!renderNodeElement) return;

      // 선택 · focus 표시는 element 에만 있으므로 다시 그린 뒤 되돌린다.
      const stateIds = (className: string) =>
        Array.from(renderNodeElement.querySelectorAll(`.dt-node.${className}`)).map((el) =>
          nodeUtils.nodeLiElement(el)?.getAttribute('data-dt-id'));
      const selectedIds = stateIds('dt-selected');
      const focusIds = stateIds('dt-focus');

      const childNodeElemnt = renderNodeElement.querySelector(':scope>.dt-children');

      const nodeElement = this.treeNodeRenderer.getNodeRender(renderNode);
      // dt-children없을때 생성하고 추가
      if (!childNodeElemnt) {
        const ulElement = this.treeNodeRenderer.createChildNodeElement(renderNode);
        ulElement.appendChild(nodeElement);

        renderNodeElement.appendChild(ulElement);
      } else {
        if (typeof childNodeElemnt.replaceChildren == 'function') {
          childNodeElemnt.replaceChildren(nodeElement);
        } else {
          childNodeElemnt.textContent = '';
          childNodeElemnt.appendChild(nodeElement);
        }
      }

      this.setNodeContent(renderNode);

      for (const selectedId of selectedIds) {
        addClass(nodeUtils.nodeIdToNodeElement(this.rootElement, selectedId), 'dt-selected');
      }
      for (const focusId of focusIds) {
        addClass(nodeUtils.nodeIdToNodeElement(this.rootElement, focusId), 'dt-focus');
      }
    }

    this.config.checkbox.setNodeCheck(renderNode);
  }

  /**
   * node 정보 변경.
   *
   * @public
   * @param {TreeNode} changeNodeInfo
   */
  public changeNodeInfo = (changeNodeInfo: TreeNode) => {
    // 하위 node 의 element 를 바꾸지 않도록 자신의 node element 안에서만 찾는다.
    const spanEle = this.rootElement.querySelector(`${nodeIdSelector(changeNodeInfo.id)}>.dt-node .dt-node-title > span`);

    if (spanEle) {
      spanEle.textContent = changeNodeInfo.text;
    }

    // 아이콘 · 접기 표시 변경.
    this.setNodeContent(changeNodeInfo);
  };

  private setNodeContent(selectedNode: TreeNode) {
    const parentElement = this.rootElement.querySelector(`${nodeIdSelector(selectedNode.id)}>.dt-node`);

    if (parentElement) {
      // 아이콘 활성화 일경우 아이콘 변경.
      if (this.options.enableIcon) {
        const iconElement = parentElement.querySelector('i.dt-icon');
        removeClass(iconElement, 'dt-folder dt-file');
        addClass(iconElement, nodeUtils.getIcon(selectedNode));
      }

      if (nodeUtils.isFolder(selectedNode) && parentElement.querySelector('.dt-expander.dt-visible') == null) {
        // 폴더가 아닐 경우 폴더로 변경.
        addClass(parentElement.querySelector('.dt-expander'), 'dt-visible');
      } else if (!nodeUtils.isFolder(selectedNode) && parentElement.querySelector('.dt-expander.dt-visible')) {
        // 폴더일 경우 일반 노드로 변경.
        removeClass(parentElement.querySelector('.dt-expander'), 'dt-visible');
      }

      this.treeNodeRenderer.setNodeButtons(parentElement, selectedNode);
    }
  }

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
    const selectNodeList = this.rootElement.querySelectorAll('.dt-selected');
    if (selectNodeList) {
      const result: TreeNode[] = [];
      for (const node of selectNodeList) {
        result.push(nodeUtils.elementToTreeNode(node, this));
      }
      return result;
    }

    return [];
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
    return this.config.search.search(searchText, id);
  }

  public destroy = () => {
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
