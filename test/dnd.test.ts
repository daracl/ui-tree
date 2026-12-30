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
  (globalThis as any).requestAnimationFrame = (fn: any) => setTimeout(fn, 0);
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
