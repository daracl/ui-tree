import type { Options, ToolbarClickInfo, ToolbarItem, ToolbarItemOptions } from '@t/Options';
import type { Tree } from '@/Tree';
import { isString, keyboardEventKey } from '@daracl/core';
import { eventOff, eventOn } from '@/util/eventUtils';

// items 를 지정하지 않았을 때의 항목
const DEFAULT_ITEMS: ToolbarItem[] = ['search', 'expandAll', 'collapseAll'];

/**
 * 기본 항목. 새 기본 항목은 여기에 추가한다. (이름으로 쓰거나 같은 name 의 객체로 일부 값만 바꿔 쓸 수 있다)
 * 프로토타입 없는 맵이라 'constructor' 같은 이름을 기본 항목으로 읽지 않는다.
 */
const BUILTIN_ITEMS: Record<string, ToolbarItemOptions> = Object.assign(Object.create(null), {
  search: { name: 'search', type: 'search', title: 'Search', placeholder: 'Search' },
  expandAll: {
    name: 'expandAll',
    type: 'button',
    title: 'Expand all',
    className: 'dt-toolbar-icon dt-toolbar-icon-expand',
    click: ({ tree }: ToolbarClickInfo) => tree.allOpen(),
  },
  collapseAll: {
    name: 'collapseAll',
    type: 'button',
    title: 'Collapse all',
    className: 'dt-toolbar-icon dt-toolbar-icon-collapse',
    click: ({ tree }: ToolbarClickInfo) => tree.allClose(),
  },
  divider: { name: 'divider', type: 'divider' },
  spacer: { name: 'spacer', type: 'spacer' },
});

/**
 * toolbar 옵션을 켰는지 여부
 */
export function isToolbarEnabled(options: Options): boolean {
  const toolbar = options.toolbar;
  return toolbar === true || (typeof toolbar === 'object' && toolbar !== null && toolbar.enabled === true);
}

/**
 * 옵션의 항목(이름 또는 객체)을 그릴 수 있는 형태로 바꾼다. 알 수 없는 이름은 뺀다.
 */
function normalizeItem(item: ToolbarItem): ToolbarItemOptions | null {
  if (isString(item)) {
    return BUILTIN_ITEMS[item] ?? null;
  }
  if (!item || !isString(item.name)) return null;

  // 기본 항목과 이름이 같으면 기본값에 덮어쓴다.
  return { type: 'button', ...BUILTIN_ITEMS[item.name], ...item };
}

/**
 * tree 위쪽의 도구 모음. 검색어 칸 · 전체 펼치기 · 전체 접기와 앱이 넣은 버튼을 그린다.
 *
 * 동작은 tree 의 공개 메소드(search · searchNext · searchPrev · allOpen · allClose)만 쓴다.
 * 글자는 textContent, class 는 className 으로만 넣는다. (HTML 문자열을 만들지 않는다)
 *
 * @export
 * @class Toolbar
 */
export class Toolbar {
  private readonly tree: Tree;

  private readonly element: HTMLElement;

  private items: ToolbarItemOptions[] = [];

  // 버튼을 눌렀을 때의 처리. 버튼의 data-dt-toolbar 값이 이 배열의 위치다.
  private handlers: Array<(evt: Event) => void> = [];

  // 검색 항목의 element. 검색 항목이 없으면 비어 있다.
  private searchInputs: HTMLInputElement[] = [];
  private searchCounts: HTMLElement[] = [];
  private searchMoveButtons: HTMLButtonElement[] = [];

  constructor(tree: Tree, element: HTMLElement) {
    this.tree = tree;
    this.element = element;

    const toolbar = tree.options.toolbar;
    this.setItems((typeof toolbar === 'object' && toolbar?.items) || DEFAULT_ITEMS);

    this.initEvt();
  }

  /**
   * 항목을 바꾸고 다시 그린다. 입력하던 검색어는 유지한다.
   */
  public setItems(items: ToolbarItem[]) {
    this.items = (Array.isArray(items) ? items : [])
      .map(normalizeItem)
      .filter((item): item is ToolbarItemOptions => item !== null);
    this.render();
  }

  /**
   * 검색 위치("현재 / 전체")와 이전 · 다음 버튼 상태를 검색 결과에 맞춘다. tree 가 검색 · 이동한 뒤 호출한다.
   */
  public refresh() {
    const { text, index, total } = this.tree.config.search.getState();
    const isSearched = text !== null && text.trim() !== '';

    for (const countElement of this.searchCounts) {
      countElement.textContent = isSearched ? `${total > 0 ? index + 1 : 0} / ${total}` : '';
    }
    for (const button of this.searchMoveButtons) {
      button.disabled = !isSearched || total < 1;
    }
    // 앱이 tree.search() 로 직접 검색한 경우 검색어 칸에도 표시한다. (입력하는 중이면 바꾸지 않는다)
    if (text !== null) {
      for (const input of this.searchInputs) {
        if (input !== document.activeElement && input.value !== text) input.value = text;
      }
    }
  }

  public destroy() {
    eventOff(this.element, 'click.toolbar mousedown.toolbar keydown.toolbar input.toolbar');
    this.element.remove();
  }

