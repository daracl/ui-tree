import type { KeydownOptions } from '@t/Options';
import type { TreeNode } from '@t/TreeNode';
import type { Tree } from '../Tree';
import { keyboardEventKey } from '@daracl/core';
import { isInputField } from '@/util/domUtils';
import { eventOff, eventOn } from '@/util/eventUtils';

import nodeUtils from '@/util/nodeUtils';
import { objectMerge } from '@/util/utils';

// keydown default option
const KEYDOWN_DEFAULT_OPTIONS = {};

/**
 * keydown event
 *
 * @export
 * @class Keydown
 * @typedef {Keydown}
 */
export class Keydown {
  private tree;

  constructor(tree: Tree) {
    this.tree = tree;
    const plugins = tree.options.plugins;

    if (!plugins?.keydown) {
      return;
    }

    tree.config.isKeydown = true;
    plugins.keydown = objectMerge({}, KEYDOWN_DEFAULT_OPTIONS, plugins.keydown) as KeydownOptions;

    this.initEvt();
  }

  initEvt() {
    eventOff(this.tree.getContainerElement(), 'keydown');
    eventOn(this.tree.getContainerElement(), 'keydown', (e: any) => {
      // node 이름을 편집하는 input 의 키 입력은 처리하지 않는다. (Delete 로 node 가 삭제되거나 방향키가 막히지 않게 한다)
      if (isInputField((e.target as HTMLElement)?.tagName ?? '')) return;

      // node 버튼에 focus 가 있으면 enter · space 로 버튼을 누를 수 있게 한다.
      if ((e.target as HTMLElement)?.closest('.dt-node-button')) return;

      const focusNode = this.tree.config.focusNode || this.tree.config.selectedNode;
      const key = keyboardEventKey(e);

      // space 는 브라우저가 스크롤 영역을 한 페이지 내리므로 기본 동작을 막고, enter 처럼 focus node 를 선택한다.
      if (key === ' ') {
        if (focusNode != null && focusNode !== this.tree.config.rootNode) {
          focusNode.select();
        }
        return false;
      }

      if (focusNode == null) return;

      if (key == 'f2') {
        focusNode.setEdit();
        return;
      }

      if (key == 'delete') {
        // root node 는 키로 삭제하지 않는다. (tree 전체가 사라진다)
        if (focusNode !== this.tree.config.rootNode) {
          focusNode.remove();
        }
        return;
      }

      if (key == 'enter') {
        focusNode.select();
        return;
      }

      if (key.startsWith('arrow')) {
        if (key == 'arrowdown') {
          this.arrowDown(focusNode);
        } else if (key == 'arrowup') {
          this.arrowUp(focusNode);
        } else if (key == 'arrowleft') {
          this.arrowLeft(focusNode);
        } else if (key == 'arrowright') {
          this.arrowRight(focusNode);
        }

        return false;
      }
    });
  }

  /**
   * 방향키 아래 -> 오픈된 노드중에 하위 노드 선택
   *
   * @param focusNode {TreeNode} 선택된 노드
   * @returns {void}
   */
  public arrowDown(focusNode: TreeNode) {
    const nextNode = findNextNode(focusNode, this.tree, true);
    nextNode?.focus();
  }

  /**
   * 방향키 위로 -> 오픈된 노드중에 상위 노드 선택
   *
   * @param focusNode {TreeNode} 선택된 노드
   * @returns {void}
   */
  public arrowUp(focusNode: TreeNode) {
    if (this.tree.config.rootDepth == 0 && this.tree.config.rootDepth == focusNode.depth) {
      return;
    }

    const parentNode = this.tree.config.allNode[focusNode.pid];

    const childNodes = parentNode.childNodes;
    const nodeIdx = nodeUtils.getNodeIdx(childNodes, focusNode.id);
    if (nodeIdx != 0) {
      findPrevNode(childNodes[nodeIdx - 1])?.focus();
    } else {
      if (0 == nodeIdx && this.tree.config.rootDepth == focusNode.depth) {
        return;
      }
      parentNode.focus();
    }
  }

  /**
   * 방향키 왼쪽 -> 오픈된 노드를 닫기 처리 한다.
   *
   * @param focusNode {TreeNode} 선택된 노드
   * @returns {void}
   */
  public arrowLeft(focusNode: TreeNode) {
    if (focusNode.childNodes.length > 0) {
      if (focusNode.isOpen) {
        focusNode.close();
        return;
      }
    }

    if (focusNode.depth == 0) {
      return;
    }

    const parentNode = this.tree.config.allNode[focusNode.pid];

    if (this.tree.config.rootDepth > parentNode.depth) {
      return;
    }

    parentNode.focus();
  }

  /**
   * 방향키 오른쪽 -> 오픈된 노드를 열기 처리 한다.
   *
   * @param focusNode {TreeNode} 선택된 노드
   * @returns {void}
   */
  public arrowRight(focusNode: TreeNode) {
    const childNodes = focusNode.childNodes;

    if (nodeUtils.isFolder(focusNode)) {
      if (focusNode.isOpen) {
        if (childNodes.length > 0) {
          childNodes[0].focus();
        } else {
          focusNode.focus();
        }
      } else {
        focusNode.open();
      }
    }
  }

  public getSelectIdx(focusNode: TreeNode) {
    return nodeUtils.getNodeIdx(this.tree.config.allNode[focusNode.pid].childNodes, focusNode.id);
  }
}

/**
 *이전 으로 이동할 노드 찾기
 *
 * @param focusNode {TreeNode} 다음 이동할 노트 이전 노드
 * @returns {TreeNode} 이동할 이전 노트 정보
 */
function findPrevNode(focusNode: TreeNode) {
  const childNodes = focusNode.childNodes;
  const childLength = childNodes.length;

  if (!focusNode.isOpen || childLength < 1) {
    return focusNode;
  }

  if (childLength - 1 >= 0) {
    const node = childNodes[childLength - 1];
    if (node.isOpen) {
      if (node.childNodes.length > 0) {
        return findPrevNode(node);
      }
    }

    return node;
  }
}

/**
 *다음으로 이동할 노드 찾기
 *
 * @param focusNode {TreeNode} 다음 이동할 노트 이전 노드
 * @param tree {Tree} tree
 * @param firstFlag {boolean} 첫번째 호출 여부.
 * @returns
 */
function findNextNode(focusNode: TreeNode, tree: Tree, firstFlag: boolean): TreeNode | undefined {
  if (firstFlag && focusNode.isOpen && focusNode.getChildLength() > 0) {
    return focusNode.childNodes[0];
  } else {
    const parentNode = focusNode.getParentNode();

    if (!parentNode) {
      return;
    }
    const childNodes = parentNode.childNodes;

    const focusNodeIdx = nodeUtils.getNodeIdx(childNodes, focusNode.id);
    const maxChildIdx = parentNode.getChildLength() - 1;

    if (maxChildIdx > focusNodeIdx) {
      return childNodes[focusNodeIdx + 1];
    }

    if (maxChildIdx == focusNodeIdx) {
      return findNextNode(parentNode, tree, false);
    }
  }
}
