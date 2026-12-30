import type { RequestMode, RequestOptions } from '@t/Options';
import type { TreeNode } from '@t/TreeNode';
import type { Tree } from '../Tree';
import { Ajax, isArray, isBlank, isFunction, isNil, isString, isThenable } from '@daracl/core';
import nodeUtils from '@/util/nodeUtils';
import { objectMerge } from '@/util/utils';

const DEFAULT_METHOD: Record<RequestMode, string> = {
  search: 'GET',
  create: 'POST',
  modify: 'POST',
  remove: 'POST',
};

const CALLBACK_NAME = {
  search: 'searchNode',
  create: 'createNode',
  modify: 'modifyNode',
  remove: 'removeNode',
} as const;

const REQUEST_DEFAULT_OPTIONS = {
  beforesend: showLoader,
  completed: hideLoader,
};

/** 로딩 표시. 요청마다 따로 만들어 동시에 여러 node 를 불러와도 섞이지 않는다. */
function showLoader(opts: any) {
  const loader = document.createElement('div');
  loader.className = 'dt-loader';
  const spinner = document.createElement('div');
  spinner.className = 'dt-spinner';
  loader.appendChild(spinner);

  const nodeElement = nodeUtils.nodeIdToNodeElement(opts.$rootElement, opts.$node.id) as HTMLElement | null;
  // root node 는 처음에 element 가 없거나 숨겨져 있다.
  const parentElement = nodeElement && nodeElement.style.display !== 'none' ? nodeElement : opts.$rootElement;
  parentElement.appendChild(loader);

  opts.$loader = loader;
}

function hideLoader({ options }: any) {
  options.$loader?.remove();
}

/**
 * 서버 요청 : 자식 조회(search) · 생성(create) · 수정(modify) · 삭제(remove)
 *
 * 방식마다 콜백(searchNode 등)이 있으면 콜백을, 없으면 url 을 쓴다. 둘 다 없으면 요청하지 않는다.
 *
 * @class Request
 * @typedef {Request}
 */
