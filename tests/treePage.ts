// Playwright 테스트 공통 기능 : uitest 예제 페이지의 tree 조작
import type { Locator, Page } from '@playwright/test';
import { test as base, expect } from '@playwright/test';

type DropZone = 'prev' | 'child' | 'next';

export class TreePage {
  readonly errors: string[] = [];

  constructor(readonly page: Page) {
    page.on('pageerror', (error) => this.errors.push(error.message));
  }

  /** uitest/<name>.html 을 열고 tree 가 그려질 때까지 기다린다. */
  async open(name: string) {
    await this.page.goto(`${name}.html`);
    await expect(this.page.locator('.daracl-tree .dt-children .dt-node').first()).toBeVisible();
  }

  get log(): Locator {
    return this.page.locator('#log');
  }

  get selected(): Locator {
    return this.page.locator('#tree .dt-node.dt-selected');
  }

  li(id: string): Locator {
    return this.page.locator(`#tree [data-dt-id="${id}"]`);
  }

  row(id: string): Locator {
    return this.li(id).locator('>.dt-node');
  }

  title(id: string): Locator {
    return this.row(id).locator('.dt-node-title');
  }

  expander(id: string): Locator {
    return this.row(id).locator('.dt-expander');
  }

  button(id: string, title: string): Locator {
    return this.row(id).getByRole('button', { name: title });
  }

  /** 예제 위쪽의 버튼(data-action)을 누른다. */
  async action(name: string) {
    await this.page.locator(`[data-action="${name}"]`).click();
  }

  /** 화면에 그려진 자식 node id 목록이 같은지 확인한다. 최상위는 '' */
  async expectChildren(id: string, childIds: string[]) {
    await expect
      .poll(() => this.li(id).locator('>.dt-children>li').evaluateAll((els) => els.map((el) => el.getAttribute('data-dt-id'))))
      .toEqual(childIds);
  }

  /** node 를 누른 채 움직여 drag 를 시작한다. */
  async startDrag(from: Locator) {
    const box = (await from.boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await this.page.mouse.move(x, y);
    await this.page.mouse.down();
    await this.page.mouse.move(x + 12, y + 4, { steps: 4 });
  }

  /** drag 중인 node 를 대상의 앞(prev) · 가운데(child) · 뒤(next) 위치로 옮긴다. */
  async dragTo(id: string, zone: DropZone) {
    const rowBox = (await this.row(id).boundingBox())!;
    const titleBox = (await this.title(id).boundingBox())!;
    const x = titleBox.x + titleBox.width / 2;
    const y = rowBox.y + { prev: 2, child: rowBox.height / 2, next: rowBox.height - 2 }[zone];

    await this.page.mouse.move(x, y, { steps: 6 });
    // 대상 위치는 다음 frame 에서 측정하므로 기다린 뒤 한 번 더 움직인다.
    await this.page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await this.page.mouse.move(x + 1, y);
  }

  async drag(from: string, to: string, zone: DropZone) {
    await this.startDrag(this.title(from));
    await this.dragTo(to, zone);
    await this.page.mouse.up();
  }
}

/** 테스트가 끝나면 페이지에서 잡히지 않은 오류가 없었는지도 확인한다. */
export const test = base.extend<{ tree: TreePage }>({
  tree: async ({ page }, use) => {
    const tree = new TreePage(page);
    await use(tree);
    expect(tree.errors).toEqual([]);
  },
});

export { expect };
