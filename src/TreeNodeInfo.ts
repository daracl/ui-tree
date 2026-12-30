import type { EditOptions } from '@t/Options';
import type { TreeNode } from '@t/TreeNode';

import type { Tree } from './Tree';
import { addAttr, addClass, hasClass, isBlank, keyboardEventKey, removeClass } from '@daracl/core';
import { MOVE_POSITION } from './constants';
import { slide } from './util/animateUtils';
import { eventOff, eventOn } from './util/eventUtils';
import nodeUtils from './util/nodeUtils';

/**
 *TreeNodeInfo
 *
 * @export
 * @class TreeNodeInfo
 * @typedef {TreeNodeInfo}
 * @implements {TreeNode}
 */
export class TreeNodeInfo implements TreeNode {
  public orgin;

  public id;
  public pid;
  public text;
  public url;
  public checkState;

  public target;
  public icon;
  public depth;
  public childNodes = [] as TreeNode[];
  public _cud;

  public renderChildLength;

  public stateFolder: boolean = false;

  public isEdit: boolean = false;
  public isOpen: boolean = false;

  public isLoaded: boolean = false;

  private readonly tree;

  constructor(item: any, parentId: any, tree: Tree) {
    this.tree = tree;

    const cfg = tree.config;
    const opts = tree.options;
    const itemKey = opts.itemKey;

    this.id = item[itemKey.id];
    this.pid = parentId;
    this.text = item[itemKey.text];
    this.url = item.url;
    this.checkState = item.state?.checked === true ? 1 : 2;
    this.target = item.target;
    this._cud = item['_cud'] ?? '';
    this.icon = item[itemKey.icon];
    this.depth = cfg.allNode[this.pid] ? cfg.allNode[this.pid].depth + 1 : 0;
    this.orgin = item;
    this.renderChildLength = 0;

    this.stateFolder = item.state?.folder === true;

    this.isOpen = cfg.isRequest
      ? false
      : item.state?.opened === true || opts.openDepth == -1 || opts.openDepth >= this.depth;

    // 선택 node 는 원본 item 이 아니라 node 로 둔다. (remove · setEdit 등을 호출한다)
    cfg.selectedNode = item.state?.selected === true ? this : cfg.selectedNode;
  }

  /**
   * 자식 노드 추가.
   *
   * @param item tree node
   */
  public addChild(item: TreeNode) {
    // findIndex 가 -1 일 때 splice 하면 마지막 자식이 바뀌므로 있는 경우에만 교체한다.
    const idx = this.childNodes.findIndex((element: any) => element.id == item.id);
    if (idx >= 0) {
      this.childNodes.splice(idx, 1, item);
    } else if (this.id === item.pid) {
      this.childNodes.push(item);
    }
  }

