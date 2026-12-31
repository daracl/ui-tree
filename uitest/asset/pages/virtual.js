// virtual : 보이는 줄만 그리는 가상 화면
document.addEventListener('DOMContentLoaded', () => {
  let tree;
  let count = 0;
  const treeElement = document.getElementById('tree');
  const measure = (name, fn) => {
    const start = performance.now();
    fn();
    uitest.log(name, `${Math.round(performance.now() - start)}ms`);
  };
  // 검색 결과의 "현재 / 전체" 표시
  const showPosition = (index, total) => {
    document.getElementById('position').textContent = total > 0 ? `${index + 1} / ${total}` : '0 / 0';
  };
  // 다음 · 이전 결과로 옮긴다. 결과가 없으면 null 을 돌려준다.
  const move = (name) => {
    const result = tree[name]();
    showPosition(result ? result.index : 0, result ? result.total : 0);
    uitest.log(name, result ? `${result.item.id} (${result.index + 1} / ${result.total})` : '결과 없음');
  };
  const showRowCount = () => {
    document.getElementById('rowCount').textContent = treeElement.querySelectorAll('.dt-root>li[data-dt-id]').length;
  };

  function create() {
    count = Number(document.getElementById('count').value);
    const items = TREE_DATA.large(count);
    measure(`생성 ${count.toLocaleString()}개`, () => {
      tree = Daracl.tree.create('#tree', {
        items,
        virtual: true,
        openDepth: -1,
        multiple: true,
        plugins: { keydown: {}, checkbox: {}, dnd: {}, edit: {}, search: {} },
        buttons: [
          {
            name: 'remove',
            title: '삭제',
            className: 'icon-trash',
            click: ({ item }) => {
              uitest.log('button remove', item);
              item.remove();
            },
          },
        ],
        selectNode: ({ item }) => uitest.log('selectNode', item),
      });
    });
    showRowCount();
    // 새로 만들면 검색 결과가 없다.
    document.getElementById('position').textContent = '-';
  }

  treeElement.addEventListener('scroll', () => requestAnimationFrame(showRowCount));
  document.getElementById('count').addEventListener('change', create);
  uitest.actions({
    allOpen: () => measure('allOpen', () => tree.allOpen()),
    allClose: () => measure('allClose', () => tree.allClose()),
    last: () => measure('마지막 node 선택', () => tree.setSelectNode(count - 1)),
    search: () => measure('search "49999"', () => {
      const result = tree.search('49999');
      // 검색하면 첫 결과가 현재 결과다.
      showPosition(0, result.length);
      uitest.log('검색 결과', result.length, '건');
    }),
    searchNext: () => move('searchNext'),
    searchPrev: () => move('searchPrev'),
    state: () => uitest.log(
      '상태',
      `펼쳐진 줄 ${tree.config.dataManager.getViewItemCount().toLocaleString()}`,
      `선택 ${tree.getSelectNodes().length}`,
      `체크 ${tree.getCheckValues().length.toLocaleString()}`,
    ),
  });

  create();
});
