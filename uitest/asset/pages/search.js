// 검색 : 기본 검색(포함, 대소문자 · 공백 무시)과 callback 으로 바꾼 검색
document.addEventListener('DOMContentLoaded', () => {
  let tree;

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
    uitest.log('search', JSON.stringify(searchText), `${result.length}건`, result.map((node) => node.id).join(', '));
  }

  document.getElementById('mode').addEventListener('change', create);
  document.getElementById('searchText').addEventListener('keydown', (event) => {
    if (event.key === 'Enter') search();
  });
  uitest.actions({ search, searchSrc: () => uitest.log('search (소스 아래)', tree.search(document.getElementById('searchText').value, 'src').length, '건') });

  create();
});
