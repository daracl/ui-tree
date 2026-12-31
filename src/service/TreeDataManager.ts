import type { TreeNode } from '@t/TreeNode';
import type { Tree } from '@/Tree';
import { CHECK_STATE } from '@/constants';

type NodeId = string | number;

/**
 * tree 데이터 service (ui-grid 의 service/TreeDataManager 와 같은 역할)
 *
 * 화면(DOM)을 다루지 않고 node 데이터만으로 다음을 관리한다.
 *  - view items : 펼쳐져 화면에 나올 node 를 위에서 아래 순서로 담은 목록과 node → 줄 번호
 *  - 열림 · 선택 · focus · 검색 강조 · 체크 상태
 *
 * node 정보(TreeNodeInfo)와 전체 node 맵(config.allNode)은 기존 것을 그대로 쓴다.
 * 기존 화면(중첩 목록)은 이 service 를 쓰지 않고 이전과 같이 동작한다. 화면 없이 상태만 바꾸므로
 * 상태를 바꾸는 메소드는 이 service 로 화면을 그리는 경우(가상 화면)에만 호출한다.
 *
 * @export
 * @class TreeDataManager
 */
export class TreeDataManager {
  private readonly tree: Tree;

  // 펼쳐진 node 목록. null 이면 다시 계산한다.
  private viewItems: TreeNode[] | null = null;

  // node → view items 의 줄 번호. (id 는 바뀔 수 있어 node 를 key 로 쓴다)
  // view items 를 만든 회차. node 에 적어 둔 회차(viewVersion)가 이 값과 같으면 그 node 의 viewIndex 가 줄 번호다.
  // (node → 줄 번호 Map 을 매번 비우고 채우면 node 수에 비례해 느려지므로 node 에 직접 적는다)
  private viewVersion = 0;

  private readonly selectedNodes = new Set<TreeNode>();

  private readonly highlightNodes = new Set<TreeNode>();

  /** 검색 결과 가운데 현재 결과 */
  private highlightCurrent: TreeNode | null = null;

  constructor(tree: Tree) {
    this.tree = tree;
  }

  private getNode(id: NodeId): TreeNode | undefined {
    return this.tree.config.allNode[id];
  }

  /**
   * 화면에 나오는 최상위 node. root node 를 표시하면 root, 아니면 root 의 자식이다.
   */
  private getTopNodes(): TreeNode[] {
    const { rootNode, rootDepth } = this.tree.config;
    return rootDepth === 0 ? [rootNode] : rootNode.childNodes;
  }

  // ---------------------------------------------------------------- view items

  /**
   * view items 를 다시 계산한다. node 를 추가 · 삭제 · 이동하거나 열고 닫은 뒤에 호출한다.
   *
   * @returns {TreeNode[]} 펼쳐진 node 목록
   */
  public buildViewItems(): TreeNode[] {
    const viewItems: TreeNode[] = [];
    const viewVersion = ++this.viewVersion;

    // 깊은 tree 에서도 호출 스택이 넘치지 않게 반복문으로 순회한다.
    const stack: TreeNode[] = [];
    const pushReverse = (nodes: TreeNode[]) => {
      for (let i = nodes.length - 1; i >= 0; i--) stack.push(nodes[i]);
    };

    pushReverse(this.getTopNodes());
    while (stack.length > 0) {
      const node = stack.pop()!;
      node.viewIndex = viewItems.length;
      node.viewVersion = viewVersion;
      viewItems.push(node);

      if (node.isOpen && node.childNodes.length > 0) {
        pushReverse(node.childNodes);
      }
    }

    this.viewItems = viewItems;
    return viewItems;
  }

  /**
   * 다음에 view items 를 읽을 때 다시 계산하게 한다.
   */
  public invalidateViewItems() {
    this.viewItems = null;
  }

  public getViewItems(): TreeNode[] {
    return this.viewItems ?? this.buildViewItems();
  }

  public getViewItemCount(): number {
    return this.getViewItems().length;
  }

