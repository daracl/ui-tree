// node 추가 · 삭제 : 화면과 node 정보(오른쪽)가 항상 같아야 한다.
document.addEventListener('DOMContentLoaded', () => {
  let seq = 0;
  const tree = Daracl.tree.create('#tree', {
    items: TREE_DATA.flat(),
    openDepth: 1,
    click: () => uitest.showState(tree),
  });
  const refresh = () => uitest.showState(tree);

  uitest.actions({
    addChild: () => {
      const node = uitest.selectedNode(tree);
      if (!node) return;
      const id = `add-${++seq}`;
      tree.addNode({ id, pid: node.id, text: `추가 ${seq}` });
      uitest.log('addNode', id, '부모', node);
      refresh();
    },
    addRoot: () => {
      const id = `add-${++seq}`;
      tree.addNode({ id, pid: '', text: `최상위 추가 ${seq}` });
      uitest.log('addNode', id, '부모 (root)');
      refresh();
    },
    create: () => {
      const node = tree.createNode({ text: `새 node ${++seq}` });
      uitest.log('createNode', node.id, '부모', node.pid === '' ? '(root)' : node.pid);
      refresh();
    },
    update: () => {
      const node = uitest.selectedNode(tree);
      if (!node) return;
      tree.addNode({ id: node.id, pid: node.pid, text: `${node.text} *` });
      uitest.log('addNode (기존 id)', node);
      refresh();
    },
    reparent: () => {
      tree.addNode({ id: 'docs-api', pid: 'test', text: 'API 문서' });
      uitest.log('addNode', 'docs-api 를 테스트 아래로 (문서에서는 빠져야 한다)');
      refresh();
    },
    remove: () => {
      const node = uitest.selectedNode(tree);
      if (!node) return;
      uitest.log('remove', tree.remove(node.id));
      refresh();
    },
    count: () => uitest.log('getTreeNodeCount', tree.getTreeNodeCount()),
  });

  refresh();
});
