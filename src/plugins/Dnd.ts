import type { DndOptions } from '@t/Options';
import type { TreeNode } from '@t/TreeNode';
import type { Tree } from '../Tree';
import { addAttr, addClass, eventPosition, getScrollPosition, isFunction, removeClass } from '@daracl/core';
import { MOVE_POSITION } from '@/constants';
import { eventOff, eventOn } from '@/util/eventUtils';
import nodeUtils from '@/util/nodeUtils';
import { objectMerge } from '@/util/utils';

// dnd default option
const DND_DEFAULT_OPTIONS = {
  marginTop: 10,
  marginLeft: 10,
  inside: 'last',
  drop: (item: any) => {},
  start: (item: any) => {},
};

// 터치 : 이 시간(ms)만큼 누르고 있으면 drag 를 시작한다. 그 전에 움직이면 스크롤로 본다.
const TOUCH_HOLD_DELAY = 300;
// 터치 : 누르고 기다리는 동안 이 거리(px)까지는 움직여도 누르고 있는 것으로 본다.
const TOUCH_MOVE_TOLERANCE = 10;

// 자동 스크롤 : 스크롤 영역의 위 · 아래 끝에서 이 거리(px) 안으로 들어오면 스크롤한다.
const AUTO_SCROLL_EDGE = 30;
// 자동 스크롤 속도(1초에 움직이는 px). 끝 구간에 들어서면 가장 느리고, 끝에 가까울수록 빨라진다.
// 화면 주사율과 관계없이 같은 속도가 되도록 frame 사이의 시간으로 거리를 계산한다.
const AUTO_SCROLL_MIN_SPEED = 30;
const AUTO_SCROLL_MAX_SPEED = 240;
// frame 사이의 시간을 알 수 없을 때(첫 frame)와 최대값(ms)
const AUTO_SCROLL_FRAME_TIME = 16;
const AUTO_SCROLL_MAX_FRAME_TIME = 50;

interface ClientPoint {
  x: number;
  y: number;
}

/**
 * 화면(viewport) 기준 좌표. drag 표시는 position: fixed 라서 문서 기준(pageX · pageY)이 아닌 이 좌표를 쓴다.
 * 좌표가 없는 이벤트면 null
 */
function clientPosition(e: any): ClientPoint | null {
  const point = e?.touches?.[0] ?? e?.changedTouches?.[0] ?? e;

  if (!point || !Number.isFinite(point.clientX) || !Number.isFinite(point.clientY)) {
    return null;
  }

  return { x: point.clientX, y: point.clientY };
}

/**
 * 영역(top ~ bottom)의 위 · 아래 끝에서 y 위치에 따른 스크롤 속도(px/초). 위로는 음수, 끝이 아니면 0
 */
function edgeScrollSpeed(y: number, top: number, bottom: number): number {
  // 영역이 낮으면 위 · 아래 구간이 겹치지 않게 줄인다.
  const edge = Math.min(AUTO_SCROLL_EDGE, (bottom - top) / 4);

  if (edge <= 0 || y < top - edge || y > bottom + edge) return 0;

  // 끝 구간 안으로 들어온 비율(0 ~ 1)의 제곱으로 빨라진다. (구간에 막 들어섰을 때는 천천히 움직인다)
  const speed = (depth: number) => {
    const ratio = Math.min(depth / edge, 1);
    return AUTO_SCROLL_MIN_SPEED + (AUTO_SCROLL_MAX_SPEED - AUTO_SCROLL_MIN_SPEED) * ratio * ratio;
  };

  if (y < top + edge) return -speed(top + edge - y);
  if (y > bottom - edge) return speed(y - (bottom - edge));

  return 0;
}

/**
 * element 를 그 방향(음수 : 위, 양수 : 아래)으로 더 스크롤할 수 있는지 여부
 */
