// 예제 공통 기능 : 로그 · tree 상태 표시 · 버튼 연결
(function () {
  const CHECK_TEXT = { 1: '☑', 2: '☐', 3: '▣' };

  function nodeText(node) {
    return node ? `${node.id === '' ? '(root)' : node.id} "${node.text}"` : String(node);
  }

  function valueText(value) {
    if (value && typeof value === 'object' && 'childNodes' in value) return nodeText(value);
    if (Array.isArray(value)) return `[${value.map(valueText).join(', ')}]`;
    if (value && typeof value === 'object') {
      try {
        return JSON.stringify(value);
      } catch {
        return String(value);
      }
    }
    return String(value);
  }

  window.uitest = {
    nodeText,

    /** 로그 한 줄을 #log 에 추가한다. */
    log(...args) {
      const logElement = document.getElementById('log');
      if (!logElement) return;
      const time = new Date().toTimeString().slice(0, 8);
      logElement.textContent += `${time}  ${args.map(valueText).join(' ')}\n`;
      logElement.scrollTop = logElement.scrollHeight;
    },

    clearLog() {
      const logElement = document.getElementById('log');
      if (logElement) logElement.textContent = '';
    },

    /** tree 의 node 정보(화면이 아니라 데이터)를 들여쓰기한 글자로 만든다. */
    stateText(tree) {
      const selectedIds = new Set(tree.getSelectNodes().map((node) => node.id));
      const lines = [];
      const walk = (node, depth) => {
        const marks = [];
        if (tree.config.isCheckbox) marks.push(CHECK_TEXT[node.checkState] ?? '');
        if (selectedIds.has(node.id)) marks.push('[선택]');
        const arrow = node.childNodes.length > 0 ? (node.isOpen ? '▾' : '▸') : '·';
        lines.push(`${'  '.repeat(depth)}${arrow} ${node.id === '' ? '(root)' : node.id}  ${node.text}  ${marks.join(' ')}`.trimEnd());
        node.childNodes.forEach((childNode) => walk(childNode, depth + 1));
      };
      walk(tree.getNodes(), 0);
      return lines.join('\n');
    },

    /** tree 의 node 정보를 #state 에 표시한다. 화면과 데이터가 같은지 비교할 때 쓴다. */
    showState(tree) {
      const stateElement = document.getElementById('state');
      if (stateElement && tree) stateElement.textContent = uitest.stateText(tree);
    },

    /** data-action 속성이 있는 버튼에 함수를 연결한다. */
    actions(map) {
      document.addEventListener('click', (event) => {
        const button = event.target.closest?.('[data-action]');
        const action = button && map[button.dataset.action];
        if (action) action(button);
      });
    },

    /** 선택한 node 하나. 없으면 로그를 남기고 undefined 를 돌려준다. */
    selectedNode(tree) {
      const node = tree.getSelectNodes()[0];
      if (!node) uitest.log('먼저 node 를 선택하세요.');
      return node;
    },
  };
})();
