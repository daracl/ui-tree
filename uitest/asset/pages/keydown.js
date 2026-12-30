// 키보드 조작 : 방향키 · Enter · Space · F2 · Delete
document.addEventListener('DOMContentLoaded', () => {
  const tree = Daracl.tree.create('#tree', {
    items: TREE_DATA.flat(),
    openDepth: -1,
    plugins: { keydown: {}, edit: {} },
    selectNode: ({ item }) => uitest.log('selectNode', item),
    focusNode: ({ item }) => uitest.log('focusNode', item),
  });

  const treeElement = document.getElementById('tree');
  treeElement.addEventListener('scroll', () => {
    document.getElementById('scrollTop').textContent = Math.round(treeElement.scrollTop);
  });
  treeElement.addEventListener('keydown', (event) => {
    if (event.target.tagName !== 'INPUT') uitest.log('key', JSON.stringify(event.key));
  });

  tree.setSelectNode('docs');
});
