import type { DndOptions } from '@t/Options';
import type { TreeNode } from '@t/TreeNode';
import type { Tree } from '../Tree';
import { MOVE_POSITION } from '@/constants';
import { eventOff, eventOn, getEventPosition } from '@/util/eventUtils';
import nodeUtils from '@/util/nodeUtils';
import { objectMerge } from '@/util/utils';
import { addClass, getWinScrollTop, removeClass, setAttribute } from '../util/domUtils';

// dnd default option
const DND_DEFAULT_OPTIONS = {
  marginTop: 10,
  marginLeft: 10,
  inside: 'last',
  drop: (item: any) => {},
  start: (item: any) => {},
};

/**
 * tree node drag & drop
 *
 * @export
 * @class Dnd
 * @typedef {Dnd}
 */
export class Dnd {
  private tree;
  private dragHelper: HTMLElement;
  private helperLine: HTMLElement;
  private initFlag: boolean = false;

  private helperTop = 0;
  private helperLeft = 0;
  private nodeHeight = 0;
  private lineViewHeight = 0;

  private dragElement: HTMLElement;
  private dragNode: TreeNode;
  private selectNodes: TreeNode[] = [];

  private mouseOverEle: HTMLElement | null;
  private enterNode: TreeNode;
  private overElementTop: number = 0;
  private overElementOffsetTop: number = 0;
  private dragPostion: string = '';
  // dragPostion 을 계산한 대상 node. 대상이 바뀌면 같은 위치라도 다시 계산한다.
  private positionNode: TreeNode | null = null;
  private measurementScheduled: boolean = false;
  private pendingMeasureElement: Element | null = null;

  constructor(tree: Tree) {
    this.tree = tree;
    const plugins = this.tree.options.plugins;

    if (!plugins?.dnd) {
      return;
    }

    tree.config.isDnd = true;

    plugins.dnd = objectMerge({}, DND_DEFAULT_OPTIONS, plugins.dnd) as DndOptions;

    tree.config.dndLinePadding = (tree.config.isCheckbox ? 24 : 0) + (tree.options.enableIcon ? 23 : 0);
    tree.config.dndLinePadding = tree.config.dndLinePadding === 0 ? 20 : tree.config.dndLinePadding;

    this.helperTop = plugins.dnd.marginTop;
    this.helperLeft = plugins.dnd.marginLeft;

    this.initEvt();
  }

  initEvt() {
    const rootElement = this.tree.getRootElement();

    eventOff(rootElement, 'mousedown touchstart mouseover mouseleave mouseup touchend');
    eventOn(
      rootElement,
      'mousedown touchstart',
      (e: Event, ele: Element) => {
        // node 버튼에서는 drag 를 시작하지 않는다.
        if ((e.target as Element).closest('.dt-node-button')) return;

        // 창 밖에서 버튼을 놓아 끝나지 않은 drag 가 있으면 정리한다.
        if (this.tree.config.isNodeDrag) {
          this.cancelDrag();
        }

        this.tree.config.isDndMouseDown = true;

        const evtPos = getEventPosition(e);

        this.dragElement = ele as HTMLElement;
        this.dragNode = nodeUtils.elementToTreeNode(ele, this.tree);

        this.selectNodes = this.getDragNodes(this.dragNode);

        this.overElementTop = evtPos.y;
        this.mouseOverEle = this.dragElement;
        this.enterNode = this.dragNode;

        // 이전 mousedown 에서 등록한 dragstart 를 지우고 다시 등록한다. (클릭할 때마다 쌓이지 않게 한다)
        eventOff(document, 'dragstart');
        eventOn(document, 'dragstart', (startEvt: any) => {
          // 이 tree 의 node 를 drag 할 때만 처리한다. (페이지의 다른 요소 drag 를 취소하지 않는다)
          if (!(startEvt.target instanceof Node) || !rootElement.contains(startEvt.target)) {
            return;
          }

          const plugins = this.tree.options.plugins;

          // drag 표시를 켜기 전에 확인한다. (false 면 drag helper 가 화면에 남지 않는다)
          if (plugins?.dnd?.start) {
            if (
              plugins.dnd.start({
                item: this.dragNode,
                selectNodes: this.selectNodes,
                evt: startEvt,
              }) === false
            ) {
              return false;
            }
          }

          if (!this.tree.config.isNodeDrag) {
            if (!this.initFlag) {
              this.initFlag = true;
              this.nodeHeight = this.dragElement.offsetHeight;
              this.lineViewHeight = (this.nodeHeight * 30) / 100;
              this.createHelperElement();
            }

            this.tree.config.isNodeDrag = true;
            this.dragHelper.textContent = this.dragNode.text;
            addClass(this.dragHelper, 'dt-dragging');
          }

          eventOn(document, 'touchmove mousemove', (e: Event) => {
            this.mousemove(e);
          });

          eventOn(document, 'touchend mouseup', (e: any) => {
            this.mouseup(e);
            return false;
          });
          return false;
        });

        // e.preventDefault();
        // e.stopImmediatePropagation();
      },
      '.dt-node',
    );

    eventOn(
      rootElement,
      'mouseover',
      (e: any, ele: Element) => {
        if (!this.tree.config.isNodeDrag) return;

        if (this.mouseOverEle == ele) return;

        this.mouseOverEle = ele as HTMLElement;

        // Schedule measurement in requestAnimationFrame to avoid layout thrashing
        this.scheduleMeasureOverElement(ele);
      },
      '.dt-node',
    );

    eventOn(rootElement, 'mouseleave', (e: any, ele: Element) => {
      if (!this.tree.config.isNodeDrag) return;

      this.mouseOverEle = null;
      this.setNotAllowed();
    });

    eventOn(rootElement, 'mouseup touchend', (e: UIEvent) => {
      // isNodeDrag 는 document 의 mouseup(this.mouseup)에서 끈다.
      // 여기서 끄면 뒤에 실행되는 node click 처리가 drop 을 click 으로 처리한다.
      this.tree.config.isDndMouseDown = false;
    });
  }

