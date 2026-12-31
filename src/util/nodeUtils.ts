import type { Options } from '@t/Options';
import type { TreeNode } from '@t/TreeNode';
import type { Tree } from '@/Tree';
import { isBlank, isFunction, isString } from '@daracl/core';

/**
 * data-dt-id 속성 선택자.
 * node id 는 서버 응답에서 오므로 영문 · 숫자 · _ · - 가 아닌 ASCII 문자를 모두 CSS escape(`\\` + 16진수)로 바꾼다.
 * (따옴표 · 역슬래시 · 줄바꿈으로 선택자를 깨뜨려 예외를 내거나 다른 요소를 고르게 할 수 없다)
 *
 * @param {*} id node id
 * @returns {string} 속성 선택자
 */
export function nodeIdSelector(id: unknown): string {
  // eslint-disable-next-line no-control-regex
  const value = String(id).replace(/[\u0000-\u007F]/g, (c) => (/[\w-]/.test(c) ? c : `\\${c.charCodeAt(0).toString(16)} `));
  return `[data-dt-id="${value}"]`;
}

export default {
  /**
   * value 구하기.
   *
   * @param itemEle {Element} value를 구할 element
   */
  itemValue(itemEle: Element): string | null {
    return itemEle.getAttribute('data-val');
  },
  nodeLiElement(itemEle: Element): Element | null {
    return itemEle.closest('[data-dt-id]');
  },

  nodeIdToElement(treeElement: Element, id: any): Element | null {
    return treeElement.querySelector(nodeIdSelector(id));
  },

  /**
   * node element
   *
   * @param {Element} treeElement main tree element
   * @param {*} id node id
   * @returns {(Element | null)} node title element
   */
  nodeIdToNodeElement(treeElement: Element, id: any): Element | null {
    return treeElement.querySelector(`${nodeIdSelector(id)}>.dt-node`);
  },

  /**
   * node title element
   *
   * @param {Element} treeElement main tree element
   * @param {*} id node id
   * @returns {(Element | null)} node title element
   */
  nodeIdToNodeTitleElement(treeElement: Element, id: any): Element | null {
    return treeElement.querySelector(`${nodeIdSelector(id)}>.dt-node>.dt-node-title`);
  },

  /**
   * text-content padding 값 구하기.
   *
   * @param depth {number}
   * @param tree {DataTree}
   * @returns padding value
   */
  textContentPadding(depth: number, tree: Tree): number {
    return tree.config.startPaddingLeft + (depth - 1) * tree.options.style.paddingLeft;
  },

  /**
   * node id 구하기.
   *
   * @param itemEle {Element} node
   * @returns nodeid
   */
  elementToTreeNode(itemEle: Element, treeContext: Tree): TreeNode {
    let nodeEle;
    if (itemEle.hasAttribute('data-dt-id')) {
      nodeEle = itemEle;
    } else {
      nodeEle = this.nodeLiElement(itemEle);
    }

    return treeContext.config.allNode[nodeEle?.getAttribute('data-dt-id') ?? ''];
  },

  getNodeIdx(childNodes: TreeNode[], id: any) {
    return childNodes.findIndex((element: any) => element.id == id);
  },

  /**
   *
   * @param node {TreeNode} tree node
   * @returns {Object} tree 정보
   */
  getParameterNode(node: TreeNode) {
    return {
      id: node.id,
      pid: node.pid,
      text: node.text,
      depth: node.depth,
      origin: node.orgin,
    };
  },

  /**
   * 폴더 여부
   *
   * @param node {TreeNode} tree node
   * @returns {boolean} 폴더 = true , false
   */
  isFolder(node: TreeNode) {
    return node.stateFolder === true || node.getChildLength() > 0;
  },

  /**
   * node 버튼 표시 여부
   */
  isButtonView(options: Options): boolean {
    return options.buttonViewMode !== 'none' && (options.buttons?.length ?? 0) > 0;
  },

  /**
   * 아이콘 class. getIcon 옵션이 돌려준 값 → item 의 icon → 기본 아이콘(폴더 · 파일) 순서로 정한다.
   *
   * @param node {TreeNode} tree node
   * @param iconFn {Function} getIcon 옵션. 문자열이 아니거나 빈 값을 돌려주면 쓰지 않는다.
   * @returns {string} icon
   */
  getIcon(node: TreeNode, iconFn?: Options['getIcon']): string {
    const customIcon = isFunction(iconFn) ? iconFn(node) : undefined;
    const icon = isString(customIcon) && !isBlank(customIcon) ? customIcon.trim() : node.icon;

    if (isBlank(icon)) {
      return this.isFolder(node) ? 'dt-folder' : 'dt-file';
    } else {
      return icon ?? 'dt-file';
    }
  },
};
