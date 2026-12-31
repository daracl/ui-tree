// 검색 : 기본 검색(포함, 대소문자 · 공백 무시)과 callback 으로 바꾼 검색, 다음 · 이전 결과로 이동
document.addEventListener('DOMContentLoaded', () => {
  let tree;
  // 마지막으로 검색한 검색어. 같은 검색어로 Enter 를 누르면 다음 결과로 간다.
  let lastSearchText = null;

  // "현재 / 전체" 표시
  const showPosition = (index, total) => {
    document.getElementById('position').textContent = total > 0 ? `${index + 1} / ${total}` : '0 / 0';
  };

  function create() {
    const isCustom = document.getElementById('mode').value === 'custom';
    tree = Daracl.tree.create('#tree', {
      items: TREE_DATA.flat(),
      openDepth: 0,
      plugins: {
        // callback : 이름이 검색어로 시작하는 node 만 찾는다.
        search: isCustom ? { callback: (searchText, node) => searchText !== '' && String(node.text).startsWith(searchText) } : {},
      },
    });
  }

  function search() {
    const searchText = document.getElementById('searchText').value;
    const result = tree.search(searchText);
    lastSearchText = searchText;
    // 검색하면 첫 결과가 현재 결과다.
    showPosition(0, result.length);
    uitest.log('search', JSON.stringify(searchText), `${result.length}건`, result.map((node) => node.id).join(', '));
  }

  // 다음 · 이전 결과로 옮긴다. 결과가 없으면 null 을 돌려준다.
  function move(name) {
    const result = tree[name]();
    showPosition(result ? result.index : 0, result ? result.total : 0);
    uitest.log(name, result ? `${result.item.id} (${result.index + 1} / ${result.total})` : '결과 없음');
  }

  document.getElementById('mode').addEventListener('change', create);
  document.getElementById('searchText').addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;

    if (event.shiftKey) move('searchPrev');
    else if (event.target.value === lastSearchText) move('searchNext');
    else search();
  });
  uitest.actions({
    search,
    searchNext: () => move('searchNext'),
    searchPrev: () => move('searchPrev'),
    searchSrc: () => {
      const result = tree.search(document.getElementById('searchText').value, 'src');
      lastSearchText = null;
      showPosition(0, result.length);
      uitest.log('search (소스 아래)', result.length, '건');
    },
  });

  create();
});
