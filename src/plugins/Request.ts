import type { TreeNode } from '@t/TreeNode';
import type { Tree } from '../Tree';
import { ajax } from '@/util/ajaxUtils';
import { append } from '@/util/domUtils';
import nodeUtils from '@/util/nodeUtils';
import { isString, isUndefined, objectMerge } from '@/util/utils';

const REQUEST_DEFAULT_OPTIONS = {
  url: { search: '' },
  beforesend: _beforesend,
  completed: _completed,
};

function _beforesend(opts: any) {
  const node = opts.$node;

  let nodeElement;
  if (node) {
    nodeElement = nodeUtils.nodeIdToNodeElement(opts.$rootElement, node.id);
  }

  if (!nodeElement) {
    nodeElement = opts.$rootElement;
  }

  // HTML 문자열을 넣지 않고 요소로 만든다.
  const loader = document.createElement('div');
  loader.className = 'dt-loader';
  const spinner = document.createElement('div');
  spinner.className = 'dt-spinner';
  loader.appendChild(spinner);
  append(nodeElement, loader);
}

function _completed(result: any) {
  const opts = result.options;
  const node = opts.$node;

  let nodeElement;

  if (node) {
    nodeElement = nodeUtils.nodeIdToNodeElement(opts.$rootElement, node.id);
  }

  if (!nodeElement) {
    nodeElement = opts.$rootElement;
  }

  nodeElement.querySelector('.dt-loader')?.remove();
}

/**
 * request
 *
 * @class Request
 * @typedef {Request}
 */
export class Request {
  private tree;
  private url: any;
  private opts: any;
  private successCallback: any;
  private errorCallback: any;
  private getParameters: any;
  private initFlag = false;

  constructor(tree: Tree) {
    this.tree = tree;
    const plugins = tree.options.plugins;

    if (isUndefined(plugins?.request)) {
      return;
    }

    const reqOpt = plugins.request;
    tree.config.isRequest = true;

    this.initFlag = true;
    let opts: any;

    if (isString(reqOpt)) {
      opts = objectMerge({}, REQUEST_DEFAULT_OPTIONS, { url: { search: reqOpt } });
    } else if (isString(reqOpt?.url)) {
      opts = objectMerge({}, REQUEST_DEFAULT_OPTIONS, { url: { search: reqOpt?.url } });
    } else {
      opts = objectMerge({}, REQUEST_DEFAULT_OPTIONS, reqOpt);
    }

    opts.$rootElement = tree.getRootElement();
    this.url = opts.url;

    this.successCallback = opts.success || this.defaultSuccessCallback;
    this.errorCallback = opts.error || this.defaultErrorCallback;
    this.getParameters = opts.parameters || this.defaultGetParameters;
    this.opts = opts;
  }

  public search(node: TreeNode) {
    if (!this.initFlag) return;

    const paramNode = nodeUtils.getParameterNode(node);

    node.isLoaded = true;

    if (this.opts.searchNode) {
      this.opts.searchNode(paramNode);
      return;
    }

    this.opts.$node = node;
    this.opts.data = this.getParameters(paramNode, 'search');

    ajax(this.url.search, this.opts)
      .then((response) => {
        this.successCallback(response, 'search');
      })
      .catch((error) => {
        this.errorCallback(error, 'search');
      });
  }

  public create(node: TreeNode): any {
    if (!this.initFlag || isUndefined(this.url.create)) return;

    const paramNode = nodeUtils.getParameterNode(node);

    if (this.opts.createNode) {
      return this.opts.createNode(paramNode);
    }

    this.opts.$node = node;
    this.opts.data = this.getParameters(paramNode, 'create');
    ajax(this.url.create, this.opts)
      .then((response) => {
        this.successCallback(response, 'create');
      })
      .catch((error) => {
        this.errorCallback(error, 'create');
      });
  }

  public modify(node: TreeNode): any {
    if (!this.initFlag || isUndefined(this.url.modify)) return;

    const paramNode = nodeUtils.getParameterNode(node);

    if (this.opts.modifyNode) {
      return this.opts.modifyNode(paramNode);
    }

    this.opts.$node = node;
    this.opts.data = this.getParameters(paramNode, 'modify');
    ajax(this.url.modify, this.opts)
      .then((response) => {
        this.successCallback(response, 'modify');
      })
      .catch((error) => {
        this.errorCallback(error, 'modify');
      });
  }

  public remove(node: TreeNode): any {
    const paramNode = nodeUtils.getParameterNode(node);

    if (this.opts.removeNode) {
      return this.opts.removeNode(paramNode, 'remove');
    }

    if (!this.initFlag || isUndefined(this.url.remove)) return;

    this.opts.$node = node;
    this.opts.data = this.getParameters(paramNode);
    ajax(this.url.remove, this.opts)
      .then((response) => {
        this.successCallback(response, 'remove');
      })
      .catch((error) => {
        this.errorCallback(error, 'remove');
      });
  }

  private defaultSuccessCallback(response: any) {
    this.tree.addNode(response);
  }

  private defaultErrorCallback(response: any) {
    console.log('tree ajax error : ', response);
  }

  private defaultGetParameters(node: TreeNode, mode: string) {
    return node;
  }
}
