// node 추가 · 삭제 · 이동 회귀 테스트 : 화면(DOM)과 node 정보(allNode · childNodes)가 어긋나지 않는지 확인한다.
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

function createTree(options: any = {}, items: any[] = ITEMS()) {
  document.body.innerHTML = '<div id="tree"></div>';
  return new Tree('#tree', { items, openDepth: -1, ...options } as any) as any;
}

// node 정보의 자식 id 목록
const childIds = (tree: any, id: any) => tree.getNodeInfo(id).childNodes.map((node: any) => node.id);

// 화면의 자식 id 목록
function domChildIds(tree: any, id: string) {
  return Array.from(tree.getRootElement().querySelectorAll(`[data-dt-id="${id}"]>.dt-children>li`)).map((el: any) =>
    el.getAttribute('data-dt-id'));
}

const nodeLi = (tree: any, id: string) => tree.getRootElement().querySelector(`[data-dt-id="${id}"]`) as HTMLElement;

// 접기 표시가 보이는지 여부
const hasExpander = (tree: any, id: string) => nodeLi(tree, id).querySelector(':scope>.dt-node .dt-expander.dt-visible') != null;

const iconClass = (tree: any, id: string) => nodeLi(tree, id).querySelector(':scope>.dt-node i.dt-icon')!.className;

const inDom = (tree: any, id: any) => tree.getRootElement().querySelector(`[data-dt-id="${id}"]`) != null;

const pressKey = (target: Element, key: string) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