  /**
   * node 의 줄 번호. 닫힌 node 안에 있어 화면에 나오지 않으면 -1
   */
  public getViewItemIndex(id: NodeId): number {
    const node = this.getNode(id);
    if (!node) return -1;

    this.getViewItems();
    return node.viewVersion === this.viewVersion ? node.viewIndex ?? -1 : -1;
  }

  // ---------------------------------------------------------------- 열기 · 닫기

  /**
   * node 를 열거나 닫는다.
   *
   * @returns {boolean} 상태가 바뀌었는지 여부
   */
  public setNodeOpen(id: NodeId, isOpen: boolean): boolean {
    const node = this.getNode(id);
    if (!node || node.isOpen === isOpen) return false;

    // 표시하지 않는 root node 는 닫을 수 없다. (tree 전체가 사라진다)
    if (!isOpen && node === this.tree.config.rootNode && this.tree.config.rootDepth > 0) return false;

    node.isOpen = isOpen;
    this.invalidateViewItems();
    return true;
  }

  public toggleNode(id: NodeId): boolean {
    const node = this.getNode(id);
    return node ? this.setNodeOpen(id, !node.isOpen) : false;
  }

  /**
   * node 가 화면에 나오도록 상위 node 를 모두 연다. (node 자신은 열지 않는다)
   */
  public expandParents(id: NodeId): boolean {
    const allNode = this.tree.config.allNode;
    const visited = new Set<TreeNode>();
    let changed = false;

    for (let node = allNode[this.getNode(id)?.pid as NodeId]; node && !visited.has(node); node = allNode[node.pid]) {
      visited.add(node);
      if (!node.isOpen) {
        node.isOpen = true;
        changed = true;
      }
    }

    if (changed) this.invalidateViewItems();
    return changed;
  }

  public expandAll() {
    this.setAllOpen(true);
  }

  public collapseAll() {
    this.setAllOpen(false);
  }

  private setAllOpen(isOpen: boolean) {
    const { rootNode, rootDepth } = this.tree.config;
    const stack: TreeNode[] = [rootNode];

    while (stack.length > 0) {
      const node = stack.pop()!;
      // 표시하지 않는 root node 는 항상 열어 둔다.
      node.isOpen = isOpen || (node === rootNode && rootDepth > 0);
      for (const childNode of node.childNodes) stack.push(childNode);
    }

    this.invalidateViewItems();
  }

  // ---------------------------------------------------------------- 선택

  /**
   * node 선택. multiple 이 true 면 다른 선택을 유지하고, 이미 선택한 node 는 선택을 푼다. (ctrl + click)
   *
   * @returns {boolean} 선택했으면 true, 선택을 풀었거나 node 가 없으면 false
   */
  public selectNode(id: NodeId, multiple: boolean = false): boolean {
    const node = this.getNode(id);
    if (!node) return false;

    if (multiple) {
      if (this.selectedNodes.has(node)) {
        this.selectedNodes.delete(node);
        return false;
      }
    } else {
      this.selectedNodes.clear();
    }

    this.selectedNodes.add(node);
    this.tree.config.selectedNode = node;
    return true;
  }

  public clearSelection() {
    this.selectedNodes.clear();
  }

  public isSelected(id: NodeId): boolean {
    const node = this.getNode(id);
    return node != null && this.selectedNodes.has(node);
  }

  public isSelectedNode(node: TreeNode): boolean {
    return this.selectedNodes.has(node);
  }

  /**
   * 선택한 node 목록 (tree 의 위에서 아래 순서)
   */
  public getSelectedNodes(): TreeNode[] {
    return this.sortByTreeOrder(this.selectedNodes);
  }

  // ---------------------------------------------------------------- focus

  public setFocusNode(id: NodeId | null) {
    this.tree.config.focusNode = id == null ? null : this.getNode(id) ?? null;
  }

  public getFocusNode(): TreeNode | null {
    return this.tree.config.focusNode ?? null;
  }

  // ---------------------------------------------------------------- 검색 강조

