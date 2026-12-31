// drag & drop 회귀 테스트 : 마우스 이벤트를 차례로 보내 이동 대상 · 위치 · click 처리 · document 이벤트를 확인한다.
// jsdom 은 배치(layout)를 계산하지 않으므로 node 높이와 위치를 고정값으로 둔다.
import { Tree } from '../src/Tree';

const ITEMS = () => [
  { id: 'a', pid: '', text: 'A' },
  { id: 'a1', pid: 'a', text: 'A1' },
  { id: 'a2', pid: 'a', text: 'A2' },
  { id: 'a3', pid: 'a', text: 'A3' },
  { id: 'b', pid: '', text: 'B' },
  { id: 'b1', pid: 'b', text: 'B1' },
  { id: 'b2', pid: 'b', text: 'B2' },
  { id: 'c', pid: '', text: 'C' },
];

// 모든 node 의 위쪽 좌표와 높이. prev : 위 30%, next : 아래 30%, child : 가운데
const NODE_TOP = 100;
const NODE_HEIGHT = 20;
const POSITION_Y: Record<string, number> = { prev: NODE_TOP + 2, child: NODE_TOP + 10, next: NODE_TOP + 18 };

let clicks: string[] = [];
let drops: string[] = [];

function createTree(options: any = {}, items: any[] = ITEMS()) {
  document.body.innerHTML = '<div id="tree"></div><div id="other" draggable="true"></div>';
  clicks = [];
  drops = [];
  const dnd = {
    drop: (info: any) => {
      drops.push(`${info.item.id}>${info.dropItem.id}:${info.position}`);
    },
    ...options.dnd,
  };
  delete options.dnd;
  return new Tree('#tree', {
    items,
    openDepth: -1,
    plugins: { dnd },
    click: (info: any) => { clicks.push(info.item.id); },
    ...options,
  } as any) as any;
}

const nodeEl = (tree: any, id: string) => tree.getRootElement().querySelector(`[data-dt-id="${id}"]>.dt-node`) as HTMLElement;
const titleEl = (tree: any, id: string) => nodeEl(tree, id).querySelector('.dt-node-title') as HTMLElement;
const childIds = (tree: any, id: any) => tree.getNodeInfo(id).childNodes.map((node: any) => node.id);
const selectedIds = (tree: any) => tree.getSelectNodes().map((node: any) => node.id);

function domChildIds(tree: any, id: string) {
  return Array.from(tree.getRootElement().querySelectorAll(`[data-dt-id="${id}"]>.dt-children>li`)).map((el: any) =>
    el.getAttribute('data-dt-id'));
}

function fire(target: EventTarget, type: string, init: any = {}) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, ...init });
  // jsdom 의 MouseEvent 에는 pageY 가 없다.
  Object.defineProperty(event, 'pageX', { value: 10 });
  Object.defineProperty(event, 'pageY', { value: init.clientY ?? 0 });
  target.dispatchEvent(event);
  return event;
}

// node 클릭 (mousedown → mouseup)
function click(tree: any, id: string, init: any = {}) {
  fire(titleEl(tree, id), 'mousedown', init);
  fire(titleEl(tree, id), 'mouseup', init);
}

// drag 시작 (mousedown → dragstart)
function dragStart(tree: any, id: string) {
  fire(titleEl(tree, id), 'mousedown');
  return fire(nodeEl(tree, id), 'dragstart');
}

// 대상 node 위로 이동
function dragOver(tree: any, id: string, position: string) {
  fire(titleEl(tree, id), 'mouseover');
  jest.runOnlyPendingTimers(); // requestAnimationFrame
  fire(titleEl(tree, id), 'mousemove', { clientY: POSITION_Y[position] });
}

function drop(tree: any, id: string) {
  fire(titleEl(tree, id), 'mouseup');
  jest.runOnlyPendingTimers();
}

function dragAndDrop(tree: any, fromId: string, toId: string, position: string) {
  dragStart(tree, fromId);
  dragOver(tree, toId, position);
  drop(tree, toId);
}

