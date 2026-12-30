// drag & drop 기본 : 앞 · 뒤 · 자식 위치로 이동한다.
document.addEventListener('DOMContentLoaded', () => {
  let tree;
  const refresh = () => uitest.showState(tree);

  function create() {
    tree = Daracl.tree.create('#tree', {
      items: TREE_DATA.flat(),
      openDepth: 1,
      plugins: {
        dnd: {
          inside: document.getElementById('inside').value,
          drop: ({ item, dropItem, position }) => {
            uitest.log('drop', item, position, dropItem);
            setTimeout(refresh);
          },
        },
      },
      click: ({ item }) => {
        uitest.log('click', item);
        refresh();
      },
    });
    refresh();
  }

  document.getElementById('inside').addEventListener('change', create);
  uitest.actions({ reset: create });

  create();
});
