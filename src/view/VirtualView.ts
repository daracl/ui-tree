import type { TreeNode } from '@t/TreeNode';
import type { NodeEditorOptions, NodeElementInfo } from './TreeView';
import type { Tree } from '@/Tree';
import { CHECK_STATE } from '@/constants';
import { slideRows } from '@/util/animateUtils';
import { eventOff, eventOn } from '@/util/eventUtils';
import nodeUtils from '@/util/nodeUtils';
import { BaseView } from './BaseView';

// 줄 높이를 재기 전의 값. (style 의 .dt-node 높이)
const DEFAULT_ROW_HEIGHT = 28;

// 보이는 영역 위 · 아래에 더 그려 두는 줄 수
const BUFFER_ROWS = 5;

// tree 영역의 높이를 알 수 없을 때(jsdom 등) 그리는 줄 수
const DEFAULT_VIEW_ROWS = 30;

// 한 번에 그리는 최대 줄 수. tree 영역에 높이가 없어도 모든 줄을 그리지 않게 한다.
const MAX_VIEW_ROWS = 300;

// 스크롤 영역의 최대 높이(px). 브라우저마다 요소 높이에 한계가 있어, 넘으면 스크롤 위치를 비율로 환산한다.
const MAX_SCROLL_HEIGHT = 10000000;

// 부드럽게 스크롤하는 시간(ms). 거리에 비례하고 최소 · 최대 사이로 맞춘다.
const SCROLL_MIN_DURATION = 200;
const SCROLL_MAX_DURATION = 400;
const SCROLL_DURATION_PER_PX = 0.4;

interface ScrollMetrics {
  viewHeight: number;
  // 스크롤 영역 높이
  height: number;
  // 모든 줄의 높이 - 보이는 높이
  realMaxScroll: number;
  // 실제 위치 / 스크롤 위치
  scale: number;
  domScroll: number;
  // 첫 줄부터 보이는 영역 위쪽까지의 실제 거리
  realTop: number;
}

/**
 * 가상 화면 (virtual 옵션)
 *
 * 펼쳐진 node 목록(TreeDataManager 의 view items) 가운데 보이는 줄만 그린다.
 * 줄 하나는 기존 화면과 같은 `li[data-dt-id] > .dt-node` 이고 중첩하지 않고 root 아래에 나란히 둔다.
 * 선택 · focus · 체크 · 검색 강조는 데이터 service 에 있는 상태가 기준이고, 줄을 그릴 때 class 로 넣는다.
 * (화면에 없는 node 도 상태를 가진다)
 *
 * @export
 * @class VirtualView
 */
export class VirtualView extends BaseView {
  // 그려진 줄
  private readonly rows = new Map<TreeNode, HTMLElement>();

  // 그려진 줄의 범위 [startIdx, endIdx)
  private startIdx = 0;

  private endIdx = 0;

  private rowHeight = DEFAULT_ROW_HEIGHT;

  private isMeasured = false;

  // 전체 줄의 높이만큼 스크롤 길이를 만드는 빈 요소. 줄 영역(root) 뒤에 둔다.
  private readonly spacerElement: HTMLElement;

  // 위치를 음수 margin 으로 맞춘 첫 줄
  private offsetRow: HTMLElement | null = null;

  private batchDepth = 0;

  private isDataDirty = false;

  private isStateDirty = false;

  /** 열림 상태만 바뀌어 그려진 줄을 다시 쓸 수 있는지 여부 */
  private isOpenDirty = false;

  // 묶음 처리가 끝난 뒤에 실행할 스크롤
  private pendingScroll: (() => void) | null = null;

  private scrollFrame: number | null = null;

  private resizeObserver: ResizeObserver | null = null;

  // 진행 중인 열기 · 닫기 애니메이션을 끝내는 함수 (접는 중인 줄의 사본도 지운다)
  private endSlide: (() => void) | null = null;

  // 애니메이션 중인 node 와 그 줄. 도중에 반대로 열거나 닫을 때 지금 높이에서 이어 가는 데 쓴다.
  private slideInfo: { node: TreeNode; rows: HTMLElement[] } | null = null;

  // 코드로 옮긴 스크롤 위치. 비율로 환산하면 오차가 생기므로 스크롤이 그대로인 동안은 이 값을 쓴다.
  private scrollOverride: { scrollTop: number; realTop: number } | null = null;

