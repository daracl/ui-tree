// request 플러그인 테스트
import { Tree } from '../src/Tree';

const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};
const fetchMock = jest.fn();
const reply = (body?: any, status = 200) => ({
  ok: status < 400,
  status,
  statusText: '',
  headers: new Map(),
  text: async () => (body === undefined ? '' : JSON.stringify(body)),
});
const FOLDERS = [
  { id: 'a', pid: '', text: 'A', state: { folder: true } },
  { id: 'b', pid: '', text: 'B', state: { folder: true } },
];

function createTree(request: any, options: any = {}) {
  document.body.innerHTML = '<div id="tree"></div>';
  return new Tree('#tree', { ...options, plugins: { ...options.plugins, request } } as any) as any;
}
const childIds = (tree: any, id: string) => tree.getNodeInfo(id).childNodes.map((node: any) => node.id);
const loaders = () => document.querySelectorAll('.dt-loader').length;

beforeEach(() => {
  (globalThis as any).requestAnimationFrame = (fn: any) => setTimeout(fn, 0);
  (globalThis as any).fetch = fetchMock.mockReset();
});

describe('조회', () => {
  it('url 에 node 정보를 query 로 보내고 pid 없는 응답을 자식으로 넣는다', async () => {
    fetchMock.mockResolvedValueOnce(reply(FOLDERS)).mockResolvedValueOnce(reply([{ id: 'a1', text: 'A1' }]));
    const tree = createTree('/nodes?type=x');
    await flush();
    tree.openNode('a');
    await flush();

    expect(fetchMock.mock.calls[1][0]).toBe('/nodes?type=x&id=a&pid=&text=A&depth=1');
    expect(fetchMock.mock.calls[1][1].method).toBe('GET');
    expect(childIds(tree, 'a')).toEqual(['a1']);
  });

  it('url 함수 · method · parameters · headers 를 쓴다', async () => {
    fetchMock.mockResolvedValue(reply([]));
    createTree({
      url: (node: any) => `/nodes/${node.id || 'root'}`,
      method: 'post',
      headers: { 'X-Key': '1' },
      parameters: (node: any, mode: string) => ({ parent: node.id, mode }),
    });
    await flush();

    expect(fetchMock).toHaveBeenCalledWith('/nodes/root', expect.objectContaining({
      method: 'POST',
      headers: expect.objectContaining({ 'X-Key': '1', 'Content-Type': 'application/json' }),
      body: '{"parent":"","mode":"search"}',
    }));
  });

  it('동시에 불러와도 로딩 표시가 각각 사라진다', async () => {
    const resolves: any = {};
    const tree = createTree({
      searchNode: (node: any) => (node.id === '' ? FOLDERS : new Promise((resolve) => (resolves[node.id] = resolve))),
    });
    tree.openNode('a');
    tree.openNode('b');
    expect(loaders()).toBe(2);

    resolves.a([{ id: 'a1', text: 'A1' }]);
    await flush();
    expect(loaders()).toBe(1);
    expect(document.querySelector('[data-dt-id="b"] .dt-loader')).not.toBeNull();

    resolves.b([]);
    await flush();
    expect(loaders()).toBe(0);
    expect(childIds(tree, 'a')).toEqual(['a1']);
  });

  it('실패하면 error 를 호출하고 다시 열 때 다시 요청한다', async () => {
    const error = jest.fn();
    fetchMock
      .mockResolvedValueOnce(reply(FOLDERS))
      .mockResolvedValueOnce(reply({}, 500))
      .mockResolvedValueOnce(reply([{ id: 'a1', pid: 'a', text: 'A1' }]));
    const tree = createTree({ url: '/nodes', error });
    await flush();
    tree.openNode('a');
    await flush();

    expect(error).toHaveBeenCalledWith(expect.objectContaining({ type: 'http', status: 500 }), 'search', tree.getNodeInfo('a'));
    expect(tree.getNodeInfo('a').isOpen).toBe(false);
    expect(loaders()).toBe(0);

    tree.openNode('a');
    await flush();
    expect(childIds(tree, 'a')).toEqual(['a1']);
  });

  it('불러온 폴더로 node 를 옮겨도 다시 요청하지 않는다', () => {
    const searchNode = jest.fn((node: any) => (node.id === '' ? FOLDERS : [{ id: `${node.id}1`, text: node.id }]));
    const tree = createTree({ searchNode });
    tree.openNode('a');
    tree.openNode('b');
    tree.getNodeInfo('a1').move('child', 'b');
    tree.closeNode('b');
    tree.openNode('b');

    expect(searchNode).toHaveBeenCalledTimes(3);
    expect(childIds(tree, 'b')).toEqual(['b1', 'a1']);
  });

  it('기다리는 동안 tree 나 node 가 없어지면 응답을 무시한다', async () => {
    const error = jest.fn();
    let resolve: any;
    const options = {
      searchNode: (node: any) => (node.id === '' ? FOLDERS : new Promise((r) => (resolve = r))),
      error,
    };
    const tree = createTree(options);
    tree.openNode('a');
    tree.remove('a');
    resolve([{ id: 'a1', text: 'A1' }]);
    await flush();
    expect(tree.getNodeInfo('a1')).toBeUndefined();

    tree.openNode('b');
    tree.destroy();
    resolve([]);
    await flush();
    expect(error).not.toHaveBeenCalled();
  });
});

