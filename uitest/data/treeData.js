// 예제 공통 데이터 (프로젝트 폴더 구조)
(function () {
  // [id, 부모 id, 이름, 폴더 여부]
  const ROWS = [
    ['docs', '', '문서', true],
    ['docs-guide', 'docs', '시작 가이드'],
    ['docs-api', 'docs', 'API 문서'],
    ['docs-changelog', 'docs', '변경 이력'],
    ['src', '', '소스', true],
    ['src-components', 'src', '컴포넌트', true],
    ['src-components-button', 'src-components', 'Button.ts'],
    ['src-components-dialog', 'src-components', 'Dialog.ts'],
    ['src-components-tree', 'src-components', 'Tree.ts'],
    ['src-utils', 'src', '유틸', true],
    ['src-utils-date', 'src-utils', 'dateUtils.ts'],
    ['src-utils-string', 'src-utils', 'stringUtils.ts'],
    ['src-index', 'src', 'index.ts'],
    ['test', '', '테스트', true],
    ['test-unit', 'test', '단위 테스트'],
    ['test-e2e', 'test', '화면 테스트'],
    ['readme', '', 'README.md'],
  ];

  window.TREE_DATA = {
    /**
     * flat 데이터 (id · pid · text)
     * @param {string} rootId 최상위 node 의 pid (root node id)
     */
    flat(rootId = '') {
      return ROWS.map(([id, pid, text, folder]) => ({ id, pid: pid || rootId, text, state: folder ? { folder: true } : undefined }));
    },

    /** children 중첩 데이터. 자식 item 에는 pid 가 없다. */
    nested() {
      const build = (pid) => ROWS.filter((row) => row[1] === pid).map(([id, , text]) => {
        const children = build(id);
        return children.length > 0 ? { id, text, children } : { id, text };
      });
      return build('').map((item) => ({ ...item, pid: '' }));
    },

    /** 자식이 부모보다 먼저 오도록 순서를 뒤집은 flat 데이터 */
    unordered() {
      return this.flat().reverse();
    },

    /**
     * 대량 데이터
     * @param {number} count node 수
     * @param {number} childCount 폴더 하나의 자식 수
     */
    large(count, childCount = 10) {
      const items = [];
      for (let i = 0; i < count; i++) {
        const pid = i === 0 ? '' : Math.floor((i - 1) / childCount);
        items.push({ id: i, pid: i === 0 ? '' : pid, text: `node ${i}` });
      }
      return items;
    },
  };
})();