  /** 마지막으로 그렸을 때의 스크롤 위치와 줄 위치. 줄 수가 바뀌어도 보고 있던 위치를 유지하는 데 쓴다. */
  private lastView: { scrollTop: number; realTop: number; scale: number } | null = null;

  /** 진행 중인 부드러운 스크롤(requestAnimationFrame id) */
  private scrollAnimation: number | null = null;

  constructor(tree: Tree) {
    super(tree);

    this.rootElement.classList.add('dt-virtual');

    this.spacerElement = document.createElement('div');
    this.spacerElement.className = 'dt-virtual-spacer';
    this.rootElement.after(this.spacerElement);

    // 같은 영역에 tree 를 다시 만들 때 이전 tree 의 이벤트를 지운다.
    eventOff(this.scrollElement, 'scroll.virtual');
    eventOn(this.scrollElement, 'scroll.virtual', () => this.onScroll());

    if (typeof ResizeObserver === 'function') {
      this.resizeObserver = new ResizeObserver(() => this.onScroll());
      this.resizeObserver.observe(this.scrollElement);
    }
  }

  // ---------------------------------------------------------------- 다시 그리기 요청

  /**
   * 여러 변경을 묶어 끝난 뒤 한 번만 그린다.
   */
  public batch<T>(fn: () => T): T {
    this.batchDepth++;
    try {
      return fn();
    } finally {
      this.batchDepth--;
      this.flush();
    }
  }

  public render(id: string | number) {
    this.rendered = true;

    // item 의 체크 상태(state.checked)를 하위 · 상위 node 에 반영한 뒤 그린다.
    const node = this.tree.config.allNode[id];
    if (node && this.tree.config.isCheckbox) {
      this.tree.config.dataManager.syncCheckState(node);
    }

    this.dataChanged();
  }

  /**
   * node 가 추가 · 삭제 · 이동되거나 열림 상태가 바뀐 뒤 호출한다. 보이는 줄을 다시 그린다.
   */
  public dataChanged() {
    this.isDataDirty = true;
    this.flush();
  }

  /**
   * node 를 열거나 닫은 뒤 호출한다. 화면에 남는 줄은 그대로 두고, 새로 보이는 줄만 만들고 사라진 줄만 지운다.
   */
  private openChanged() {
    this.isOpenDirty = true;
    this.flush();
  }

  /**
   * 선택 · focus · 체크 · 검색 강조가 바뀐 뒤 호출한다. 그려진 줄의 class 만 바꾼다.
   */
  private refreshState() {
    this.isStateDirty = true;
    this.flush();
  }

  private flush() {
    if (this.batchDepth > 0) return;

    if (this.isDataDirty) {
      this.isDataDirty = false;
      this.isStateDirty = false;
      this.isOpenDirty = false;
      this.tree.config.dataManager.purgeRemovedNodes();
      this.renderWindow(true);
    } else if (this.isOpenDirty) {
      this.isOpenDirty = false;
      this.isStateDirty = false;
      this.tree.config.dataManager.invalidateViewItems();
      this.renderWindow(true, true);
    } else if (this.isStateDirty) {
      this.isStateDirty = false;
      for (const [node, rowElement] of this.rows) {
        this.applyState(rowElement, node);
      }
    }

    const scroll = this.pendingScroll;
    this.pendingScroll = null;
    scroll?.();
  }

  // ---------------------------------------------------------------- 줄 그리기

  private onScroll() {
    if (this.scrollFrame !== null) return;

    if (typeof requestAnimationFrame !== 'function') {
      this.renderWindow(false);
      return;
    }

    this.scrollFrame = requestAnimationFrame(() => {
      this.scrollFrame = null;
      // 기다리는 동안 tree 를 없앴으면 그리지 않는다.
      if (this.tree.config && this.batchDepth < 1) {
        this.renderWindow(false);
      }
    });
  }

  /**
   * 줄 영역이 시작하는 위치(스크롤 영역 안에서의 위치). 줄 영역은 화면에 고정되어 offsetTop 이 바뀌므로 뒤의 빈 요소로 계산한다.
   */
  private getContentTop(): number {
    return this.spacerElement.offsetTop - this.rootElement.offsetHeight;
  }