  public setHighlightNodes(nodes: TreeNode[]) {
    this.highlightNodes.clear();
    this.highlightCurrent = null;
    for (const node of nodes) this.highlightNodes.add(node);
  }

  /**
   * 검색 결과 가운데 현재 결과를 정한다. null 이면 지운다.
   */
  public setHighlightCurrent(node: TreeNode | null) {
    this.highlightCurrent = node;
  }

  public getHighlightCurrent(): TreeNode | null {
    return this.highlightCurrent;
  }

  public isHighlighted(id: NodeId): boolean {
    const node = this.getNode(id);
    return node != null && this.highlightNodes.has(node);
  }

  public isHighlightNode(node: TreeNode): boolean {
    return this.highlightNodes.has(node);
  }

  public getHighlightNodes(): TreeNode[] {
    return this.sortByTreeOrder(this.highlightNodes);
  }

  // ---------------------------------------------------------------- 체크

  /**
   * node 를 체크하거나 푼다. 하위 node 는 같은 상태로, 상위 node 는 자식 상태에 맞춰 바꾼다.
   *
   * @returns {TreeNode[]} 상태가 바뀐 node 목록
   */
  public setNodeChecked(id: NodeId, checked: boolean): TreeNode[] {
    const node = this.getNode(id);
    if (!node) return [];

    const state = checked ? CHECK_STATE.CHECKED : CHECK_STATE.UNCHECKED;
    const changedNodes: TreeNode[] = [];
    const setState = (target: TreeNode, checkState: number) => {
      if (target.checkState !== checkState) {
        target.checkState = checkState;
        changedNodes.push(target);
      }
    };

    const stack: TreeNode[] = [node];
    while (stack.length > 0) {
      const target = stack.pop()!;
      setState(target, state);
      for (const childNode of target.childNodes) stack.push(childNode);
    }

    const allNode = this.tree.config.allNode;
    const visited = new Set<TreeNode>();
    for (let parentNode = allNode[node.pid]; parentNode && !visited.has(parentNode); parentNode = allNode[parentNode.pid]) {
      visited.add(parentNode);
      setState(parentNode, getParentCheckState(parentNode));
    }

    return changedNodes;
  }

  /**
   * node 와 하위 node 를 같은 체크 상태로 바꾼다. (상위 node 는 바꾸지 않는다)
   */
  public setSubtreeCheckState(node: TreeNode, checkState: number) {
    const stack: TreeNode[] = [node];
    while (stack.length > 0) {
      const target = stack.pop()!;
      target.checkState = checkState;
      for (const childNode of target.childNodes) stack.push(childNode);
    }
  }

  /**
   * node 아래에서 체크된 node 를 찾아 하위 node 를 체크하고 상위 node 의 상태를 맞춘다. (item 의 state.checked 반영)
   */
  public syncCheckState(node: TreeNode) {
    const allNode = this.tree.config.allNode;
    // 상태를 다시 계산할 상위 node
    const parentNodes = new Set<TreeNode>();

    const stack: TreeNode[] = [node];
    while (stack.length > 0) {
      const target = stack.pop()!;

      if (target.checkState !== CHECK_STATE.CHECKED) {
        for (const childNode of target.childNodes) stack.push(childNode);
        continue;
      }

      this.setSubtreeCheckState(target, CHECK_STATE.CHECKED);
      // 이미 넣은 node 를 만나면 그 위는 넣어 둔 것이다.
      for (let parentNode = allNode[target.pid]; parentNode && !parentNodes.has(parentNode); parentNode = allNode[parentNode.pid]) {
        parentNodes.add(parentNode);
      }
    }

    // 깊은 node 부터 계산해야 상위 node 가 바뀐 자식 상태를 본다.
    for (const parentNode of [...parentNodes].sort((a, b) => b.depth - a.depth)) {
      parentNode.checkState = getParentCheckState(parentNode);
    }
  }