export class Request {
  private tree: Tree;
  // core 의 기본 허용 방식에는 PATCH 가 없다.
  private ajax = Ajax.create({ fetchMode: 'fetch', validMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] });
  private opts: RequestOptions;
  private urls: Record<string, any> = {};

  constructor(tree: Tree) {
    this.tree = tree;
    const reqOpt = tree.options.plugins?.request;

    this.opts = objectMerge({}, REQUEST_DEFAULT_OPTIONS, isString(reqOpt) ? { url: reqOpt } : reqOpt);

    const url = this.opts.url;
    this.urls = isString(url) || isFunction(url) ? { search: url } : (url ?? {});

    // 자식을 불러올 방법이 있을 때만 지연 로딩으로 동작한다. (없으면 items 를 그대로 표시한다)
    tree.config.isRequest = this.isEnabled('search');
  }

  public search(node: TreeNode) {
    if (!this.isEnabled('search')) return;

    // 불러오는 동안 다시 요청하지 않게 먼저 표시한다. 실패하면 되돌린다.
    node.isLoaded = true;
    this.send('search', node);
  }

  public create(node: TreeNode) {
    this.send('create', node);
  }

  public modify(node: TreeNode) {
    this.send('modify', node);
  }

  /**
   * @returns {boolean} removeNode 콜백이 false 를 돌려주면 false (삭제하지 않는다)
   */
  public remove(node: TreeNode): boolean {
    return this.send('remove', node) !== false;
  }

  private getUrl(mode: RequestMode) {
    return this.urls[mode] ?? (mode === 'remove' ? this.urls.delete : undefined);
  }

  private isEnabled(mode: RequestMode): boolean {
    return isFunction(this.opts[CALLBACK_NAME[mode]]) || !isBlank(this.getUrl(mode));
  }

  private send(mode: RequestMode, node: TreeNode): any {
    if (!this.isEnabled(mode)) return;

    const paramNode = nodeUtils.getParameterNode(node);
    const callback = this.opts[CALLBACK_NAME[mode]];

    if (isFunction(callback)) {
      const result = callback(paramNode, mode);

      if (isThenable(result)) {
        const opts = { ...this.opts, $node: node, $rootElement: this.tree.getRootElement() };
        this.handle(mode, node, opts, () => result);
      } else {
        this.applyResult(mode, node, result, paramNode.text);
      }
      return result;
    }

    const getParameters = this.opts.parameters ?? this.opts.getParam;
    const method = this.opts.method;
    const url = this.getUrl(mode);

    const requestMethod = ((isString(method) ? method : method?.[mode]) ?? DEFAULT_METHOD[mode]).toUpperCase();
    // query string 으로 보내는 GET 에는 원본 item 을 넣지 않는다.
    const defaultData = requestMethod === 'GET' ? { ...paramNode, origin: undefined } : paramNode;

    // 요청마다 새로 만든다. (같은 객체를 쓰면 동시에 보낸 요청의 node 가 섞인다)
    const opts = {
      ...this.opts,
      method: requestMethod,
      data: getParameters ? getParameters(paramNode, mode) : defaultData,
      $node: node,
      $rootElement: this.tree.getRootElement(),
    };

    this.handle(mode, node, opts, () => this.request(isFunction(url) ? url(paramNode) : url, opts), true);
  }

  private async request(url: string, { method, data, headers, timeout, credentials }: any) {
    // 로딩 표시는 tree 의 것(beforesend · completed)을 쓴다.
    const response = await this.ajax.request({ url, method, data, headers, timeout, credentials, enableLoader: false });
    return response.data;
  }

  /**
   * 로딩 표시 · 응답 반영 · 오류 처리
   */
  private async handle(mode: RequestMode, node: TreeNode, opts: any, request: () => PromiseLike<any>, isUrl = false) {
    if (opts.beforesend?.(opts) === false && isUrl) {
      if (mode === 'search') node.isLoaded = false;
      return;
    }

    const sendText = node.text;
    let response: any;
    try {
      response = await request();
    } catch (error) {
      opts.completed?.({ status: 'error', options: opts, response: error });
      this.fail(error, mode, node);
      return;
    }
    opts.completed?.({ status: 'success', options: opts, response });

    // 기다리는 동안 tree 를 없앴거나, 자식을 불러오던 node 를 지웠으면 반영하지 않는다.
    if (!this.isAlive(mode, node)) return;

    try {
      if (isUrl && this.opts.success) {
        this.opts.success(response, mode, node);
        return;
      }
      if (isUrl && mode === 'search' && !isNil(response) && !isArray(response)) {
        throw new Error('tree search response must be an array');
      }
      this.applyResult(mode, node, response, sendText);
    } catch (error) {
      this.fail(error, mode, node);
    }
  }

  private isAlive(mode: RequestMode, node: TreeNode): boolean {
    const config = this.tree.config;
    return config !== undefined && (mode !== 'search' || config.allNode[node.id] === node);
  }

  private fail(error: any, mode: RequestMode, node: TreeNode) {
    if (!this.tree.config) return;

    // 다시 열면 다시 불러오게 한다.
    if (mode === 'search') {
      node.isLoaded = false;
      if (node.getChildLength() < 1 && node !== this.tree.config.rootNode) {
        node.close();
      }
    }

    if (this.opts.error) {
      this.opts.error(error, mode, node);
    } else {
      console.error(`tree ${mode} request error : `, error);
    }
  }

  /**
   * 응답을 tree 에 반영한다.
   * search 는 자식으로 추가하고, create · modify 는 응답에 node 정보가 있으면 그 값으로 바꾼다.
   */
  private applyResult(mode: RequestMode, node: TreeNode, result: any, sendText: string) {
    const { id: idKey, pid: pidKey, text: textKey } = this.tree.options.itemKey;

    if (mode === 'search') {
      if (isArray(result)) {
        // pid 가 없는 item 은 불러온 node 의 자식이다.
        this.tree.addNode(result.map((item: any) => ({ ...item, [pidKey]: item[pidKey] ?? node.id })));
      }
      return;
    }

    if (mode === 'remove' || isNil(result?.[idKey])) return;

    // 요청하는 동안 지워진 node 는 되살리지 않는다.
    if (this.tree.config.allNode[node.id] !== node) return;

    // 서버가 정한 id 로 바꾼다.
    this.tree.changeNodeId(node, result[idKey]);
    // 응답을 기다리는 동안 이름을 다시 바꿨으면 그 이름을 유지한다.
    if (!isNil(result[textKey]) && node.text === sendText) {
      node.text = String(result[textKey]);
    }
    node.orgin = { ...node.orgin, ...result };
    this.tree.changeNodeInfo(node);
  }
}