  private getMetrics(count: number): ScrollMetrics {
    const container = this.scrollElement;
    const rowHeight = this.rowHeight;

    const viewHeight = container.clientHeight > 0 ? container.clientHeight : DEFAULT_VIEW_ROWS * rowHeight;
    const realHeight = count * rowHeight;
    const height = Math.min(realHeight, MAX_SCROLL_HEIGHT);
    const maxScroll = Math.max(height - viewHeight, 0);
    const realMaxScroll = Math.max(realHeight - viewHeight, 0);
    const scale = maxScroll > 0 ? realMaxScroll / maxScroll : 1;
    const domScroll = Math.min(Math.max(container.scrollTop - this.getContentTop(), 0), maxScroll);

    let realTop = domScroll * scale;
    if (this.scrollOverride && this.scrollOverride.scrollTop === container.scrollTop) {
      realTop = Math.min(this.scrollOverride.realTop, realMaxScroll);
    } else {
      this.scrollOverride = null;
    }

    return { viewHeight, height, realMaxScroll, scale, domScroll, realTop };
  }

  /**
   * 보이는 범위의 줄을 그린다.
   *
   * @param isRebuild true 면 줄 목록을 데이터에 다시 맞춘다. (데이터가 바뀐 경우)
   * @param isReuse true 면 화면에 남는 node 의 줄을 다시 쓴다. (열림 상태만 바뀐 경우) false 면 모든 줄을 다시 만든다.
   */
  private renderWindow(isRebuild: boolean, isReuse = false) {
    const viewItems = this.tree.config.dataManager.getViewItems();
    const count = viewItems.length;
    const rowHeight = this.rowHeight;
    const container = this.scrollElement;
    let metrics = this.getMetrics(count);

    // 스크롤 위치를 비율로 환산하는 큰 tree 는 줄 수가 바뀌면 비율도 바뀌어, 같은 스크롤 위치가 다른 줄을 가리킨다.
    // (node 를 접거나 펼치면 보고 있던 줄이 갑자기 다른 곳으로 가 버린다) 보고 있던 줄 위치를 그대로 유지한다.
    const lastView = this.lastView;
    if (isRebuild && lastView && lastView.scrollTop === container.scrollTop && (metrics.scale !== 1 || lastView.scale !== 1)) {
      const realTop = Math.min(lastView.realTop, metrics.realMaxScroll);
      if (Math.abs(realTop - metrics.realTop) >= 1) {
        container.scrollTop = Math.round(realTop / metrics.scale + this.getContentTop());
        this.scrollOverride = { scrollTop: container.scrollTop, realTop };
        metrics = this.getMetrics(count);
      }
    }

    const firstIdx = Math.min(Math.floor(metrics.realTop / rowHeight), Math.max(count - 1, 0));
    const viewRows = Math.min(Math.ceil(metrics.viewHeight / rowHeight), MAX_VIEW_ROWS);
    const startIdx = Math.max(firstIdx - BUFFER_ROWS, 0);
    const endIdx = Math.min(firstIdx + viewRows + BUFFER_ROWS + 1, count);

    // 줄이 바뀌면 진행 중인 열기 · 닫기 애니메이션을 끝낸다. (접는 중인 줄의 사본이 새 줄 사이에 끼지 않게 한다)
    if (isRebuild || startIdx !== this.startIdx || endIdx !== this.endIdx) {
      this.stopSlide();
    }

    const keepStart = Math.max(startIdx, this.startIdx);
    const keepEnd = Math.min(endIdx, this.endIdx);

    if (isRebuild && isReuse) {
      this.syncRows(viewItems, startIdx, endIdx);
    } else if (isRebuild || keepStart >= keepEnd) {
      this.rebuildRows(viewItems, startIdx, endIdx);
    } else if (startIdx !== this.startIdx || endIdx !== this.endIdx) {
      // 범위를 벗어난 줄만 지우고, 새로 들어온 줄만 앞 · 뒤에 만든다. (남는 줄의 입력 · hover 상태를 유지한다)
      for (let i = this.startIdx; i < this.endIdx; i++) {
        if (i < keepStart || i >= keepEnd) this.removeRow(viewItems[i]);
      }
      if (startIdx < keepStart) {
        this.rows.get(viewItems[keepStart])?.before(this.createRows(viewItems, startIdx, keepStart));
      }
      if (keepEnd < endIdx) {
        this.rows.get(viewItems[keepEnd - 1])?.after(this.createRows(viewItems, keepEnd, endIdx));
      }
    }

    this.startIdx = startIdx;
    this.endIdx = endIdx;

    // 줄 영역(root)은 보이는 높이만큼만 차지하고 스크롤해도 화면에 고정된다(sticky). 나머지 길이는 빈 요소가 만든다.
    // 스크롤이 줄을 그리는 것보다 먼저 화면에 반영되어도 빈 영역이 보이지 않고 이전 줄이 남아 있다.
    const rootHeight = Math.min(metrics.viewHeight, metrics.height);
    this.rootElement.style.height = `${rootHeight}px`;
    this.spacerElement.style.height = `${Math.max(metrics.height - rootHeight, 0)}px`;

    // 첫 줄의 위치(0 이하). 보이는 영역 위쪽으로 나간 만큼 음수 margin 으로 올린다.
    const top = startIdx * rowHeight - metrics.realTop;

    const firstRow = startIdx < endIdx ? this.rows.get(viewItems[startIdx]) ?? null : null;
    if (this.offsetRow && this.offsetRow !== firstRow) {
      this.offsetRow.style.marginTop = '';
    }
    this.offsetRow = firstRow;
    if (firstRow) {
      firstRow.style.marginTop = top !== 0 ? `${top}px` : '';
    }

    this.lastView = { scrollTop: container.scrollTop, realTop: metrics.realTop, scale: metrics.scale };

    this.measureRowHeight(firstRow);
  }