  /**
   * 자식이 빠진 node 의 체크 상태를 남은 자식 기준으로 다시 계산한다. (상위 node 까지 반영한다)
   */
  public updateCheckState(node: TreeNode) {
    if (node.childNodes.length > 0) {
      node.checkState = getParentCheckState(node);
    } else if (node.checkState === CHECK_STATE.INDETERMINATE) {
      // 자식이 없으면 일부 선택 상태로 남을 수 없다.
      node.checkState = CHECK_STATE.UNCHECKED;
    }

    const allNode = this.tree.config.allNode;
    const visited = new Set<TreeNode>();
    for (let parentNode = allNode[node.pid]; parentNode && !visited.has(parentNode); parentNode = allNode[parentNode.pid]) {
      visited.add(parentNode);
      parentNode.checkState = getParentCheckState(parentNode);
    }
  }

  public toggleNodeChecked(id: NodeId): TreeNode[] {
    const node = this.getNode(id);
    return node ? this.setNodeChecked(id, node.checkState !== CHECK_STATE.CHECKED) : [];
  }

  /**
   * 체크했거나 일부만 체크한 node 목록 (tree 의 위에서 아래 순서, root node 제외)
   */
  public getCheckedNodes(): TreeNode[] {
    const checkedNodes: TreeNode[] = [];
    this.eachNode((node) => {
      if (node.checkState !== CHECK_STATE.UNCHECKED) checkedNodes.push(node);
    });
    return checkedNodes;
  }

  // ---------------------------------------------------------------- 정리

  /**
   * 삭제된 node 를 상태에서 지운다. node 를 삭제한 뒤에 호출한다.
   */
  public purgeRemovedNodes() {
    const allNode = this.tree.config.allNode;
    const isRemoved = (node: TreeNode) => allNode[node.id] !== node;

    for (const nodes of [this.selectedNodes, this.highlightNodes]) {
      for (const node of nodes) {
        if (isRemoved(node)) nodes.delete(node);
      }
    }

    if (this.highlightCurrent && isRemoved(this.highlightCurrent)) this.highlightCurrent = null;

    const config = this.tree.config;
    if (config.focusNode && isRemoved(config.focusNode)) config.focusNode = null;
    if (config.selectedNode && isRemoved(config.selectedNode)) config.selectedNode = null;

    this.invalidateViewItems();
  }

  /**
   * root node 를 뺀 모든 node 를 위에서 아래 순서로 돈다. callback 이 false 를 돌려주면 멈춘다.
   */
  private eachNode(callback: (node: TreeNode) => boolean | void) {
    const stack: TreeNode[] = [];
    const pushReverse = (nodes: TreeNode[]) => {
      for (let i = nodes.length - 1; i >= 0; i--) stack.push(nodes[i]);
    };

    pushReverse(this.tree.config.rootNode.childNodes);
    while (stack.length > 0) {
      const node = stack.pop()!;
      if (callback(node) === false) return;
      pushReverse(node.childNodes);
    }
  }

  private sortByTreeOrder(nodes: Set<TreeNode>): TreeNode[] {
    if (nodes.size < 2) return [...nodes];

    const result: TreeNode[] = [];
    const rootNode = this.tree.config.rootNode;
    if (nodes.has(rootNode)) result.push(rootNode);

    this.eachNode((node) => {
      if (nodes.has(node)) result.push(node);
      // 모두 찾으면 나머지 node 는 보지 않는다.
      return result.length < nodes.size;
    });

    return result;
  }
}

/**
 * 자식 상태로 정해지는 부모의 체크 상태
 */
function getParentCheckState(parentNode: TreeNode): number {
  let checkedCount = 0;
  let uncheckedCount = 0;
  for (const childNode of parentNode.childNodes) {
    if (childNode.checkState === CHECK_STATE.CHECKED) checkedCount++;
    else if (childNode.checkState === CHECK_STATE.UNCHECKED) uncheckedCount++;
  }

  const childLength = parentNode.childNodes.length;
  if (checkedCount === childLength) return CHECK_STATE.CHECKED;
  if (uncheckedCount === childLength) return CHECK_STATE.UNCHECKED;
  return CHECK_STATE.INDETERMINATE;
}