beforeAll(() => {
  // 자동 스크롤은 frame 사이의 시간으로 거리를 계산하므로 한 frame 을 16ms 로 둔다.
  (globalThis as any).requestAnimationFrame = (fn: any) => setTimeout(fn, 16);
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => NODE_HEIGHT });
  Element.prototype.getBoundingClientRect = () => ({ top: NODE_TOP, left: 0, bottom: NODE_TOP + NODE_HEIGHT, right: 100, width: 100, height: NODE_HEIGHT, x: 0, y: NODE_TOP, toJSON: () => ({}) });
});

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  // 끝나지 않은 drag 의 document 이벤트를 정리한다.
  fire(document, 'mouseup');
  jest.runOnlyPendingTimers();
  jest.useRealTimers();
  document.body.innerHTML = '';
});

describe('이동 위치', () => {
  it('자식으로 놓으면 대상 node 의 마지막 자식이 된다', () => {
    const tree = createTree();
    dragAndDrop(tree, 'a1', 'b', 'child');

    expect(drops).toEqual(['a1>b:child']);
    expect(childIds(tree, 'a')).toEqual(['a2', 'a3']);
    expect(childIds(tree, 'b')).toEqual(['b1', 'b2', 'a1']);
    expect(domChildIds(tree, 'b')).toEqual(['b1', 'b2', 'a1']);
  });

  it('앞 · 뒤로 놓으면 대상 node 의 형제가 된다', () => {
    const tree = createTree();
    dragAndDrop(tree, 'a1', 'a3', 'next');
    dragAndDrop(tree, 'b2', 'b1', 'prev');

    expect(domChildIds(tree, 'a')).toEqual(['a2', 'a3', 'a1']);
    expect(domChildIds(tree, 'b')).toEqual(['b2', 'b1']);
  });

  it('최상위(root id 빈 값)로 옮긴 node 가 화면에 남는다', () => {
    const tree = createTree();
    dragAndDrop(tree, 'a1', 'b', 'prev');

    expect(domChildIds(tree, '')).toEqual(['a', 'a1', 'b', 'c']);
  });

  it('닫힌 폴더에 자식으로 놓으면 폴더가 열려 옮긴 node 가 보인다', () => {
    const tree = createTree({ openDepth: 0 });
    dragAndDrop(tree, 'c', 'a', 'child');

    expect(tree.getNodeInfo('a').isOpen).toBe(true);
    expect(domChildIds(tree, 'a')).toEqual(['a1', 'a2', 'a3', 'c']);
  });

  it('자신의 하위 node 로는 놓을 수 없다', () => {
    const tree = createTree();
    dragAndDrop(tree, 'a', 'a1', 'child');

    expect(drops).toEqual([]);
    expect(childIds(tree, '')).toEqual(['a', 'b', 'c']);
  });

  it('root node 의 앞 · 뒤로 놓아도 오류 없이 node 가 남는다', () => {
    const tree = createTree({ enableRootNode: true });
    dragStart(tree, 'a1');
    dragOver(tree, 'a', 'prev');
    dragOver(tree, '', 'prev');
    drop(tree, '');

    expect(drops).toEqual([]);
    expect(childIds(tree, 'a')).toEqual(['a1', 'a2', 'a3']);
    expect(domChildIds(tree, 'a')).toEqual(['a1', 'a2', 'a3']);
  });

  it('대상 node 가 바뀐 뒤 마우스를 움직이지 않고 놓으면 옮기지 않는다', () => {
    const tree = createTree();
    dragStart(tree, 'a1');
    dragOver(tree, 'b1', 'child');
    fire(titleEl(tree, 'c'), 'mouseover');
    jest.runOnlyPendingTimers();
    drop(tree, 'c');

    expect(drops).toEqual([]);
    expect(childIds(tree, 'a')).toEqual(['a1', 'a2', 'a3']);
  });
});

