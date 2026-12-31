import type { TreeNode } from '@t/TreeNode';
import type { NodeEditorOptions, NodeElementInfo, TreeView } from './TreeView';
import type { Tree } from '@/Tree';
import { addAttr, addClass, keyboardEventKey, removeClass } from '@daracl/core';
import { eventOff, eventOn } from '@/util/eventUtils';
import nodeUtils from '@/util/nodeUtils';

/**
 * 화면 공통 기능
 *
 * 두 화면 모두 node 한 줄을 `li[data-dt-id] > .dt-node` 로 그리므로,
 * 그려진 줄 하나를 고치는 일(이름 · 아이콘 · 버튼 갱신, 삭제, focus 표시 지우기, 이름 편집 입력창)은 여기에 둔다.
 * 줄을 어디에 어떻게 놓는지와 상태(선택 · 체크 · 검색 강조)를 어디에 두는지는 화면마다 구현한다.
 *
 * @export
 * @abstract
 * @class BaseView
 */
export abstract class BaseView implements TreeView {
  protected readonly tree: Tree;

  // 스크롤 영역. toolbar 를 쓰면 tree 영역 안의 .dt-body, 아니면 tree 영역 자신이다.
  protected readonly scrollElement: HTMLElement;

  protected readonly rootElement: HTMLElement;

  protected rendered = false;

  constructor(tree: Tree) {
    this.tree = tree;
    this.scrollElement = tree.getScrollElement();
    this.rootElement = tree.getRootElement();
  }

  // ---------------------------------------------------------------- 화면마다 구현

  public abstract render(id: string | number): void;

  public abstract openNode(node: TreeNode, withChildren: boolean): void;

  public abstract closeNode(node: TreeNode, withChildren: boolean): void;

  public abstract selectNode(node: TreeNode, isToggle: boolean): NodeElementInfo | null;

  public abstract getSelectedNodes(): TreeNode[];

  public abstract preserveSelection(node: TreeNode): () => void;

  public abstract focusNode(node: TreeNode): NodeElementInfo | null;

  public abstract syncCheckState(node: TreeNode): void;

  public abstract updateCheckState(node: TreeNode): void;

  public abstract toggleCheck(node: TreeNode): void;

  public abstract setSubtreeCheckState(node: TreeNode, state: number): void;

  public abstract setCheckState(node: TreeNode, state: number): void;

  public abstract setHighlightNodes(nodes: TreeNode[]): void;

  public abstract setHighlightCurrent(node: TreeNode | null): void;

  // ---------------------------------------------------------------- 그리기

  public isRendered(): boolean {
    return this.rendered;
  }

  public batch<T>(fn: () => T): T {
    return fn();
  }

  /**
   * 자식 목록이 바뀐 node 를 다시 그린다. 상위 node 도 대상이면 상위 node 를 그릴 때 함께 그려지므로 건너뛴다.
   */
  public renderChanged(changedNodes: Set<TreeNode>, _updatedNodes: Set<TreeNode>) {
    const allNode = this.tree.config.allNode;

    const hasParentIn = (node: TreeNode) => {
      const visited = new Set<TreeNode>();
      let parentNode = allNode[node.pid];
      while (parentNode && !visited.has(parentNode)) {
        if (changedNodes.has(parentNode)) return true;
        visited.add(parentNode);
        parentNode = allNode[parentNode.pid];
      }
      return false;
    };

    for (const node of changedNodes) {
      if (!hasParentIn(node)) {
        this.render(node.id);
      }
    }
  }

  public dataChanged() {}

  public destroy() {}

  // ---------------------------------------------------------------- node element

  public getNodeElement(node: TreeNode): Element | null {
    return nodeUtils.nodeIdToElement(this.rootElement, node.id);
  }

  public updateNode(node: TreeNode) {
    // 하위 node 의 element 를 바꾸지 않도록 자신의 node element 안에서만 찾는다.
    const spanEle = this.getNodeElement(node)?.querySelector(':scope>.dt-node .dt-node-title > span');

    if (spanEle) {
      spanEle.textContent = node.text;
    }

    // 아이콘 · 접기 표시 변경.
    this.updateNodeContent(node);
  }