  /**
   * 실제 줄 높이를 한 번 재서 다르면 다시 그린다.
   */
  private measureRowHeight(rowElement: HTMLElement | null) {
    if (this.isMeasured || !rowElement) return;

    const height = rowElement.offsetHeight;
    if (height < 1) return;

    this.isMeasured = true;
    if (height !== this.rowHeight) {
      this.rowHeight = height;
      this.renderWindow(true);
    }
  }

  private rebuildRows(viewItems: TreeNode[], startIdx: number, endIdx: number) {
    const rootElement = this.rootElement;
    const hadFocus = rootElement.contains(document.activeElement);

    // 이름 편집 중이면 먼저 끝낸다. (input 이 사라지기 전에 값을 반영한다)
    rootElement.querySelector<HTMLElement>('.dt-node-title .dt-input')?.blur();

    // 불러오는 중 표시는 새 줄로 옮긴다.
    const loaders = new Map<TreeNode, Element>();
    for (const [node, rowElement] of this.rows) {
      const loaderElement = rowElement.querySelector(':scope>.dt-node>.dt-loader');
      if (loaderElement) loaders.set(node, loaderElement);
      rowElement.remove();
    }
    this.rows.clear();
    this.offsetRow = null;

    // root 의 다른 자식(처음 불러올 때의 loader)은 그대로 두고 줄만 앞에 넣는다.
    rootElement.prepend(this.createRows(viewItems, startIdx, endIdx));

    for (const [node, loaderElement] of loaders) {
      this.rows.get(node)?.firstElementChild?.appendChild(loaderElement);
    }

    // 버튼 등 줄 안에 있던 focus 가 사라졌으면 tree 가 키 입력을 계속 받게 한다.
    if (hadFocus && !rootElement.contains(document.activeElement)) {
      this.tree.setFocusIn();
    }
  }

  /**
   * 열림 상태만 바뀐 뒤 줄을 맞춘다. 범위에 남는 node 의 줄은 그대로 쓰고(열림 표시와 상태 class 만 맞춘다),
   * 새로 보이는 줄만 만들고 사라진 줄만 지운다.
   */
  private syncRows(viewItems: TreeNode[], startIdx: number, endIdx: number) {
    const rootElement = this.rootElement;
    const hadFocus = rootElement.contains(document.activeElement);

    // 이름 편집 중이면 먼저 끝낸다. (모두 다시 만들 때와 같게 한다)
    rootElement.querySelector<HTMLElement>('.dt-node-title .dt-input')?.blur();

    const keepNodes = new Set<TreeNode>();
    for (let i = startIdx; i < endIdx; i++) keepNodes.add(viewItems[i]);

    for (const [node, rowElement] of this.rows) {
      if (!keepNodes.has(node)) {
        rowElement.remove();
        this.rows.delete(node);
      }
    }

    // 남은 줄은 순서가 그대로이므로 앞에서부터 맞춰 가며 빈 자리에만 새 줄을 넣는다.
    let cursor = rootElement.firstElementChild;
    for (let i = startIdx; i < endIdx; i++) {
      const node = viewItems[i];
      let rowElement = this.rows.get(node);

      if (rowElement) {
        rowElement.classList.toggle('dt-open', node.isOpen);
        this.applyState(rowElement, node);
      } else {
        rowElement = this.createRow(node);
      }

      if (rowElement === cursor) {
        cursor = cursor.nextElementSibling;
      } else {
        rootElement.insertBefore(rowElement, cursor);
      }
    }

    if (hadFocus && !rootElement.contains(document.activeElement)) {
      this.tree.setFocusIn();
    }
  }

