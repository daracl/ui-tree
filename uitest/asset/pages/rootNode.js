// root node 표시 : enableRootNode 로 root node 를 화면에 보여 준다.
document.addEventListener('DOMContentLoaded', () => {
  const tree = Daracl.tree.create('#tree', {
    items: TREE_DATA.flat('root'),
    rootNode: { id: 'root', text: '프로젝트' },
    enableRootNode: true,
    openDepth: 1,
    plugins: {
      dnd: {
        drop: ({ item, dropItem, position }) => {
          uitest.log('drop', item, position, dropItem);
          setTimeout(() => uitest.showState(tree));
        },
      },
    },
    click: ({ item }) => {
      uitest.log('click', item);
      uitest.showState(tree);
    },
  });

  uitest.actions({
    create: () => {
      const node = tree.createNode({ text: '새 node' });
      uitest.log('createNode', node.id, '부모', node.pid);
      uitest.showState(tree);
    },
  });

  uitest.showState(tree);
});
