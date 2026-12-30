// node 모양 : itemKey 로 데이터 속성 이름을 바꾸고, nodeStyleClass · icon 으로 모양을 지정한다.
document.addEventListener('DOMContentLoaded', () => {
  // id · pid · text 대신 key · parent · name 을 쓰는 데이터
  const items = TREE_DATA.flat().map((item) => ({
    key: item.id,
    parent: item.pid,
    name: item.text,
    state: item.state,
    iconClass: item.id === 'readme' ? 'icon-star' : undefined,
    important: item.id.startsWith('src-components'),
  }));

  Daracl.tree.create('#tree', {
    items,
    openDepth: -1,
    itemKey: { id: 'key', pid: 'parent', text: 'name', icon: 'iconClass' },
    nodeStyleClass: (node) => (node.orgin.important ? 'important' : ''),
    click: ({ item }) => uitest.log('click', item, item.orgin.important ? '(important)' : ''),
  });

  Daracl.tree.create('#tree2', {
    items: TREE_DATA.flat(),
    openDepth: -1,
    enableIcon: false,
    style: { paddingLeft: 24 },
  });
});
