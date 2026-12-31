// 키보드 조작 : 방향키 · Enter · Space · F2 · Delete
document.addEventListener('DOMContentLoaded', () => {
  const tree = Daracl.tree.create('#tree', {
    items: TREE_DATA.flat(),
    openDepth: -1,
    plugins: {
      keydown: {
        // false 를 돌려주면 focus 를 옮기지 않는다.
        keyNavHandler: ({ code, item }) => {
          if (document.getElementById('blockMove').checked && item.id === 'test') {
            uitest.log('keyNavHandler', `${code} → ${item.id} 이동 막음`);
            return false;
          }
        },
        // false 를 돌려주면 Delete 로 지우지 않는다.
        remove: ({ item }) => {
          if (document.getElementById('blockRemove').checked) {
            uitest.log('remove', `${item.id} 삭제 막음`);
            return false;
          }
        },
      },
      edit: {},
    },
    selectNode: ({ item }) => uitest.log('selectNode', item),
    focusNode: ({ item }) => uitest.log('focusNode', item),
  });

  const treeElement = document.getElementById('tree');
  treeElement.addEventListener('scroll', () => {
    document.getElementById('scrollTop').textContent = Math.round(treeElement.scrollTop);
  });
  treeElement.addEventListener('keydown', (event) => {
    if (event.target.tagName !== 'INPUT') uitest.log('key', JSON.stringify(event.key));
  });

  tree.setSelectNode('docs');
});
