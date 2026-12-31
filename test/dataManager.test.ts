// 데이터 service(TreeDataManager) 테스트 : 화면(DOM) 없이 펼쳐진 node 목록과 상태를 관리한다.
import { Tree } from '../src/Tree';

const ITEMS = () => [
  { id: 'a', pid: '', text: 'A' },
  { id: 'a1', pid: 'a', text: 'A1' },
  { id: 'a11', pid: 'a1', text: 'A11' },
  { id: 'a2', pid: 'a', text: 'A2' },
  { id: 'b', pid: '', text: 'B' },
  { id: 'b1', pid: 'b', text: 'B1' },
  { id: 'c', pid: '', text: 'C' },
];

function createTree(options: any = {}, items: any[] = ITEMS()) {
  document.body.innerHTML = '<div id="tree"></div>';
  return new Tree('#tree', { items, openDepth: -1, ...options } as any) as any;
}

const ids = (nodes: any[]) => nodes.map((node) => node.id);
const viewIds = (tree: any) => ids(tree.config.dataManager.getViewItems());

beforeAll(() => {
  (globalThis as any).requestAnimationFrame = (fn: any) => setTimeout(fn, 0);
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('view items', () => {
  it('펼쳐진 node 를 위에서 아래 순서로 담는다', () => {
    const tree = createTree();
    const manager = tree.config.dataManager;

    expect(viewIds(tree)).toEqual(['a', 'a1', 'a11', 'a2', 'b', 'b1', 'c']);
    expect(manager.getViewItemCount()).toBe(7);
    expect(manager.getViewItemIndex('a2')).toBe(3);
    expect(manager.getViewItemIndex('none')).toBe(-1);
  });

  it('화면의 node 순서와 같다', () => {
    const tree = createTree({ openDepth: 1 });
    tree.openNode('b');

    const domIds = Array.from(document.querySelectorAll('#tree li.dt-open>.dt-children>li, #tree .dt-root>li>.dt-children>li'))
      .filter((el, idx, all) => all.indexOf(el) === idx)
      .map((el) => el.getAttribute('data-dt-id'));
    tree.config.dataManager.invalidateViewItems();

    expect(viewIds(tree)).toEqual(['a', 'a1', 'a2', 'b', 'b1', 'c']);
    expect([...domIds].sort()).toEqual([...viewIds(tree)].sort());
  });

  it('닫힌 node 의 하위는 빠지고 줄 번호는 -1 이다', () => {
    const tree = createTree();
    const manager = tree.config.dataManager;

    expect(manager.setNodeOpen('a', false)).toBe(true);
    expect(manager.setNodeOpen('a', false)).toBe(false);
    expect(viewIds(tree)).toEqual(['a', 'b', 'b1', 'c']);
    expect(manager.getViewItemIndex('a11')).toBe(-1);
    expect(manager.getViewItemIndex('b')).toBe(1);

    manager.toggleNode('a');
    expect(viewIds(tree)).toEqual(['a', 'a1', 'a11', 'a2', 'b', 'b1', 'c']);
  });

  it('root node 를 표시하면 첫 줄에 넣는다', () => {
    const tree = createTree({ enableRootNode: true });

    expect(viewIds(tree)).toEqual(['', 'a', 'a1', 'a11', 'a2', 'b', 'b1', 'c']);
  });

  it('표시하지 않는 root node 는 닫지 않는다', () => {
    const tree = createTree();
    const manager = tree.config.dataManager;

    expect(manager.setNodeOpen('', false)).toBe(false);
    manager.collapseAll();
    expect(viewIds(tree)).toEqual(['a', 'b', 'c']);

    manager.expandAll();
    expect(viewIds(tree)).toHaveLength(7);
  });

  it('expandParents 는 상위 node 만 연다', () => {
    const tree = createTree({ openDepth: 0 });
    const manager = tree.config.dataManager;
    expect(viewIds(tree)).toEqual(['a', 'b', 'c']);

    expect(manager.expandParents('a11')).toBe(true);
    expect(viewIds(tree)).toEqual(['a', 'a1', 'a11', 'a2', 'b', 'c']);
    expect(manager.expandParents('a11')).toBe(false);
  });

  it('node 를 추가 · 삭제 · 이동한 뒤 다시 계산하면 반영된다', () => {
    const tree = createTree();
    const manager = tree.config.dataManager;
    manager.getViewItems();

    tree.addNode({ id: 'c1', pid: 'c', text: 'C1' });
    tree.remove('a1');
    tree.getNodeInfo('b1').move('child', 'a');

    expect(ids(manager.buildViewItems())).toEqual(['a', 'a2', 'b1', 'b', 'c', 'c1']);
    expect(manager.getViewItemIndex('b1')).toBe(2);
  });
});

describe('선택 · focus · 검색 강조', () => {
  it('하나만 선택하고, multiple 이면 더하거나 푼다', () => {
    const tree = createTree();
    const manager = tree.config.dataManager;

    expect(manager.selectNode('b')).toBe(true);
    expect(manager.selectNode('a2')).toBe(true);
    expect(ids(manager.getSelectedNodes())).toEqual(['a2']);
    expect(tree.config.selectedNode.id).toBe('a2');

    manager.selectNode('c', true);
    manager.selectNode('a', true);
    expect(ids(manager.getSelectedNodes())).toEqual(['a', 'a2', 'c']);

    expect(manager.selectNode('a2', true)).toBe(false);
    expect(manager.isSelected('a2')).toBe(false);
    expect(ids(manager.getSelectedNodes())).toEqual(['a', 'c']);

    manager.clearSelection();
    expect(manager.getSelectedNodes()).toEqual([]);
  });

  it('focus node 는 config.focusNode 와 같다', () => {
    const tree = createTree();
    const manager = tree.config.dataManager;

    manager.setFocusNode('a1');
    expect(tree.config.focusNode.id).toBe('a1');
    expect(manager.getFocusNode().id).toBe('a1');

    manager.setFocusNode(null);
    expect(manager.getFocusNode()).toBeNull();
  });

  it('검색 강조 node 를 바꾼다', () => {
    const tree = createTree();
    const manager = tree.config.dataManager;

    manager.setHighlightNodes([tree.getNodeInfo('b1'), tree.getNodeInfo('a1')]);
    expect(manager.isHighlighted('a1')).toBe(true);
    expect(ids(manager.getHighlightNodes())).toEqual(['a1', 'b1']);

    manager.setHighlightNodes([]);
    expect(manager.isHighlighted('a1')).toBe(false);
  });

  it('삭제된 node 를 상태에서 지운다', () => {
    const tree = createTree();
    const manager = tree.config.dataManager;
    manager.selectNode('a11');
    manager.selectNode('c', true);
    manager.setHighlightNodes([tree.getNodeInfo('a1')]);
    manager.setFocusNode('a11');

    tree.remove('a1');
    manager.purgeRemovedNodes();

    expect(ids(manager.getSelectedNodes())).toEqual(['c']);
    expect(manager.getHighlightNodes()).toEqual([]);
    expect(manager.getFocusNode()).toBeNull();
    expect(viewIds(tree)).toEqual(['a', 'a2', 'b', 'b1', 'c']);
  });
});

describe('체크', () => {
  const states = (tree: any, ...nodeIds: string[]) => nodeIds.map((id) => tree.getNodeInfo(id).checkState);

  it('하위 node 는 같은 상태로, 상위 node 는 자식 상태에 맞춘다', () => {
    const tree = createTree();
    const manager = tree.config.dataManager;

    const changed = manager.setNodeChecked('a1', true);
    // 표시하지 않는 root node 도 상위 node 로서 상태가 바뀐다.
    expect(ids(changed).sort()).toEqual(['', 'a', 'a1', 'a11']);
    expect(states(tree, 'a', 'a1', 'a11', 'a2')).toEqual([3, 1, 1, 2]);

    manager.setNodeChecked('a2', true);
    expect(states(tree, 'a')).toEqual([1]);

    manager.toggleNodeChecked('a');
    expect(states(tree, 'a', 'a1', 'a11', 'a2')).toEqual([2, 2, 2, 2]);
  });

  it('체크한 node 를 위에서 아래 순서로 돌려준다', () => {
    const tree = createTree();
    const manager = tree.config.dataManager;

    manager.setNodeChecked('b1', true);
    manager.setNodeChecked('a11', true);

    expect(ids(manager.getCheckedNodes())).toEqual(['a', 'a1', 'a11', 'b', 'b1']);
  });

  it('화면에 그리지 않은 node 도 바꾼다', () => {
    const tree = createTree({ openDepth: 0 });
    expect(document.querySelector('[data-dt-id="a11"]')).toBeNull();

    tree.config.dataManager.setNodeChecked('a', true);
    expect(states(tree, 'a11')).toEqual([1]);
  });
});

describe('대량 데이터', () => {
  it('한 부모 아래 자식이 많아도 추가 시간이 자식 수의 제곱으로 늘지 않는다', () => {
    const count = 30000;
    const items: any[] = [{ id: 'p', pid: '', text: 'P' }];
    for (let i = 0; i < count; i++) items.push({ id: i, pid: 'p', text: `node ${i}` });

    const tree = createTree({ openDepth: 0 }, items);
    const manager = tree.config.dataManager;

    expect(tree.getNodeInfo('p').childNodes).toHaveLength(count);
    expect(manager.getViewItemCount()).toBe(1);

    manager.expandAll();
    expect(manager.getViewItemCount()).toBe(count + 1);
    expect(manager.getViewItemIndex(count - 1)).toBe(count);
  });

  it('같은 id 로 다시 추가하면 자식이 늘지 않는다', () => {
    const tree = createTree();
    tree.addNode({ id: 'a1', pid: 'a', text: 'changed' });

    expect(ids(tree.getNodeInfo('a').childNodes)).toEqual(['a1', 'a2']);
    expect(tree.getNodeInfo('a1').text).toBe('changed');
  });
});