function canScroll(element: Element, direction: number): boolean {
  const maxScrollTop = element.scrollHeight - element.clientHeight;
  if (maxScrollTop <= 0) return false;

  return direction < 0 ? element.scrollTop > 0 : element.scrollTop < maxScrollTop;
}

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
  // mousedown 한 화면 좌표. dragstart 이벤트에 좌표가 없을 때 drag 표시의 처음 위치로 쓴다.
  private startPoint: ClientPoint | null = null;

  // 마지막 마우스 · 손가락 위치(화면 기준). 자동 스크롤과 스크롤 뒤의 위치 계산에 쓴다.
  private lastPoint: ClientPoint | null = null;
  private autoScrollId: number | null = null;
  // 앞 frame 에서 스크롤했는지 여부. 스크롤이 멈춘 다음 frame 에 놓을 위치를 한 번 더 계산한다.
  private isAutoScrolled: boolean = false;
  // 앞 frame 의 시각(ms). 스크롤하는 동안만 값이 있다.
  private autoScrollTime: number | null = null;
  // 1px 이 되지 않아 아직 움직이지 않은 거리
  private autoScrollRemain = 0;

  // 터치 조작 중인지 여부. 터치는 브라우저의 dragstart 대신 길게 누르기로 drag 를 시작한다.
  private isTouch: boolean = false;
  private touchTimer: ReturnType<typeof setTimeout> | null = null;
  // 터치하는 동안 draggable 을 꺼 둔 node element (브라우저의 길게 눌러 끌기와 겹치지 않게 한다)
  private touchElement: HTMLElement | null = null;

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

        const evtPos = eventPosition(e);
        this.startPoint = clientPosition(e);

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

          // 터치는 길게 누르기로 시작하므로 브라우저의 drag 는 취소만 한다.
          if (this.isTouch) {
            return false;
          }

          if (!this.beginDrag(startEvt, clientPosition(startEvt) ?? this.startPoint)) {
            return false;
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

        if (e.type === 'touchstart') {
          this.touchStart(e as TouchEvent, ele as HTMLElement);
        }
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
   * drag 를 시작한다. start 콜백이 false 를 돌려주면 시작하지 않고 false 를 돌려준다.
   *
   * @param evt drag 를 시작한 이벤트 (dragstart 또는 touchstart)
   * @param point drag 표시를 처음 둘 화면 좌표
   */
  private beginDrag(evt: Event, point: ClientPoint | null): boolean {
    const plugins = this.tree.options.plugins;

    // drag 표시를 켜기 전에 확인한다. (false 면 drag helper 가 화면에 남지 않는다)
    if (plugins?.dnd?.start) {
      if (
        plugins.dnd.start({
          item: this.dragNode,
          selectNodes: this.selectNodes,
          evt,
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
      // 보이게 하기 전에 위치를 먼저 준다. (위치 없이 보이면 엉뚱한 곳에 그려진다)
      this.moveDragHelper(point);
      addClass(this.dragHelper, 'dt-dragging');
    }

    return true;
  }

  // ---------------------------------------------------------------- 터치

  /**
   * 터치 시작. 손가락 하나로 길게 누르면 drag 를 시작한다. (바로 움직이면 스크롤이다)
   */
  private touchStart(e: TouchEvent, ele: HTMLElement) {
    this.clearTouch();

    // 두 손가락 조작(확대 등)은 drag 하지 않는다.
    if ((e.touches?.length ?? 0) !== 1) return;

    this.isTouch = true;
    this.touchElement = ele;
    ele.setAttribute('draggable', 'false');

    const startPoint = this.startPoint;
    this.touchTimer = setTimeout(() => {
      this.touchTimer = null;
      this.beginDrag(e, startPoint);
    }, TOUCH_HOLD_DELAY);

    // drag 중에는 스크롤을 막아야 하므로 passive 가 아닌 listener 로 등록한다.
    eventOn(document, 'touchmove.dndtouch', (moveEvt: TouchEvent) => this.touchMove(moveEvt), undefined, { passive: false });
    eventOn(document, 'touchend.dndtouch touchcancel.dndtouch', (endEvt: TouchEvent) => this.touchEnd(endEvt));
  }

  private touchMove(e: TouchEvent) {
    const point = clientPosition(e);

    if (!this.tree.config.isNodeDrag) {
      // 누르고 기다리는 중에 움직이면 스크롤로 보고 drag 를 시작하지 않는다.
      if (this.touchTimer !== null && point && this.startPoint) {
        const moveX = Math.abs(point.x - this.startPoint.x);
        const moveY = Math.abs(point.y - this.startPoint.y);
        if (moveX > TOUCH_MOVE_TOLERANCE || moveY > TOUCH_MOVE_TOLERANCE) {
          this.clearTouch();
        }
      }
      return;
    }

    // drag 중에는 화면이 스크롤되지 않게 한다.
    if (e.cancelable) e.preventDefault();

    this.updateOverTarget(point);
    this.mousemove(e);
  }

  /**
   * 화면 좌표 아래의 node 를 직접 찾는다. (터치에는 mouseover 가 없고, 자동 스크롤 뒤에는 마우스가 그대로여도 대상이 바뀐다)
   */
  private updateOverTarget(point: ClientPoint | null) {
    const target = point && typeof document.elementFromPoint === 'function' ? document.elementFromPoint(point.x, point.y) : null;
    const nodeElement = (target?.closest('.dt-node') ?? null) as HTMLElement | null;

    // tree 밖이면 놓을 수 없다. (mouseleave 와 같다)
    if (!nodeElement || !this.tree.getRootElement().contains(nodeElement)) {
      this.mouseOverEle = null;
      return;
    }

    if (this.mouseOverEle !== nodeElement) {
      this.mouseOverEle = nodeElement;
      this.pendingMeasureElement = null;
      this.measureOverElement(nodeElement);
    }
  }

  private touchEnd(e: TouchEvent) {
    const isDrag = this.tree.config.isNodeDrag;

    this.clearTouch();

    if (!isDrag) return;

    if (e.type === 'touchcancel') {
      this.cancelDrag();
      return;
    }

    this.mouseup(e);

    // 놓은 뒤 브라우저가 mouse 이벤트(click)를 이어서 만들지 않게 한다.
    return false;
  }

  /**
   * 터치 상태를 정리한다.
   */
  private clearTouch() {
    if (this.touchTimer !== null) {
      clearTimeout(this.touchTimer);
      this.touchTimer = null;
    }

    if (this.touchElement) {
      this.touchElement.setAttribute('draggable', 'true');
      this.touchElement = null;
    }

    this.isTouch = false;
    eventOff(document, '.dndtouch');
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

      this.measureOverElement(this.pendingMeasureElement as HTMLElement);

      this.pendingMeasureElement = null;
    });
  }

  /**
   * 대상 node 의 위치(문서 기준)와 node 정보를 기억한다.
   */
  private measureOverElement(el: HTMLElement) {
    const containerElement = this.tree.getContainerElement();
    const elementTop = el.getBoundingClientRect().top;

    // 위치 선(tree 영역 안의 absolute)을 둘 자리. 가상 화면은 줄의 offsetParent 가 tree 영역이 아니므로 화면 좌표로 계산한다.
    this.overElementOffsetTop
      = elementTop - containerElement.getBoundingClientRect().top - containerElement.clientTop + containerElement.scrollTop - 1;
    this.overElementTop = getScrollPosition().top + elementTop;
    this.enterNode = nodeUtils.elementToTreeNode(el, this.tree);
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
    addAttr(dragHelper, { class: 'dt-drag-helper' });

    document.body.appendChild(dragHelper);

    this.dragHelper = dragHelper;

    const helperLine = document.createElement('hr');
    addAttr(helperLine, { class: 'dt-drop-helper', style: '' });

    this.tree.getContainerElement().appendChild(helperLine);
    this.helperLine = helperLine;
  }

  /**
   * drag 표시를 마우스 옆으로 옮긴다. (화면 기준 좌표)
   */
  private moveDragHelper(point: ClientPoint | null) {
    if (!point) return;

    this.dragHelper.style.top = `${point.y + this.helperTop}px`;
    this.dragHelper.style.left = `${point.x + this.helperLeft}px`;
  }

  /**
   * drag 이동
   *
   * @param e {Event}
   * @returns
   */
  private mousemove(e: Event) {
    // drop 위치 판정은 문서 기준 좌표, drag 표시는 화면 기준 좌표를 쓴다.
    const evtPos = eventPosition(e);
    const point = clientPosition(e);

    this.moveDragHelper(point);
    this.updateDropPosition(evtPos.y);

    // 스크롤 영역의 끝이면 자동으로 스크롤한다.
    this.lastPoint = point;
    this.startAutoScroll();
  }

  /**
   * 놓을 위치(prev · next · child)를 계산해 표시한다.
   *
   * @param pageY 문서 기준 세로 좌표
   */
  private updateDropPosition(pageY: number) {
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

    if (this.overElementTop + this.lineViewHeight >= pageY) {
      if (isNodeChange || this.dragPostion != MOVE_POSITION.PREV) {
        this.helperLine.style.top = `${this.overElementOffsetTop}px`;

        this.setDragHelper(MOVE_POSITION.PREV);
      }
    } else if (this.overElementTop + this.nodeHeight - this.lineViewHeight <= pageY) {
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

  // ---------------------------------------------------------------- 자동 스크롤

  /**
   * drag 중에 마우스 · 손가락이 스크롤 영역의 위 · 아래 끝에 있으면 스크롤한다. (끝에 있는 동안 frame 마다 반복한다)
   */
  private startAutoScroll() {
    if (this.autoScrollId !== null) return;

    this.autoScrollId = requestAnimationFrame(() => {
      this.autoScrollId = null;

      if (!this.tree?.config?.isNodeDrag) return;

      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const elapsed = this.autoScrollTime === null ? AUTO_SCROLL_FRAME_TIME : Math.min(now - this.autoScrollTime, AUTO_SCROLL_MAX_FRAME_TIME);

      const scrollTarget = this.getAutoScrollTarget();
      let isMoved = false;

      if (scrollTarget) {
        this.autoScrollTime = now;

        // 느린 속도에서는 한 frame 에 1px 이 되지 않으므로 모아 두었다가 움직인다.
        this.autoScrollRemain += (scrollTarget.speed * elapsed) / 1000;
        const distance = Math.trunc(this.autoScrollRemain);
        if (distance !== 0) {
          this.autoScrollRemain -= distance;
          const element = scrollTarget.element;
          const maxScrollTop = element.scrollHeight - element.clientHeight;
          element.scrollTop = Math.min(Math.max(element.scrollTop + distance, 0), maxScrollTop);
          isMoved = true;
        }
      } else {
        this.autoScrollTime = null;
        this.autoScrollRemain = 0;
      }

      // 스크롤하면 마우스가 그대로여도 아래의 node 가 바뀌므로 놓을 위치를 다시 계산한다.
      // 멈춘 다음 frame 에도 한 번 더 한다. (가상 화면은 스크롤 뒤에 줄을 다시 그린다)
      if (isMoved || this.isAutoScrolled) {
        this.refreshDropPosition();
      }

      this.isAutoScrolled = isMoved;
      if (scrollTarget || isMoved) {
        this.startAutoScroll();
      }
    });
  }

  /**
   * 지금 위치에서 스크롤할 대상과 속도(px/초). tree 영역을 먼저 스크롤하고, 더 갈 수 없으면 화면 끝에서 페이지를 스크롤한다.
   * 스크롤할 곳이 없으면 null
   */
  private getAutoScrollTarget(): { element: Element; speed: number } | null {
    const point = this.lastPoint;
    if (!point) return null;

    const containerElement = this.tree.getContainerElement();
    const rect = containerElement.getBoundingClientRect();
    const viewHeight = window.innerHeight;

    if (point.x >= rect.left && point.x <= rect.right) {
      // tree 영역에서 화면에 보이는 부분
      const speed = edgeScrollSpeed(point.y, Math.max(rect.top, 0), Math.min(rect.bottom, viewHeight));
      if (speed !== 0 && canScroll(containerElement, speed)) {
        return { element: containerElement, speed };
      }
    }

    const pageElement = document.scrollingElement ?? document.documentElement;
    const pageSpeed = edgeScrollSpeed(point.y, 0, viewHeight);

    return pageSpeed !== 0 && canScroll(pageElement, pageSpeed) ? { element: pageElement, speed: pageSpeed } : null;
  }

  /**
   * 마지막 마우스 · 손가락 위치에서 대상 node 와 놓을 위치를 다시 계산한다.
   */
  private refreshDropPosition() {
    const point = this.lastPoint;
    if (!point || typeof document.elementFromPoint !== 'function') return;

    // 같은 node 라도 스크롤로 위치가 바뀌었으므로 다시 측정한다.
    this.mouseOverEle = null;
    this.updateOverTarget(point);
    this.updateDropPosition(point.y + getScrollPosition().top);
  }

  private stopAutoScroll() {
    if (this.autoScrollId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.autoScrollId);
    }

    this.autoScrollId = null;
    this.isAutoScrolled = false;
    this.autoScrollTime = null;
    this.autoScrollRemain = 0;
    this.lastPoint = null;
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

    // 화면(앱)이 받지 않는 위치인지 물어본다. false 면 ✖ 로 표시하고 놓아도 옮기지 않는다.
    const allow = this.tree.options.plugins?.dnd?.allow;
    if (
      isFunction(allow)
      && allow({
        item: this.dragNode,
        dropItem: this.enterNode,
        position,
        selectNodes: this.selectNodes,
      }) === false
    ) {
      this.setNotAllowed();
      return;
    }

    if (!isChild && this.dragPostion === MOVE_POSITION.CHILD) {
      removeClass(this.dragHelper, 'dt-drop-child');
    }

    this.dragPostion = position;
    this.positionNode = this.enterNode;
    addClass(this.dragHelper, isChild ? 'dt-drop-child' : 'dt-drop-allowed');
  }

  public mouseup(e: any) {
    this.stopAutoScroll();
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
        // 옮기지 않아도 drag 상태는 정리한다. (다음 drag 를 시작할 때 이전 표시가 보이지 않게 한다)
        this.setNotAllowed();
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
    this.clearTouch();
    this.stopAutoScroll();
    this.tree.config.isNodeDrag = false;
    this.mouseOverEle = null;
    eventOff(document, 'touchmove mousemove mouseup touchend');

    if (this.initFlag) {
      removeClass(this.dragHelper, 'dt-dragging');
      this.setNotAllowed();
    }
  }

  /**
   * tree 를 제거할 때 호출한다. 끝나지 않은 drag 를 정리하고 drag 표시 · 위치 선 · document 이벤트를 지운다.
   */
  public destroy() {
    if (!this.tree?.config?.isDnd) return;

    this.cancelDrag();
    eventOff(document, 'dragstart');

    // 예약된 위치 측정이 제거된 tree 를 읽지 않게 한다.
    this.pendingMeasureElement = null;

    if (this.initFlag) {
      this.dragHelper.remove();
      this.helperLine.remove();
      this.initFlag = false;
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
