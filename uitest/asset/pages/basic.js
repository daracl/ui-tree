// 기본 tree : flat 데이터와 openDepth, click · dblclick · selectNode 콜백
document.addEventListener('DOMContentLoaded', () => {
  let tree;

  function create() {
    tree = Daracl.tree.create('#tree', {
      items: TREE_DATA.flat(),
      openDepth: Number(document.getElementById('openDepth').value),
      click: ({ item }) => uitest.log('click', item),
      dblclick: ({ item }) => uitest.log('dblclick', item),
      selectNode: ({ item }) => uitest.log('selectNode', item),
    });
    uitest.log('생성', `node ${tree.getTreeNodeCount()}개`);
  }

  document.getElementById('openDepth').addEventListener('change', create);
  uitest.actions({
    count: () => uitest.log('getTreeNodeCount', tree.getTreeNodeCount(), '/ 소스 아래', tree.getTreeNodeCount('src')),
    list: () => uitest.log('getNodeList', tree.getNodeList().map((node) => node.id).join(', ')),
  });

  create();
});
