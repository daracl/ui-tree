import type { TreeNode } from '@t/TreeNode';
import type { NodeElementInfo } from './TreeView';
import { addClass, hasClass, removeClass } from '@daracl/core';
import { CHECK_STATE } from '@/constants';
import { slide } from '@/util/animateUtils';
import nodeUtils from '@/util/nodeUtils';
import { BaseView } from './BaseView';

/**
 * 기본 화면 (중첩 목록)
 *
 * node 를 `li > ul.dt-children > li` 로 중첩해 그린다. 닫힌 node 의 자식은 처음 열 때 그린다.
 * 선택 · focus · 검색 강조 · 체크 표시는 element 의 class 가 기준이다. (그려진 node 만 상태를 가진다)
 *
 * node 수가 많아도 느려지지 않도록 node 의 element 는 색인(elements)에서 바로 찾고(선택자로 전체를 뒤지지 않는다),
 * node 를 추가 · 이동할 때는 바뀐 자식만 넣고 뺀다. (부모의 하위 전체를 다시 그리지 않는다)
 *
 * @export
 * @class NestedView
 */
export class NestedView extends BaseView {
  // node 의 li element. li 를 만들 때 넣고, 화면에서 빠진 element 는 getNodeElement 에서 걸러 낸다.
  private readonly elements = new WeakMap<TreeNode, HTMLElement>();

  /** 검색 강조 node. 닫혀 있다가 나중에 그려지는 node 에도 표시하려고 기억한다. */
  private highlightNodes = new Set<TreeNode>();

  /** 검색 결과 가운데 현재 결과 */
  private highlightCurrent: TreeNode | null = null;

  // ---------------------------------------------------------------- node element

  public getNodeElement(node: TreeNode): Element | null {
    const element = node ? this.elements.get(node) : undefined;

    return element && this.rootElement.contains(element) ? element : null;
  }

  /**
   * node 의 .dt-node element
   */
  private getNodeContentElement(node: TreeNode | undefined): Element | null {
    return (node && this.getNodeElement(node)?.querySelector(':scope>.dt-node')) ?? null;
  }

  /**
   * element 안에서 class 가 붙은 node 의 id 목록 (다시 그린 뒤 표시를 되돌리는 데 쓴다)
   */
  private getStateIds(element: Element, className: string): string[] {
    return Array.from(element.querySelectorAll(`.dt-node.${className}`))
      .map((el) => nodeUtils.nodeLiElement(el)?.getAttribute('data-dt-id'))
      .filter((id): id is string => id != null);
  }

  private addStateClass(ids: Iterable<string | number>, className: string) {
    const allNode = this.tree.config.allNode;
    for (const id of ids) {
      addClass(this.getNodeContentElement(allNode[id]), className);
    }
  }

  // ---------------------------------------------------------------- 그리기

