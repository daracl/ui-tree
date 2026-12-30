// buttons · buttonViewMode : node 오른쪽 버튼
document.addEventListener('DOMContentLoaded', () => {
  let tree;
  const refresh = () => uitest.showState(tree);

  function create() {
    tree = Daracl.tree.create('#tree', {
      items: [...TREE_DATA.flat(), { id: 'long', pid: '', text: '이름이 아주 긴 node '.repeat(8) }],
      openDepth: 1,
      selectOnWholeRow: document.getElementById('wholeRow').checked,
      buttonViewMode: document.getElementById('viewMode').value,
      buttons: [
        {
          name: 'add',
          title: '하위 추가',
          className: 'icon-plus',
          visible: (node) => node.stateFolder,
          click: ({ name, item }) => {
            uitest.log('button', name, item);
            tree.createNode({ pid: item.id, text: '새 node' });
            refresh();
          },
        },
        {
          name: 'edit',
          title: '이름 바꾸기',
          className: 'icon-edit',
          click: ({ name, item }) => {
            uitest.log('button', name, item);
            item.setEdit();
          },
        },
        {
          name: 'remove',
          title: '삭제',
          className: 'icon-trash',
          click: ({ name, item }) => {
            uitest.log('button', name, item);
            item.remove();
            refresh();
          },
        },
      ],
      plugins: { dnd: {}, edit: { after: () => { setTimeout(refresh); } } },
      click: ({ item }) => {
        uitest.log('click', item);
        refresh();
      },
    });
    refresh();
  }

  document.getElementById('viewMode').addEventListener('change', create);
  document.getElementById('wholeRow').addEventListener('change', create);
  uitest.actions({ reset: create });

  create();
});