  private createRow(node: TreeNode): HTMLElement {
    const isRoot = node === this.tree.config.rootNode;
    const style = isRoot ? '' : `padding-left:${nodeUtils.textContentPadding(node.depth, this.tree)}px`;
    const rowElement = this.tree.getNodeRenderer().createNodeElement(node, style, node.isOpen, isRoot);

    this.applyState(rowElement, node);
    this.rows.set(node, rowElement);

    return rowElement;
  }

  private createRows(viewItems: TreeNode[], startIdx: number, endIdx: number): DocumentFragment {
    const fragment = document.createDocumentFragment();

    for (let i = startIdx; i < endIdx; i++) {
      fragment.appendChild(this.createRow(viewItems[i]));
    }

    return fragment;
  }

  private removeRow(node: TreeNode) {
    const rowElement = this.rows.get(node);
    if (!rowElement) return;

    rowElement.querySelector<HTMLElement>('.dt-node-title .dt-input')?.blur();
    rowElement.remove();
    this.rows.delete(node);
  }

  /**
   * 데이터의 상태를 줄의 class 로 넣는다.
   */
  private applyState(rowElement: HTMLElement, node: TreeNode) {
    const { config } = this.tree;
    const nodeElement = rowElement.firstElementChild;
    if (!nodeElement) return;

    const classList = nodeElement.classList;
    classList.toggle('dt-selected', config.dataManager.isSelectedNode(node));
    classList.toggle('dt-focus', config.focusNode === node);
    classList.toggle('dt-highlight', config.dataManager.isHighlightNode(node));
    classList.toggle('dt-highlight-current', config.dataManager.getHighlightCurrent() === node);

    if (config.isCheckbox) {
      const checkClassList = nodeElement.querySelector('.dt-checkbox')?.classList;
      checkClassList?.toggle('dt-checked', node.checkState === CHECK_STATE.CHECKED);
      checkClassList?.toggle('dt-indeterminate', node.checkState === CHECK_STATE.INDETERMINATE);
    }
  }

  /**
   * node 의 줄 element. 보이는 범위 밖이면 null
   */
  public getNodeElement(node: TreeNode): Element | null {
    return this.rows.get(node) ?? null;
  }

  // ---------------------------------------------------------------- 열기 · 닫기

  public openNode(node: TreeNode, withChildren: boolean) {
    // 화면에 보이는 닫힌 node 를 하나만 열 때 펼치는 애니메이션을 한다. (여러 동작을 묶어 처리하는 중에는 하지 않는다)
    const isSlide = !withChildren && this.batchDepth < 1 && !node.isOpen && this.rows.has(node);
    // 접는 중이었으면 그때의 높이에서 이어서 펼친다. (다시 그리면 애니메이션이 끝나므로 먼저 잰다)
    const startRatio = isSlide ? this.getSlideRatio(node) : null;

    this.stopScroll();

    this.batch(() => {
      // 하위 node 가 많아도 한 번만 그리도록 데이터를 먼저 모두 바꾼다.
      // 이미 모두 열려 있으면 줄이 그대로이므로 다시 그리지 않는다.
      let isChanged = false;

      const stack: TreeNode[] = [node];
      while (stack.length > 0) {
        const target = stack.pop()!;
        if (!target.isOpen) isChanged = true;
        this.setNodeOpen(target);
        if (withChildren) {
          for (const childNode of target.childNodes) stack.push(childNode);
        }
      }

      if (isChanged) {
        this.openChanged();
      }
      // 펼치는 애니메이션을 할 때는 끝난 뒤에 스크롤한다. (기본 화면과 같다. 누르자마자 node 가 위로 튀지 않게 한다)
      if (!withChildren && !isSlide) {
        this.revealChildren(node);
      }
    });

    if (isSlide && node.isOpen) {
      const childRows = this.getDescendantRows(node);
      // 애니메이션을 하지 않으면 done 이 바로 호출되므로 그때는 바로 스크롤한다.
      let isAnimated = false;
      const cancel = slideRows(
        childRows,
        true,
        () => {
          this.endSlide = null;
          this.slideInfo = null;
          // 펼쳐진 뒤에 자식이 보이도록 부드럽게 스크롤한다. 도중에 취소되면(다시 접거나 스크롤) 하지 않는다.
          if (node.isOpen && this.tree.config) this.revealChildren(node, isAnimated);
        },
        startRatio ?? 0,
      );
      isAnimated = cancel !== null;

      if (cancel) {
        this.endSlide = cancel;
        this.slideInfo = { node, rows: childRows };
      }
    }
  }