  /**
   * 노드 열기
   *
   * @param childOpenFlag 자식 노드 열기 여부
   */
  public open(childOpenFlag?: boolean) {
    const nodeElement = nodeUtils.nodeIdToElement(this.tree.getRootElement(), this.id) as HTMLElement | null;

    // 화면에서 닫혀 있던(또는 닫히는 중인) node 를 하나만 열 때 펼치는 애니메이션을 한다.
    const isSlide = nodeElement != null && childOpenFlag !== true
      && (!hasClass(nodeElement, 'dt-open') || hasClass(nodeElement, 'dt-closing'));

    if (nodeElement) {
      removeClass(nodeElement, 'dt-closing');
      addClass(nodeElement, 'dt-open');
    }

    this.isOpen = true;

    if (this.tree.config.isRequest && this.isLoaded !== true) {
      this.tree.config.request.search(this);
    }

    const childLength = this.getChildLength();
    if (childLength > 0 && childLength != this.renderChildLength) {
      this.tree.render(this.id);
    }

    if (childOpenFlag === true) {
      for (const node of this.childNodes) {
        node.open(childOpenFlag);
      }
    }
    const containerElement = this.tree.getContainerElement();
    if (nodeElement && containerElement) {
      // 펼쳐진 뒤의 높이로 스크롤 위치를 계산해야 하므로 애니메이션이 끝난 뒤에 맞춘다.
      const childElement = isSlide ? (nodeElement.querySelector(':scope>.dt-children') as HTMLElement | null) : null;
      const afterOpen = (fn: () => void) => (childElement ? slide(childElement, true, fn) : requestAnimationFrame(fn));

      // Defer measurements to rAF to avoid layout thrash when many nodes open/close rapidly
      afterOpen(() => {
        // 기다리는 동안 닫혔거나 다시 그려져 element 가 바뀌었으면 스크롤하지 않는다.
        if (!this.isOpen || !nodeElement.isConnected) return;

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
        const scrollTop = this.id === this.tree.config.rootNode.id ? 0 : nodeTop;
        const visibleTop = containerElement.scrollTop;
        const visibleBottom = visibleTop + containerHeight;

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
   * 노드 닫기
   *
   * @param childCloseFlag 자식 닫을지 여부
   */
  public close(childCloseFlag?: boolean) {
    if (this.tree.config.rootDepth <= this.depth) {
      this.isOpen = false;

      const nodeElement = nodeUtils.nodeIdToElement(this.tree.getRootElement(), this.id) as HTMLElement | null;
      const childElement = nodeElement?.querySelector(':scope>.dt-children') as HTMLElement | null | undefined;

      // 화면에서 열려 있던 node 를 하나만 닫을 때 접는 애니메이션을 한다.
      // 접는 동안에는 dt-closing 으로 자식 영역을 표시해 두고, 끝나면 지운다.
      if (nodeElement && childElement && childCloseFlag !== true && hasClass(nodeElement, 'dt-open')) {
        addClass(nodeElement, 'dt-closing');
        slide(childElement, false, () => removeClass(nodeElement, 'dt-closing'));
      }

      removeClass(nodeElement, 'dt-open');
    }

    if (childCloseFlag === true) {
      for (const node of this.childNodes) {
        node.close(childCloseFlag);
      }
    }
  }

  /**
   * node 삭제.
   *
   * @returns 삭제된 node
   */
  public remove(childRemoveFlag?: boolean) {
    const cfg = this.tree.config;

    // 이미 삭제된 node 는 다시 삭제하지 않는다.
    if (cfg.allNode[this.id] !== this) {
      return;
    }

    if (childRemoveFlag === true) {
      for (let i = this.getChildLength() - 1; i >= 0; i--) {
        this.childNodes[i].remove(childRemoveFlag);
      }
    }

    if (this.tree.config.request.remove(this) === false) {
      return;
    }

    this.removeElement();

    delete cfg.allNode[this.id];
    this.removeChildNodeInfo();

    // 삭제된 node 가 선택 · focus node 로 남지 않게 한다.
    if (cfg.selectedNode && cfg.allNode[cfg.selectedNode.id] !== cfg.selectedNode) {
      cfg.selectedNode = null;
    }
    if (cfg.focusNode && cfg.allNode[cfg.focusNode.id] !== cfg.focusNode) {
      cfg.focusNode = null;
    }

    return {
      id: this.id,
      pid: this.pid,
      text: this.text,
      depth: this.depth,
    };
  }

  /**
   * 하위 node 정보를 전체 node 목록에서 지운다. (element 는 부모 element 와 함께 지워진다)
   */
  private removeChildNodeInfo() {
    const allNode = this.tree.config.allNode;
    for (const childNode of this.childNodes as TreeNodeInfo[]) {
      if (allNode[childNode.id] === childNode) {
        delete allNode[childNode.id];
      }
      childNode.removeChildNodeInfo();
    }
  }

  private removeElement() {
    nodeUtils.nodeIdToElement(this.tree.getRootElement(), this.id)?.remove();

    const parentNode = this.tree.config.allNode[this.pid];

    if (parentNode) {
      // findIndex 가 -1 일 때 splice 하면 마지막 형제가 지워지므로 있는 경우에만 뺀다.
      const idx = parentNode.childNodes.findIndex((element: any) => element.id == this.id);
      if (idx >= 0) {
        parentNode.childNodes.splice(idx, 1);

        // 자식이 빠진 부모의 아이콘 · 접기 표시 · 체크 상태를 다시 맞춘다.
        this.tree.changeNodeInfo(parentNode);
        this.tree.config.checkbox.updateCheckState(parentNode);
      }
    }
  }

  /**
   * 노드 이동
   *
   * @param position {String} move position
   * @param moveNodeId move node id
   * @returns {boolean} 이동 여부. 자신 · 하위 node 로 이동하거나 root node 의 앞 · 뒤로 이동하면 false
   */
  public move(position: string, moveNodeId: any): boolean {
    const allNode = this.tree.config.allNode;

    // node 를 떼어 내기 전에 이동할 수 있는지 먼저 확인한다. (떼어 낸 뒤 실패하면 node 가 사라진다)
    if (position !== MOVE_POSITION.PREV && position !== MOVE_POSITION.NEXT && position !== MOVE_POSITION.CHILD) {
      throw new Error(`Invalid position: ${position}`);
    }

    const targetNode = allNode[moveNodeId];
    if (!targetNode) {
      throw new Error(`node not found : [${moveNodeId}] `);
    }

    // 자신이나 하위 node 로는 이동할 수 없다.
    const visited = new Set<TreeNode>();
    for (let node = targetNode; node && !visited.has(node); node = allNode[node.pid]) {
      if (node === this) return false;
      visited.add(node);
    }

    // root node 의 앞 · 뒤에는 둘 수 없다.
    if (position !== MOVE_POSITION.CHILD && !allNode[targetNode.pid]) {
      return false;
    }

    moveNodeId = targetNode.id;

    // 이동하는 node 와 하위 node 의 선택 표시는 element 에만 있으므로 옮긴 뒤 되돌린다.
    const rootElement = this.tree.getRootElement();
    const selectedIds = Array.from(
      nodeUtils.nodeIdToElement(rootElement, this.id)?.querySelectorAll('.dt-node.dt-selected') ?? [],
    ).map((el) => nodeUtils.nodeLiElement(el)?.getAttribute('data-dt-id'));

    this.removeElement(); // 현재 노드 삭제.

    let childNodes = [];

    const dndOpts = this.tree.options.plugins?.dnd;

    switch (position) {
      case MOVE_POSITION.PREV:
      case MOVE_POSITION.NEXT: {
        const moveNodeInfo = allNode[allNode[moveNodeId].pid]; // parent node
        childNodes = moveNodeInfo.childNodes;

        this.pid = moveNodeInfo.id;
        this.depth = moveNodeInfo.depth + 1;

        const index = childNodes.findIndex((node: TreeNode) => node.id === moveNodeId);
        const insertIndex = position === MOVE_POSITION.PREV ? index : index + 1;
        childNodes.splice(insertIndex, 0, this);

        break;
      }

      case MOVE_POSITION.CHILD: {
        const moveNodeInfo = this.tree.config.allNode[moveNodeId];
        childNodes = this.tree.config.allNode[moveNodeId].childNodes;

        this.pid = moveNodeInfo.id;
        this.depth = moveNodeInfo.depth + 1;

        if (dndOpts?.inside === 'first') {
          childNodes.unshift(this);
        } else {
          childNodes.push(this);
        }
        break;
      }
      default:
        throw new Error(`Invalid position: ${position}`);
    }

    this.setChildNodeDepth();
    this.tree.render(this.pid);

    // 자식으로 옮긴 node 가 보이도록 대상 node 를 연다.
    if (position === MOVE_POSITION.CHILD) {
      targetNode.open();
    }

    for (const selectedId of selectedIds) {
      addClass(nodeUtils.nodeIdToNodeElement(rootElement, selectedId), 'dt-selected');
    }

    return true;
  }

  /**
   * 자식 노드 depth 수정.
   */
  setChildNodeDepth() {
    this.childNodes.forEach((item) => {
      item.depth = this.depth + 1;

      item.setChildNodeDepth();
    });
  }

  /**
   * 자식노드 수
   *
   * @returns 자식노드 갯수
   */
  public getChildLength() {
    return this.childNodes.length;
  }

  /**
   * node click
   *
   * @param e {Event} event
   */
  public click(e: Event) {
    this.select((e as KeyboardEvent).ctrlKey);

    if (this.tree.options.click) {
      this.tree.options.click.call(null, { item: this, evt: e });
    }
  }

  /**
   * 폴더 열기 닫기
   *
   */
  public folderToggle() {
    if (this.isOpen) {
      this.close();
    } else {
      this.open();
    }
  }

  /**
   *double click
   *
   * @param e {Event} event
   */
  public doubleClick(e: any) {
    if (!this.tree.config.isEdit) {
      this.folderToggle();
    }
    if (this.tree.options.dblclick) {
      if (
        this.tree.options.dblclick({
          item: this,
          evt: e,
        }) === false
      ) {
        return;
      }
    }

    this.setEdit();
  }

  /**
   * node text edit
   */
  public setEdit() {
    if (!this.tree.config.isEdit || this.isEdit) return;

    // 이전에 활성화된 input 영역 삭제.
    this.tree
      .getRootElement()
      .querySelectorAll('.dt-node-title.dt-edit')
      .forEach((el: Element) => {
        el.querySelector('.dt-input')?.remove();
        removeClass(el, 'dt-edit');
      });

    const editOptions = this.tree.options.plugins?.edit ?? ({} as EditOptions);

    if (editOptions.before && editOptions.before({ item: this }) === false) {
      return;
    }

    this.isEdit = true;

    const attrs = { type: 'text', class: 'dt-input' } as any;

    const inputElement = document.createElement('input');
    addAttr(inputElement, attrs);

    // style 속성 문자열을 만들지 않는다. (width 값으로 다른 선언을 끼워 넣을 수 없다)
    const editWidth = editOptions.width;
    if (editWidth) {
      inputElement.style.width = String(editWidth);
    }

    const nodeElement = nodeUtils.nodeIdToElement(this.tree.getRootElement(), this.id);
    const contElement = nodeElement?.querySelector('.dt-node-title');
    if (contElement) {
      contElement.appendChild(inputElement);
      addClass(contElement, 'dt-edit');

      const orginText = this.text;
      inputElement.value = orginText;

      eventOn(inputElement, 'keyup', (e: KeyboardEvent) => {
        const key = keyboardEventKey(e);

        if (key == 'enter') {
          inputElement.blur();
        }
      });

      eventOn(inputElement, 'blur', (e: Event) => {
        let changeText = inputElement.value;
        if (editOptions.after) {
          const afterVal = editOptions.after({ item: this, orginText, text: changeText });
          if (afterVal === false) {
            setTimeout(function () {
              inputElement.focus();
            }, 1);
            return;
          }
          if (!isBlank(afterVal)) {
            changeText = afterVal;
          }
        }

        this.isEdit = false;
        const spanEle = contElement.querySelector('span');
        if (spanEle) {
          this.text = changeText;
          spanEle.textContent = this.text;

          if (orginText != this.text) {
            this._cud = 'U';
          }
        }
        eventOff(inputElement, 'blur keyup');
        removeClass(contElement, 'dt-edit');
        inputElement.remove();

        // 이름이 바뀐 경우에만 서버에 알린다.
        if (orginText !== this.text) {
          this.tree.config.request.modify(this);
        }
      });

      setTimeout(function () {
        inputElement.focus();
      }, 1);
    }
  }

  /**
   * node 선택
   */
  public select(isCtrl: boolean = false) {
    this.focusOut();

    const nodeElement = nodeUtils.nodeIdToElement(this.tree.getRootElement(), this.id);

    if (this.tree.options.multiple && isCtrl) {
      const nodeTitleElement = nodeElement?.querySelector('.dt-node') ?? null;

      if (nodeTitleElement && hasClass(nodeTitleElement, 'dt-selected')) {
        removeClass(nodeTitleElement, 'dt-selected');
        return;
      }
    } else {
      removeClass(this.tree.getRootElement().querySelectorAll('.dt-node.dt-selected'), 'dt-selected');
    }

    if (nodeElement) {
      this.tree.config.selectedNode = this;
      addClass(nodeElement.querySelector('.dt-node'), 'dt-selected');

      setScrollTop(this.tree.getContainerElement(), nodeElement);

      if (this.tree.options.selectNode) {
        this.tree.options.selectNode({
          item: this,
          element: nodeElement,
        });
      }
    }
  }

  /**
   * node 선택
   */
  public focus() {
    removeClass(this.tree.getRootElement().querySelectorAll('.dt-node.dt-focus'), 'dt-focus');

    const nodeElement = nodeUtils.nodeIdToElement(this.tree.getRootElement(), this.id);

    if (nodeElement) {
      this.tree.config.focusNode = this;
      addClass(nodeElement.querySelector('.dt-node'), 'dt-focus');

      if (this.tree.options.focusNode) {
        this.tree.options.focusNode({
          item: this,
          element: nodeElement,
        });
      }

      setScrollTop(this.tree.getContainerElement(), nodeElement);
    }
  }

  public focusOut() {
    removeClass(this.tree.getRootElement().querySelectorAll('.dt-node.dt-focus'), 'dt-focus');
    this.tree.config.focusNode = null;
  }

  /**
   * get parent node
   *
   * @public
   * @returns {TreeNode}
   */
  public getParentNode(): TreeNode {
    return this.tree.config.allNode[this.pid];
  }

  /**
   * all parent nodes
   *
   * @public
   * @returns {TreeNode[]}
   */
  public getParentNodes(): TreeNode[] {
    let pid = this.pid;

    const parentNodes = [];
    for (let depth = this.depth; depth > 0; depth--) {
      const pNode = this.tree.config.allNode[pid];
      if (!pNode) break;
      parentNodes.push(pNode);
      pid = pNode.pid;
    }

    return parentNodes;
  }
}

/**
 * 스크롤 위치 이동.
 *
 * @param mainElement {HTMLElement} main element
 * @param nodeElement {HTMLElement} 스크롤 이동할 element
 */
function setScrollTop(mainElement: HTMLElement, nodeElement: Element | null) {
  if (!nodeElement) return;
  // Defer measurements to rAF to avoid forcing layout synchronously
  requestAnimationFrame(() => {
    // nodeElement.scrollIntoView({ behavior: 'smooth', block: 'center' });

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
