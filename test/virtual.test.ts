// 가상 화면(virtual 옵션) 테스트 : 보이는 줄만 그리고, 기능은 기존 화면과 같게 동작한다.
import { Tree } from '../src/Tree';
import { NestedView } from '../src/view/NestedView';

const ITEMS = () => [
  { id: 'a', pid: '', text: 'A' },
  { id: 'a1', pid: 'a', text: 'A1' },
  { id: 'a11', pid: 'a1', text: 'A11' },
  { id: 'a2', pid: 'a', text: 'A2' },
  { id: 'b', pid: '', text: 'B' },
  { id: 'b1', pid: 'b', text: 'B1' },
  { id: 'c', pid: '', text: 'C' },
];

const LARGE = (count: number) => Array.from({ length: count }, (_, i) => ({ id: `n${i}`, pid: '', text: `node ${i}` }));

function createTree(options: any = {}, items: any[] = ITEMS()) {
  document.body.innerHTML = '<div id="tree"></div>';
  return new Tree('#tree', { items, openDepth: -1, virtual: true, ...options } as any) as any;
}

const rows = () => Array.from(document.querySelectorAll<HTMLElement>('#tree .dt-root>li[data-dt-id]'));
const rowIds = () => rows().map((el) => el.getAttribute('data-dt-id'));
const row = (id: string) => document.querySelector<HTMLElement>(`#tree .dt-root>li[data-dt-id="${id}"]`)!;
const nodeClass = (id: string) => row(id).querySelector('.dt-node')!.className;
const ids = (nodes: any[]) => nodes.map((node) => node.id);
const fire = (target: Element, type: string, init: any = {}) =>
  target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, ...init }));
const pressKey = (tree: any, key: string) =>
  tree.getRootElement().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