describe('이동 대상', () => {
  it('선택된 다른 node 는 함께 이동하지 않는다', () => {
    const tree = createTree();
    click(tree, 'a2');
    dragAndDrop(tree, 'a1', 'c', 'child');

    expect(childIds(tree, 'a')).toEqual(['a2', 'a3']);
    expect(childIds(tree, 'c')).toEqual(['a1']);
  });

  it('선택된 node 위로 다른 node 를 놓을 수 있다', () => {
    const tree = createTree();
    click(tree, 'a2');
    dragAndDrop(tree, 'b1', 'a2', 'child');

    expect(childIds(tree, 'a2')).toEqual(['b1']);
  });

  it('root node 를 선택해도 drag 할 수 있다', () => {
    const tree = createTree({ enableRootNode: true });
    click(tree, '');
    dragAndDrop(tree, 'a1', 'b', 'child');

    expect(childIds(tree, 'b')).toEqual(['b1', 'b2', 'a1']);
  });

  it('선택한 여러 node 를 drag 하면 순서를 유지해 함께 이동한다', () => {
    const tree = createTree({ multiple: true });
    click(tree, 'a1');
    click(tree, 'a2', { ctrlKey: true });
    dragAndDrop(tree, 'a1', 'b1', 'next');

    expect(childIds(tree, 'a')).toEqual(['a3']);
    expect(childIds(tree, 'b')).toEqual(['b1', 'a1', 'a2', 'b2']);
    expect(selectedIds(tree)).toEqual(['a1', 'a2']);
  });

  it('부모와 자식을 함께 선택해 옮기면 자식은 부모 아래에 남는다', () => {
    const tree = createTree({ multiple: true });
    click(tree, 'a');
    click(tree, 'a1', { ctrlKey: true });
    dragAndDrop(tree, 'a', 'c', 'child');

    expect(childIds(tree, 'c')).toEqual(['a']);
    expect(childIds(tree, 'a')).toEqual(['a1', 'a2', 'a3']);
  });
});

describe('drop 과 click', () => {
  it('drop 은 click 으로 처리하지 않는다 (대상 node 선택 · click 콜백 없음)', () => {
    const tree = createTree();
    dragAndDrop(tree, 'a1', 'b', 'child');

    expect(clicks).toEqual([]);
    expect(selectedIds(tree)).toEqual([]);
  });

  it('drop 한 뒤 다음 drag 에서 이전 drop 대상이 따라오지 않는다', () => {
    const tree = createTree();
    dragAndDrop(tree, 'a1', 'b', 'child');
    dragAndDrop(tree, 'a1', 'c', 'child');

    expect(childIds(tree, '')).toEqual(['a', 'b', 'c']);
    expect(childIds(tree, 'c')).toEqual(['a1']);
  });

  it('drop 한 뒤에도 click 이 동작한다', () => {
    const tree = createTree();
    dragAndDrop(tree, 'a1', 'b', 'child');
    click(tree, 'a2');

    expect(clicks).toEqual(['a2']);
    expect(selectedIds(tree)).toEqual(['a2']);
  });
});

