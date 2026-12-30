// 여러 tree 와 다른 drag 요소 : tree 가 페이지의 다른 drag & drop 을 방해하지 않아야 한다.
document.addEventListener('DOMContentLoaded', () => {
  const create = (selector, name) =>
    Daracl.tree.create(selector, {
      items: TREE_DATA.flat(),
      openDepth: 1,
      plugins: { dnd: { drop: ({ item, dropItem, position }) => uitest.log(name, 'drop', item, position, dropItem) } },
      click: ({ item }) => uitest.log(name, 'click', item),
    });

  create('#tree', 'tree1');
  create('#tree2', 'tree2');

  // tree 와 관계없는 HTML5 drag & drop
  const dropZone = document.getElementById('dropZone');
  document.querySelectorAll('.drag-chip').forEach((chip) => {
    chip.addEventListener('dragstart', (event) => {
      event.dataTransfer.setData('text/plain', chip.textContent);
      uitest.log('외부 dragstart', chip.textContent);
    });
  });
  dropZone.addEventListener('dragover', (event) => event.preventDefault());
  dropZone.addEventListener('drop', (event) => {
    event.preventDefault();
    const text = event.dataTransfer.getData('text/plain');
    dropZone.textContent = `놓은 항목 : ${text}`;
    uitest.log('외부 drop', text);
  });
});
