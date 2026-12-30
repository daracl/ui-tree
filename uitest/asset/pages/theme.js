// 테마 : <html data-daracl-theme> 속성으로 전환한다. (@daracl/ui-style/theme-vars.css 를 로드한 상태)
document.addEventListener('DOMContentLoaded', () => {
  Daracl.tree.create('#tree', {
    items: TREE_DATA.flat(),
    openDepth: -1,
    plugins: { checkbox: {}, dnd: {}, search: {} },
  }).search('ts');

  Daracl.tree.create('#tree2', { items: TREE_DATA.flat(), openDepth: 1, selectOnWholeRow: true }).setSelectNode('src-utils');

  function setTheme(theme) {
    if (theme) document.documentElement.setAttribute('data-daracl-theme', theme);
    else document.documentElement.removeAttribute('data-daracl-theme');
    uitest.log('data-daracl-theme', theme || '(없음 : OS 설정을 따른다)');
  }

  uitest.actions({
    light: () => setTheme('light'),
    dark: () => setTheme('dark'),
    os: () => setTheme(''),
  });
});