describe('drag 표시', () => {
  const helper = () => document.querySelector('.dt-drag-helper') as HTMLElement;

  it('보이기 전에 화면 기준 좌표로 위치를 준다', () => {
    const tree = createTree();
    fire(titleEl(tree, 'a1'), 'mousedown', { clientX: 40, clientY: 50 });
    fire(nodeEl(tree, 'a1'), 'dragstart', { clientX: 44, clientY: 52 });

    expect(helper().classList.contains('dt-dragging')).toBe(true);
    expect(helper().style.left).toBe('54px');
    expect(helper().style.top).toBe('62px');

    // pageX(10) 가 아닌 clientX 를 따라간다.
    fire(titleEl(tree, 'b'), 'mousemove', { clientX: 70, clientY: 80 });
    expect(helper().style.left).toBe('80px');
    expect(helper().style.top).toBe('90px');
  });

  it('destroy 하면 drag 표시와 위치 선을 지운다', () => {
    const tree = createTree();
    dragAndDrop(tree, 'a1', 'b', 'child');
    expect(document.querySelectorAll('.dt-drag-helper')).toHaveLength(1);

    tree.destroy();
    expect(document.querySelectorAll('.dt-drag-helper')).toHaveLength(0);
    expect(document.querySelectorAll('.dt-drop-helper')).toHaveLength(0);
  });

  it('tree 를 여러 번 다시 만들어도 drag 표시가 늘지 않는다', () => {
    let tree = createTree();
    for (let i = 0; i < 3; i++) {
      dragAndDrop(tree, 'a1', 'b', 'child');
      tree.destroy();
      tree = new Tree('#tree', { items: ITEMS(), openDepth: -1, plugins: { dnd: {} } } as any) as any;
    }

    expect(document.querySelectorAll('.dt-drag-helper')).toHaveLength(0);
  });

  it('destroy 하지 않고 같은 영역에 다시 만들어도 drag 표시가 늘지 않는다', () => {
    const tree = createTree();
    dragAndDrop(tree, 'a1', 'b', 'child');

    const nextTree = new Tree('#tree', { items: ITEMS(), openDepth: -1, plugins: { dnd: {} } } as any) as any;
    expect(document.querySelectorAll('.dt-drag-helper')).toHaveLength(0);

    dragAndDrop(nextTree, 'a1', 'b', 'child');
    expect(document.querySelectorAll('.dt-drag-helper')).toHaveLength(1);
    expect(childIds(nextTree, 'b')).toEqual(['b1', 'b2', 'a1']);
  });

  it('drag 도중에 destroy 해도 표시가 남지 않고 뒤의 이벤트에서 오류가 없다', () => {
    const tree = createTree();
    dragStart(tree, 'a1');
    fire(titleEl(tree, 'b'), 'mouseover'); // 위치 측정을 예약한 상태
    tree.destroy();

    expect(document.querySelectorAll('.dt-drag-helper')).toHaveLength(0);
    expect(() => {
      jest.runOnlyPendingTimers();
      fire(document, 'mousemove', { clientY: 110 });
      fire(document, 'mouseup');
    }).not.toThrow();
  });

  it('drag 를 한 적이 없는 tree 도 오류 없이 destroy 한다', () => {
    const tree = createTree();
    expect(() => tree.destroy()).not.toThrow();
  });

  it('drop 이 false 를 돌려줘도 표시 class 가 남지 않는다', () => {
    const tree = createTree({ dnd: { drop: () => false } });
    dragAndDrop(tree, 'a1', 'b', 'child');

    expect(helper().className).toBe('dt-drag-helper');
    expect(childIds(tree, 'a')).toEqual(['a1', 'a2', 'a3']);

    // 다음 drag 를 시작한 직후에는 ✖ 표시다.
    dragStart(tree, 'a2');
    expect(helper().className).toBe('dt-drag-helper dt-dragging');
  });
});