  /**
   * 함께 이동할 node 목록.
   * drag 한 node 가 선택되어 있을 때만 선택 node 전체를 이동하고, 아니면 drag 한 node 만 이동한다.
   * 상위 node 가 함께 선택된 node 는 상위 node 를 따라가므로 제외한다.
   */
  private getDragNodes(dragNode: TreeNode): TreeNode[] {
    const selectNodes = this.tree.getSelectNodes().filter((node) => node && node !== this.tree.config.rootNode);

    if (!selectNodes.includes(dragNode)) {
      return [dragNode];
    }

    const allNode = this.tree.config.allNode;
    return selectNodes.filter((node) => {
      for (let parentNode = allNode[node.pid]; parentNode; parentNode = allNode[parentNode.pid]) {
        if (selectNodes.includes(parentNode)) return false;
      }
      return true;
    });
  }

  /**
   * Schedule measuring element position in a single rAF to throttle getBoundingClientRect calls.
   */
  private scheduleMeasureOverElement(ele: Element) {
    this.pendingMeasureElement = ele;
    if (this.measurementScheduled) return;

    this.measurementScheduled = true;
    requestAnimationFrame(() => {
      this.measurementScheduled = false;
      if (!this.pendingMeasureElement) return;

      const el = this.pendingMeasureElement as HTMLElement;
      this.overElementOffsetTop = el.offsetTop - 1;
      // use getBoundingClientRect inside rAF
      this.overElementTop = getWinScrollTop() + el.getBoundingClientRect().top;
      this.enterNode = nodeUtils.elementToTreeNode(el, this.tree);

      this.pendingMeasureElement = null;
    });
  }

  hideHelperLine() {
    this.helperLine.style.display = 'none';
  }

  showHelperLine() {
    this.helperLine.style.width = `calc(100% - ${
      nodeUtils.textContentPadding(this.enterNode.depth, this.tree) + this.tree.config.dndLinePadding
    }px)`;
    this.helperLine.style.display = 'block';
  }

  createHelperElement() {
    const dragHelper = document.createElement('div');
    setAttribute(dragHelper, { class: 'dt-drag-helper' });

    document.body.appendChild(dragHelper);

    this.dragHelper = dragHelper;

    const helperLine = document.createElement('hr');
    setAttribute(helperLine, { class: 'dt-drop-helper', style: '' });

    this.tree.getContainerElement().appendChild(helperLine);
    this.helperLine = helperLine;
  }

  /**
   * drag 이동
   *
   * @param e {Event}
   * @returns
   */
  private mousemove(e: Event) {
    const evtPos = getEventPosition(e);
    const moveX = evtPos.x + this.helperLeft; // + this.tree.mainElement.offsetLeft;
    const moveY = evtPos.y + this.helperTop; // + this.tree.mainElement.offsetTop;

    this.dragHelper.style.top = `${moveY}px`;
    this.dragHelper.style.left = `${moveX}px`;

    const selectNodes = this.selectNodes;
    const enterNode = this.enterNode;

    for (const selectNode of selectNodes) {
      const selectNodeId = selectNode.id;
      if (this.mouseOverEle == null || enterNode.id === selectNodeId) {
        this.setNotAllowed();
        return;
      }

      const selectNodeDepth = selectNode.depth;

      let parentEnterNode = enterNode;
      while (parentEnterNode !== undefined && selectNodeDepth < parentEnterNode.depth) {
        if (parentEnterNode.pid === selectNodeId) {
          this.setNotAllowed();
          return;
        }
        parentEnterNode = this.tree.config.allNode[parentEnterNode.pid];
      }
    }

    // 대상 node 가 바뀌면 같은 위치(prev · next · child)라도 다시 계산한다.
    const isNodeChange = this.positionNode !== enterNode;

    if (this.overElementTop + this.lineViewHeight >= evtPos.y) {
      if (isNodeChange || this.dragPostion != MOVE_POSITION.PREV) {
        this.helperLine.style.top = `${this.overElementOffsetTop}px`;

        this.setDragHelper(MOVE_POSITION.PREV);
      }
    } else if (this.overElementTop + this.nodeHeight - this.lineViewHeight <= evtPos.y) {
      if (isNodeChange || this.dragPostion != MOVE_POSITION.NEXT) {
        this.helperLine.style.top = `${this.overElementOffsetTop + this.nodeHeight}px`;
        this.setDragHelper(MOVE_POSITION.NEXT);
      }
    } else {
      this.hideHelperLine();
      if (isNodeChange || this.dragPostion != MOVE_POSITION.CHILD) {
        this.setDragHelper(MOVE_POSITION.CHILD);
      }
    }
  }

