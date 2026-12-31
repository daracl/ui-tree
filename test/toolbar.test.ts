// toolbar(toolbar 옵션) 테스트 : 스크롤 영역 분리 · 검색 항목 · 전체 펼치기 · 접기 · 사용자 버튼
import { Tree } from '../src/Tree';

const ITEMS = () => [
  { id: 'a', pid: '', text: 'Alpha' },
  { id: 'a1', pid: 'a', text: 'Apple.ts' },
  { id: 'a2', pid: 'a', text: 'Angle.ts' },
  { id: 'b', pid: '', text: 'Beta' },
  { id: 'b1', pid: 'b', text: 'Banana.ts' },
  { id: 'c', pid: '', text: 'Gamma' },
];

function createTree(options: any = {}) {
  if (!document.querySelector('#tree')) {
    document.body.innerHTML = '<div id="tree" class="app-class"></div>';
  }
  return new Tree('#tree', { items: ITEMS(), openDepth: 0, plugins: { keydown: {}, search: {} }, ...options } as any) as any;
}

const container = () => document.querySelector('#tree') as HTMLElement;
const toolbar = () => container().querySelector(':scope>.dt-toolbar') as HTMLElement;
const input = () => toolbar().querySelector('.dt-toolbar-input') as HTMLInputElement;
const count = () => toolbar().querySelector('.dt-toolbar-count')!.textContent;
const button = (name: string) => toolbar().querySelector(`[data-dt-toolbar-name="${name}"]`) as HTMLButtonElement;
const names = () => Array.from(toolbar().children).map((el) => el.getAttribute('data-dt-toolbar-name') ?? el.className);
const currentId = () => container().querySelector('.dt-node.dt-highlight-current')?.closest('[data-dt-id]')?.getAttribute('data-dt-id') ?? null;
const highlightCount = () => container().querySelectorAll('.dt-node.dt-highlight').length;

const click = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
const key = (el: Element, keyName: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent('keydown', { key: keyName, bubbles: true, cancelable: true, ...init });
  el.dispatchEvent(event);
  return event;
};
const type = (text: string) => {
  input().value = text;
  input().dispatchEvent(new Event('input', { bubbles: true }));
};

