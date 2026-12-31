export interface OptionCallback {
  (...params: any[]): any;
}

export interface TreeNode {
  id: string | number;
  pid: string | number;
  text: string;
  url?: string;
  checkState?: number;
  target?: string;
  icon?: string;
  depth: number;
  renderChildLength: number;

  /**
   * 가상 화면의 줄 번호와 그 번호를 매긴 회차. (TreeDataManager 가 쓴다. 회차가 지금과 다르면 화면에 나오지 않는 node 다)
   *
   * @internal
   */
  viewIndex?: number;

  /** @internal */
  viewVersion?: number;
  childNodes: TreeNode[];
  orgin: any;
  _cud: 'C' | 'U' | 'D';

  isOpen: boolean;
  isLoaded: boolean;
  stateFolder: boolean;

  addChild: OptionCallback;

  move: OptionCallback;
  open: OptionCallback;
  close: OptionCallback;
  remove: OptionCallback;

  getChildLength: OptionCallback;
  click: OptionCallback;
  doubleClick: OptionCallback;

  setChildNodeDepth: OptionCallback;

  select: OptionCallback;
  focus: OptionCallback;

  folderToggle: OptionCallback;
  getParentNode: OptionCallback;
}
