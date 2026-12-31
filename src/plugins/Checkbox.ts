import type { TreeNode } from '@t/TreeNode';
import type { Tree } from '../Tree';
import { eventOn } from '@/util/eventUtils';
import nodeUtils from '@/util/nodeUtils';
import { CHECK_STATE } from '../constants';

/**
 * tree node Checkbox
 *
 * 체크박스 click 을 받아 화면(view)에 상태 변경을 요청한다. 상태를 계산해 표시하는 일은 화면이 한다.
 *
 * @export
 * @class Checkbox
 * @typedef {Checkbox}
 */
export class Checkbox {
  private tree;

  constructor(tree: Tree) {
    this.tree = tree;

    const plugins = this.tree.options.plugins;

    if (!plugins?.checkbox) {
      return;
    }

    tree.config.isCheckbox = true;

    this.initEvt();
  }

  /**
   * init child node check
   * @param node treenode
   */
  public setNodeCheck(node: TreeNode) {
    if (!this.tree.config.isCheckbox) return;

    this.tree.view.syncCheckState(node);
  }

  /**
   * 자식이 빠진 node 의 체크 상태를 남은 자식 기준으로 다시 계산한다. (상위 node 까지 반영한다)
   * @param node treenode
   */
  public updateCheckState(node: TreeNode) {
    if (!this.tree.config.isCheckbox) return;

    this.tree.view.updateCheckState(node);
  }

  private initEvt() {
    const rootElement = this.tree.getRootElement();

    eventOn(
      rootElement,
      'click',
      (e: Event, checkboxEle: Element) => {
        e.preventDefault();
        e.stopImmediatePropagation();

        if (checkboxEle) {
          this.tree.view.toggleCheck(nodeUtils.elementToTreeNode(checkboxEle, this.tree));
        }
      },
      '.dt-checkbox',
    );
  }

  public childCheck(node: TreeNode, state: number) {
    if (!this.tree.config.isCheckbox) return;

    this.tree.view.setSubtreeCheckState(node, state);
  }

  /**
   * 체크 박스 체크 하기.
   *
   * @param id {string | number} node id
   * @param state {number} 체크 상태
   */
  public setCheckBox(id: string | number, state: number) {
    if (!this.tree.config.isCheckbox) return;

    const node = this.tree.config.allNode[id];
    if (node) {
      this.tree.view.setCheckState(node, state);
    }
  }

  public getCheckValues() {
    if (!this.tree.config.isCheckbox) return [];

    const checkNodeValues = [] as TreeNode[];

    for (const node of this.tree.config.rootNode.childNodes) {
      _getCheckValue(checkNodeValues, node);
    }

    return checkNodeValues;
  }
}

function _getCheckValue(checkNodeValues: TreeNode[], node: any) {
  if (node.checkState != CHECK_STATE.UNCHECKED) {
    checkNodeValues.push(node);
  }

  if (node.childNodes.length > 0) {
    for (const childNode of node.childNodes) {
      _getCheckValue(checkNodeValues, childNode);
    }
  }
}
