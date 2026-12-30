// 다중 선택 drag & drop : 선택한 node 를 drag 하면 선택한 node 전체가 순서대로 이동한다.
document.addEventListener('DOMContentLoaded', () => {
  let tree;
  const refresh = () => uitest.showState(tree);

  function create() {
    tree = Daracl.tree.create('#tree', {
      items: TREE_DATA.flat(),
      openDepth: -1,
      multiple: true,
      plugins: {
        dnd: {
          start: ({ item, selectNodes }) => uitest.log('start', item, '함께 이동', selectNodes),
          drop: ({ item, dropItem, position }) => {
            uitest.log('drop', item, position, dropItem);
            setTimeout(refresh);
          },
        },
      },
      click: () => refresh(),
    });
    refresh();
  }

  uitest.actions({ reset: create });
  create();
});
