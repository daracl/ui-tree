import type { KeydownOptions } from '@t/Options';
import type { TreeNode } from '@t/TreeNode';
import type { Tree } from '../Tree';
import { isFunction, keyboardEventKey } from '@daracl/core';
import { isInputField } from '@/util/domUtils';
import { eventOff, eventOn } from '@/util/eventUtils';

import nodeUtils from '@/util/nodeUtils';
import { objectMerge } from '@/util/utils';

// keydown default option
const KEYDOWN_DEFAULT_OPTIONS = {};

type PageKeyCode = 'Home' | 'End' | 'PageUp' | 'PageDown';

// 처음 · 끝 · 한 화면 단위 이동 키
const PAGE_KEY_CODES: Record<string, PageKeyCode> = {
  home: 'Home',
  end: 'End',
  pageup: 'PageUp',
  pagedown: 'PageDown',
};

// 화면 높이를 알 수 없을 때 PageUp · PageDown 으로 이동하는 node 수
const DEFAULT_PAGE_SIZE = 10;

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
    // 스크롤 영역에서 받는다. (toolbar 의 검색어 칸에서 누른 키는 처리하지 않는다)
    eventOff(this.tree.getContainerElement(), 'keydown');
    eventOff(this.tree.getScrollElement(), 'keydown');
    eventOn(this.tree.getScrollElement(), 'keydown', (e: any) => {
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
          // 지우기 전에 물어본다. false 를 돌려주면 지우지 않는다.
          const removeHandler = this.tree.options.plugins?.keydown?.remove;
          if (isFunction(removeHandler) && removeHandler({ item: focusNode, evt: e }) === false) {
            return;
          }

          focusNode.remove();
        }
        return;
      }

      if (key == 'enter') {
        focusNode.select();
        return;
      }

      // 브라우저가 스크롤만 하지 않게 기본 동작을 막고 focus 를 옮긴다.
      if (key in PAGE_KEY_CODES) {
        this.pageMove(focusNode, PAGE_KEY_CODES[key], e);
        return false;
      }

      if (key.startsWith('arrow')) {
        if (key == 'arrowdown') {
          this.arrowDown(focusNode, e);
        } else if (key == 'arrowup') {
          this.arrowUp(focusNode, e);
        } else if (key == 'arrowleft') {
          this.arrowLeft(focusNode, e);
        } else if (key == 'arrowright') {
          this.arrowRight(focusNode, e);
        }

        return false;
      }
    });
  }

  /**
   * 키보드로 focus 를 옮긴다. keyNavHandler 가 false 를 돌려주면 옮기지 않는다.
   *
   * @param moveNode {TreeNode} 이동할 노드
   * @param code {string} 키 코드 (ArrowDown · Home 등)
   * @param evt {KeyboardEvent} keydown event
   * @returns {void}
   */
  private moveFocus(moveNode: TreeNode | undefined, code: string, evt?: KeyboardEvent) {
    if (!moveNode) return;

    const keyNavHandler = (this.tree.options.plugins?.keydown as KeydownOptions | undefined)?.keyNavHandler;

    if (typeof keyNavHandler === 'function' && keyNavHandler({ code, item: moveNode, evt }) === false) {
      return;
    }

    moveNode.focus();
  }

  /**
   * Home · End -> 처음 · 마지막 노드, PageUp · PageDown -> 한 화면 위 · 아래 노드로 이동
   *
   * @param focusNode {TreeNode} 선택된 노드
   * @param code {PageKeyCode} 키 코드
   * @param evt {KeyboardEvent} keydown event
   * @returns {void}
   */
  public pageMove(focusNode: TreeNode, code: PageKeyCode, evt?: KeyboardEvent) {
    const nodes = this.getVisibleNodes();
    const lastIdx = nodes.length - 1;
    if (lastIdx < 0) return;

    // focus node 가 닫힌 node 안에 있으면(-1) 처음부터 센다.
    const idx = Math.max(nodes.indexOf(focusNode), 0);

    let moveIdx: number;
    if (code === 'Home') {
      moveIdx = 0;
    } else if (code === 'End') {
      moveIdx = lastIdx;
    } else if (code === 'PageUp') {
      moveIdx = Math.max(idx - this.getPageSize(focusNode), 0);
    } else {
      moveIdx = Math.min(idx + this.getPageSize(focusNode), lastIdx);
    }

    if (nodes[moveIdx] !== focusNode) {
      this.moveFocus(nodes[moveIdx], code, evt);
    }
  }

  /**
   * 화면에 펼쳐져 있는 노드 목록 (위에서 아래 순서)
   */
  private getVisibleNodes(): TreeNode[] {
    const nodes: TreeNode[] = [];
    const addNode = (node: TreeNode) => {
      nodes.push(node);
      if (node.isOpen) {
        node.childNodes.forEach(addNode);
      }
    };

    const rootNode = this.tree.config.rootNode;
    if (this.tree.config.rootDepth === 0) {
      addNode(rootNode);
    } else {
      rootNode.childNodes.forEach(addNode);
    }

    return nodes;
  }

  /**
   * 한 화면에 보이는 노드 수. 이동한 뒤에도 앞 화면의 한 줄이 남게 하나를 뺀다.
   */
  private getPageSize(focusNode: TreeNode): number {
    const nodeElement = nodeUtils.nodeIdToNodeElement(this.tree.getRootElement(), focusNode.id) as HTMLElement | null;
    const rowHeight = nodeElement?.offsetHeight ?? 0;
    const viewHeight = this.tree.getScrollElement().clientHeight;

    if (rowHeight < 1 || viewHeight < 1) return DEFAULT_PAGE_SIZE;

    return Math.max(Math.floor(viewHeight / rowHeight) - 1, 1);
  }

  /**
   * 방향키 아래 -> 오픈된 노드중에 하위 노드 선택
   *
   * @param focusNode {TreeNode} 선택된 노드
   * @param evt {KeyboardEvent} keydown event
   * @returns {void}
   */
  public arrowDown(focusNode: TreeNode, evt?: KeyboardEvent) {
    this.moveFocus(findNextNode(focusNode, this.tree, true), 'ArrowDown', evt);
  }

  /**
   * 방향키 위로 -> 오픈된 노드중에 상위 노드 선택
   *
   * @param focusNode {TreeNode} 선택된 노드
   * @param evt {KeyboardEvent} keydown event
   * @returns {void}
   */
  public arrowUp(focusNode: TreeNode, evt?: KeyboardEvent) {
    if (this.tree.config.rootDepth == 0 && this.tree.config.rootDepth == focusNode.depth) {
      return;
    }

    const parentNode = this.tree.config.allNode[focusNode.pid];

    const childNodes = parentNode.childNodes;
    const nodeIdx = nodeUtils.getNodeIdx(childNodes, focusNode.id);
    if (nodeIdx != 0) {
      this.moveFocus(findPrevNode(childNodes[nodeIdx - 1]), 'ArrowUp', evt);
    } else {
      if (0 == nodeIdx && this.tree.config.rootDepth == focusNode.depth) {
        return;
      }
      this.moveFocus(parentNode, 'ArrowUp', evt);
    }
  }

  /**
   * 방향키 왼쪽 -> 오픈된 노드를 닫기 처리 한다.
   *
   * @param focusNode {TreeNode} 선택된 노드
   * @param evt {KeyboardEvent} keydown event
   * @returns {void}
   */
  public arrowLeft(focusNode: TreeNode, evt?: KeyboardEvent) {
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

    this.moveFocus(parentNode, 'ArrowLeft', evt);
  }

  /**
   * 방향키 오른쪽 -> 오픈된 노드를 열기 처리 한다.
   *
   * @param focusNode {TreeNode} 선택된 노드
   * @param evt {KeyboardEvent} keydown event
   * @returns {void}
   */
  public arrowRight(focusNode: TreeNode, evt?: KeyboardEvent) {
    const childNodes = focusNode.childNodes;

    if (nodeUtils.isFolder(focusNode)) {
      if (focusNode.isOpen) {
        if (childNodes.length > 0) {
          this.moveFocus(childNodes[0], 'ArrowRight', evt);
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
