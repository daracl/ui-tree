// 선택 : 단일 · 다중(Ctrl + click) 선택, setSelectNode, getSelectNodes
document.addEventListener('DOMContentLoaded', () => {
  let tree;

  function create() {
    tree = Daracl.tree.create('#tree', {
      items: TREE_DATA.flat(),
      openDepth: 1,
      multiple: document.getElementById('multiple').checked,
      selectNode: ({ item }) => uitest.log('selectNode', item),
    });
  }

  document.getElementById('multiple').addEventListener('change', create);
  uitest.actions({
    get: () => uitest.log('getSelectNodes', tree.getSelectNodes()),
    set: () => {
      tree.setSelectNode('src-utils-date');
      uitest.log('setSelectNode', 'src-utils-date', '(닫힌 상위 node 가 열린다)');
    },
  });

  create();
});