  /**
   * node 가 애니메이션 중이면 지금 펼쳐진 정도(0 ~ 1), 아니면 null
   */
  private getSlideRatio(node: TreeNode): number | null {
    const row = this.slideInfo?.node === node ? this.slideInfo.rows[0] : null;
    if (!row || !row.isConnected || this.rowHeight < 1) return null;

    return Math.max(0, Math.min(1, row.getBoundingClientRect().height / this.rowHeight));
  }

  /**
   * node 의 하위 node 가운데 지금 그려져 있는 줄 (화면 순서)
   */
  private getDescendantRows(node: TreeNode): HTMLElement[] {
    const dataManager = this.tree.config.dataManager;
    const viewItems = dataManager.getViewItems();
    const result: HTMLElement[] = [];

    const nodeIdx = dataManager.getViewItemIndex(node.id);
    if (nodeIdx < 0) return result;

    for (let i = nodeIdx + 1; i < viewItems.length && i < this.endIdx && viewItems[i].depth > node.depth; i++) {
      const row = this.rows.get(viewItems[i]);
      if (row) result.push(row);
    }

    return result;
  }

  /**
   * 진행 중인 열기 · 닫기 애니메이션을 바로 끝낸다.
   */
  private stopSlide() {
    const endSlide = this.endSlide;
    this.endSlide = null;
    this.slideInfo = null;
    endSlide?.();
  }

  public closeNode(node: TreeNode, withChildren: boolean) {
    // 화면에 보이는 열린 node 를 하나만 닫을 때 접는 애니메이션을 한다.
    // 줄은 바로 다시 그리고, 사라지는 줄의 사본을 그 자리에 두었다가 높이를 줄인 뒤 지운다.
    const isSlide = !withChildren && this.batchDepth < 1 && node.isOpen && this.tree.config.rootDepth <= node.depth;
    // 펼치는 중이었으면 그때의 높이에서 이어서 접는다. (다시 그리면 애니메이션이 끝나므로 먼저 잰다)
    const startRatio = isSlide ? this.getSlideRatio(node) : null;
    const closingRows = isSlide
      ? this.getDescendantRows(node).map((row) => {
          const copy = row.cloneNode(true) as HTMLElement;
          // 줄을 찾는 선택자에 걸리지 않고, 마우스 · 키보드로 조작되지 않게 한다.
          copy.removeAttribute('data-dt-id');
          copy.classList.add('dt-closing-row');
          copy.setAttribute('aria-hidden', 'true');
          copy.style.marginTop = '';
          return copy;
        })
      : [];

    this.stopScroll();

    if (this.tree.config.rootDepth <= node.depth) {
      node.isOpen = false;
    }

    if (withChildren) {
      const stack: TreeNode[] = [...node.childNodes];
      while (stack.length > 0) {
        const target = stack.pop()!;
        target.isOpen = false;
        for (const childNode of target.childNodes) stack.push(childNode);
      }
    }

    // 접은 뒤 스크롤 범위가 줄어 내용이 내려오면(맨 아래 근처) node 가 한 번에 내려가 보인다. 내려간 거리를 재 둔다.
    const beforeTop = closingRows.length > 0 ? this.rows.get(node)?.getBoundingClientRect().top : undefined;

    this.openChanged();

    const nodeRow = this.rows.get(node);
    if (closingRows.length > 0 && nodeRow) {
      const distance = beforeTop === undefined ? 0 : nodeRow.getBoundingClientRect().top - beforeTop;
      // 줄 전체를 내려간 만큼 올려 둔 위치에서 시작해, 접히는 만큼만 내려오게 한다. (기본 화면과 같다)
      const shift = distance > 0 && this.offsetRow ? { element: this.offsetRow, distance } : undefined;

      nodeRow.after(...closingRows);

      const removeRows = () => {
        for (const row of closingRows) row.remove();
      };
      const cancel = slideRows(
        closingRows,
        false,
        () => {
          this.endSlide = null;
          this.slideInfo = null;
          removeRows();
        },
        startRatio ?? 1,
        shift,
      );

      if (cancel) {
        this.endSlide = () => {
          cancel();
          removeRows();
        };
        this.slideInfo = { node, rows: closingRows };
      }
    }
  }