  private initEvt() {
    const element = this.element;
    eventOff(element, 'click.toolbar mousedown.toolbar keydown.toolbar input.toolbar');

    // 버튼을 눌러도 focus 를 옮기지 않는다. (검색어 칸이나 tree 의 키 입력 위치를 유지한다)
    eventOn(element, 'mousedown.toolbar', (e: Event) => e.preventDefault(), '.dt-toolbar-button');

    eventOn(
      element,
      'click.toolbar',
      (e: Event, ele: Element) => {
        this.handlers[Number(ele.getAttribute('data-dt-toolbar'))]?.(e);
      },
      '.dt-toolbar-button',
    );

    // Enter : 검색(같은 검색어면 다음 결과), Shift + Enter : 이전 결과, Escape : 검색어와 강조 지우기
    eventOn(
      element,
      'keydown.toolbar',
      (e: KeyboardEvent, ele: Element) => {
        const input = ele as HTMLInputElement;
        const key = keyboardEventKey(e);

        if (key === 'enter') {
          // IME 로 글자를 조합하는 중의 Enter 는 조합을 끝내는 키다.
          if (e.isComposing) return;
          e.preventDefault();
          this.search(input.value, e.shiftKey ? -1 : 1);
        } else if (key === 'escape' && (input.value !== '' || this.isSearched())) {
          e.preventDefault();
          input.value = '';
          this.tree.search('');
        }
      },
      '.dt-toolbar-input',
    );

    // 검색어를 모두 지우면(입력창의 지우기 버튼 포함) 강조도 지운다.
    eventOn(
      element,
      'input.toolbar',
      (_e: Event, ele: Element) => {
        if ((ele as HTMLInputElement).value === '' && this.isSearched()) {
          this.tree.search('');
        }
      },
      '.dt-toolbar-input',
    );
  }

  private isSearched(): boolean {
    const text = this.tree.config.search.getState().text;
    return text !== null && text !== '';
  }

  /**
   * 검색하거나 결과를 옮긴다. 이미 검색한 검색어면 다음(step 1) · 이전(step -1) 결과로 간다.
   */
  private search(searchText: string, step: 1 | -1) {
    const tree = this.tree;
    const { text, total } = tree.config.search.getState();

    if (text === searchText && total > 0) {
      if (step > 0) tree.searchNext();
      else tree.searchPrev();
    } else {
      tree.search(searchText);
    }
  }

  private render() {
    const element = this.element;
    // 다시 그려도 입력하던 검색어를 유지한다.
    const searchText = this.searchInputs[0]?.value ?? '';

    while (element.firstChild) {
      element.removeChild(element.firstChild);
    }
    this.handlers = [];
    this.searchInputs = [];
    this.searchCounts = [];
    this.searchMoveButtons = [];

    for (const item of this.items) {
      element.appendChild(this.createItemElement(item, searchText));
    }

    this.refresh();
  }

  private createItemElement(item: ToolbarItemOptions, searchText: string): HTMLElement {
    if (item.type === 'search') return this.createSearchElement(item, searchText);

    if (item.type === 'divider' || item.type === 'spacer') {
      const element = document.createElement('span');
      element.className = item.type === 'divider' ? 'dt-toolbar-divider' : 'dt-toolbar-spacer';
      return element;
    }

    return this.createButtonElement(item, (evt) => item.click?.({ name: item.name, tree: this.tree, evt }));
  }

  private createButtonElement(item: ToolbarItemOptions, handler: (evt: Event) => void): HTMLButtonElement {
    const title = String(item.title ?? item.label ?? item.name ?? '');

    const buttonElement = document.createElement('button');
    buttonElement.type = 'button'; // form 안에서 submit 되지 않게 한다.
    buttonElement.className = 'dt-toolbar-button';
    buttonElement.title = title;
    buttonElement.setAttribute('aria-label', title);
    buttonElement.setAttribute('data-dt-toolbar', String(this.handlers.length));
    buttonElement.setAttribute('data-dt-toolbar-name', String(item.name));
    this.handlers.push(handler);

    if (item.className) {
      const iconElement = document.createElement('i');
      iconElement.className = String(item.className);
      iconElement.setAttribute('aria-hidden', 'true');
      buttonElement.appendChild(iconElement);
    }

    // 아이콘이 없으면 글자를 표시한다.
    const label = item.label ?? (item.className ? '' : title);
    if (label !== '') {
      const labelElement = document.createElement('span');
      labelElement.className = 'dt-toolbar-label';
      labelElement.textContent = String(label);
      buttonElement.appendChild(labelElement);
    }

    return buttonElement;
  }

  /**
   * 검색 항목 : 검색어 칸 · 위치("현재 / 전체") · 이전 · 다음
   */
  private createSearchElement(item: ToolbarItemOptions, searchText: string): HTMLElement {
    const searchElement = document.createElement('span');
    searchElement.className = 'dt-toolbar-search';

    const title = String(item.title ?? item.name);

    const input = document.createElement('input');
    input.type = 'search';
    input.className = 'dt-toolbar-input';
    input.placeholder = String(item.placeholder ?? '');
    input.setAttribute('aria-label', title);
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.value = searchText;
    searchElement.appendChild(input);
    this.searchInputs.push(input);

    const countElement = document.createElement('span');
    countElement.className = 'dt-toolbar-count';
    countElement.setAttribute('role', 'status');
    searchElement.appendChild(countElement);
    this.searchCounts.push(countElement);

    const prevButton = this.createButtonElement(
      { name: 'searchPrev', title: 'Previous', className: 'dt-toolbar-icon dt-toolbar-icon-prev' },
      () => this.tree.searchPrev(),
    );
    const nextButton = this.createButtonElement(
      { name: 'searchNext', title: 'Next', className: 'dt-toolbar-icon dt-toolbar-icon-next' },
      () => this.tree.searchNext(),
    );
    searchElement.append(prevButton, nextButton);
    this.searchMoveButtons.push(prevButton, nextButton);

    return searchElement;
  }
}
