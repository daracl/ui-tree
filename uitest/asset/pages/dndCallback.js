// drag & drop 콜백 : start · drop 에서 false 를 돌려주면 drag · drop 을 막고, allow 는 drag 중에 놓을 수 없는 위치를 알린다.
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
        // 체크하면 같은 부모 안에서 순서만 바꿀 수 있다. (drag 중에 ✖ 로 보이고 drop 은 호출되지 않는다)
        allow: ({ item, dropItem, position }) => {
          if (!document.getElementById('sameParent').checked) return;
          return position !== 'child' && item.pid === dropItem.pid;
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
