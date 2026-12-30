// children 중첩 데이터 : 자식 item 에 pid 가 없으면 감싸고 있는 node 가 부모다.
document.addEventListener('DOMContentLoaded', () => {
  const items = TREE_DATA.nested();
  document.getElementById('log').textContent = JSON.stringify(items, null, 2);

  const tree = Daracl.tree.create('#tree', { items, openDepth: -1 });
  uitest.showState(tree);
});