  // ---------------------------------------------------------------- 선택 · focus

  public selectNode(node: TreeNode, isToggle: boolean): NodeElementInfo | null {
    const isSelect = this.tree.config.dataManager.selectNode(node.id, isToggle);
    this.refreshState();

    if (!isSelect) return null;

    this.scrollToNode(node);
    return { element: this.getNodeElement(node) };
  }

  public getSelectedNodes(): TreeNode[] {
    return this.tree.config.dataManager.getSelectedNodes();
  }

  public preserveSelection(): () => void {
    // 선택은 데이터에 있으므로 다시 그려도 남는다.
    return () => {};
  }

  public focusNode(node: TreeNode): NodeElementInfo | null {
    this.tree.config.dataManager.setFocusNode(node.id);
    this.refreshState();
    this.scrollToNode(node);

    return { element: this.getNodeElement(node) };
  }

  // ---------------------------------------------------------------- 이름 편집

  public openEditor(node: TreeNode, options: NodeEditorOptions) {
    // 보이는 범위 밖이면 줄이 없으므로 먼저 스크롤한다.
    this.scrollToNode(node);
    super.openEditor(node, options);
  }

  // ---------------------------------------------------------------- 체크

  public syncCheckState(node: TreeNode) {
    this.tree.config.dataManager.syncCheckState(node);
    this.refreshState();
  }

  public updateCheckState(node: TreeNode) {
    this.tree.config.dataManager.updateCheckState(node);
    this.refreshState();
  }

  public toggleCheck(node: TreeNode) {
    this.tree.config.dataManager.toggleNodeChecked(node.id);
    this.refreshState();
  }

  public setSubtreeCheckState(node: TreeNode, state: number) {
    this.tree.config.dataManager.setSubtreeCheckState(node, state);
    this.refreshState();
  }

  public setCheckState(node: TreeNode, state: number) {
    node.checkState = state;
    this.refreshState();
  }

  // ---------------------------------------------------------------- 검색

  public setHighlightNodes(nodes: TreeNode[]) {
    this.tree.config.dataManager.setHighlightNodes(nodes);
    this.refreshState();
  }

  public setHighlightCurrent(node: TreeNode | null) {
    this.tree.config.dataManager.setHighlightCurrent(node);
    this.refreshState();
  }

  // ---------------------------------------------------------------- 스크롤

  /**
   * node 가 보이도록 스크롤한다. 이미 보이면 움직이지 않는다.
   */
  private scrollToNode(node: TreeNode) {
    this.requestScroll(() => {
      const idx = this.tree.config.dataManager.getViewItemIndex(node.id);
      if (idx >= 0) this.scrollToRows(idx, idx + 1);
    });
  }