describe('allow 콜백', () => {
  const helper = () => document.querySelector('.dt-drag-helper') as HTMLElement;
  // 같은 부모 안에서 순서만 바꿀 수 있다.
  const sameParent = ({ item, dropItem, position }: any) => position !== 'child' && item.pid === dropItem.pid;

  it('false 인 위치에서는 ✖ 로 표시하고 놓아도 옮기지 않으며 drop 을 호출하지 않는다', () => {
    const tree = createTree({ dnd: { allow: sameParent } });
    dragStart(tree, 'a1');
    dragOver(tree, 'b1', 'next');

    expect(helper().className).toBe('dt-drag-helper dt-dragging');
    expect((document.querySelector('.dt-drop-helper') as HTMLElement).style.display).toBe('none');

    drop(tree, 'b1');
    expect(drops).toEqual([]);
    expect(childIds(tree, 'a')).toEqual(['a1', 'a2', 'a3']);
    expect(childIds(tree, 'b')).toEqual(['b1', 'b2']);
  });

  it('자식 위치도 막을 수 있다', () => {
    const tree = createTree({ dnd: { allow: sameParent } });
    dragAndDrop(tree, 'a1', 'a3', 'child');

    expect(drops).toEqual([]);
    expect(childIds(tree, 'a')).toEqual(['a1', 'a2', 'a3']);
  });

  it('false 가 아닌 위치에서는 그대로 옮긴다', () => {
    const tree = createTree({ dnd: { allow: sameParent } });
    dragStart(tree, 'a1');
    dragOver(tree, 'a3', 'next');
    expect(helper().classList.contains('dt-drop-allowed')).toBe(true);

    drop(tree, 'a3');
    expect(drops).toEqual(['a1>a3:next']);
    expect(childIds(tree, 'a')).toEqual(['a2', 'a3', 'a1']);
  });

  it('drag 한 node · 대상 node · 위치 · 함께 옮기는 node 를 받는다', () => {
    const calls: string[] = [];
    const tree = createTree({
      dnd: {
        allow: (info: any) => {
          calls.push(`${info.item.id}>${info.dropItem.id}:${info.position}:${info.selectNodes.map((node: any) => node.id)}`);
        },
      },
    });
    dragStart(tree, 'a1');
    dragOver(tree, 'b', 'prev');

    expect(calls).toEqual(['a1>b:prev:a1']);
  });

  it('tree 가 막는 위치(자신의 하위)는 물어보지 않는다', () => {
    const allow = jest.fn();
    const tree = createTree({ dnd: { allow } });
    dragStart(tree, 'a');
    dragOver(tree, 'a1', 'child');

    expect(allow).not.toHaveBeenCalled();
  });
});

