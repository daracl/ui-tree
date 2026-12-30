// selectOnWholeRow : 줄 전체가 hover · 선택 영역이 된다.
document.addEventListener('DOMContentLoaded', () => {
  const options = () => ({ items: TREE_DATA.flat(), openDepth: 1, plugins: { dnd: {} } });

  Daracl.tree.create('#tree', { ...options(), selectOnWholeRow: true });
  Daracl.tree.create('#tree2', { ...options(), selectOnWholeRow: false });
});
