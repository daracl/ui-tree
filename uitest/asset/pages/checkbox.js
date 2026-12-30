// checkbox : 부모 · 자식 체크 연동과, node 를 옮기거나 삭제한 뒤의 부모 상태
document.addEventListener('DOMContentLoaded', () => {
  const items = TREE_DATA.flat();
  items.find((item) => item.id === 'docs-guide').state = { checked: true };
  items.find((item) => item.id === 'src-utils').state = { folder: true, checked: true };

  const tree = Daracl.tree.create('#tree', {
    items,
    openDepth: -1,
    plugins: {
      checkbox: {},
      dnd: { drop: () => setTimeout(refresh) },
    },
    click: () => refresh(),
  });
  const refresh = () => uitest.showState(tree);

  document.getElementById('tree').addEventListener('click', () => setTimeout(refresh));
  uitest.actions({
    values: () => uitest.log('getCheckValues', tree.getCheckValues().map((node) => node.id).join(', ') || '(없음)'),
    remove: () => {
      const node = uitest.selectedNode(tree);
      if (node) uitest.log('remove', tree.remove(node.id));
      refresh();
    },
  });

  refresh();
});