describe('터치', () => {
  const helper = () => document.querySelector('.dt-drag-helper') as HTMLElement;
  const HOLD = 300;

  // jsdom 에는 터치 좌표를 넣을 방법이 없어 touches 를 직접 정의한다.
  function touch(target: EventTarget, type: string, point: { x: number; y: number } | null = { x: 10, y: 0 }, count = 1) {
    const TouchEventClass = (globalThis as any).TouchEvent ?? Event;
    const event = new TouchEventClass(type, { bubbles: true, cancelable: true });
    const list = point ? Array.from({ length: count }, () => ({ clientX: point.x, clientY: point.y, pageX: point.x, pageY: point.y })) : [];
    const isEnd = type === 'touchend' || type === 'touchcancel';
    Object.defineProperty(event, 'touches', { value: isEnd ? [] : list });
    Object.defineProperty(event, 'changedTouches', { value: list });
    target.dispatchEvent(event);
    return event;
  }

  // 손가락 아래의 node
  function under(tree: any, id: string | null) {
    (document as any).elementFromPoint = () => (id ? titleEl(tree, id) : document.body);
  }

  function touchDragStart(tree: any, id: string) {
    touch(titleEl(tree, id), 'touchstart', { x: 10, y: POSITION_Y.child });
    jest.advanceTimersByTime(HOLD);
  }

  function touchDragOver(tree: any, id: string, position: string) {
    under(tree, id);
    return touch(document, 'touchmove', { x: 30, y: POSITION_Y[position] });
  }

  afterEach(() => {
    touch(document, 'touchcancel');
    delete (document as any).elementFromPoint;
  });

  it('길게 누른 뒤 움직여 놓으면 옮긴다', () => {
    const tree = createTree();
    touchDragStart(tree, 'a1');
    expect(tree.config.isNodeDrag).toBe(true);
    expect(helper().classList.contains('dt-dragging')).toBe(true);
    expect(helper().textContent).toBe('A1');

    const moveEvent = touchDragOver(tree, 'b', 'child');
    // drag 중에는 화면 스크롤을 막고, drag 표시는 손가락 옆에 둔다.
    expect(moveEvent.defaultPrevented).toBe(true);
    expect(helper().style.left).toBe('40px');
    expect(helper().classList.contains('dt-drop-child')).toBe(true);

    const endEvent = touch(titleEl(tree, 'b'), 'touchend', { x: 30, y: POSITION_Y.child });
    expect(endEvent.defaultPrevented).toBe(true);
    expect(drops).toEqual(['a1>b:child']);
    expect(childIds(tree, 'b')).toEqual(['b1', 'b2', 'a1']);
    expect(tree.config.isNodeDrag).toBe(false);
    expect(helper().classList.contains('dt-dragging')).toBe(false);
    // 놓은 것을 click 으로 처리하지 않는다.
    expect(clicks).toEqual([]);
  });

  it('앞 · 뒤 위치로도 옮긴다', () => {
    const tree = createTree();
    touchDragStart(tree, 'a1');
    touchDragOver(tree, 'a3', 'next');
    touch(titleEl(tree, 'a3'), 'touchend');

    expect(childIds(tree, 'a')).toEqual(['a2', 'a3', 'a1']);
  });

  it('누르자마자 움직이면(스크롤) drag 를 시작하지 않고 스크롤도 막지 않는다', () => {
    const tree = createTree();
    touch(titleEl(tree, 'a1'), 'touchstart', { x: 10, y: 100 });
    const moveEvent = touch(document, 'touchmove', { x: 10, y: 130 });
    jest.advanceTimersByTime(HOLD);

    expect(moveEvent.defaultPrevented).toBe(false);
    expect(tree.config.isNodeDrag).toBe(false);
    expect(document.querySelector('.dt-drag-helper.dt-dragging')).toBeNull();
  });

  it('누르고 있는 동안 조금 흔들려도 drag 를 시작한다', () => {
    const tree = createTree();
    touch(titleEl(tree, 'a1'), 'touchstart', { x: 10, y: 100 });
    touch(document, 'touchmove', { x: 13, y: 104 });
    jest.advanceTimersByTime(HOLD);

    expect(tree.config.isNodeDrag).toBe(true);
  });

  it('길게 누르기 전에 떼면(tap) drag 를 시작하지 않는다', () => {
    const tree = createTree();
    touch(titleEl(tree, 'a1'), 'touchstart');
    touch(titleEl(tree, 'a1'), 'touchend');
    jest.advanceTimersByTime(HOLD);

    expect(tree.config.isNodeDrag).toBe(false);
    expect(nodeEl(tree, 'a1').getAttribute('draggable')).toBe('true');
  });

  it('손가락 두 개로 누르면 drag 를 시작하지 않는다', () => {
    const tree = createTree();
    touch(titleEl(tree, 'a1'), 'touchstart', { x: 10, y: 100 }, 2);
    jest.advanceTimersByTime(HOLD);

    expect(tree.config.isNodeDrag).toBe(false);
  });

  it('터치하는 동안에는 브라우저의 drag(dragstart)를 취소하고, 끝나면 draggable 을 되돌린다', () => {
    const tree = createTree();
    touch(titleEl(tree, 'a1'), 'touchstart');
    expect(nodeEl(tree, 'a1').getAttribute('draggable')).toBe('false');

    const dragEvent = fire(nodeEl(tree, 'a1'), 'dragstart');
    expect(dragEvent.defaultPrevented).toBe(true);
    expect(tree.config.isNodeDrag).toBe(false);

    touch(titleEl(tree, 'a1'), 'touchend');
    expect(nodeEl(tree, 'a1').getAttribute('draggable')).toBe('true');
  });

  it('tree 밖에서 놓으면 옮기지 않는다', () => {
    const tree = createTree();
    touchDragStart(tree, 'a1');
    touchDragOver(tree, 'b', 'child');
    under(tree, null);
    touch(document, 'touchmove', { x: 500, y: 500 });
    expect(helper().className).toBe('dt-drag-helper dt-dragging');

    touch(document, 'touchend');
    expect(drops).toEqual([]);
    expect(childIds(tree, 'a')).toEqual(['a1', 'a2', 'a3']);
  });

  it('touchcancel 이면 옮기지 않고 drag 를 끝낸다', () => {
    const tree = createTree();
    touchDragStart(tree, 'a1');
    touchDragOver(tree, 'b', 'child');
    touch(document, 'touchcancel');

    expect(tree.config.isNodeDrag).toBe(false);
    expect(helper().className).toBe('dt-drag-helper');
    expect(drops).toEqual([]);
    expect(childIds(tree, 'a')).toEqual(['a1', 'a2', 'a3']);
  });

  it('start 콜백이 false 를 돌려주면 시작하지 않는다', () => {
    const tree = createTree({ dnd: { start: () => false } });
    touchDragStart(tree, 'a1');
    const moveEvent = touchDragOver(tree, 'b', 'child');
    touch(titleEl(tree, 'b'), 'touchend');

    expect(moveEvent.defaultPrevented).toBe(false);
    expect(document.querySelector('.dt-drag-helper')).toBeNull();
    expect(childIds(tree, 'a')).toEqual(['a1', 'a2', 'a3']);
  });

  it('allow 가 false 인 위치에는 놓을 수 없다', () => {
    const tree = createTree({ dnd: { allow: ({ position }: any) => position !== 'child' } });
    touchDragStart(tree, 'a1');
    touchDragOver(tree, 'b', 'child');
    touch(titleEl(tree, 'b'), 'touchend');

    expect(drops).toEqual([]);
    expect(childIds(tree, 'b')).toEqual(['b1', 'b2']);
  });

  it('누르고 기다리는 중에 destroy 해도 오류가 없다', () => {
    const tree = createTree();
    touch(titleEl(tree, 'a1'), 'touchstart');
    tree.destroy();

    expect(() => jest.advanceTimersByTime(HOLD)).not.toThrow();
    expect(document.querySelector('.dt-drag-helper')).toBeNull();
  });
});

