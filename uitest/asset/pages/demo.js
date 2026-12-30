// 종합 데모 : checkbox · drag & drop · 이름 편집 · 검색 · 키보드를 함께 켠다.
document.addEventListener('DOMContentLoaded', () => {
  let seq = 0;
  const refresh = () => uitest.showState(tree);

  const tree = Daracl.tree.create('#tree', {
    items: TREE_DATA.flat(),
    openDepth: 1,
    multiple: true,
    plugins: {
      checkbox: {},
      keydown: {},
      search: {},
      edit: {
        after: ({ item, orginText, text }) => {
          uitest.log('edit', `${orginText} → ${text}`);
          setTimeout(refresh);
        },
      },
      dnd: {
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

  uitest.actions({
    open: () => tree.allOpen(),
    close: () => tree.allClose(),
    create: () => {
      const node = tree.createNode({ text: `새 node ${++seq}` });
      uitest.log('createNode', node.id, '부모', node.pid === '' ? '(root)' : node.pid);
      refresh();
    },
    remove: () => {
      const node = uitest.selectedNode(tree);
      if (node) uitest.log('remove', tree.remove(node.id));
      refresh();
    },
    checked: () => uitest.log('getCheckValues', tree.getCheckValues()),
    search: () => {
      const result = tree.search(document.getElementById('searchText').value);
      uitest.log('search', `${result.length}건`);
    },
  });

  document.getElementById('searchText').addEventListener('keydown', (event) => {
    if (event.key === 'Enter') document.querySelector('[data-action="search"]').click();
  });

  refresh();
});
