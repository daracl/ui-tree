// node 오른쪽 버튼(buttons · buttonViewMode) 테스트
import { Tree } from '../src/Tree';

const ITEMS = () => [
  { id: 'a', pid: '', text: 'A', state: { folder: true } },
  { id: 'a1', pid: 'a', text: 'A1' },
  { id: 'b', pid: '', text: 'B' },
];

function createTree(options: any = {}) {
  document.body.innerHTML = '<div id="tree"></div>';
  return new Tree('#tree', { items: ITEMS(), openDepth: -1, ...options } as any) as any;
}

const BUTTONS = (click?: any) => [
  { name: 'add', title: '하위 추가', className: 'icon-plus', visible: (node: any) => node.stateFolder, click },
  { name: 'remove', title: '삭제', className: 'icon-trash' },
];

const buttons = (tree: any, id: string) =>
  Array.from(tree.getRootElement().querySelectorAll(`[data-dt-id="${id}"]>.dt-node .dt-node-button`)) as HTMLButtonElement[];
const titles = (tree: any, id: string) => buttons(tree, id).map((el) => el.title);
const fire = (el: Element, type: string) => {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true });
  el.dispatchEvent(event);
  return event;
};

beforeAll(() => {
  (globalThis as any).requestAnimationFrame = (fn: any) => setTimeout(fn, 0);
});

describe('표시', () => {
  it('visible 이 참인 버튼만 순서대로 표시한다', () => {
    const tree = createTree({ buttons: BUTTONS() });

    expect(titles(tree, 'a')).toEqual(['하위 추가', '삭제']);
    expect(titles(tree, 'a1')).toEqual(['삭제']);
    expect(buttons(tree, 'b')[0].type).toBe('button');
    expect(buttons(tree, 'b')[0].querySelector('i')!.className).toBe('icon-trash');
  });

  it.each([
    [undefined, 'dt-button-hover'],
    ['hover', 'dt-button-hover'],
    ['always', 'dt-button-always'],
  ])('buttonViewMode %s 는 root 에 %s 를 붙인다', (buttonViewMode, className) => {
    const tree = createTree({ buttons: BUTTONS(), ...(buttonViewMode ? { buttonViewMode } : {}) });

    expect(tree.getRootElement().classList.contains(className)).toBe(true);
  });

  it('none 이거나 버튼이 없으면 만들지 않는다', () => {
    for (const options of [{ buttons: BUTTONS(), buttonViewMode: 'none' }, {}]) {
      const tree = createTree(options);

      expect(tree.getRootElement().querySelector('.dt-node-buttons')).toBeNull();
      expect(tree.getRootElement().className).toBe('dt-root');
    }
  });

  it('자식이 추가 · 삭제되면 visible 을 다시 확인한다', () => {
    const tree = createTree({
      buttons: [{ name: 'open', visible: (node: any) => node.getChildLength() > 0 }],
    });
    expect(titles(tree, 'b')).toEqual([]);

    tree.addNode({ id: 'b1', pid: 'b', text: 'B1' });
    expect(titles(tree, 'b')).toEqual(['open']);

    tree.remove('b1');
    expect(titles(tree, 'b')).toEqual([]);
  });

  it('className 이 없으면 title 을 글자로 표시하고 HTML 로 해석하지 않는다', () => {
    const tree = createTree({ buttons: [{ name: 'x', title: '<img src=x>' }] });

    expect(buttons(tree, 'b')[0].textContent).toBe('<img src=x>');
    expect(tree.getRootElement().querySelector('img')).toBeNull();
  });
});

describe('동작', () => {
  it('클릭하면 name · item · evt 를 전달하고 node 는 선택하지 않는다', () => {
    const buttonClick = jest.fn();
    const click = jest.fn();
    const tree = createTree({ buttons: BUTTONS(buttonClick), click, plugins: { dnd: {} } });
    const button = buttons(tree, 'a')[0];

    fire(button, 'mousedown');
    fire(button, 'mouseup');
    const evt = fire(button.querySelector('i')!, 'click');

    expect(buttonClick).toHaveBeenCalledTimes(1);
    expect(buttonClick).toHaveBeenCalledWith({ name: 'add', item: tree.getNodeInfo('a'), evt });
    expect(click).not.toHaveBeenCalled();
    expect(tree.getSelectNodes()).toEqual([]);
  });

  it('click 이 없는 버튼을 눌러도 오류가 나지 않는다', () => {
    const onError = jest.fn();
    window.addEventListener('error', onError);
    const tree = createTree({ buttons: BUTTONS() });
    fire(buttons(tree, 'b')[0], 'click');
    window.removeEventListener('error', onError);

    expect(onError).not.toHaveBeenCalled();
  });

  it('버튼에서는 node drag 를 시작하지 않는다', () => {
    const tree = createTree({ buttons: BUTTONS(), plugins: { dnd: {} } });
    const event = fire(buttons(tree, 'b')[0], 'mousedown');

    expect(event.defaultPrevented).toBe(true);
    expect(tree.config.isDndMouseDown).toBeFalsy();
  });

  it('버튼에 focus 가 있으면 키를 tree 가 처리하지 않는다', () => {
    const tree = createTree({ buttons: BUTTONS(), plugins: { keydown: {} } });
    tree.setSelectNode('b');

    for (const key of [' ', 'Enter', 'Delete']) {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      buttons(tree, 'b')[0].dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
    }
    expect(tree.getNodeInfo('b')).toBeDefined();
  });
});