describe('자동 스크롤', () => {
  // tree 영역을 스크롤할 수 있게 한다. (jsdom 은 크기를 계산하지 않는다)
  // 영역의 화면 위치는 getBoundingClientRect 고정값(100 ~ 120)이므로 위 · 아래 5px 이 끝 구간이다.
  function scrollable(tree: any, scrollTop = 0) {
    const container = tree.getContainerElement();
    Object.defineProperty(container, 'scrollHeight', { configurable: true, value: 500 });
    Object.defineProperty(container, 'clientHeight', { configurable: true, value: 100 });
    Object.defineProperty(container, 'scrollTop', { configurable: true, writable: true, value: scrollTop });
    return container;
  }

  const frame = () => jest.runOnlyPendingTimers();

  it('drag 중에 아래 끝에 있으면 frame 마다 아래로 스크롤한다', () => {
    const tree = createTree();
    const container = scrollable(tree);
    dragStart(tree, 'a1');
    fire(titleEl(tree, 'b'), 'mousemove', { clientY: 118 });

    frame();
    const first = container.scrollTop;
    expect(first).toBeGreaterThan(0);

    // 마우스를 움직이지 않아도 계속 스크롤한다.
    frame();
    expect(container.scrollTop).toBeGreaterThan(first);
  });

  it('위 끝에 있으면 위로 스크롤하고 맨 위에서 멈춘다', () => {
    const tree = createTree();
    const container = scrollable(tree, 20);
    dragStart(tree, 'a1');
    fire(titleEl(tree, 'b'), 'mousemove', { clientY: 101 });

    for (let i = 0; i < 10; i++) frame();
    expect(container.scrollTop).toBe(0);
  });

  it('끝에 가까울수록 빠르다', () => {
    const tree = createTree();
    const container = scrollable(tree);
    dragStart(tree, 'a1');

    fire(titleEl(tree, 'b'), 'mousemove', { clientY: 116 });
    frame();
    const slow = container.scrollTop;

    fire(titleEl(tree, 'b'), 'mousemove', { clientY: 120 });
    frame();
    expect(container.scrollTop - slow).toBeGreaterThan(slow);
  });

  it('가운데에서는 스크롤하지 않고, 끝에서 벗어나면 멈춘다', () => {
    const tree = createTree();
    const container = scrollable(tree);
    dragStart(tree, 'a1');
    fire(titleEl(tree, 'b'), 'mousemove', { clientY: 110 });
    frame();
    expect(container.scrollTop).toBe(0);

    fire(titleEl(tree, 'b'), 'mousemove', { clientY: 118 });
    frame();
    fire(titleEl(tree, 'b'), 'mousemove', { clientY: 110 });
    frame();
    const stopped = container.scrollTop;
    frame();
    frame();
    expect(container.scrollTop).toBe(stopped);
  });

  it('tree 영역 옆(가로로 벗어난 곳)에서는 스크롤하지 않는다', () => {
    const tree = createTree();
    const container = scrollable(tree);
    dragStart(tree, 'a1');
    fire(document, 'mousemove', { clientX: 300, clientY: 118 });
    frame();

    expect(container.scrollTop).toBe(0);
  });

  it('놓거나 destroy 하면 멈춘다', () => {
    const tree = createTree();
    const container = scrollable(tree);
    dragStart(tree, 'a1');
    fire(titleEl(tree, 'b'), 'mousemove', { clientY: 118 });
    frame();
    fire(document, 'mouseup');
    const stopped = container.scrollTop;
    frame();
    frame();
    expect(container.scrollTop).toBe(stopped);

    dragStart(tree, 'a2');
    fire(titleEl(tree, 'b'), 'mousemove', { clientY: 118 });
    tree.destroy();
    expect(() => {
      frame();
      frame();
    }).not.toThrow();
  });

  it('drag 하지 않을 때는 스크롤하지 않는다', () => {
    const tree = createTree();
    const container = scrollable(tree);
    fire(titleEl(tree, 'b'), 'mousemove', { clientY: 118 });
    frame();

    expect(container.scrollTop).toBe(0);
  });

  it('스크롤한 뒤 마우스를 움직이지 않아도 아래에 온 node 로 놓을 위치를 다시 계산한다', () => {
    const tree = createTree();
    scrollable(tree);
    dragStart(tree, 'a1');
    dragOver(tree, 'b', 'child');

    // 스크롤로 마우스 아래에 c 가 온다.
    (document as any).elementFromPoint = () => titleEl(tree, 'c');
    try {
      fire(titleEl(tree, 'b'), 'mousemove', { clientY: 118 });
      frame();
      fire(document, 'mouseup');
    } finally {
      delete (document as any).elementFromPoint;
    }

    expect(drops).toEqual(['a1>c:next']);
    expect(childIds(tree, '')).toEqual(['a', 'b', 'c', 'a1']);
  });
});

describe('document 이벤트', () => {
  it('node 를 클릭한 뒤 tree 밖 요소의 drag 를 취소하지 않는다', () => {
    const tree = createTree();
    click(tree, 'a1');
    const event = fire(document.querySelector('#other')!, 'dragstart');

    expect(event.defaultPrevented).toBe(false);
    expect(tree.config.isNodeDrag).toBe(false);
    expect(document.querySelector('.dt-drag-helper.dt-dragging')).toBeNull();
  });

  it('start 콜백이 false 를 돌려주면 drag 표시가 남지 않는다', () => {
    const tree = createTree({ dnd: { start: () => false } });
    dragStart(tree, 'a1');
    dragOver(tree, 'b', 'child');
    drop(tree, 'b');

    expect(tree.config.isNodeDrag).toBe(false);
    expect(document.querySelector('.dt-drag-helper.dt-dragging')).toBeNull();
    expect(childIds(tree, 'a')).toEqual(['a1', 'a2', 'a3']);
  });
});