beforeAll(() => {
  (globalThis as any).requestAnimationFrame = (fn: any) => setTimeout(fn, 0);
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('toolbar 를 쓰지 않을 때', () => {
  it.each([[undefined], [false], [{ enabled: false }], [{ items: ['search'] }]])('toolbar: %j 이면 구조가 그대로다', (option) => {
    const tree = createTree({ toolbar: option });

    expect(container().querySelector('.dt-toolbar, .dt-body')).toBeNull();
    expect(container().classList.contains('dt-has-toolbar')).toBe(false);
    expect(tree.getScrollElement()).toBe(container());
    expect(tree.getRootElement().parentElement).toBe(container());
    // toolbar 가 없어도 호출할 수 있다.
    expect(() => tree.setToolbarItems(['search'])).not.toThrow();
    expect(tree.search('ts')).toHaveLength(3);
  });
});

describe.each([
  ['기본 화면', false],
  ['가상 화면', true],
])('%s', (_name, virtual) => {
  const create = (options: any = {}) => createTree({ virtual, toolbar: true, ...options });

  describe('구조', () => {
    it('tree 영역을 toolbar 와 스크롤 영역으로 나눈다', () => {
      const tree = create();
      const body = container().querySelector(':scope>.dt-body') as HTMLElement;

      expect(container().classList.contains('dt-has-toolbar')).toBe(true);
      expect(Array.from(container().children).map((el) => el.className)).toEqual(['dt-toolbar', 'dt-body']);
      expect(tree.getScrollElement()).toBe(body);
      expect(tree.getContainerElement()).toBe(container());
      expect(tree.getRootElement().parentElement).toBe(body);
      expect(body.querySelector(':scope>.dt-focus-target')).not.toBeNull();
      expect(toolbar().querySelector('[data-dt-id]')).toBeNull();
    });

    it('항목을 지정하지 않으면 검색 · 전체 펼치기 · 전체 접기를 그린다', () => {
      create({ toolbar: { enabled: true } });

      expect(names()).toEqual(['dt-toolbar-search', 'expandAll', 'collapseAll']);
      expect(input().type).toBe('search');
      expect(button('expandAll').type).toBe('button');
      expect(button('expandAll').title).toBe('Expand all');
      expect(button('expandAll').getAttribute('aria-label')).toBe('Expand all');
      expect(button('searchPrev').disabled).toBe(true);
      expect(button('searchNext').disabled).toBe(true);
      expect(count()).toBe('');
    });

    it('destroy 하면 toolbar 와 class 를 지운다', () => {
      const tree = create();
      tree.destroy();

      expect(container().children).toHaveLength(0);
      expect(container().classList.contains('dt-has-toolbar')).toBe(false);
    });

    it('같은 영역에 toolbar 없이 다시 만들면 이전 구조가 남지 않는다', () => {
      create();
      const tree = createTree({ virtual });

      expect(container().querySelector('.dt-toolbar, .dt-body')).toBeNull();
      expect(container().classList.contains('dt-has-toolbar')).toBe(false);
      expect(tree.getRootElement().parentElement).toBe(container());
    });
  });

  describe('전체 펼치기 · 접기', () => {
    it('버튼으로 모든 node 를 열고 닫는다', () => {
      const tree = create();

      click(button('expandAll'));
      expect(tree.getNodeInfo('a').isOpen).toBe(true);
      expect(tree.getNodeInfo('b').isOpen).toBe(true);
      expect(tree.view.getNodeElement(tree.getNodeInfo('b1'))).not.toBeNull();

      click(button('collapseAll'));
      expect(tree.getNodeInfo('a').isOpen).toBe(false);
      expect(tree.getNodeInfo('b').isOpen).toBe(false);
    });

    it('버튼을 눌러도 focus 를 옮기지 않는다 (mousedown 의 기본 동작을 막는다)', () => {
      create();
      const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
      button('expandAll').dispatchEvent(event);

      expect(event.defaultPrevented).toBe(true);
    });
  });

  describe('검색', () => {
    it('Enter 로 검색하고 위치를 표시한다', () => {
      const tree = create();
      type('ts');
      const event = key(input(), 'Enter');

      expect(event.defaultPrevented).toBe(true);
      expect(highlightCount()).toBe(3);
      expect(count()).toBe('1 / 3');
      expect(currentId()).toBe('a1');
      expect(tree.getNodeInfo('a').isOpen).toBe(true);
      expect(button('searchNext').disabled).toBe(false);
    });

    it('같은 검색어로 Enter 는 다음, Shift + Enter 는 이전 결과로 간다 (끝에서 돌아간다)', () => {
      create();
      type('ts');
      key(input(), 'Enter');

      key(input(), 'Enter');
      expect([count(), currentId()]).toEqual(['2 / 3', 'a2']);
      key(input(), 'Enter');
      key(input(), 'Enter');
      expect([count(), currentId()]).toEqual(['1 / 3', 'a1']);
      key(input(), 'Enter', { shiftKey: true });
      expect([count(), currentId()]).toEqual(['3 / 3', 'b1']);
    });

    it('검색어를 바꾸고 Enter 를 누르면 새로 검색한다', () => {
      create();
      type('ts');
      key(input(), 'Enter');
      key(input(), 'Enter');

      type('banana');
      key(input(), 'Enter');
      expect([count(), currentId(), highlightCount()]).toEqual(['1 / 1', 'b1', 1]);
    });

    it('이전 · 다음 버튼으로 결과를 옮긴다', () => {
      create();
      type('ts');
      key(input(), 'Enter');

      click(button('searchNext'));
      expect([count(), currentId()]).toEqual(['2 / 3', 'a2']);
      click(button('searchPrev'));
      click(button('searchPrev'));
      expect([count(), currentId()]).toEqual(['3 / 3', 'b1']);
    });

    it('결과가 없으면 0 / 0 을 표시하고 이전 · 다음 버튼을 끈다', () => {
      create();
      type('없는이름');
      key(input(), 'Enter');

      expect(count()).toBe('0 / 0');
      expect(button('searchPrev').disabled).toBe(true);
      expect(button('searchNext').disabled).toBe(true);
      // 다시 Enter 를 눌러도 오류가 없다.
      expect(() => key(input(), 'Enter')).not.toThrow();
      expect(() => key(input(), 'Enter', { shiftKey: true })).not.toThrow();
    });

    it('Escape 는 검색어와 강조 · 위치 표시를 지운다', () => {
      create();
      type('ts');
      key(input(), 'Enter');
      const event = key(input(), 'Escape');

      expect(event.defaultPrevented).toBe(true);
      expect(input().value).toBe('');
      expect([count(), currentId(), highlightCount()]).toEqual(['', null, 0]);
      expect(button('searchNext').disabled).toBe(true);
      // 지울 것이 없으면 Escape 를 막지 않는다. (앱의 dialog 닫기 등이 동작하게)
      expect(key(input(), 'Escape').defaultPrevented).toBe(false);
    });

    it('검색어를 모두 지우면 강조를 지운다', () => {
      create();
      type('ts');
      key(input(), 'Enter');
      type('t');
      expect(highlightCount()).toBe(3);

      type('');
      expect([count(), highlightCount()]).toEqual(['', 0]);
    });

    it('글자를 조합하는 중의 Enter 는 검색하지 않는다', () => {
      create();
      type('ts');
      key(input(), 'Enter', { isComposing: true });

      expect(highlightCount()).toBe(0);
    });

    it('tree.search · searchNext 를 직접 호출해도 toolbar 에 반영한다', () => {
      const tree = create();

      tree.search('ts');
      expect([input().value, count()]).toEqual(['ts', '1 / 3']);
      tree.searchNext();
      expect(count()).toBe('2 / 3');
      tree.searchPrev();
      expect(count()).toBe('1 / 3');
    });

    it('결과 node 를 지운 뒤 옮기면 남은 결과 수를 표시한다', () => {
      const tree = create();
      type('ts');
      key(input(), 'Enter');
      tree.remove('a2');

      click(button('searchNext'));
      expect([count(), currentId()]).toEqual(['2 / 2', 'b1']);
    });

    it('검색어 칸의 키 입력은 tree 의 키 동작을 일으키지 않는다', () => {
      const tree = create();
      tree.getNodeInfo('c').select();
      tree.getNodeInfo('c').focus();

      key(input(), 'Delete');
      key(input(), ' ');
      key(input(), 'ArrowUp');

      expect(tree.getNodeInfo('c')).toBeDefined();
      expect(tree.config.focusNode.id).toBe('c');
    });

    it('스크롤 영역의 키 입력은 그대로 동작한다', () => {
      const tree = create();
      tree.getNodeInfo('c').focus();

      key(tree.getScrollElement().querySelector('.dt-focus-target'), 'ArrowUp');
      expect(tree.config.focusNode.id).toBe('b');
    });
  });

  describe('항목', () => {
    it('사용자 버튼을 그리고 click 에 name · tree · evt 를 넘긴다', () => {
      const clicked: any[] = [];
      const tree = create({
        toolbar: {
          enabled: true,
          items: ['expandAll', { name: 'reload', title: '새로고침', className: 'icon-reload', click: (info: any) => clicked.push(info) }],
        },
      });

      expect(names()).toEqual(['expandAll', 'reload']);
      expect(button('reload').title).toBe('새로고침');
      expect(button('reload').querySelector('i')!.className).toBe('icon-reload');
      expect(button('reload').querySelector('.dt-toolbar-label')).toBeNull();

      click(button('reload'));
      expect(clicked).toHaveLength(1);
      expect(clicked[0].name).toBe('reload');
      expect(clicked[0].tree).toBe(tree);
      expect(clicked[0].evt.type).toBe('click');
    });

    it('아이콘이 없으면 title 을, label 이 있으면 label 을 글자로 표시한다', () => {
      create({
        toolbar: {
          enabled: true,
          items: [
            { name: 'one', title: '하나' },
            { name: 'two', title: '둘', label: '2', className: 'icon-two' },
            { name: 'three' },
          ],
        },
      });

      expect(button('one').textContent).toBe('하나');
      expect(button('two').querySelector('.dt-toolbar-label')!.textContent).toBe('2');
      expect(button('two').querySelector('i')).not.toBeNull();
      expect(button('three').textContent).toBe('three');
    });

    it('기본 항목과 같은 name 의 객체는 기본값에 덮어쓴다', () => {
      const tree = create({
        toolbar: {
          enabled: true,
          items: [
            { name: 'search', placeholder: '이름 검색' },
            { name: 'expandAll', title: '모두 펼치기' },
          ],
        },
      });

      expect(input().placeholder).toBe('이름 검색');
      expect(button('expandAll').title).toBe('모두 펼치기');
      expect(button('expandAll').querySelector('i')!.className).toBe('dt-toolbar-icon dt-toolbar-icon-expand');
      click(button('expandAll'));
      expect(tree.getNodeInfo('a').isOpen).toBe(true);
    });

    it('구분선 · 빈 칸을 그리고, 알 수 없는 이름은 뺀다', () => {
      create({
        toolbar: { enabled: true, items: ['expandAll', 'divider', 'spacer', 'nothing', 'constructor', '__proto__', null, {}, 'collapseAll'] },
      });

      expect(names()).toEqual(['expandAll', 'dt-toolbar-divider', 'dt-toolbar-spacer', 'collapseAll']);
    });

    it('항목의 글자는 HTML 로 해석하지 않는다', () => {
      const text = '<img src=x onerror="window.__xss=1">';
      create({
        toolbar: {
          enabled: true,
          items: [
            { name: 'search', placeholder: text, title: text },
            { name: text, title: text, label: text, className: '"><b>x</b>' },
          ],
        },
      });

      expect(toolbar().querySelector('img, b')).toBeNull();
      expect(toolbar().querySelector('.dt-toolbar-label')!.textContent).toBe(text);
      expect(input().placeholder).toBe(text);
      expect((window as any).__xss).toBeUndefined();
    });

    it('setToolbarItems 로 항목을 바꾼다. 입력하던 검색어와 검색 위치는 유지한다', () => {
      const clicked: string[] = [];
      const tree = create();
      type('ts');
      key(input(), 'Enter');
      key(input(), 'Enter');

      tree.setToolbarItems(['search', 'collapseAll', { name: 'extra', title: '추가', click: ({ name }: any) => clicked.push(name) }]);

      expect(names()).toEqual(['dt-toolbar-search', 'collapseAll', 'extra']);
      expect([input().value, count()]).toEqual(['ts', '2 / 3']);
      click(button('extra'));
      expect(clicked).toEqual(['extra']);
      // 다시 그린 뒤에도 이전 항목의 처리가 남지 않는다.
      key(input(), 'Enter');
      expect(count()).toBe('3 / 3');

      tree.setToolbarItems([]);
      expect(toolbar().children).toHaveLength(0);
    });
  });
});