beforeAll(() => {
  (globalThis as any).requestAnimationFrame = (fn: any) => setTimeout(fn, 0);
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('줄 그리기', () => {
  it('옵션을 주지 않으면 기존 화면으로 그린다', () => {
    const tree = createTree({ virtual: false });

    expect(tree.view).toBeInstanceOf(NestedView);
    expect(tree.getRootElement().classList.contains('dt-virtual')).toBe(false);
    expect(document.querySelectorAll('#tree .dt-children').length).toBeGreaterThan(0);
  });

  it('펼쳐진 node 를 중첩하지 않고 한 줄씩 그린다', () => {
    const tree = createTree();

    expect(tree.getRootElement().classList.contains('dt-virtual')).toBe(true);
    expect(document.querySelector('#tree .dt-children')).toBeNull();
    expect(rowIds()).toEqual(['a', 'a1', 'a11', 'a2', 'b', 'b1', 'c']);
    // 깊이는 왼쪽 여백으로 표시한다.
    expect(row('a').querySelector<HTMLElement>('.dt-node')!.style.paddingLeft).toBe('0px');
    expect(row('a11').querySelector<HTMLElement>('.dt-node')!.style.paddingLeft).toBe('24px');
    expect(row('a').classList.contains('dt-open')).toBe(true);
  });

  it('node 가 많아도 보이는 범위의 줄만 그린다', () => {
    const tree = createTree({}, LARGE(10000));

    expect(tree.config.dataManager.getViewItemCount()).toBe(10000);
    expect(rows().length).toBeLessThan(60);
    expect(rowIds()[0]).toBe('n0');
    // 줄 영역은 보이는 높이만큼만 차지하고, 뒤의 빈 요소와 합쳐 전체 줄의 높이만큼 자리를 만든다.
    const rootHeight = Number.parseFloat(tree.getRootElement().style.height);
    const spacer = tree.getContainerElement().querySelector('.dt-virtual-spacer') as HTMLElement;
    expect(rootHeight).toBeLessThan(2000);
    expect(rootHeight + Number.parseFloat(spacer.style.height)).toBe(280000);
  });

  it('root node 를 표시하면 첫 줄에 그린다', () => {
    createTree({ enableRootNode: true });

    expect(rowIds()[0]).toBe('');
    expect(row('a').querySelector<HTMLElement>('.dt-node')!.style.paddingLeft).toBe('12px');
  });

  it('같은 영역에 다시 만들거나 destroy 해도 오류가 없다', () => {
    createTree();
    const tree = createTree();
    const container = tree.getContainerElement();
    tree.destroy();

    expect(container.childNodes).toHaveLength(0);
    expect(() => container.dispatchEvent(new Event('scroll'))).not.toThrow();
  });
});

describe('열기 · 닫기', () => {
  it('화살표를 누르면 하위 줄을 지우거나 그린다', () => {
    const tree = createTree();

    fire(row('a').querySelector('.dt-expander')!, 'click');
    expect(rowIds()).toEqual(['a', 'b', 'b1', 'c']);
    expect(row('a').classList.contains('dt-open')).toBe(false);
    expect(tree.getNodeInfo('a').isOpen).toBe(false);

    fire(row('a').querySelector('.dt-expander')!, 'click');
    expect(rowIds()).toEqual(['a', 'a1', 'a11', 'a2', 'b', 'b1', 'c']);
  });

  it('allClose · allOpen · openNode', () => {
    const tree = createTree();

    tree.allClose();
    expect(rowIds()).toEqual(['a', 'b', 'c']);

    tree.openNode('a11');
    expect(rowIds()).toEqual(['a', 'a1', 'a11', 'a2', 'b', 'c']);

    tree.allOpen();
    expect(rowIds()).toHaveLength(7);
  });
});

describe('열고 닫을 때 다시 그리는 범위', () => {
  it('화면에 남는 줄은 다시 만들지 않고, 새로 보이는 줄만 만든다', () => {
    const tree = createTree();
    const before = { a: row('a'), a1: row('a1'), b: row('b'), b1: row('b1'), c: row('c') };

    tree.closeNode('a');
    expect(rowIds()).toEqual(['a', 'b', 'b1', 'c']);
    expect(row('a')).toBe(before.a);
    expect(row('a').classList.contains('dt-open')).toBe(false);
    expect(row('b')).toBe(before.b);
    expect(row('c')).toBe(before.c);

    tree.openNode('a');
    expect(rowIds()).toEqual(['a', 'a1', 'a11', 'a2', 'b', 'b1', 'c']);
    expect(row('a')).toBe(before.a);
    expect(row('a').classList.contains('dt-open')).toBe(true);
    expect(row('b1')).toBe(before.b1);
    // 사라졌던 줄은 새로 만든다.
    expect(row('a1')).not.toBe(before.a1);
  });

  it('전체 닫기 · 열기도 남는 줄을 다시 쓴다', () => {
    const tree = createTree();
    const before = { a: row('a'), b: row('b'), c: row('c') };

    tree.allClose();
    expect(rowIds()).toEqual(['a', 'b', 'c']);
    tree.allOpen();

    expect(rowIds()).toEqual(['a', 'a1', 'a11', 'a2', 'b', 'b1', 'c']);
    expect(row('a')).toBe(before.a);
    expect(row('b')).toBe(before.b);
    expect(row('c')).toBe(before.c);
    expect(row('b').classList.contains('dt-open')).toBe(true);
  });

  it('남는 줄의 선택 · focus 표시를 유지한다', () => {
    const tree = createTree();
    tree.setSelectNode('b1');

    tree.closeNode('a');
    tree.openNode('a');

    expect(nodeClass('b1')).toContain('dt-selected');
  });

  it('node 가 많을 때 중간을 닫아도 보이는 범위만큼만 줄을 둔다', () => {
    const items = LARGE(500).concat(Array.from({ length: 50 }, (_, i) => ({ id: `s${i}`, pid: 'n1', text: `sub ${i}` })));
    const tree = createTree({}, items);
    const n0 = row('n0');
    const count = rows().length;

    tree.closeNode('n1');
    expect(row('n0')).toBe(n0);
    expect(rowIds().slice(0, 3)).toEqual(['n0', 'n1', 'n2']);
    expect(rows().length).toBe(count);

    tree.openNode('n1');
    expect(rowIds().slice(0, 3)).toEqual(['n0', 'n1', 's0']);
    // 하위 줄을 보여 주려고 스크롤하면 범위가 조금 달라질 수 있다. 줄이 겹치거나 남지 않는지 확인한다.
    expect(rows().length).toBe(tree.view.endIdx - tree.view.startIdx);
    expect(new Set(rowIds()).size).toBe(rows().length);
  });
});

describe('선택 · focus', () => {
  it('이름을 누르면 선택하고, ctrl 로 여러 개를 선택한다', () => {
    const selectNode = jest.fn();
    const tree = createTree({ multiple: true, selectNode });

    fire(row('b').querySelector('.dt-node-title')!, 'mouseup');
    expect(nodeClass('b')).toContain('dt-selected');
    expect(selectNode).toHaveBeenLastCalledWith({ item: tree.getNodeInfo('b'), element: row('b') });

    fire(row('a2').querySelector('.dt-node-title')!, 'mouseup', { ctrlKey: true });
    expect(ids(tree.getSelectNodes())).toEqual(['a2', 'b']);

    fire(row('c').querySelector('.dt-node-title')!, 'mouseup');
    expect(ids(tree.getSelectNodes())).toEqual(['c']);
    expect(nodeClass('b')).not.toContain('dt-selected');
  });

  it('보이는 범위 밖의 node 를 선택하면 그 줄을 그린다', () => {
    const tree = createTree({}, LARGE(10000));
    expect(row('n9000')).toBeNull();

    tree.setSelectNode('n9000');

    expect(nodeClass('n9000')).toContain('dt-selected');
    expect(row('n0')).toBeNull();
    expect(rows().length).toBeLessThan(60);
  });

  it('다시 그려도 선택 · focus 표시가 남는다', () => {
    const tree = createTree();
    tree.setSelectNode('a2');
    tree.getNodeInfo('b1').focus();

    tree.addNode({ id: 'c1', pid: 'c', text: 'C1' });
    tree.closeNode('a');
    tree.openNode('a');

    expect(nodeClass('a2')).toContain('dt-selected');
    expect(nodeClass('b1')).toContain('dt-focus');
    expect(rowIds()).toContain('c1');
  });

  it('방향키 · End · Home 으로 이동한다', () => {
    const tree = createTree({}, LARGE(10000));
    tree.getNodeInfo('n0').focus();

    pressKey(tree, 'ArrowDown');
    expect(nodeClass('n1')).toContain('dt-focus');

    pressKey(tree, 'End');
    expect(nodeClass('n9999')).toContain('dt-focus');
    expect(row('n0')).toBeNull();

    pressKey(tree, 'Home');
    expect(nodeClass('n0')).toContain('dt-focus');

    pressKey(tree, ' ');
    expect(ids(tree.getSelectNodes())).toEqual(['n0']);
  });
});

describe('체크박스', () => {
  const checkClass = (id: string) => row(id).querySelector('.dt-checkbox')!.className;

  it('누르면 하위 · 상위 node 의 상태가 함께 바뀐다', () => {
    const tree = createTree({ plugins: { checkbox: {} } });

    fire(row('a1').querySelector('.dt-checkbox')!, 'click');
    expect(checkClass('a1')).toContain('dt-checked');
    expect(checkClass('a11')).toContain('dt-checked');
    expect(checkClass('a')).toContain('dt-indeterminate');
    expect(checkClass('a2')).not.toContain('dt-checked');
    expect(ids(tree.getCheckValues())).toEqual(['a', 'a1', 'a11']);

    fire(row('a1').querySelector('.dt-checkbox')!, 'click');
    expect(tree.getCheckValues()).toEqual([]);
    expect(checkClass('a')).not.toContain('dt-indeterminate');
  });

  it('화면에 없는 하위 node 도 체크한다', () => {
    const tree = createTree({ plugins: { checkbox: {} }, openDepth: 0 });
    expect(rowIds()).toEqual(['a', 'b', 'c']);

    fire(row('a').querySelector('.dt-checkbox')!, 'click');
    expect(ids(tree.getCheckValues())).toEqual(['a', 'a1', 'a11', 'a2']);

    tree.openNode('a');
    expect(checkClass('a1')).toContain('dt-checked');
  });

  it('item 의 state.checked 를 하위 · 상위 node 에 반영한다', () => {
    const items = ITEMS().map((item) => (item.id === 'a1' ? { ...item, state: { checked: true } } : item));
    const tree = createTree({ plugins: { checkbox: {} } }, items);

    expect(checkClass('a11')).toContain('dt-checked');
    expect(checkClass('a')).toContain('dt-indeterminate');
    expect(ids(tree.getCheckValues())).toEqual(['a', 'a1', 'a11']);
  });

  it('체크한 자식을 지우면 부모 상태를 다시 계산한다', () => {
    const tree = createTree({ plugins: { checkbox: {} } });
    fire(row('a1').querySelector('.dt-checkbox')!, 'click');

    tree.remove('a1');

    expect(rowIds()).toEqual(['a', 'a2', 'b', 'b1', 'c']);
    expect(checkClass('a')).not.toContain('dt-indeterminate');
    expect(tree.getCheckValues()).toEqual([]);
  });
});

describe('추가 · 삭제 · 이동 · 편집 · 검색', () => {
  it('추가 · 삭제 · 이동한 결과를 그린다', () => {
    const tree = createTree();
    tree.setSelectNode('a11');

    tree.addNode({ id: 'c1', pid: 'c', text: 'C1' });
    expect(rowIds()).toEqual(['a', 'a1', 'a11', 'a2', 'b', 'b1', 'c', 'c1']);

    tree.getNodeInfo('b1').move('child', 'a');
    expect(rowIds()).toEqual(['a', 'a1', 'a11', 'a2', 'b1', 'b', 'c', 'c1']);
    expect(tree.getNodeInfo('b1').depth).toBe(2);

    tree.getNodeInfo('c').move('prev', 'a');
    expect(rowIds().slice(0, 3)).toEqual(['c', 'c1', 'a']);

    tree.remove('a1');
    expect(rowIds()).toEqual(['c', 'c1', 'a', 'a2', 'b1', 'b']);
    // 삭제된 node 는 선택에서 빠진다.
    expect(tree.getSelectNodes()).toEqual([]);
  });

  it('Delete 로 focus node 를 삭제한다', () => {
    const tree = createTree();
    tree.getNodeInfo('b').focus();

    pressKey(tree, 'Delete');

    expect(rowIds()).toEqual(['a', 'a1', 'a11', 'a2', 'c']);
    expect(tree.getNodeInfo('b1')).toBeUndefined();
  });

  it('이름을 편집한다', () => {
    jest.useFakeTimers();
    try {
      const tree = createTree({ plugins: { edit: {} } }, LARGE(10000));

      // 보이는 범위 밖의 node 도 줄을 그린 뒤 편집한다.
      tree.getNodeInfo('n9000').setEdit();
      const input = row('n9000').querySelector<HTMLInputElement>('.dt-input')!;
      input.value = 'changed';
      input.dispatchEvent(new Event('blur'));

      expect(tree.getNodeInfo('n9000').text).toBe('changed');
      expect(row('n9000').querySelector('.dt-node-title span')!.textContent).toBe('changed');
    } finally {
      jest.useRealTimers();
    }
  });

  it('검색하면 상위 node 를 열고 강조한다', () => {
    const tree = createTree({ openDepth: 0 });

    const result = tree.search('A11');
    expect(ids(result)).toEqual(['a11']);
    expect(rowIds()).toEqual(['a', 'a1', 'a11', 'a2', 'b', 'c']);
    expect(nodeClass('a11')).toContain('dt-highlight');
    expect(nodeClass('a11')).toContain('dt-focus');

    expect(tree.search('none')).toEqual([]);
    expect(nodeClass('a11')).not.toContain('dt-highlight');
  });

  it('node 버튼을 그리고 누를 수 있다', () => {
    const click = jest.fn();
    const tree = createTree({ buttons: [{ name: 'remove', title: '삭제', click }] });

    fire(row('b').querySelector('.dt-node-button')!, 'click');

    expect(click).toHaveBeenCalledWith(expect.objectContaining({ name: 'remove', item: tree.getNodeInfo('b') }));
  });
});

describe('request (지연 로딩)', () => {
  it('node 를 열 때 자식을 불러와 그린다', () => {
    const searchNode = jest.fn((node: any) =>
      (node.id === 'a' ? [{ id: 'a1', text: 'A1' }] : [{ id: 'a', pid: '', text: 'A', state: { folder: true } }]));
    const tree = createTree({ items: undefined, plugins: { request: { searchNode } } }, undefined as any);

    expect(rowIds()).toEqual(['a']);

    tree.openNode('a');
    expect(rowIds()).toEqual(['a', 'a1']);
    expect(searchNode).toHaveBeenCalledTimes(2);
  });
});

describe('기존 화면과 같은 결과', () => {
  const scenario = (tree: any) => {
    // 닫힌 node 안의 선택은 기존 화면에서 다시 그릴 때 사라지므로(가상 화면은 유지) 보이는 node 를 선택한다.
    tree.setSelectNode('b1');
    tree.addNode([{ id: 'c1', pid: 'c', text: 'C1' }, { id: 'c2', pid: 'c', text: 'C2' }]);
    tree.getNodeInfo('b1').move('next', 'a1');
    tree.getNodeInfo('c2').move('child', 'b');
    tree.remove('a2');
    tree.closeNode('a1');
    tree.createNode({ id: 'new', pid: 'a', text: 'new' });

    const tops = tree.config.rootNode.childNodes;
    const data = (nodes: any[]): any[] => nodes.map((node) => [node.id, node.depth, node.isOpen, data(node.childNodes)]);
    return { data: data(tops), selected: ids(tree.getSelectNodes()), count: tree.getTreeNodeCount() };
  };

  it('같은 조작을 하면 데이터와 선택이 같다', () => {
    const nested = scenario(createTree({ virtual: false }));
    const virtual = scenario(createTree());

    expect(virtual).toEqual(nested);
  });

  it('화면에 보이는 node 순서가 같다', () => {
    const visibleNested = (tree: any) => {
      scenario(tree);
      return Array.from(document.querySelectorAll<HTMLElement>('#tree li[data-dt-id]'))
        .filter((el) => {
          for (let parent = el.parentElement?.closest('li[data-dt-id]'); parent; parent = parent.parentElement?.closest('li[data-dt-id]')) {
            if (!parent.classList.contains('dt-open')) return false;
          }
          return el.getAttribute('data-dt-id') !== '';
        })
        .map((el) => el.getAttribute('data-dt-id'));
    };

    const nestedIds = visibleNested(createTree({ virtual: false }));
    scenario(createTree());

    expect(rowIds()).toEqual(nestedIds);
  });
});

describe('열기 · 닫기 애니메이션', () => {
  // element.animate 를 흉내 낸다. finish() 를 호출하면 애니메이션이 끝난 것으로 처리한다.
  let animations: any[] = [];
  let rowHeight = 28;
  const originRect = Element.prototype.getBoundingClientRect;
  const closingRows = () => Array.from(document.querySelectorAll<HTMLElement>('#tree .dt-root>li.dt-closing-row'));

  function mockAnimate() {
    animations = [];
    (HTMLElement.prototype as any).animate = function (keyframes: any) {
      const animation: any = { element: this, keyframes, canceled: false, onfinish: null };
      animation.cancel = () => {
        animation.canceled = true;
      };
      animation.finish = () => animation.onfinish?.();
      animations.push(animation);
      return animation;
    };
    // jsdom 은 크기를 계산하지 않으므로 줄 높이를 정해 둔다. (애니메이션 도중의 높이는 rowHeight 로 바꾼다)
    rowHeight = 28;
    Element.prototype.getBoundingClientRect = () => ({ top: 0, left: 0, bottom: rowHeight, right: 100, width: 100, height: rowHeight, x: 0, y: 0, toJSON: () => ({}) });
  }

  afterEach(() => {
    delete (HTMLElement.prototype as any).animate;
    Element.prototype.getBoundingClientRect = originRect;
  });

  it('닫힌 node 를 열면 새로 나온 하위 줄의 높이를 0 에서 늘린다', () => {
    const tree = createTree();
    tree.getNodeInfo('a').close();
    mockAnimate();
    tree.getNodeInfo('a').open();

    expect(rowIds()).toEqual(['a', 'a1', 'a11', 'a2', 'b', 'b1', 'c']);
    expect(animations.map((animation) => animation.element.getAttribute('data-dt-id'))).toEqual(['a1', 'a11', 'a2']);
    expect(animations[0].keyframes[0].height).toBe('0px');
    expect(animations[0].keyframes[1].height).toBe('28px');
  });

  it('화면에 보이는 node 를 펼치면 스크롤하지 않는다 (보고 있던 위치가 그대로 있다)', async () => {
    // n1 의 자식이 한 화면보다 많아도 n1 이 보이고 있으면 옮기지 않는다.
    const items = LARGE(500).concat(Array.from({ length: 50 }, (_, i) => ({ id: `s${i}`, pid: 'n1', text: `sub ${i}` })));
    const tree = createTree({}, items);
    const container = document.querySelector<HTMLElement>('#tree')!;
    tree.getNodeInfo('n1').close();
    container.scrollTop = 0;
    container.dispatchEvent(new Event('scroll'));
    await new Promise((resolve) => setTimeout(resolve, 20));

    mockAnimate();
    tree.getNodeInfo('n1').open();

    // 펼치는 동안에는 스크롤하지 않는다.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(container.scrollTop).toBe(0);

    // 끝난 뒤에도 그대로다.
    animations[animations.length - 1].finish();
    await new Promise((resolve) => setTimeout(resolve, 700));
    expect(container.scrollTop).toBe(0);
    expect(rowIds().slice(0, 3)).toEqual(['n0', 'n1', 's0']);
  });

  it('펼치는 도중에 접으면 스크롤하지 않는다', async () => {
    const items = LARGE(500).concat(Array.from({ length: 50 }, (_, i) => ({ id: `s${i}`, pid: 'n1', text: `sub ${i}` })));
    const tree = createTree({}, items);
    const container = document.querySelector<HTMLElement>('#tree')!;
    tree.getNodeInfo('n1').close();
    container.scrollTop = 0;
    container.dispatchEvent(new Event('scroll'));
    await new Promise((resolve) => setTimeout(resolve, 20));

    mockAnimate();
    tree.getNodeInfo('n1').open();
    const openAnimation = animations[animations.length - 1];
    tree.getNodeInfo('n1').close();

    // 취소된 애니메이션이 뒤늦게 끝나도 스크롤하지 않는다.
    openAnimation.finish();
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(container.scrollTop).toBe(0);
  });

  it('닫으면 줄은 바로 지우고, 사본을 그 자리에 두었다가 높이를 줄인 뒤 지운다', () => {
    const tree = createTree();
    mockAnimate();
    tree.getNodeInfo('a').close();

    // 데이터와 줄은 바로 바뀐다.
    expect(rowIds()).toEqual(['a', 'b', 'b1', 'c']);
    expect(tree.config.dataManager.getViewItemCount()).toBe(4);

    // 사본은 닫은 node 바로 뒤에 있고 id 가 없다.
    expect(closingRows().map((el) => el.textContent)).toEqual(['A1', 'A11', 'A2']);
    expect(row('a').nextElementSibling).toBe(closingRows()[0]);
    expect(closingRows()[2].nextElementSibling).toBe(row('b'));
    expect(animations[0].keyframes[0].height).toBe('28px');
    expect(animations[0].keyframes[1].height).toBe('0px');

    animations[animations.length - 1].finish();
    expect(closingRows()).toEqual([]);
    expect(rowIds()).toEqual(['a', 'b', 'b1', 'c']);
  });

  it('접는 중에 줄을 다시 그리면 사본을 바로 지운다', () => {
    const tree = createTree();
    mockAnimate();
    tree.getNodeInfo('a').close();
    const first = [...animations];

    tree.addNode({ id: 'd', pid: '', text: 'D' });

    expect(closingRows()).toEqual([]);
    expect(first.every((animation) => animation.canceled)).toBe(true);
    expect(rowIds()).toEqual(['a', 'b', 'b1', 'c', 'd']);

    // 취소한 애니메이션이 뒤늦게 끝나도 영향이 없다.
    expect(() => first[first.length - 1].finish()).not.toThrow();
  });

  it('접는 중에 다시 열면 사본을 지우고, 접히던 높이에서 이어서 펼친다', () => {
    const tree = createTree();
    mockAnimate();
    tree.getNodeInfo('a').close();

    // 사본의 높이가 1/4 까지 줄어든 때
    rowHeight = 7;
    animations = [];
    tree.getNodeInfo('a').open();

    expect(closingRows()).toEqual([]);
    expect(rowIds()).toEqual(['a', 'a1', 'a11', 'a2', 'b', 'b1', 'c']);
    expect(animations.map((animation) => animation.element.getAttribute('data-dt-id'))).toEqual(['a1', 'a11', 'a2']);
    expect(animations[0].keyframes[0].opacity).toBe(0.25);
    expect(animations[0].keyframes[1].opacity).toBe(1);
  });

  it('펼치는 중에 접으면 펼쳐지던 높이에서 이어서 접는다 (원래 높이로 튀지 않는다)', () => {
    const tree = createTree();
    tree.getNodeInfo('a').close();
    mockAnimate();
    tree.getNodeInfo('a').open();

    // 줄의 높이가 절반까지 늘어난 때
    rowHeight = 14;
    animations = [];
    tree.getNodeInfo('a').close();

    expect(rowIds()).toEqual(['a', 'b', 'b1', 'c']);
    expect(closingRows()).toHaveLength(3);
    expect(animations[0].keyframes[0].opacity).toBe(0.5);
    expect(animations[0].keyframes[1].opacity).toBe(0);
  });

  it('다른 node 의 애니메이션 높이는 이어받지 않는다', () => {
    const tree = createTree();
    mockAnimate();
    tree.getNodeInfo('a').close();

    rowHeight = 7;
    animations = [];
    tree.getNodeInfo('b').close();

    expect(animations[0].keyframes[0].opacity).toBe(1);
  });

  it('전체 열기 · 닫기와 묶어서 처리하는 동작은 애니메이션을 하지 않는다', () => {
    const tree = createTree();
    mockAnimate();

    tree.allClose();
    tree.allOpen();
    tree.batch(() => {
      tree.getNodeInfo('a').close();
      tree.getNodeInfo('a').open();
    });

    expect(animations).toEqual([]);
    expect(closingRows()).toEqual([]);
  });

  it('하위 node 가 없거나 이미 열린 · 닫힌 node 는 애니메이션을 하지 않는다', () => {
    const tree = createTree();
    mockAnimate();

    tree.getNodeInfo('c').open();
    tree.getNodeInfo('c').close();
    tree.getNodeInfo('a').open();

    expect(animations).toEqual([]);
  });

  it('접는 중에 destroy 해도 오류가 없다', () => {
    const tree = createTree();
    mockAnimate();
    tree.getNodeInfo('a').close();
    const last = animations[animations.length - 1];

    expect(() => {
      tree.destroy();
      last.finish();
    }).not.toThrow();
  });
});