  /**
   * node 를 연 뒤 자식이 보이도록 스크롤한다. 자식이 한 화면보다 많으면 node 를 맨 위에 둔다.
   * node 가 이미 화면에 보이면 스크롤하지 않는다. (펼쳐도 보고 있던 위치가 그대로 있게 한다)
   */
  private revealChildren(node: TreeNode, isSmooth = false) {
    this.requestScroll(() => {
      const dataManager = this.tree.config.dataManager;
      const idx = dataManager.getViewItemIndex(node.id);
      if (idx < 0) return;

      const viewItems = dataManager.getViewItems();
      const metrics = this.getMetrics(viewItems.length);

      const nodeTop = idx * this.rowHeight;
      if (nodeTop >= metrics.realTop && nodeTop + this.rowHeight <= metrics.realTop + metrics.viewHeight) return;

      const maxRows = Math.ceil(metrics.viewHeight / this.rowHeight) + 1;

      let endIdx = idx + 1;
      while (endIdx < viewItems.length && viewItems[endIdx].depth > node.depth && endIdx - idx <= maxRows) {
        endIdx++;
      }

      this.scrollToRows(idx, endIdx, isSmooth);
    });
  }

  private requestScroll(scroll: () => void) {
    if (this.batchDepth > 0) {
      this.pendingScroll = scroll;
    } else {
      scroll();
    }
  }

  /**
   * [startIdx, endIdx) 줄이 보이도록 스크롤한다.
   */
  private scrollToRows(startIdx: number, endIdx: number, isSmooth = false) {
    const metrics = this.getMetrics(this.tree.config.dataManager.getViewItemCount());
    const top = startIdx * this.rowHeight;
    const bottom = endIdx * this.rowHeight;

    let realTop: number;
    if (top < metrics.realTop || bottom - top >= metrics.viewHeight) {
      realTop = top;
    } else if (bottom > metrics.realTop + metrics.viewHeight) {
      realTop = bottom - metrics.viewHeight;
    } else {
      return;
    }

    realTop = Math.max(Math.min(realTop, metrics.realMaxScroll), 0);

    this.stopScroll();

    if (isSmooth && typeof requestAnimationFrame === 'function') {
      this.smoothScroll(metrics.realTop, realTop);
    } else {
      this.setRealTop(realTop);
    }
  }

  /**
   * 줄 위치(px, 환산 전)로 스크롤하고 그 위치의 줄을 그린다.
   */
  private setRealTop(realTop: number) {
    const metrics = this.getMetrics(this.tree.config.dataManager.getViewItemCount());
    const container = this.scrollElement;

    // 소수 위치는 브라우저가 읽을 때 반올림해 줄이 어긋나므로 정수로 옮기고, 남는 차이는 줄 위치로 맞춘다.
    container.scrollTop = Math.round(realTop / metrics.scale + this.getContentTop());
    this.scrollOverride = { scrollTop: container.scrollTop, realTop };

    this.renderWindow(false);
  }

  /**
   * 줄 위치를 조금씩 옮겨 부드럽게 스크롤한다. 스크롤 위치를 비율로 환산하는 큰 tree 에서도 같게 움직이도록 직접 옮긴다.
   * 도중에 사용자가 스크롤하면 멈춘다.
   */
  private smoothScroll(fromTop: number, toTop: number) {
    const container = this.scrollElement;
    const duration = Math.min(SCROLL_MAX_DURATION, SCROLL_MIN_DURATION + Math.abs(toTop - fromTop) * SCROLL_DURATION_PER_PX);
    let startTime = -1;
    let lastScrollTop = container.scrollTop;

    const step = () => {
      const time = performance.now();
      this.scrollAnimation = null;
      // 기다리는 동안 tree 를 없앴거나 다른 곳으로 스크롤했으면 그만둔다.
      if (!this.tree.config || container.scrollTop !== lastScrollTop) return;

      if (startTime < 0) startTime = time;
      const ratio = Math.min(1, (time - startTime) / duration);
      // 처음에 빠르고 끝에서 느려진다.
      const eased = 1 - (1 - ratio) ** 3;

      this.setRealTop(fromTop + (toTop - fromTop) * eased);
      lastScrollTop = container.scrollTop;

      if (ratio < 1) {
        this.scrollAnimation = requestAnimationFrame(step);
      }
    };

    this.scrollAnimation = requestAnimationFrame(step);
  }

  private stopScroll() {
    if (this.scrollAnimation !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.scrollAnimation);
    }
    this.scrollAnimation = null;
  }

  public destroy() {
    eventOff(this.scrollElement, 'scroll.virtual');
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;

    if (this.scrollFrame !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.scrollFrame);
    }
    this.scrollFrame = null;
    this.stopScroll();
    this.stopSlide();
    this.spacerElement.remove();
    this.rows.clear();
  }
}
