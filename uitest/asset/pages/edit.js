// 이름 편집 : 더블 클릭 또는 F2 로 편집한다. before · after 콜백으로 제한하거나 값을 바꾼다.
document.addEventListener('DOMContentLoaded', () => {
  Daracl.tree.create('#tree', {
    items: TREE_DATA.flat(),
    openDepth: -1,
    plugins: {
      keydown: {},
      edit: {
        width: '160px',
        // README.md 는 편집할 수 없다.
        before: ({ item }) => {
          if (item.id === 'readme') {
            uitest.log('before', item, '→ false (편집 불가)');
            return false;
          }
        },
        // 빈 이름은 허용하지 않고(false), 앞뒤 공백은 지운 값으로 바꾼다.
        after: ({ item, orginText, text }) => {
          if (text.trim() === '') {
            uitest.log('after', '빈 이름 → false (편집 유지)');
            return false;
          }
          uitest.log('after', `${orginText} → ${text.trim()}`, `_cud=${text.trim() !== orginText ? 'U' : item._cud}`);
          return text.trim();
        },
      },
    },
  });
});
