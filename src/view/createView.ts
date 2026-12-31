import type { TreeView } from './TreeView';
import type { Tree } from '@/Tree';
import { NestedView } from './NestedView';
import { VirtualView } from './VirtualView';

/**
 * 옵션에 맞는 화면을 만든다. virtual 이 true 면 가상 화면, 아니면 기본 화면(중첩 목록)
 */
export function createView(tree: Tree): TreeView {
  return tree.options.virtual === true ? new VirtualView(tree) : new NestedView(tree);
}
