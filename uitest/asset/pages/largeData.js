// 대량 데이터 : 생성 · 전체 열기 시간을 확인한다.
document.addEventListener('DOMContentLoaded', () => {
  let tree;
  const measure = (name, fn) => {
    const start = performance.now();
    fn();
    uitest.log(name, `${Math.round(performance.now() - start)}ms`);
  };

  function create() {
    const count = Number(document.getElementById('count').value);
    const items = TREE_DATA.large(count);
    measure(`생성 ${count.toLocaleString()}개`, () => {
      tree = Daracl.tree.create('#tree', { items, openDepth: 1, plugins: { dnd: {}, checkbox: {} } });
    });
  }

  document.getElementById('count').addEventListener('change', create);
  uitest.actions({
    allOpen: () => measure('allOpen', () => tree.allOpen()),
    allClose: () => measure('allClose', () => tree.allClose()),
    search: () => measure('search "99"', () => uitest.log('검색 결과', tree.search('99').length, '건')),
  });

  create();
});
