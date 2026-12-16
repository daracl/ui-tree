// 보안 테스트 : node 데이터(서버 응답)로 HTML · 선택자 · style · 프로토타입을 건드릴 수 없는지 확인한다.
// 공격 페이로드는 jsdom 안에서만 사용한다.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { Tree } from '../src/Tree';
import { nodeIdSelector } from '../src/util/nodeUtils';
import { objectMerge } from '../src/util/utils';

function createTree(items: any[], options: any = {}) {
  document.body.innerHTML = '<div id="tree"></div>';
  return new Tree('#tree', { items, openDepth: -1, ...options } as any);
}

const root = () => document.querySelector('#tree') as HTMLElement;

describe('HTML 주입', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it.each([
    '<img src=x onerror="window.__xss=1">',
    '<script>window.__xss=1</script>',
    '<svg onload="window.__xss=1"></svg>',
    '"><b>x</b>',
  ])('node text 는 글자 그대로 표시한다 : %s', (text) => {
    createTree([{ id: 1, pid: '', text }]);
    expect(root().querySelector('img, script, svg, b')).toBeNull();
    expect(root().querySelector('[data-dt-id="1"] .dt-node-title > span')!.textContent).toBe(text);
    root().querySelectorAll('*').forEach((el) => {
      Array.from(el.attributes).forEach((attr) => expect(attr.name.startsWith('on')).toBe(false));
    });
  });

  it('icon · nodeStyleClass 는 class 로만 쓰인다', () => {
    const icon = 'x" onclick="window.__xss=1';
    createTree([{ id: 1, pid: '', text: 'a', icon }], { enableIcon: true, nodeStyleClass: () => 'c" onmouseover="x' });
    root().querySelectorAll('*').forEach((el) => {
      Array.from(el.attributes).forEach((attr) => expect(attr.name.startsWith('on')).toBe(false));
    });
  });
});

describe('선택자 주입 (node id)', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  const IDS = ['a"b', 'x"],[data-dt-id="1', 'back\\slash', 'line\nbreak', "it's", 'a]b[c', '한글 id'];

  it.each(IDS)('nodeIdSelector 는 해당 id 의 요소만 고른다 : %j', (id) => {
    const tree = createTree([{ id: 1, pid: '', text: 'first' }, { id, pid: '', text: 'target' }]);
    const found = root().querySelectorAll(nodeIdSelector(id));
    expect(found).toHaveLength(1);
    expect(found[0].getAttribute('data-dt-id')).toBe(id);
    expect(found[0].querySelector('.dt-node-title > span')!.textContent).toBe('target');
    // id 로 요소를 찾는 공개 동작이 예외 없이 끝난다.
    expect(() => {
      tree.setSelectNode(id);
      tree.openNode(id);
      tree.getNodes(id).focus();
      tree.changeNodeInfo(tree.getNodes(id));
    }).not.toThrow();
  });

  it('checkbox plugin 도 특수문자 id 를 처리한다', () => {
    const id = 'c"],[data-dt-id="1';
    const tree = createTree([{ id: 1, pid: '', text: 'first' }, { id, pid: '', text: 'target' }], { plugins: { checkbox: {} } });
    expect(() => tree.config.checkbox.setCheckBox(id, 1)).not.toThrow();
    expect(tree.config.allNode[id].checkState).toBe(1);
    expect(tree.config.allNode[1].checkState).not.toBe(1);
  });
});

describe('프로토타입 키', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it.each(['constructor', 'toString', '__proto__', 'hasOwnProperty'])('id · pid 가 %s 여도 Object.prototype 을 node 로 읽지 않는다', (key) => {
    let tree!: Tree;
    expect(() => {
      tree = createTree([
        { id: 1, pid: '', text: 'a' },
        { id: key, pid: '', text: 'proto id' },
        { id: 3, pid: key, text: 'child' },
        { id: 4, pid: 'valueOf', text: '없는 부모' },
      ]);
    }).not.toThrow();
    expect(Object.getPrototypeOf(tree.config.allNode)).toBeNull();
    expect(tree.config.allNode[key].text).toBe('proto id');
    expect(tree.config.allNode[3].depth).toBe(tree.config.allNode[key].depth + 1);
    expect(({} as any).text).toBeUndefined();
  });

  it('objectMerge 는 __proto__ · constructor · prototype 키를 병합하지 않는다', () => {
    const merged = objectMerge({}, JSON.parse('{"a":{"b":1},"__proto__":{"polluted":1},"constructor":{"prototype":{"polluted":1}}}'));
    expect(merged.a.b).toBe(1);
    expect(merged.polluted).toBeUndefined();
    expect(({} as any).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(merged)).toBe(Object.prototype);
    expect(Object.prototype.hasOwnProperty.call(merged, 'constructor')).toBe(false);
  });
});

describe('style 주입', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('style.width · height 로 다른 선언을 넣을 수 없다', () => {
    createTree([{ id: 1, pid: '', text: 'a' }], { style: { width: '100px;background:url(https://evil.example/x)', height: '50px;position:fixed' } });
    expect(root().style.backgroundImage).toBe('');
    expect(root().style.position).toBe('');
  });

  it('올바른 width · height 는 적용되고 기존 style 은 유지된다', () => {
    document.body.innerHTML = '<div id="tree" style="color: red; width: 10px"></div>';
    new Tree('#tree', { items: [{ id: 1, pid: '', text: 'a' }], style: { width: 300, height: '50%' } } as any);
    expect(root().style.width).toBe('300px');
    expect(root().style.height).toBe('50%');
    expect(root().style.color).toBe('red');
  });
});

describe('src 위험 API 사용 금지', () => {
  const srcDir = join(__dirname, '../src');
  const files: string[] = [];
  (function walk(dir: string) {
    for (const name of readdirSync(dir)) {
      const file = join(dir, name);
      if (statSync(file).isDirectory()) walk(file);
      else if (file.endsWith('.ts') && !file.endsWith('.d.ts')) files.push(file);
    }
  })(srcDir);

  it.each(files.map((f) => [f.slice(srcDir.length + 1), f]))('%s : innerHTML / outerHTML / document.write / eval / new Function 을 쓰지 않는다', (_name, file) => {
    const code = readFileSync(file, 'utf8');
    expect(code).not.toMatch(/\.(innerHTML|outerHTML)\s*=/);
    expect(code).not.toMatch(/document\.write(ln)?\s*\(/);
    expect(code).not.toMatch(/\beval\s*\(/);
    expect(code).not.toMatch(/new\s+Function\s*\(/);
  });

  it('data-dt-id 선택자는 nodeIdSelector 로만 만든다', () => {
    for (const file of files) {
      const code = readFileSync(file, 'utf8');
      const count = (code.match(/\[data-dt-id="\$\{/g) || []).length;
      expect([file.slice(srcDir.length + 1), count]).toEqual([file.slice(srcDir.length + 1), file.endsWith('nodeUtils.ts') ? 1 : 0]);
    }
  });

  it('HTML 문자열을 DOM 유틸(append 등)에 넘기지 않는다', () => {
    for (const file of files) {
      const code = readFileSync(file, 'utf8');
      expect([file.slice(srcDir.length + 1), /\b(append|prepend|before|after)\(\s*[^,]+,\s*['"`]\s*</.test(code)]).toEqual([file.slice(srcDir.length + 1), false]);
    }
  });
});