describe('생성 · 수정 · 삭제', () => {
  const items = () => [{ id: 'a', pid: '', text: 'A' }];

  it('조회 방법이 없으면 items 를 표시하고, 콜백은 url 없이 호출한다', () => {
    const request = { createNode: jest.fn(), removeNode: jest.fn() };
    const tree = createTree(request, { items: items() });
    tree.createNode({ id: 'n', pid: 'a', text: 'N' });
    tree.remove('n');

    expect(fetchMock).not.toHaveBeenCalled();
    expect(request.createNode).toHaveBeenCalledWith(expect.objectContaining({ id: 'n', pid: 'a', text: 'N', depth: 2 }), 'create');
    expect(request.removeNode).toHaveBeenCalledWith(expect.objectContaining({ id: 'n' }), 'remove');
  });

  it('생성 응답의 id 로 바꾸고, 기다리는 동안 바꾼 이름은 유지한다', async () => {
    fetchMock.mockResolvedValue(reply({ id: 7, text: 'server' }));
    const tree = createTree({ url: { create: '/create' } }, { items: items() });
    tree.createNode({ id: 'tmp', pid: 'a', text: 'N' });
    tree.setSelectNode('tmp');
    tree.getNodeInfo('tmp').text = 'edited';
    await flush();

    const [url, options] = fetchMock.mock.calls[0];
    expect([url, options.method, JSON.parse(options.body).text]).toEqual(['/create', 'POST', 'N']);
    expect(tree.getNodeInfo('tmp')).toBeUndefined();
    expect(tree.getNodeInfo(7).text).toBe('edited');
    expect(childIds(tree, 'a')).toEqual([7]);
    expect(tree.getSelectNodes()[0].id).toBe(7);
  });

  it('removeNode 가 false 면 삭제하지 않는다', () => {
    const tree = createTree({ removeNode: () => false }, { items: items() });
    tree.remove('a');

    expect(tree.getNodeInfo('a')).toBeDefined();
  });

  it('삭제 응답은 본문이 없어도 되고 node 로 추가하지 않는다', async () => {
    const error = jest.fn();
    fetchMock.mockResolvedValueOnce(reply(undefined, 204)).mockResolvedValueOnce(reply({ id: 'x', pid: '' }));
    const tree = createTree(
      { url: { remove: '/remove' }, method: { remove: 'DELETE' }, error },
      { items: [...items(), { id: 'b', pid: '', text: 'B' }] },
    );
    tree.remove('a', 'b');
    await flush();

    expect(fetchMock.mock.calls[0][1].method).toBe('DELETE');
    expect(error).not.toHaveBeenCalled();
    expect(tree.getNodeInfo('x')).toBeUndefined();
  });

  it('이름이 바뀐 경우에만 modifyNode 를 호출한다', () => {
    const modifyNode = jest.fn();
    const tree = createTree({ modifyNode }, { items: items(), plugins: { edit: {} } });
    for (const text of ['A', 'A2']) {
      tree.getNodeInfo('a').setEdit();
      const input = document.querySelector<HTMLInputElement>('.dt-input')!;
      input.value = text;
      input.dispatchEvent(new Event('blur'));
    }

    expect(modifyNode).toHaveBeenCalledTimes(1);
    expect(modifyNode).toHaveBeenCalledWith(expect.objectContaining({ id: 'a', text: 'A2' }), 'modify');
  });
});
