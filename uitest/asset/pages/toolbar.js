// toolbar : tree 위쪽의 검색어 칸 · 전체 펼치기 · 전체 접기 · 사용자 버튼
document.addEventListener('DOMContentLoaded', () => {
  // 기본 화면의 처음 항목. 기본 항목은 이름으로, 사용자 버튼은 객체로 넣는다.
  const baseItems = () => [
    'search',
    'expandAll',
    'collapseAll',
    {
      name: 'reload',
      title: '새로고침',
      className: 'icon-reload',
      click: ({ name, tree }) => {
        uitest.log('toolbar', name, `node ${tree.getTreeNodeCount()}개`);
      },
    },
  ];
  let extraCount = 0;

  const tree = Daracl.tree.create('#tree', {
    items: TREE_DATA.flat(),
    openDepth: 1,
    plugins: { keydown: {}, dnd: {}, search: {} },
    toolbar: { enabled: true, items: baseItems() },
    selectNode: ({ item }) => uitest.log('selectNode', item),
  });

  Daracl.tree.create('#tree2', {
    items: TREE_DATA.large(2000),
    virtual: true,
    openDepth: 1,
    plugins: { keydown: {}, dnd: {}, search: {} },
    toolbar: {
      enabled: true,
      items: [
        // 기본 항목과 같은 name 의 객체는 기본값에 덮어쓴다.
        { name: 'search', placeholder: '이름 검색 (Enter)' },
        'divider',
        { name: 'expandAll', title: '모두 펼치기' },
        { name: 'collapseAll', title: '모두 접기' },
        'spacer',
        {
          name: 'add',
          title: '선택한 node 아래에 추가',
          label: '추가',
          className: 'icon-plus',
          click: ({ name, tree: virtualTree }) => {
            const node = virtualTree.getSelectNodes()[0];
            if (!node) {
              uitest.log('toolbar', name, '먼저 node 를 선택하세요.');
              return;
            }
            const id = `new-${Date.now()}`;
            virtualTree.addNode({ id, pid: node.id, text: `새 node ${id.slice(-4)}` });
            uitest.log('toolbar', name, `${node.id} 아래에 ${id}`);
          },
        },
      ],
    },
    selectNode: ({ item }) => uitest.log('selectNode (가상)', item),
  });

  uitest.actions({
    addButton: () => {
      extraCount += 1;
      const items = baseItems();
      for (let i = 1; i <= extraCount; i++) {
        items.push({
          name: `extra${i}`,
          title: `추가한 버튼 ${i}`,
          className: 'icon-star',
          click: ({ name }) => uitest.log('toolbar', name),
        });
      }
      tree.setToolbarItems(items);
      uitest.log('setToolbarItems', `${items.length}개`);
    },
    resetButton: () => {
      extraCount = 0;
      tree.setToolbarItems(baseItems());
      uitest.log('setToolbarItems', '처음 항목');
    },
    apiSearch: () => {
      const result = tree.search('ts');
      uitest.log('tree.search("ts")', `${result.length}건`);
    },
  });
});
