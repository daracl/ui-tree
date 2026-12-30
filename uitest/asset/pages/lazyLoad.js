// 지연 로딩 : request 플러그인의 searchNode 로 node 를 열 때 자식을 불러온다. (서버 대신 setTimeout 을 쓴다)
document.addEventListener('DOMContentLoaded', () => {
  let tree;
  let requestCount = 0;

  // 서버 응답 흉내 : 폴더 2개와 파일 2개. 깊이 3 부터는 파일만 돌려준다.
  function fetchChildren(node) {
    const prefix = node.id === '' ? 'n' : node.id;
    const items = [];
    if (node.depth < 3) {
      for (let i = 1; i <= 2; i++) items.push({ id: `${prefix}-d${i}`, pid: node.id, text: `폴더 ${prefix}-d${i}`, state: { folder: true } });
    }
    for (let i = 1; i <= 2; i++) items.push({ id: `${prefix}-f${i}`, pid: node.id, text: `파일 ${prefix}-f${i}` });
    return new Promise((resolve) => setTimeout(() => resolve(items), 400));
  }

  tree = Daracl.tree.create('#tree', {
    plugins: {
      dnd: { drop: ({ item, dropItem, position }) => uitest.log('drop', item, position, dropItem) },
      request: {
        searchNode: (node) => {
          uitest.log(`요청 ${++requestCount}`, node.id === '' ? '(root)' : node.id);
          fetchChildren(node).then((items) => {
            tree.addNode(items);
            uitest.log('응답', `${items.length}건`);
            uitest.showState(tree);
          });
        },
      },
    },
  });
});
