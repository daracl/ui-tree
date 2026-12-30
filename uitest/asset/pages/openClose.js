// 열기 · 닫기 : node 하나를 여닫을 때는 애니메이션, 전체 열기 · 닫기는 바로 처리한다.
document.addEventListener('DOMContentLoaded', () => {
  const tree = Daracl.tree.create('#tree', { items: TREE_DATA.flat(), openDepth: 0 });

  uitest.actions({
    allOpen: () => tree.allOpen(),
    allClose: () => tree.allClose(),
    openDeep: () => {
      tree.openNode('src-utils');
      uitest.log('openNode', 'src-utils', '(상위 node 도 함께 열린다)');
    },
    closeSrc: () => tree.closeNode('src'),
    toggle: () => {
      // 닫히는 도중에 다시 연다.
      tree.closeNode('src');
      setTimeout(() => tree.openNode('src'), 60);
    },
  });
});
