// drag & drop 콜백 : start · drop 에서 false 를 돌려주면 drag · drop 을 막는다.
document.addEventListener('DOMContentLoaded', () => {
  const items = TREE_DATA.flat().map((item) => (item.id === 'readme' || item.id === 'docs' ? { ...item, text: `${item.text} (잠금)`, locked: true } : item));

  const tree = Daracl.tree.create('#tree', {
    items,
    openDepth: 1,
    plugins: {
      dnd: {
        // 잠긴 node 는 drag 할 수 없다.
        start: ({ item }) => {
          if (item.orgin.locked) {
            uitest.log('start', item, '→ false (잠긴 node)');
            return false;
          }
          uitest.log('start', item);
        },
        // 파일(폴더가 아닌 node) 아래에는 놓을 수 없다.
        drop: ({ item, dropItem, position }) => {
          if (position === 'child' && !dropItem.stateFolder) {
            uitest.log('drop', item, position, dropItem, '→ false (파일 아래에는 놓을 수 없다)');
            return false;
          }
          uitest.log('drop', item, position, dropItem);
          setTimeout(() => uitest.showState(tree));
        },
      },
    },
  });

  uitest.showState(tree);
});
