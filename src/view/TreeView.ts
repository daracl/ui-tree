import type { TreeNode } from '@t/TreeNode';

/**
 * 화면에 표시한 node 의 element. 가상 화면에서 보이는 범위 밖이면 element 가 null 이다.
 */
export interface NodeElementInfo {
  element: Element | null;
}

/**
 * 이름 편집 입력창 옵션
 */
export interface NodeEditorOptions {
  /** 입력창 너비 */
  width?: string | number;

  /**
   * 입력을 끝낼 때 호출한다. node 에 값을 반영하고 true 를, 편집을 유지하려면 false 를 돌려준다.
   */
  commit: (value: string) => boolean;

  /** 입력창을 닫은 뒤 호출한다. */
  closed: () => void;
}

/**
 * tree 화면. tree · node · 플러그인은 화면을 직접 고치지 않고 이 메소드로 요청한다.
 * 구현 : NestedView(중첩 목록, 기본) · VirtualView(보이는 줄만 그리는 가상 화면)
 */
export interface TreeView {
  // ------------------------------------------------ 그리기

  /** 한 번이라도 그렸는지 여부 */
  isRendered: () => boolean;

  /** node 의 하위를 그린다. 처음에는 root node 부터 전체를 그린다. */
  render: (id: string | number) => void;

  /**
   * 자식 목록이 바뀐 node 들을 다시 그린다. (node 추가 · 이동)
   *
   * @param changedNodes 자식 목록이 바뀐 node
   * @param updatedNodes 표시 내용(이름 · 아이콘 등)이 바뀐 기존 node. 다시 만들어야 한다.
   */
  renderChanged: (changedNodes: Set<TreeNode>, updatedNodes: Set<TreeNode>) => void;

  /** 여러 변경을 묶어 처리한다. 화면에 따라 끝난 뒤 한 번만 그린다. */
  batch: <T>(fn: () => T) => T;

  /** node 가 삭제 · 이동된 뒤 호출한다. */
  dataChanged: () => void;

  destroy: () => void;

  // ------------------------------------------------ node element

  getNodeElement: (node: TreeNode) => Element | null;

  /** node 의 이름 · 아이콘 · 접기 표시 · 버튼을 다시 맞춘다. */
  updateNode: (node: TreeNode) => void;

  /** node id 가 바뀌기 전에 호출한다. */
  updateNodeId: (node: TreeNode, id: string | number) => void;

  removeNodeElement: (node: TreeNode) => void;

  // ------------------------------------------------ 열기 · 닫기

  openNode: (node: TreeNode, withChildren: boolean) => void;

  closeNode: (node: TreeNode, withChildren: boolean) => void;

  // ------------------------------------------------ 선택 · focus

  /**
   * node 를 선택한다. isToggle 이면 다른 선택을 유지하고, 이미 선택한 node 는 선택을 푼다.
   *
   * @returns 선택했으면 node element 정보, 선택하지 않았으면 null
   */
  selectNode: (node: TreeNode, isToggle: boolean) => NodeElementInfo | null;

  /** 선택한 node 목록 (위에서 아래 순서) */
  getSelectedNodes: () => TreeNode[];

  /**
   * node 와 하위 node 의 선택 표시를 기억한다. node 를 옮겨 다시 그린 뒤 돌려받은 함수를 호출하면 되돌린다.
   */
  preserveSelection: (node: TreeNode) => () => void;

  /**
   * node 에 focus 표시를 한다.
   *
   * @returns 표시했으면 node element 정보, 하지 않았으면 null
   */
  focusNode: (node: TreeNode) => NodeElementInfo | null;

  /** focus 표시를 지운다. */
  clearFocus: () => void;

  // ------------------------------------------------ 이름 편집

  /** 열려 있는 입력창을 지운다. */
  closeEditors: () => void;

  openEditor: (node: TreeNode, options: NodeEditorOptions) => void;

  // ------------------------------------------------ 체크

  /** node 아래에서 체크된 node 의 하위 · 상위 상태를 맞춘다. */
  syncCheckState: (node: TreeNode) => void;

  /** 자식이 빠진 node 의 체크 상태를 다시 계산한다. */
  updateCheckState: (node: TreeNode) => void;

  /** node 를 체크하거나 푼다. 하위 · 상위 node 에도 반영한다. */
  toggleCheck: (node: TreeNode) => void;

  /** node 와 하위 node 를 같은 상태로 바꾼다. */
  setSubtreeCheckState: (node: TreeNode, state: number) => void;

  /** node 하나의 상태를 바꾼다. */
  setCheckState: (node: TreeNode, state: number) => void;

  // ------------------------------------------------ 검색

  /** 검색 강조 node 를 바꾼다. 현재 결과 표시는 지운다. */
  setHighlightNodes: (nodes: TreeNode[]) => void;

  /** 검색 결과 가운데 현재 결과(다음 · 이전으로 옮겨 온 node)를 표시한다. null 이면 지운다. */
  setHighlightCurrent: (node: TreeNode | null) => void;
}