  public render(id: string | number) {
    const { config, options } = this.tree;
    const renderer = this.tree.getNodeRenderer();
    let renderNode: TreeNode;

    if (id === config.rootNode.id && !this.rendered) {
      this.rendered = true;
      renderNode = config.rootNode;

      const liElement = renderer.createNodeElement(renderNode, options.enableRootNode ? '' : 'display:none', true, true);
      this.elements.set(renderNode, liElement);

      const ulElement = this.createChildNodeElement();
      ulElement.appendChild(this.getNodeRender(renderNode));

      liElement.appendChild(ulElement);

      // init tree element
      this.rootElement.appendChild(liElement);
    } else {
      // root node 의 id 는 빈 값('')일 수 있으므로 id 가 비었는지가 아니라 node 가 있는지로 판단한다.
      renderNode = config.allNode[id];

      if (!renderNode) return;

      const renderNodeElement = this.getNodeElement(renderNode) as HTMLElement;

      if (!renderNodeElement) return;

      // 선택 · focus 표시는 element 에만 있으므로 다시 그린 뒤 되돌린다.
      const selectedIds = this.getStateIds(renderNodeElement, 'dt-selected');
      const focusIds = this.getStateIds(renderNodeElement, 'dt-focus');

      const childNodeElemnt = renderNodeElement.querySelector(':scope>.dt-children');

      const nodeElement = this.getNodeRender(renderNode);
      // dt-children없을때 생성하고 추가
      if (!childNodeElemnt) {
        const ulElement = this.createChildNodeElement();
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

      this.updateNodeContent(renderNode);

      this.addStateClass(selectedIds, 'dt-selected');
      this.addStateClass(focusIds, 'dt-focus');
    }

    if (config.isCheckbox) {
      this.syncCheckState(renderNode);
    }
  }

  private createChildNodeElement(): HTMLElement {
    const ulElement = document.createElement('ul');
    ulElement.className = 'dt-children';
    return ulElement;
  }

  /**
   * node 의 자식들을 재귀로 돌며 중첩 목록을 만든다. 닫힌 node 의 자식은 만들지 않는다.
   *
   * @param {TreeNode} node - 렌더링할 노드
   * @returns {DocumentFragment} 생성된 노드 조각
   */
  private getNodeRender(node: TreeNode): DocumentFragment {
    const nodeFragmentElement = document.createDocumentFragment();

    const childNodes = node?.childNodes ?? this.tree.config.rootNode.childNodes;

    const childLength = childNodes.length;

    node.renderChildLength = childLength;

    if (childLength < 1) return nodeFragmentElement;

    const stylePaddingLeft = childLength > 0 ? nodeUtils.textContentPadding(childNodes[0].depth, this.tree) : 0;

    for (let i = 0; i < childLength; i++) {
      nodeFragmentElement.appendChild(this.createNodeTree(childNodes[i], stylePaddingLeft));
    }

    return nodeFragmentElement;
  }

  /**
   * node 의 li 를 만든다. 열려 있으면 하위 node 까지 만든다.
   */
  private createNodeTree(node: TreeNode, paddingLeft: number): HTMLElement {
    const liElement = this.tree.getNodeRenderer().createNodeElement(node, `padding-left:${paddingLeft}px`, node.isOpen);
    this.elements.set(node, liElement);

    if (this.highlightNodes.has(node)) {
      addClass(liElement.firstElementChild, node === this.highlightCurrent ? 'dt-highlight dt-highlight-current' : 'dt-highlight');
    }

    if (node.isOpen && node.getChildLength() > 0) {
      const ulElement = this.createChildNodeElement();
      ulElement.appendChild(this.getNodeRender(node));
      liElement.appendChild(ulElement);
    } else {
      // 자식을 그리지 않았으므로 열 때 다시 그리게 한다.
      node.renderChildLength = 0;
    }

    return liElement;
  }

  /**
   * 자식 목록이 바뀐 node 를 다시 그린다. 상위 node 부터 차례로 처리한다.
   */
  public renderChanged(changedNodes: Set<TreeNode>, updatedNodes: Set<TreeNode>) {
    const nodes = [...changedNodes].sort((a, b) => a.depth - b.depth);

    for (const node of nodes) {
      this.renderChildren(node, updatedNodes);
    }
  }

  /**
   * node 의 자식 목록을 화면에 맞춘다. 그대로인 자식의 element 는 다시 만들지 않고, 새로 들어온 자식만 만들고 빠진 자식만 지운다.
   * (자식이 많은 node 에 하나를 추가해도 하위 전체를 다시 그리지 않는다)
   *
   * @param node 자식 목록이 바뀐 node
   * @param updatedNodes 표시 내용이 바뀌어 다시 만들어야 하는 자식
   */
  private renderChildren(node: TreeNode, updatedNodes: Set<TreeNode>) {
    const nodeElement = this.getNodeElement(node) as HTMLElement | null;
    if (!nodeElement) return;

    let ulElement = nodeElement.querySelector(':scope>.dt-children') as HTMLElement | null;

    // 닫혀 있고 자식을 그린 적이 없으면 열 때 그린다.
    if (!ulElement && !node.isOpen) {
      node.renderChildLength = 0;
      this.updateNodeContent(node);
      return;
    }

    if (!ulElement) {
      ulElement = this.createChildNodeElement();
      nodeElement.appendChild(ulElement);
    }

    const childNodes = node.childNodes;

    // 그대로 쓸 수 있는 자식 element
    const keepElements = new Map<TreeNode, Element>();
    for (const childNode of childNodes) {
      const element = updatedNodes.has(childNode) ? null : this.getNodeElement(childNode);
      if (element && element.parentElement === ulElement) {
        keepElements.set(childNode, element);
      }
    }

    // 지워지는 element 안의 선택 · focus 표시는 다시 만든 element 에 되돌린다.
    const keepSet = new Set(keepElements.values());
    const selectedIds: string[] = [];
    const focusIds: string[] = [];
    for (const element of Array.from(ulElement.children)) {
      if (!keepSet.has(element)) {
        selectedIds.push(...this.getStateIds(element, 'dt-selected'));
        focusIds.push(...this.getStateIds(element, 'dt-focus'));
      }
    }

    const paddingLeft = childNodes.length > 0 ? nodeUtils.textContentPadding(childNodes[0].depth, this.tree) : 0;
    const createdNodes: TreeNode[] = [];

    // 자식 순서대로 맞춘다. 제자리에 있는 element 는 건드리지 않는다.
    let cursor = ulElement.firstElementChild;
    for (const childNode of childNodes) {
      let element = keepElements.get(childNode);
      if (!element) {
        element = this.createNodeTree(childNode, paddingLeft);
        createdNodes.push(childNode);
      }

      if (element === cursor) {
        cursor = cursor.nextElementSibling;
      } else {
        ulElement.insertBefore(element, cursor);
      }
    }

    // 남은 것은 자식 목록에서 빠진 element 다.
    while (cursor) {
      const next = cursor.nextElementSibling;
      cursor.remove();
      cursor = next;
    }

    node.renderChildLength = childNodes.length;
    this.updateNodeContent(node);

    this.addStateClass(selectedIds, 'dt-selected');
    this.addStateClass(focusIds, 'dt-focus');

    if (this.tree.config.isCheckbox) {
      if (node.checkState === CHECK_STATE.CHECKED) {
        // 체크된 node 아래에 들어온 자식은 체크된다.
        this.syncCheckState(node);
      } else {
        for (const childNode of createdNodes) {
          this.syncCheckState(childNode);
        }
      }
    }
  }

  // ---------------------------------------------------------------- 열기 · 닫기

  public openNode(node: TreeNode, withChildren: boolean) {
    const nodeElement = this.getNodeElement(node) as HTMLElement | null;

    // 화면에서 닫혀 있던(또는 닫히는 중인) node 를 하나만 열 때 펼치는 애니메이션을 한다.
    const isSlide = nodeElement != null && !withChildren
      && (!hasClass(nodeElement, 'dt-open') || hasClass(nodeElement, 'dt-closing'));

    if (nodeElement) {
      removeClass(nodeElement, 'dt-closing');
      addClass(nodeElement, 'dt-open');
    }

    if (withChildren) {
      this.openSubtree(node);
    } else {
      this.setNodeOpen(node);

      const childLength = node.getChildLength();
      if (childLength > 0 && childLength != node.renderChildLength) {
        this.render(node.id);
      }
    }
    const containerElement = this.scrollElement;
    if (nodeElement && containerElement) {
      // 펼쳐진 뒤의 높이로 스크롤 위치를 계산해야 하므로 애니메이션이 끝난 뒤에 맞춘다.
      const childElement = isSlide ? (nodeElement.querySelector(':scope>.dt-children') as HTMLElement | null) : null;
      const afterOpen = (fn: () => void) => (childElement ? slide(childElement, true, fn) : requestAnimationFrame(fn));

      // Defer measurements to rAF to avoid layout thrash when many nodes open/close rapidly
      afterOpen(() => {
        // 기다리는 동안 닫혔거나 다시 그려져 element 가 바뀌었으면 스크롤하지 않는다.
        if (!node.isOpen || !nodeElement.isConnected) return;

        const setScrollTop = (top: number) => {
          if (childElement && typeof containerElement.scrollTo === 'function') {
            containerElement.scrollTo({ top, behavior: 'smooth' });
          } else {
            containerElement.scrollTop = top;
          }
        };

        // getBoundingClientRect 기반으로 container 상대 위치 계산
        const nodeRect = (nodeElement as HTMLElement).getBoundingClientRect();
        const containerRect = containerElement.getBoundingClientRect();
        const containerHeight = containerElement.clientHeight;
        const nodeTop = nodeRect.top - containerRect.top + containerElement.scrollTop;
        const nodeHeight = (nodeElement as HTMLElement).clientHeight;
        const nodeBottom = nodeTop + nodeHeight;
        // root node 는 위쪽 여백까지 보이도록 맨 위로 맞춘다.
        const scrollTop = node.id === this.tree.config.rootNode.id ? 0 : nodeTop;
        const visibleTop = containerElement.scrollTop;
        const visibleBottom = visibleTop + containerHeight;

        // node 가 이미 화면에 보이면 스크롤하지 않는다. (펼쳐도 보고 있던 위치가 그대로 있게 한다)
        const rowHeight = nodeElement.querySelector<HTMLElement>(':scope>.dt-node')?.offsetHeight ?? 0;
        if (nodeTop >= visibleTop && nodeTop + rowHeight <= visibleBottom) return;

        const maxScrollTop = Math.max(0, containerElement.scrollHeight - containerHeight);

        const clamp = (v: number) => Math.max(0, Math.min(v, maxScrollTop));

        // 1) 노드가 컨테이너의 위(보이지 않는 영역)에 있으면 컨테이너 최상단에 딱 맞춤 (클램프 적용)
        if (nodeTop < visibleTop) {
          setScrollTop(clamp(scrollTop));
          return;
        }

        // 2) 자식 영역이 컨테이너보다 크면 노드를 최상단에 맞춤 (클램프 적용)
        if (nodeHeight >= containerHeight) {
          setScrollTop(clamp(scrollTop));
          return;
        }

        // 자식 전체가 보이도록 필요한 경우 더 올림 (클램프 적용)
        if (nodeBottom > visibleBottom) {
          const requiredTop = nodeBottom - visibleBottom;
          setScrollTop(requiredTop + visibleTop);
        }
      });
    }
  }

  /**
   * node 와 하위 node 를 모두 연다. 데이터를 먼저 모두 바꾼 뒤 한 번만 그린다. (node 마다 따로 그리지 않는다)
   */
  private openSubtree(node: TreeNode) {
    const stack: TreeNode[] = [node];
    while (stack.length > 0) {
      const target = stack.pop()!;
      this.setNodeOpen(target);
      for (const childNode of target.childNodes) stack.push(childNode);
    }

    // 위에서부터 내려가며 화면을 맞춘다. 자식이 이미 그려져 있는 node 는 열림 표시만 바꾸고(닫았다가 다시 여는 경우),
    // 자식을 그린 적이 없는 node 만 그 아래를 한 번에 그린다.
    stack.push(node);
    while (stack.length > 0) {
      const target = stack.pop()!;
      const targetElement = this.getNodeElement(target);
      if (!targetElement) continue;

      removeClass(targetElement, 'dt-closing');
      addClass(targetElement, 'dt-open');

      const childLength = target.getChildLength();
      if (childLength < 1) continue;

      if (childLength !== target.renderChildLength) {
        this.render(target.id);
        continue;
      }

      for (const childNode of target.childNodes) stack.push(childNode);
    }
  }

  /**
   * node 와 하위 node 를 모두 닫는다. 열림 표시는 한 번에 지운다.
   */
  private closeSubtree(node: TreeNode) {
    const rootDepth = this.tree.config.rootDepth;

    const stack: TreeNode[] = [node];
    while (stack.length > 0) {
      const target = stack.pop()!;
      if (rootDepth <= target.depth) target.isOpen = false;
      for (const childNode of target.childNodes) stack.push(childNode);
    }

    const nodeElement = this.getNodeElement(node);
    if (nodeElement) {
      if (rootDepth <= node.depth) removeClass(nodeElement, 'dt-open');
      removeClass(nodeElement.querySelectorAll('li.dt-open'), 'dt-open');
    }
  }

  public closeNode(node: TreeNode, withChildren: boolean) {
    if (withChildren) {
      this.closeSubtree(node);
      return;
    }

    if (this.tree.config.rootDepth <= node.depth) {
      node.isOpen = false;

      const nodeElement = this.getNodeElement(node) as HTMLElement | null;
      const childElement = nodeElement?.querySelector(':scope>.dt-children') as HTMLElement | null | undefined;

      // 화면에서 열려 있던 node 를 하나만 닫을 때 접는 애니메이션을 한다.
      // 접는 동안에는 dt-closing 으로 자식 영역을 표시해 두고, 끝나면 지운다.
      if (nodeElement && childElement && !withChildren && hasClass(nodeElement, 'dt-open')) {
        addClass(nodeElement, 'dt-closing');
        slide(childElement, false, () => removeClass(nodeElement, 'dt-closing'));
      }

      removeClass(nodeElement, 'dt-open');
    }
  }

  // ---------------------------------------------------------------- 선택 · focus

  public selectNode(node: TreeNode, isToggle: boolean): NodeElementInfo | null {
    const nodeElement = this.getNodeElement(node);

    if (isToggle) {
      const nodeTitleElement = nodeElement?.querySelector('.dt-node') ?? null;

      if (nodeTitleElement && hasClass(nodeTitleElement, 'dt-selected')) {
        removeClass(nodeTitleElement, 'dt-selected');
        return null;
      }
    } else {
      removeClass(this.rootElement.querySelectorAll('.dt-node.dt-selected'), 'dt-selected');
    }

    if (!nodeElement) return null;

    this.tree.config.selectedNode = node;
    addClass(nodeElement.querySelector('.dt-node'), 'dt-selected');

    this.scrollToElement(nodeElement);

    return { element: nodeElement };
  }

  public getSelectedNodes(): TreeNode[] {
    const selectNodeList = this.rootElement.querySelectorAll('.dt-selected');
    if (selectNodeList) {
      const result: TreeNode[] = [];
      for (const node of selectNodeList) {
        result.push(nodeUtils.elementToTreeNode(node, this.tree));
      }
      return result;
    }

    return [];
  }

  public preserveSelection(node: TreeNode): () => void {
    // 선택 표시는 element 에만 있으므로 다시 그리기 전에 기억한다.
    const nodeElement = this.getNodeElement(node);
    const selectedIds = nodeElement ? this.getStateIds(nodeElement, 'dt-selected') : [];

    return () => this.addStateClass(selectedIds, 'dt-selected');
  }

  public focusNode(node: TreeNode): NodeElementInfo | null {
    this.clearFocus();

    const nodeElement = this.getNodeElement(node);

    if (!nodeElement) return null;

    this.tree.config.focusNode = node;
    addClass(nodeElement.querySelector('.dt-node'), 'dt-focus');

    this.scrollToElement(nodeElement);

    return { element: nodeElement };
  }

  /**
   * node element 가 보이도록 스크롤한다.
   */
  private scrollToElement(nodeElement: Element) {
    const mainElement = this.scrollElement;

    // Defer measurements to rAF to avoid forcing layout synchronously
    requestAnimationFrame(() => {
      const containerRect = mainElement.getBoundingClientRect();
      const nodeRect = (nodeElement as HTMLElement).getBoundingClientRect();
      const offsetTop = nodeRect.top - containerRect.top + mainElement.scrollTop;
      const containerHeight = mainElement.clientHeight;
      const nodeTitle = nodeElement.querySelector('.dt-node') as HTMLElement | null;
      const eleHeight = nodeTitle ? nodeTitle.clientHeight : (nodeElement as HTMLElement).clientHeight;

      const visibleTop = mainElement.scrollTop;
      const visibleBottom = visibleTop + containerHeight;

      if (offsetTop + eleHeight > visibleBottom) {
        mainElement.scrollTop = offsetTop + eleHeight - containerHeight;
      } else if (visibleTop > offsetTop) {
        mainElement.scrollTop = offsetTop;
      }
    });
  }

  // ---------------------------------------------------------------- 체크

  public syncCheckState(node: TreeNode) {
    if (node.checkState == CHECK_STATE.CHECKED) {
      this.parentNodeCheck(node);
      this.setSubtreeCheckState(node, CHECK_STATE.CHECKED);
    } else if (node.getChildLength() > 0) {
      for (const childNode of node.childNodes) {
        this.syncCheckState(childNode);
      }
    }
  }

  /**
   * parent node check box 처리
   * @param node treenode
   */
  private parentNodeCheck(node: TreeNode) {
    const parentNode = this.tree.config.allNode[node.pid];

    if (parentNode) {
      let indeterminateCount = 0;
      let unCheckCount = 0;
      for (const childNode of parentNode.childNodes) {
        if (childNode.checkState == CHECK_STATE.UNCHECKED) {
          ++unCheckCount;
        } else if (childNode.checkState == CHECK_STATE.INDETERMINATE) {
          ++indeterminateCount;
        }
      }

      if (indeterminateCount + unCheckCount > 0) {
        if (unCheckCount == parentNode.childNodes.length) {
          this.setCheckState(parentNode, CHECK_STATE.UNCHECKED);
        } else {
          this.setCheckState(parentNode, CHECK_STATE.INDETERMINATE);
        }
      } else {
        this.setCheckState(parentNode, CHECK_STATE.CHECKED);
      }

      this.parentNodeCheck(parentNode);
    }
  }

  public updateCheckState(node: TreeNode) {
    if (node.childNodes.length > 0) {
      this.parentNodeCheck(node.childNodes[0]);
      return;
    }

    // 자식이 없으면 일부 선택 상태로 남을 수 없다.
    if (node.checkState === CHECK_STATE.INDETERMINATE) {
      this.setCheckState(node, CHECK_STATE.UNCHECKED);
    }
    this.parentNodeCheck(node);
  }

  public toggleCheck(node: TreeNode) {
    if (node.checkState == CHECK_STATE.CHECKED) {
      this.setSubtreeCheckState(node, CHECK_STATE.UNCHECKED);
    } else {
      this.setSubtreeCheckState(node, CHECK_STATE.CHECKED);
    }

    this.parentNodeCheck(node);
  }

  public setSubtreeCheckState(node: TreeNode, state: number) {
    this.setCheckState(node, state);

    if (node.childNodes.length > 0) {
      for (const childNode of node.childNodes) {
        this.setSubtreeCheckState(childNode, state);
      }
    }
  }

  /**
   * 체크 표시를 바꾼다. 그려진 node 만 상태를 바꾼다.
   */
  public setCheckState(node: TreeNode, state: number) {
    const ele = this.getNodeElement(node)?.querySelector(':scope>.dt-node .dt-checkbox');

    if (ele) {
      node.checkState = state;
      removeClass(ele, 'dt-indeterminate');
      switch (state) {
        case CHECK_STATE.CHECKED:
          addClass(ele, 'dt-checked');
          break;
        case CHECK_STATE.UNCHECKED:
          removeClass(ele, 'dt-checked');
          break;
        case CHECK_STATE.INDETERMINATE:
          addClass(ele, 'dt-indeterminate');
          break;
        default:
      }
    }
  }

  // ---------------------------------------------------------------- 검색

  public setHighlightNodes(nodes: TreeNode[]) {
    removeClass(this.rootElement.querySelectorAll('.dt-node.dt-highlight'), 'dt-highlight dt-highlight-current');

    this.highlightNodes = new Set(nodes);
    this.highlightCurrent = null;

    for (const node of nodes) {
      addClass(this.getNodeContentElement(node), 'dt-highlight');
    }
  }

  public setHighlightCurrent(node: TreeNode | null) {
    removeClass(this.rootElement.querySelectorAll('.dt-node.dt-highlight-current'), 'dt-highlight-current');

    this.highlightCurrent = node;
    if (node) {
      addClass(this.getNodeContentElement(node), 'dt-highlight-current');
    }
  }
}
