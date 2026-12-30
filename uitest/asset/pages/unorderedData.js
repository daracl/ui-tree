// 순서가 섞인 flat 데이터 : 자식이 부모보다 먼저 와도 부모 아래에 붙는다.
document.addEventListener('DOMContentLoaded', () => {
  const items = TREE_DATA.unordered();
  // 부모(late)가 아직 없는 item. 부모가 추가될 때까지 화면에 나오지 않는다.
  items.push({ id: 'late-child', pid: 'late', text: '나중에 붙는 node' });

  const tree = Daracl.tree.create('#tree', { items, openDepth: -1 });
  uitest.log('item 순서', items.map((item) => item.id).join(', '));
  uitest.showState(tree);

  uitest.actions({
    addParent: () => {
      tree.addNode({ id: 'late', pid: '', text: '나중에 추가한 부모' });
      uitest.log('addNode', 'late', '→ late-child 가 함께 나타나야 한다');
      uitest.showState(tree);
    },
  });
});
