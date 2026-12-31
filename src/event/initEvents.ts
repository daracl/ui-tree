import type { Tree } from '../Tree';
import { addClass, eventPosition, removeClass } from '@daracl/core';
import { isInputField } from '@/util/domUtils';
import { eventOff, eventOn } from '@/util/eventUtils';
import nodeUtils from '@/util/nodeUtils';

/**
 * 접기 펼치기 클릭 이벤트
 *
 * @export
 * @param {Tree} treeContext
 * @param {(Element | string | NodeList)} el
 */
export function expanderClick(treeContext: Tree, el: Element | string | NodeList) {
  eventOn(
    el,
    'click touchstart',
    (e: Event, ele: Element) => {
      const expandNode = nodeUtils.elementToTreeNode(ele, treeContext);
      const nodeElement = nodeUtils.nodeLiElement(ele)?.querySelector('.dt-node') ?? null;

      expandNode.folderToggle();

      if (expandNode.isOpen) {
        const position = eventPosition(e);
        eventOff(document, 'touchmove.expander mousemove.expander');
        eventOn(document, 'touchmove.expander mousemove.expander', (e: Event) => {
          const movePosition = eventPosition(e);

          if (Math.abs(movePosition.x - position.x) + Math.abs(movePosition.y - position.y) > 3) {
            removeClass(nodeElement, 'dt-open-active');
            eventOff(document, 'touchmove.expander mousemove.expander');
          }
        });
        addClass(nodeElement, 'dt-open-active');
      } else {
        removeClass(nodeElement, 'dt-open-active');
      }

      return false;
    },
    '.dt-expander.dt-visible',
  );
}

/**
 * 키 입력을 받는 요소(.dt-focus-target)로 focus 를 모으는 이벤트
 *
 * @export
 * @param {Tree} treeContext
 */
export function focusEvent(treeContext: Tree) {
  // 스크롤 영역(toolbar 를 쓰면 .dt-body)을 기준으로 한다. toolbar 로 focus 가 옮겨 가면 tree 밖으로 나간 것으로 본다.
  const containerElement = treeContext.getScrollElement();
  const rootElement = treeContext.getRootElement();

  // 같은 영역에 tree 를 다시 만들 때 이전 tree 의 이벤트를 지운다.
  focusEventOff(treeContext);

  // node 를 누르면 root 가 focus 를 받는다. 누르는 중에 focus 를 옮기면 node drag 가 취소되므로 뗄 때 넘긴다.
  eventOn(containerElement, 'mouseup.focus', () => {
    if (document.activeElement === rootElement) {
      treeContext.setFocusIn();
    }
  });

  // node 가 없는 빈 영역. 스크롤바는 제외한다.
  eventOn(containerElement, 'mousedown.focus', (e: MouseEvent) => {
    if (e.target !== containerElement) return;
    if (e.offsetX >= containerElement.clientWidth || e.offsetY >= containerElement.clientHeight) return;

    e.preventDefault();
    treeContext.setFocusIn();
  });

  // tree 밖으로 나갈 때만 focus node 표시를 지운다.
  eventOn(containerElement, 'focusout.focus', (e: FocusEvent) => {
    if (e.relatedTarget instanceof Node && containerElement.contains(e.relatedTarget)) return;

    treeContext.view.clearFocus();
    treeContext.config.focusNode = null;
  });
}

/**
 * focus 이벤트 해제
 *
 * @export
 * @param {Tree} treeContext
 */
export function focusEventOff(treeContext: Tree) {
  eventOff(treeContext.getContainerElement(), 'mousedown.focus mouseup.focus focusout.focus');
  eventOff(treeContext.getScrollElement(), 'mousedown.focus mouseup.focus focusout.focus');
}

/**
 * 노드 텍스트 클릭 이벤트
 *
 * @export
 * @param {Tree} treeContext
 * @param {(Element | string | NodeList)} el
 */
export function textClick(treeContext: Tree, el: Element | string | NodeList) {
  let clickCount = 0;
  let clickTimer: any;
  const clickDelay = 300;
  let clickNode: any = {};
  const resetClick = () => {
    clickCount = 0;
    clickNode = null;
  };

  const conserveClick = (node: any) => {
    clickNode = node;
    clearTimeout(clickTimer);
    clickTimer = setTimeout(resetClick, clickDelay);
  };

  // node click event
  eventOn(
    el,
    'mouseup touchend',
    (e: MouseEvent, ele: Element) => {
      if (e.button === 2 || e.which === 3) {
        clickTimer = null;
        return true;
      }

      if (isInputField((e.target as HTMLElement).tagName)) {
        return true;
      }

      // drag & drop 의 drop 은 click 으로 처리하지 않는다. (drop 대상이 선택되거나 click 콜백이 호출되지 않게 한다)
      if (treeContext.config.isNodeDrag) {
        return true;
      }

      const nodeInfo = nodeUtils.elementToTreeNode(ele, treeContext);

      if (!nodeInfo) return;

      if (clickCount > 0 && clickNode.id == nodeInfo.id) {
        nodeInfo.doubleClick(e);
        clearTimeout(clickTimer);
        resetClick();
      } else {
        ++clickCount;
        conserveClick(nodeInfo);
        nodeInfo.click(e);
      }
    },
    '.dt-node-title',
  );
}

/**
 * 노드 오른쪽 버튼 클릭 이벤트
 *
 * @export
 * @param {Tree} treeContext
 * @param {Element} el
 */
export function buttonClick(treeContext: Tree, el: Element) {
  if (!nodeUtils.isButtonView(treeContext.options)) return;

  // 버튼을 끌어도 node drag 가 시작되지 않게 하고, focus 는 tree 에 둔다.
  eventOn(
    el,
    'mousedown.button',
    (e: Event) => {
      e.preventDefault();

      // 기본 동작을 막으면 focus 가 옮겨지지 않으므로 직접 옮긴다. (편집 중인 input 도 닫힌다)
      treeContext.setFocusIn();
    },
    '.dt-node-button',
  );

  eventOn(
    el,
    'click.button',
    (e: Event, ele: Element) => {
      const button = treeContext.options.buttons?.[Number(ele.getAttribute('data-dt-button'))];
      const item = nodeUtils.elementToTreeNode(ele, treeContext);

      if (button && item) {
        button.click?.({ name: button.name, item, evt: e });
      }
    },
    '.dt-node-button',
  );
}