  private setDragHelper(position: string): void {
    let isChild = false;

    if (position != MOVE_POSITION.CHILD) {
      const parentNode = this.tree.config.allNode[this.enterNode.pid];

      // root node 의 앞 · 뒤에는 둘 수 없다.
      if (!parentNode) {
        this.setNotAllowed();
        return;
      }

      const childNode = parentNode.childNodes;
      let checkNode;

      for (let i = 0; i < childNode.length; i++) {
        const item = childNode[i];
        if (item.id === this.enterNode.id) {
          if (position === MOVE_POSITION.PREV) {
            checkNode = childNode[i - 1];
          }

          if (position === MOVE_POSITION.NEXT) {
            checkNode = childNode[i + 1];
          }
          break;
        }
      }

      if (checkNode && checkNode.id === this.dragNode.id) {
        this.setNotAllowed();
        return;
      }

      this.showHelperLine();
    } else {
      isChild = true;

      // console.log('position: ', this.enterNode.id, this.dragNode.pid)

      if (this.enterNode.id === this.dragNode.pid) {
        this.setNotAllowed();
        return;
      }
    }

    if (!isChild && this.dragPostion === MOVE_POSITION.CHILD) {
      removeClass(this.dragHelper, 'dt-drop-child');
    }

    this.dragPostion = position;
    this.positionNode = this.enterNode;
    addClass(this.dragHelper, isChild ? 'dt-drop-child' : 'dt-drop-allowed');
  }

  public mouseup(e: any) {
    this.tree.config.isNodeDrag = false;
    this.mouseOverEle = null;
    this.hideHelperLine();
    removeClass(this.dragHelper, 'dt-dragging');
    eventOff(document, 'touchmove mousemove dragstart mouseup touchend mouseup');

    // 위치를 계산한 node 와 현재 대상 node 가 다르면(이동 직후 바로 놓은 경우) 옮기지 않는다.
    if (this.dragPostion === MOVE_POSITION.IGNORE || this.positionNode !== this.enterNode) {
      this.setNotAllowed();
      return;
    }

    const dragNode = this.dragNode;
    const dropNode = this.enterNode;
    const position = this.dragPostion;
    const plugins = this.tree.options.plugins;
    if (plugins?.dnd?.drop) {
      if (
        plugins?.dnd?.drop({
          item: dragNode,
          dropItem: dropNode,
          position: this.dragPostion,
          evt: e,
        }) === false
      ) {
        return;
      }
    }

    const dropNodeId = dropNode.id;

    // 같은 자리에 차례로 끼워 넣는 위치(next, child 의 first)는 뒤에서부터 옮겨야 원래 순서가 유지된다.
    const isReverse
      = position === MOVE_POSITION.NEXT || (position === MOVE_POSITION.CHILD && plugins?.dnd?.inside === 'first');
    const moveNodes = isReverse ? [...this.selectNodes].reverse() : this.selectNodes;

    for (const moveNode of moveNodes) {
      // drag 중에 삭제된 node 는 옮기지 않는다.
      if (this.tree.config.allNode[moveNode.id] === moveNode) {
        moveNode.move(position, dropNodeId);
      }
    }

    // dragNode.move(position, dropNode.id)
    this.setNotAllowed();
  }

  /**
   * 끝나지 않은 drag 상태를 정리한다.
   */
  private cancelDrag() {
    this.tree.config.isNodeDrag = false;
    this.mouseOverEle = null;
    eventOff(document, 'touchmove mousemove mouseup touchend');

    if (this.initFlag) {
      removeClass(this.dragHelper, 'dt-dragging');
      this.setNotAllowed();
    }
  }

  /**
   * drop 허용하지 않을때.
   */
  setNotAllowed() {
    this.hideHelperLine();
    this.dragPostion = MOVE_POSITION.IGNORE;
    this.positionNode = null;
    removeClass(this.dragHelper, 'dt-drop-allowed dt-drop-child');
  }
}
