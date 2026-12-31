import type { SearchOptions } from '@t/Options';
import type { TreeNode } from '@t/TreeNode';
import type { Tree } from '../Tree';

import type { SearchCallback } from '../types/Options';
import { createMatcher, isFunction } from '@daracl/core';
import { normalizeText } from '@/util/searchUtil';
import { objectMerge } from '@/util/utils';

// default option
const SEARCH_DEFAULT_OPTIONS = {};

/**
 * searchNext · searchPrev 결과
 */
export interface SearchMoveResult {
  /** 옮겨 간 node */
  item: TreeNode;
  /** 결과 안에서의 위치 (0 부터) */
  index: number;
  /** 결과 수 */
  total: number;
}

/**
 * keydown event
 *
 * @export
 * @class Keydown
 * @typedef {Keydown}
 */
export class Search {
  private tree;
  private opts: SearchOptions;

  /** 마지막 검색 결과 (화면 순서) */
  private results: TreeNode[] = [];

  /** 현재 결과의 위치. 결과가 없으면 -1 */
  private currentIndex = -1;

  /** 마지막 검색어. 검색한 적이 없으면 null */
  private searchText: string | null = null;

  constructor(tree: Tree) {
    this.tree = tree;
    const plugins = tree.options.plugins;

    if (!plugins?.search) {
      return;
    }

    tree.config.isSearch = true;
    this.opts = objectMerge({}, SEARCH_DEFAULT_OPTIONS, plugins.search) as SearchOptions;
  }

  /**
   * tree node search
   *
   * @public
   * @param {string} searchText search text
   * @param {?(string|number)} [id] node id 가 있을 경우 하위 노드 검색
   */
  public search(searchText: string, id?: string | number) {
    let searchResult: TreeNode[] = [];

    const mainTree = this.tree;

    // 검색 수행
    const startNode = id ? mainTree.config.allNode[id] : mainTree.config.rootNode;

    if (startNode) {
      if (this.tree.config.isSearch && isFunction(this.opts.callback)) {
        customNodeSearch(startNode, searchText, searchResult, this.opts.callback);
      } else {
        searchResult = this.defaultSearch(mainTree, searchText, startNode);
      }
    }

    // 찾은 node 를 열고 강조 표시한다. 표시는 화면이 한다.
    const view = mainTree.view;
    view.batch(() => {
      for (const node of searchResult) {
        mainTree.openNode(node.id);
      }
      view.setHighlightNodes(searchResult);
      // 첫 결과가 현재 결과다.
      view.setHighlightCurrent(searchResult[0] ?? null);
    });

    // 돌려준 배열을 앱이 바꿔도 영향이 없게 복사해 둔다.
    this.results = [...searchResult];
    this.searchText = searchText ?? '';
    this.currentIndex = searchResult.length > 0 ? 0 : -1;

    searchResult[0]?.focus();

    return searchResult;
  }

  /**
   * 마지막 검색 결과에서 다음(step 1) · 이전(step -1) 결과로 옮긴다. 끝에서는 반대쪽 끝으로 돌아간다.
   * 검색 뒤에 삭제된 node 는 건너뛴다.
   *
   * @returns 옮겨 간 결과. 결과가 없으면 null
   */
  public move(step: 1 | -1): SearchMoveResult | null {
    const mainTree = this.tree;
    const allNode = mainTree.config.allNode;
    const isAlive = (node: TreeNode) => allNode[node.id] === node;

    const current = this.results[this.currentIndex];
    // 지금 위치보다 앞에 남아 있는 결과 수
    const aliveBefore = this.results.slice(0, Math.max(this.currentIndex, 0)).filter(isAlive).length;

    this.results = this.results.filter(isAlive);
    const total = this.results.length;

    if (total < 1) {
      this.currentIndex = -1;
      mainTree.view.setHighlightCurrent(null);
      return null;
    }

    let index: number;
    if (current && isAlive(current)) {
      index = (aliveBefore + step + total) % total;
    } else {
      // 현재 결과가 삭제되었으면 그 자리의 앞 · 뒤 결과로 간다.
      index = step > 0 ? aliveBefore % total : (aliveBefore - 1 + total) % total;
    }

    const node = this.results[index];
    this.currentIndex = index;

    const view = mainTree.view;
    view.batch(() => {
      // 사용자가 상위 node 를 닫았으면 다시 연다.
      const parentNode = allNode[node.pid];
      if (parentNode && parentNode !== node && !parentNode.isOpen) {
        mainTree.openNode(parentNode.id);
      }
      view.setHighlightCurrent(node);
    });

    node.focus();

    return { item: node, index, total };
  }

  /**
   * 마지막 검색 상태 (검색어 · 현재 위치 · 결과 수). toolbar 가 표시할 때 쓴다.
   */
  public getState(): { text: string | null; index: number; total: number } {
    return { text: this.searchText, index: this.currentIndex, total: this.results.length };
  }

  private defaultSearch(mainTree: Tree, searchText: string, startNode: TreeNode) {
    const searchResult: TreeNode[] = [];
    // 공백만 있는 검색어 제거
    const cleanedText = (searchText ?? '').trim();
    if (!cleanedText) return searchResult;

    const isMatch = createMatcher(normalizeText(searchText));

    if (startNode) {
      nodeSearch(startNode, isMatch, searchResult);
    }
    return searchResult;
  }
}

/**
 * 사용자 정의 노드 검색
 *
 * @param {TreeNode} node tree node
 * @param {string} searchText  search text
 * @param {TreeNode[]} searchResult search result array
 * @param {SearchCallback} searchCallback  custom search function
 */
function customNodeSearch(
  node: TreeNode,
  searchText: string,
  searchResult: TreeNode[],
  searchCallback: SearchCallback,
) {
  if (node) {
    const childNodes = node.childNodes;
    if (searchCallback(searchText, node)) {
      searchResult.push(node);
    }

    if (childNodes && childNodes.length > 0) {
      for (const treeNode of childNodes) {
        customNodeSearch(treeNode, searchText, searchResult, searchCallback);
      }
    }
  }
}

/**
 * 노드 검색
 *
 * @param {TreeNode} node tree node
 * @param {Function} isMatch 검색어가 들어 있는지 확인하는 함수
 * @param {TreeNode[]} searchResult 검색결과
 */
function nodeSearch(node: TreeNode, isMatch: (text: string) => boolean, searchResult: TreeNode[]) {
  if (node) {
    const childNodes = node.childNodes;
    if (isMatch(normalizeText(node.text))) {
      searchResult.push(node);
    }

    if (childNodes && childNodes.length > 0) {
      for (const treeNode of childNodes) {
        nodeSearch(treeNode, isMatch, searchResult);
      }
    }
  }
}
