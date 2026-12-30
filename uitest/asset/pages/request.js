// 서버 연동 : request 플러그인의 url 방식. fetch 를 바꿔 서버 응답을 흉내 낸다.
document.addEventListener('DOMContentLoaded', () => {
  let seq = 0;
  const originFetch = window.fetch;

  window.fetch = (url, options = {}) => {
    const { pathname, searchParams } = new URL(url, location.href);
    if (!pathname.startsWith('/api/nodes')) return originFetch(url, options);

    const mode = pathname.split('/').pop();
    uitest.log(options.method, mode, options.body ?? searchParams.toString());
    const isFail = document.getElementById('fail').checked;

    const body = {
      search: () => TREE_DATA.flat().filter((item) => item.pid === searchParams.get('id')),
      create: () => ({ id: `srv-${++seq}` }),
      modify: () => ({ id: JSON.parse(options.body).id }),
      remove: () => undefined,
    }[mode]();
    return new Promise((resolve) => {
      setTimeout(() => resolve(new Response(body === undefined || isFail ? null : JSON.stringify(body), { status: isFail ? 500 : 200 })), 400);
    });
  };

  const refresh = () => uitest.showState(tree);
  const tree = Daracl.tree.create('#tree', {
    plugins: {
      edit: {},
      request: {
        url: {
          search: '/api/nodes/search',
          create: '/api/nodes/create',
          modify: '/api/nodes/modify',
          remove: '/api/nodes/remove',
        },
        error: (error, mode, node) => uitest.log('error', mode, node, error.message),
      },
    },
    click: refresh,
  });

  uitest.actions({
    create: () => {
      const node = uitest.selectedNode(tree);
      if (!node) return;
      const newNode = tree.createNode({ pid: node.id, text: '새 node' });
      tree.setSelectNode(newNode.id);
      setTimeout(refresh, 600);
    },
    remove: () => {
      const node = uitest.selectedNode(tree);
      if (node) tree.remove(node.id);
      refresh();
    },
  });
  setTimeout(refresh, 600);
});