beforeAll(() => {
  (globalThis as any).requestAnimationFrame = (fn: any) => setTimeout(fn, 0);
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('root id 가 빈 값(기본값)일 때 다시 그리기', () => {
  it('parentId 없이 addNode 한 node 가 화면에 나온다', () => {
    const tree = createTree();
    tree.addNode({ id: 'n1', pid: '', text: 'N1' });
    tree.addNode({ id: 'n2', pid: 'a', text: 'N2' });

    expect(domChildIds(tree, '')).toEqual(['a', 'b', 'c', 'n1']);
    expect(domChildIds(tree, 'a')).toEqual(['a1', 'a2', 'a3', 'n2']);
  });

  it('parentId 를 root id 로 지정한 addNode 도 화면에 나온다', () => {
    const tree = createTree();
    tree.addNode({ id: 'n1', pid: '', text: 'N1' }, '');

    expect(inDom(tree, 'n1')).toBe(true);
  });

  it('createNode 한 node 가 선택 node 아래에 나온다', () => {
    const tree = createTree();
    tree.setSelectNode('b');
    const node = tree.createNode({ text: 'new' });

    expect(node.pid).toBe('b');
    expect(domChildIds(tree, 'b')).toEqual(['b1', 'b2', node.id]);
  });

  it('최상위로 move 한 node 가 화면에 남는다', () => {
    const tree = createTree();
    tree.getNodeInfo('a1').move('prev', 'b');

    expect(childIds(tree, '')).toEqual(['a', 'a1', 'b', 'c']);
    expect(domChildIds(tree, '')).toEqual(['a', 'a1', 'b', 'c']);
    expect(domChildIds(tree, 'a')).toEqual(['a2', 'a3']);
  });
});

describe('addNode', () => {
  it('닫힌 node 에 추가하면 부모가 열려 추가한 node 가 나온다', () => {
    const tree = createTree({ openDepth: 0 });
    const node = tree.createNode({ pid: 'a', text: 'new' });

    expect(tree.getNodeInfo('a').isOpen).toBe(true);
    expect(inDom(tree, node.id)).toBe(true);
  });

  it('추가한 node 의 부모만 다시 그려 다른 node 의 선택 표시가 남는다', () => {
    const tree = createTree();
    tree.setSelectNode('b1');
    tree.addNode({ id: 'n1', pid: 'a', text: 'N1' });
    tree.addNode({ id: 'n2', pid: '', text: 'N2' });

    expect(tree.getSelectNodes().map((node: any) => node.id)).toEqual(['b1']);
  });

  it('기존 id 를 다른 부모로 추가하면 이전 부모에서 빠지고 새 부모의 자식은 그대로 남는다', () => {
    const tree = createTree();
    tree.addNode({ id: 'a1', pid: 'b', text: 'A1' });

    expect(childIds(tree, 'a')).toEqual(['a2', 'a3']);
    expect(childIds(tree, 'b')).toEqual(['b1', 'b2', 'a1']);
    expect(domChildIds(tree, 'a')).toEqual(['a2', 'a3']);
    expect(domChildIds(tree, 'b')).toEqual(['b1', 'b2', 'a1']);
    expect(tree.getNodeInfo('a1').depth).toBe(tree.getNodeInfo('b1').depth);
  });

  it('기존 id 를 같은 부모로 추가하면 순서와 개수가 그대로다', () => {
    const tree = createTree();
    tree.addNode({ id: 'a2', pid: 'a', text: 'A2' });

    expect(childIds(tree, 'a')).toEqual(['a1', 'a2', 'a3']);
  });

  it('열었다 닫은 폴더는 부모를 다시 그린 뒤에도 열면 자식이 나온다', () => {
    const tree = createTree({ openDepth: 0 });
    tree.openNode('a');
    tree.closeNode('a');
    tree.getNodeInfo('c').move('prev', 'a'); // root 의 자식을 다시 그린다
    tree.openNode('a');

    expect(domChildIds(tree, 'a')).toEqual(['a1', 'a2', 'a3']);
  });
});

describe('remove', () => {
  it('부모를 삭제하면 하위 node 정보도 지워진다', () => {
    const tree = createTree();
    tree.remove('a');

    expect(tree.getNodeInfo('a')).toBeUndefined();
    expect(tree.getNodeInfo('a1')).toBeUndefined();
    expect(tree.getTreeNodeCount()).toBe(4);
  });

  it('삭제한 부모의 자식 id 를 다른 부모에 다시 추가해도 그 부모의 자식이 바뀌지 않는다', () => {
    const tree = createTree();
    tree.remove('a');
    tree.addNode({ id: 'a1', pid: 'b', text: 'A1' });

    expect(childIds(tree, 'b')).toEqual(['b1', 'b2', 'a1']);
    expect(domChildIds(tree, 'b')).toEqual(['b1', 'b2', 'a1']);
  });

  it('같은 node 를 두 번 삭제해도 형제가 지워지지 않는다', () => {
    const tree = createTree();
    const node = tree.getNodeInfo('a1');
    node.remove();
    node.remove();

    expect(childIds(tree, 'a')).toEqual(['a2', 'a3']);
    expect(domChildIds(tree, 'a')).toEqual(['a2', 'a3']);
  });

  it('선택 node 를 삭제한 뒤 createNode 하면 root 아래에 나온다', () => {
    const tree = createTree();
    tree.setSelectNode('a1');
    tree.remove('a1');
    const node = tree.createNode({ text: 'new' });

    expect(node.pid).toBe('');
    expect(inDom(tree, node.id)).toBe(true);
  });
});

describe('Space 키', () => {
  it('브라우저 기본 동작(스크롤)을 막고 focus node 를 선택한다', () => {
    const tree = createTree();
    tree.setSelectNode('a1');
    tree.getNodeInfo('a2').focus();
    const notCanceled = pressKey(tree.getRootElement(), ' ');

    expect(notCanceled).toBe(false);
    expect(tree.getSelectNodes().map((node: any) => node.id)).toEqual(['a2']);
  });

  it('선택한 node 가 없어도 기본 동작을 막는다', () => {
    const tree = createTree();

    expect(pressKey(tree.getRootElement(), ' ')).toBe(false);
    expect(tree.getSelectNodes()).toEqual([]);
  });

  it('이름 편집 input 에서는 막지 않는다 (공백을 입력할 수 있다)', () => {
    jest.useFakeTimers();
    try {
      const tree = createTree({ plugins: { edit: {} } });
      tree.getNodeInfo('a1').setEdit();

      expect(pressKey(tree.getRootElement().querySelector('.dt-input'), ' ')).toBe(true);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('Delete 키', () => {
  it('선택한 node 가 없을 때(처음 상태) 눌러도 tree 가 지워지지 않는다', () => {
    const tree = createTree();
    pressKey(tree.getRootElement(), 'Delete');

    expect(domChildIds(tree, '')).toEqual(['a', 'b', 'c']);
  });

  it('두 번 눌러도 선택한 node 하나만 삭제된다', () => {
    const tree = createTree();
    tree.setSelectNode('a1');
    pressKey(tree.getRootElement(), 'Delete');
    pressKey(tree.getRootElement(), 'Delete');

    expect(childIds(tree, 'a')).toEqual(['a2', 'a3']);
    expect(domChildIds(tree, 'a')).toEqual(['a2', 'a3']);
  });

  it('state.selected 로 지정한 node 를 삭제한다', () => {
    const items = ITEMS();
    (items[1] as any).state = { selected: true };
    const tree = createTree({}, items);
    pressKey(tree.getRootElement(), 'Delete');

    expect(childIds(tree, 'a')).toEqual(['a2', 'a3']);
  });

  it('이름 편집 input 에서 누르면 node 를 삭제하지 않는다', () => {
    jest.useFakeTimers();
    try {
      const tree = createTree({ plugins: { edit: {} } });
      tree.setSelectNode('a1');
      tree.getNodeInfo('a1').setEdit();
      const input = tree.getRootElement().querySelector('.dt-input');
      pressKey(input, 'Delete');

      expect(inDom(tree, 'a1')).toBe(true);
      expect(childIds(tree, 'a')).toEqual(['a1', 'a2', 'a3']);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('move', () => {
  it('자신의 하위 node 로는 이동하지 않는다', () => {
    const tree = createTree();

    expect(tree.getNodeInfo('a').move('child', 'a1')).toBe(false);
    expect(tree.getNodeInfo('a').move('next', 'a')).toBe(false);
    expect(childIds(tree, '')).toEqual(['a', 'b', 'c']);
    expect(inDom(tree, 'a')).toBe(true);
  });

  it('root node 의 앞 · 뒤로는 이동하지 않고 node 가 남는다', () => {
    const tree = createTree({ enableRootNode: true });

    expect(tree.getNodeInfo('a1').move('prev', '')).toBe(false);
    expect(childIds(tree, 'a')).toEqual(['a1', 'a2', 'a3']);
    expect(inDom(tree, 'a1')).toBe(true);
  });

  it('없는 node · 잘못된 위치는 node 를 떼어 내기 전에 오류를 낸다', () => {
    const tree = createTree();

    expect(() => tree.getNodeInfo('a1').move('prev', 'none')).toThrow();
    expect(() => tree.getNodeInfo('a1').move('inside', 'b')).toThrow();
    expect(childIds(tree, 'a')).toEqual(['a1', 'a2', 'a3']);
    expect(inDom(tree, 'a1')).toBe(true);
  });

  it('숫자 id 를 문자열로 넘겨도 지정한 위치로 이동한다', () => {
    const items = [1, 2, 3, 4].map((id) => ({ id, pid: '', text: `${id}` }));
    const tree = createTree({}, items);
    tree.getNodeInfo(4).move('prev', '1');

    expect(childIds(tree, '')).toEqual([4, 1, 2, 3]);
  });

  it('이동해도 다른 node 의 선택 표시가 남는다', () => {
    const tree = createTree();
    tree.setSelectNode('a2');
    tree.getNodeInfo('a1').move('next', 'a3');

    expect(domChildIds(tree, 'a')).toEqual(['a2', 'a3', 'a1']);
    expect(tree.getSelectNodes().map((node: any) => node.id)).toEqual(['a2']);
  });
});

describe('자식으로 이동한 node 표시', () => {
  it('닫힌 폴더로 옮기면 폴더가 열려 옮긴 node 가 보인다', () => {
    const tree = createTree({ openDepth: 0 });
    tree.getNodeInfo('c').move('child', 'a');

    expect(tree.getNodeInfo('a').isOpen).toBe(true);
    expect(nodeLi(tree, 'a').classList.contains('dt-open')).toBe(true);
    expect(domChildIds(tree, 'a')).toEqual(['a1', 'a2', 'a3', 'c']);
  });

  it('자식이 없던 node 로 옮기면 폴더로 바뀌고 열린다', () => {
    const tree = createTree({ openDepth: 0 });
    tree.getNodeInfo('b').move('child', 'c');

    expect(tree.getNodeInfo('c').isOpen).toBe(true);
    expect(hasExpander(tree, 'c')).toBe(true);
    expect(iconClass(tree, 'c')).toContain('dt-folder');
    expect(domChildIds(tree, 'c')).toEqual(['b']);
  });
});

describe('자식이 빠진 부모 표시', () => {
  it('마지막 자식을 옮기면 이전 부모가 일반 node 로 바뀐다', () => {
    const tree = createTree();
    tree.getNodeInfo('b1').move('child', 'c');
    expect(hasExpander(tree, 'b')).toBe(true);

    tree.getNodeInfo('b2').move('child', 'c');
    expect(hasExpander(tree, 'b')).toBe(false);
    expect(iconClass(tree, 'b')).toContain('dt-file');
    expect(iconClass(tree, 'b')).not.toContain('dt-folder');
  });

  it('마지막 자식을 삭제하면 부모가 일반 node 로 바뀐다', () => {
    const tree = createTree();
    tree.remove('b1', 'b2');

    expect(hasExpander(tree, 'b')).toBe(false);
    expect(iconClass(tree, 'b')).toContain('dt-file');
  });

  it('state.folder 로 지정한 폴더는 자식이 없어도 폴더로 남는다', () => {
    const items = ITEMS();
    (items[4] as any).state = { folder: true };
    const tree = createTree({}, items);
    tree.remove('b1', 'b2');

    expect(hasExpander(tree, 'b')).toBe(true);
    expect(iconClass(tree, 'b')).toContain('dt-folder');
  });
});

describe('체크박스 : 자식이 빠진 부모의 체크 상태', () => {
  const CHECKED = 1;
  const UNCHECKED = 2;
  const INDETERMINATE = 3;

  const checkboxClass = (tree: any, id: string) => nodeLi(tree, id).querySelector(':scope>.dt-node .dt-checkbox')!.className;

  function createCheckTree(checkedId: string) {
    const items = ITEMS();
    (items.find((item) => item.id === checkedId) as any).state = { checked: true };
    return createTree({ plugins: { checkbox: {} } }, items);
  }

  it('체크된 자식 하나가 다른 곳으로 가면 일부 선택이 해제된다', () => {
    const tree = createCheckTree('b1');
    expect(tree.getNodeInfo('b').checkState).toBe(INDETERMINATE);

    tree.getNodeInfo('b1').move('child', 'c');

    expect(tree.getNodeInfo('b').checkState).toBe(UNCHECKED);
    expect(checkboxClass(tree, 'b')).not.toContain('dt-indeterminate');
    expect(tree.getCheckValues().map((node: any) => node.id)).toEqual(['c', 'b1']);
  });

  it('체크되지 않은 자식을 삭제하면 남은 자식 기준으로 전체 선택이 된다', () => {
    const tree = createCheckTree('b1');
    tree.remove('b2');

    expect(tree.getNodeInfo('b').checkState).toBe(CHECKED);
    expect(checkboxClass(tree, 'b')).toContain('dt-checked');
  });

  it('체크된 자식을 삭제하면 남은 자식 기준으로 선택이 해제된다', () => {
    const tree = createCheckTree('b1');
    tree.remove('b1');

    expect(tree.getNodeInfo('b').checkState).toBe(UNCHECKED);
    expect(checkboxClass(tree, 'b')).not.toContain('dt-indeterminate');
  });

  it('일부 선택인 node 의 자식이 모두 없어지면 선택이 해제된다', () => {
    const tree = createTree({ plugins: { checkbox: {} } }, [
      { id: 'p', pid: '', text: 'P' },
      { id: 'p1', pid: 'p', text: 'P1' },
      { id: 'p11', pid: 'p1', text: 'P11', state: { checked: true } },
      { id: 'p12', pid: 'p1', text: 'P12' },
    ]);
    expect(tree.getNodeInfo('p').checkState).toBe(INDETERMINATE);

    tree.remove('p1');

    expect(tree.getNodeInfo('p').checkState).toBe(UNCHECKED);
    expect(checkboxClass(tree, 'p')).not.toContain('dt-indeterminate');
  });
});

describe('부모를 찾지 못한 item', () => {
  it('자식이 부모보다 먼저 오는 flat 데이터도 부모 아래에 나온다', () => {
    const tree = createTree({}, [
      { id: 'x2', pid: 'x1', text: 'X2' },
      { id: 'x1', pid: 'x', text: 'X1' },
      { id: 'x', pid: '', text: 'X' },
    ]);

    expect(domChildIds(tree, '')).toEqual(['x']);
    expect(domChildIds(tree, 'x')).toEqual(['x1']);
    expect(domChildIds(tree, 'x1')).toEqual(['x2']);
    expect(tree.getNodeInfo('x2').depth).toBe(tree.getNodeInfo('x').depth + 2);
  });

  it('부모가 나중 addNode 로 추가되면 그때 붙는다', () => {
    const tree = createTree();
    tree.addNode({ id: 'z1', pid: 'z', text: 'Z1' });

    expect(tree.getNodeInfo('z1')).toBeUndefined();
    expect(inDom(tree, 'z1')).toBe(false);

    tree.addNode({ id: 'z', pid: '', text: 'Z' });

    expect(childIds(tree, 'z')).toEqual(['z1']);
    expect(inDom(tree, 'z1')).toBe(true);
  });

  it('같은 id 를 부모 없이 여러 번 추가해도 한 번만 붙는다', () => {
    const tree = createTree();
    tree.addNode({ id: 'z1', pid: 'z', text: 'old' });
    tree.addNode({ id: 'z1', pid: 'z', text: 'new' });
    tree.addNode({ id: 'z', pid: '', text: 'Z' });

    expect(childIds(tree, 'z')).toEqual(['z1']);
    expect(tree.getNodeInfo('z1').text).toBe('new');
  });

  it('children 의 item 에 pid 가 없으면 감싸고 있는 node 가 부모다', () => {
    const tree = createTree({}, [
      { id: 'p', pid: '', text: 'P', children: [{ id: 'p1', text: 'P1', children: [{ id: 'p2', text: 'P2' }] }] },
    ]);

    expect(domChildIds(tree, 'p')).toEqual(['p1']);
    expect(domChildIds(tree, 'p1')).toEqual(['p2']);
    expect(tree.getNodeInfo('p2').pid).toBe('p1');
  });
});

describe('기존 id 로 addNode', () => {
  it('text 가 새 값으로 바뀌고 열림 상태와 자식은 그대로다', () => {
    const tree = createTree();
    tree.addNode({ id: 'a', pid: '', text: 'CHANGED' });

    expect(tree.getNodeInfo('a').text).toBe('CHANGED');
    expect(nodeLi(tree, 'a').querySelector(':scope>.dt-node .dt-node-title > span')!.textContent).toBe('CHANGED');
    expect(tree.getNodeInfo('a').isOpen).toBe(true);
    expect(domChildIds(tree, 'a')).toEqual(['a1', 'a2', 'a3']);
    expect(domChildIds(tree, '')).toEqual(['a', 'b', 'c']);
  });
});

describe('changeNodeInfo', () => {
  it('자신의 text · 아이콘만 바꾸고 하위 node 는 바꾸지 않는다', () => {
    const tree = createTree();
    const node = tree.getNodeInfo('a');
    node.text = 'A changed';
    tree.changeNodeInfo(node);

    expect(nodeLi(tree, 'a').querySelector(':scope>.dt-node .dt-node-title > span')!.textContent).toBe('A changed');
    expect(nodeLi(tree, 'a1').querySelector('.dt-node-title > span')!.textContent).toBe('A1');
    expect(hasExpander(tree, 'a')).toBe(true);
    expect(hasExpander(tree, 'a1')).toBe(false);
  });
});

describe('열기 · 닫기 애니메이션', () => {
  // element.animate 를 흉내 낸다. finish() 를 호출하면 애니메이션이 끝난 것으로 처리한다.
  let animations: any[] = [];

  function mockAnimate() {
    animations = [];
    (HTMLElement.prototype as any).animate = function (keyframes: any) {
      const animation: any = { keyframes, canceled: false, onfinish: null };
      animation.cancel = () => {
        animation.canceled = true;
      };
      animation.finish = () => animation.onfinish?.();
      animations.push(animation);
      return animation;
    };
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', { configurable: true, get: () => 72 });
  }

  afterEach(() => {
    delete (HTMLElement.prototype as any).animate;
    delete (HTMLElement.prototype as any).scrollHeight;
  });

  it('animate 를 쓸 수 없으면 바로 열고 닫는다', () => {
    const tree = createTree({ openDepth: 0 });
    tree.openNode('a');
    expect(nodeLi(tree, 'a').className).toBe('dt-open');

    tree.closeNode('a');
    expect(nodeLi(tree, 'a').className).toBe('');
  });

  it('닫는 동안 dt-closing 으로 자식 영역을 표시하고 끝나면 지운다', () => {
    const tree = createTree();
    mockAnimate();
    tree.closeNode('a');

    expect(tree.getNodeInfo('a').isOpen).toBe(false);
    expect(nodeLi(tree, 'a').className).toBe('dt-closing');
    expect(animations[0].keyframes.map((frame: any) => frame.height)).toEqual(['72px', '0px']);

    animations[0].finish();
    expect(nodeLi(tree, 'a').className).toBe('');
  });

  it('닫히는 중에 다시 열면 닫는 애니메이션을 취소하고 연다', () => {
    const tree = createTree();
    mockAnimate();
    tree.closeNode('a');
    tree.openNode('a');

    expect(animations[0].canceled).toBe(true);
    expect(nodeLi(tree, 'a').className).toBe('dt-open');

    // 취소된 애니메이션이 뒤늦게 끝나도 상태를 바꾸지 않는다.
    animations[0].finish();
    animations[1].finish();
    expect(nodeLi(tree, 'a').className).toBe('dt-open');
  });

  it('전체 열기 · 닫기는 애니메이션 없이 바로 처리한다', () => {
    const tree = createTree();
    mockAnimate();
    tree.allClose();
    expect(nodeLi(tree, 'a').className).toBe('');

    tree.allOpen();
    expect(nodeLi(tree, 'a').className).toBe('dt-open');
    expect(animations).toEqual([]);
  });
});