  /**
   * 아이콘 · 접기 표시 · 버튼을 node 정보에 맞춘다.
   */
  protected updateNodeContent(node: TreeNode) {
    const parentElement = this.getNodeElement(node)?.querySelector(':scope>.dt-node');

    if (parentElement) {
      // 아이콘 활성화 일경우 아이콘 변경.
      if (this.tree.options.enableIcon) {
        // 이전 아이콘 class(사용자 정의 포함)가 남지 않게 통째로 바꾼다.
        const iconElement = parentElement.querySelector('i.dt-icon');
        if (iconElement) iconElement.className = `dt-icon ${nodeUtils.getIcon(node, this.tree.options.getIcon)}`;
      }

      if (nodeUtils.isFolder(node) && parentElement.querySelector('.dt-expander.dt-visible') == null) {
        // 폴더가 아닐 경우 폴더로 변경.
        addClass(parentElement.querySelector('.dt-expander'), 'dt-visible');
      } else if (!nodeUtils.isFolder(node) && parentElement.querySelector('.dt-expander.dt-visible')) {
        // 폴더일 경우 일반 노드로 변경.
        removeClass(parentElement.querySelector('.dt-expander'), 'dt-visible');
      }

      this.tree.getNodeRenderer().setNodeButtons(parentElement, node);
    }
  }

  public updateNodeId(node: TreeNode, id: string | number) {
    this.getNodeElement(node)?.setAttribute('data-dt-id', String(id));
  }

  public removeNodeElement(node: TreeNode) {
    this.getNodeElement(node)?.remove();
  }

  // ---------------------------------------------------------------- 열기

  /**
   * node 를 열린 상태로 바꾸고, 자식을 아직 불러오지 않았으면 불러온다. (request 플러그인)
   */
  protected setNodeOpen(node: TreeNode) {
    node.isOpen = true;

    if (this.tree.config.isRequest && node.isLoaded !== true) {
      this.tree.config.request.search(node);
    }
  }

  // ---------------------------------------------------------------- focus

  public clearFocus() {
    removeClass(this.rootElement.querySelectorAll('.dt-node.dt-focus'), 'dt-focus');
  }

  // ---------------------------------------------------------------- 이름 편집

  public closeEditors() {
    this.rootElement.querySelectorAll('.dt-node-title.dt-edit').forEach((el: Element) => {
      el.querySelector('.dt-input')?.remove();
      removeClass(el, 'dt-edit');
    });
  }

  public openEditor(node: TreeNode, options: NodeEditorOptions) {
    const attrs = { type: 'text', class: 'dt-input' } as any;

    const inputElement = document.createElement('input');
    addAttr(inputElement, attrs);

    // style 속성 문자열을 만들지 않는다. (width 값으로 다른 선언을 끼워 넣을 수 없다)
    if (options.width) {
      inputElement.style.width = String(options.width);
    }

    const contElement = this.getNodeElement(node)?.querySelector('.dt-node-title');
    if (!contElement) return;

    contElement.appendChild(inputElement);
    addClass(contElement, 'dt-edit');

    inputElement.value = node.text;

    eventOn(inputElement, 'keyup', (e: KeyboardEvent) => {
      const key = keyboardEventKey(e);

      if (key == 'enter') {
        // 이어서 키보드로 조작할 수 있게 focus 를 tree 로 옮긴다. (input 의 blur 에서 편집을 끝낸다)
        this.tree.setFocusIn();
      }
    });

    eventOn(inputElement, 'blur', () => {
      if (options.commit(inputElement.value) === false) {
        setTimeout(() => {
          inputElement.focus();
        }, 1);
        return;
      }

      const spanEle = contElement.querySelector('span');
      if (spanEle) {
        spanEle.textContent = node.text;
      }
      eventOff(inputElement, 'blur keyup');
      removeClass(contElement, 'dt-edit');
      inputElement.remove();

      options.closed();
    });

    setTimeout(() => {
      inputElement.focus();
    }, 1);
  }
}
