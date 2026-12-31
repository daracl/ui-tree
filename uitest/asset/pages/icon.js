// 아이콘 : getIcon 옵션이 돌려준 class → item 의 icon → 기본 아이콘(폴더 · 파일) 순서로 정한다.
document.addEventListener('DOMContentLoaded', () => {
  // item 마다 지정하는 아이콘 (icon 속성)
  const ITEM_ICONS = { 'docs': 'icon-book', 'docs-changelog': 'icon-md', 'readme': 'icon-star', 'src-index': 'icon-star' };
  const items = () => TREE_DATA.flat().map((item) => ({ ...item, icon: ITEM_ICONS[item.id] }));

  // 규칙으로 지정하는 아이콘 (getIcon 옵션). 값을 돌려주지 않으면 item 의 icon → 기본 아이콘을 쓴다.
  const getIcon = (node) => {
    if (node.text.endsWith('.ts')) return 'icon-ts';
    if (node.pid === 'test') return 'icon-check';
  };

  const click = (name) => ({ item }) =>
    uitest.log(name, item.id, `getIcon: ${getIcon(item) || '(없음)'}`, `icon: ${item.icon || '(없음)'}`);

  Daracl.tree.create('#tree', {
    items: items(),
    openDepth: -1,
    getIcon,
    click: click('기본 화면'),
  });

  Daracl.tree.create('#tree2', {
    items: items(),
    virtual: true,
    openDepth: -1,
    getIcon,
    click: click('가상 화면'),
  });
});
