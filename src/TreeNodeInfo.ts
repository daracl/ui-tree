import type { EditOptions } from '@t/Options';
import type { TreeNode } from '@t/TreeNode';

import type { Tree } from './Tree';
import { isBlank } from '@daracl/core';
import { MOVE_POSITION } from './constants';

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

  // 가상 화면의 줄 번호와 그 번호를 매긴 회차 (TreeDataManager 가 쓴다)
  public viewIndex: number = -1;

  public viewVersion: number = 0;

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
   * @param isNew 새로 만든 node 여부. 자식 목록에 없는 것이 확실하므로 찾지 않고 추가한다. (자식이 많을 때 느려지지 않게 한다)
   */
  public addChild(item: TreeNode, isNew: boolean = false) {
    // findIndex 가 -1 일 때 splice 하면 마지막 자식이 바뀌므로 있는 경우에만 교체한다.
    const idx = isNew ? -1 : this.childNodes.findIndex((element: any) => element.id == item.id);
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
    this.tree.view.openNode(this, childOpenFlag === true);
  }

  /**
   * 노드 닫기
   *
   * @param childCloseFlag 자식 닫을지 여부
   */
  public close(childCloseFlag?: boolean) {
    this.tree.view.closeNode(this, childCloseFlag === true);
  }

  /**
   * node 삭제.
   *
   * @returns 삭제된 node
   */
  public remove(childRemoveFlag?: boolean) {
    const view = this.tree.view;

    // 하위 node 까지 지운 뒤 화면에 알린다.
    return view.batch(() => {
      const result = this.removeNode(childRemoveFlag);
      view.dataChanged();
      return result;
    });
  }

  private removeNode(childRemoveFlag?: boolean) {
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
    this.tree.view.removeNodeElement(this);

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
    const view = this.tree.view;

    return view.batch(() => {
      const result = this.moveNode(position, moveNodeId);
      view.dataChanged();
      return result;
    });
  }

  private moveNode(position: string, moveNodeId: any): boolean {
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

    // 이동하는 node 와 하위 node 의 선택 표시를 옮긴 뒤 되돌린다.
    const restoreSelection = this.tree.view.preserveSelection(this);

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
    // 옮겨 간 부모의 자식 목록만 맞춘다. (이 node 는 떼어 냈으므로 새 위치에 다시 만들어진다)
    this.tree.view.renderChanged(new Set([allNode[this.pid]]), new Set());

    // 자식으로 옮긴 node 가 보이도록 대상 node 를 연다.
    if (position === MOVE_POSITION.CHILD) {
      targetNode.open();
    }

    restoreSelection();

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

    const view = this.tree.view;

    // 이전에 활성화된 input 영역 삭제.
    view.closeEditors();

    const editOptions = this.tree.options.plugins?.edit ?? ({} as EditOptions);

    if (editOptions.before && editOptions.before({ item: this }) === false) {
      return;
    }

    this.isEdit = true;

    const orginText = this.text;

    view.openEditor(this, {
      width: editOptions.width,
      commit: (value: string) => {
        let changeText = value;
        if (editOptions.after) {
          const afterVal = editOptions.after({ item: this, orginText, text: changeText });
          if (afterVal === false) {
            return false;
          }
          if (!isBlank(afterVal)) {
            changeText = afterVal;
          }
        }

        this.isEdit = false;
        this.text = changeText;

        if (orginText != this.text) {
          this._cud = 'U';
        }
        return true;
      },
      closed: () => {
        // 이름이 바뀐 경우에만 서버에 알린다.
        if (orginText !== this.text) {
          this.tree.config.request.modify(this);
        }
      },
    });
  }

  /**
   * node 선택
   */
  public select(isCtrl: boolean = false) {
    this.focusOut();

    const result = this.tree.view.selectNode(this, Boolean(this.tree.options.multiple && isCtrl));

    if (result && this.tree.options.selectNode) {
      this.tree.options.selectNode({
        item: this,
        element: result.element,
      });
    }
  }

  /**
   * node focus
   */
  public focus() {
    const result = this.tree.view.focusNode(this);

    if (result && this.tree.options.focusNode) {
      this.tree.options.focusNode({
        item: this,
        element: result.element,
      });
    }
  }

  public focusOut() {
    this.tree.view.clearFocus();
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
