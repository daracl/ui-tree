// drag & drop : 터치 (길게 눌러 끌기)
import type { Page } from '@playwright/test';
import { expect, test } from './treePage';

test.use({ hasTouch: true });

// 길게 누르기로 drag 가 시작될 때까지 기다리는 시간 (Dnd 의 TOUCH_HOLD_DELAY 보다 길게)
const HOLD = 400;

/** 실제 터치 이벤트를 보낸다. (스크롤 · 기본 동작까지 브라우저가 처리한다) */
async function touchDevice(page: Page) {
  const client = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
    client.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x: Math.round(x), y: Math.round(y) }],
    });

  return {
    start: (x: number, y: number) => send('touchStart', x, y),
    end: () => send('touchEnd'),
    /** 여러 단계로 나눠 움직인다. */
    async move(fromX: number, fromY: number, toX: number, toY: number, steps = 6) {
      for (let i = 1; i <= steps; i++) {
        await send('touchMove', fromX + ((toX - fromX) * i) / steps, fromY + ((toY - fromY) * i) / steps);
      }
    },
  };
}

async function center(locator: any) {
  const box = (await locator.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test.beforeEach(({ tree }) => tree.open('dnd'));

test('길게 누른 뒤 끌어 놓으면 옮긴다', async ({ tree }) => {
  const { page } = tree;
  const touch = await touchDevice(page);
  const from = await center(tree.title('docs-guide'));
  const to = await center(tree.row('test'));
  const helper = page.locator('.dt-drag-helper');

  await touch.start(from.x, from.y);
  await page.waitForTimeout(HOLD);
  await expect(helper).toBeVisible();
  await expect(helper).toHaveText('시작 가이드');

  await touch.move(from.x, from.y, from.x, to.y);

  // drag 표시가 손가락 옆(10px)에 있고, 자식으로 놓는 표시다.
  const helperBox = (await helper.boundingBox())!;
  expect(Math.abs(helperBox.x - (Math.round(from.x) + 10))).toBeLessThanOrEqual(1);
  expect(Math.abs(helperBox.y - (Math.round(to.y) + 10))).toBeLessThanOrEqual(1);
  await expect(helper).toHaveClass(/dt-drop-child/);

  await touch.end();
  await expect(helper).toBeHidden();
  await tree.expectChildren('docs', ['docs-api', 'docs-changelog']);
  await tree.expectChildren('test', ['test-unit', 'test-e2e', 'docs-guide']);
  await expect(tree.log).toContainText('drop docs-guide "시작 가이드" child test');
  // 놓은 것을 click 으로 처리하지 않는다.
  await expect(tree.log).not.toContainText('click');
  await expect(tree.selected).toHaveCount(0);
});

test('가장자리에 놓으면 앞으로 간다', async ({ tree }) => {
  const { page } = tree;
  const touch = await touchDevice(page);
  const from = await center(tree.title('docs-changelog'));
  const rowBox = (await tree.row('docs-guide').boundingBox())!;

  await touch.start(from.x, from.y);
  await page.waitForTimeout(HOLD);
  await touch.move(from.x, from.y, from.x, rowBox.y + 2);
  await expect(page.locator('.dt-drop-helper')).toBeVisible();
  await touch.end();

  await tree.expectChildren('docs', ['docs-changelog', 'docs-guide', 'docs-api']);
});

test.describe('스크롤', () => {
  // 페이지가 세로로 스크롤되는 화면 크기
  test.use({ viewport: { width: 1280, height: 320 } });

  const scrolled = (page: Page) =>
    page.evaluate(() => window.scrollY + (document.querySelector('#tree') as HTMLElement).scrollTop);

  test('누르자마자 밀면 스크롤만 되고 drag 를 시작하지 않는다', async ({ tree }) => {
    const { page } = tree;
    const touch = await touchDevice(page);
    await tree.title('src').scrollIntoViewIfNeeded();
    const from = await center(tree.title('src'));
    const before = await scrolled(page);

    await touch.start(from.x, from.y);
    await touch.move(from.x, from.y, from.x, from.y - 120);
    await page.waitForTimeout(HOLD);
    await touch.end();

    expect(await scrolled(page)).toBeGreaterThan(before);
    await expect(page.locator('.dt-drag-helper.dt-dragging')).toHaveCount(0);
    await expect(tree.log).not.toContainText('drop');
  });

  test('drag 중에는 화면이 스크롤되지 않는다', async ({ tree }) => {
    const { page } = tree;
    const touch = await touchDevice(page);
    // 누를 node 가 화면 안에 오게 한 뒤의 스크롤 위치와 비교한다.
    await tree.title('src').scrollIntoViewIfNeeded();
    const from = await center(tree.title('src'));
    const before = await scrolled(page);

    await touch.start(from.x, from.y);
    await page.waitForTimeout(HOLD);
    await touch.move(from.x, from.y, from.x, from.y - 120);

    await expect(page.locator('.dt-drag-helper')).toBeVisible();
    expect(await scrolled(page)).toBe(before);
    await touch.end();
  });
});

test('tap 은 click 한 번으로 처리한다', async ({ tree }) => {
  const { page } = tree;
  const point = await center(tree.title('docs-api'));

  await page.touchscreen.tap(point.x, point.y);
  await expect(tree.selected).toHaveCount(1);
  await page.waitForTimeout(400);

  expect((await tree.log.innerText()).match(/click/g) ?? []).toHaveLength(1);
  await expect(page.locator('.dt-drag-helper.dt-dragging')).toHaveCount(0);
});

test('drag 중에 tree 영역 끝에 대고 있으면 자동으로 스크롤된다', async ({ tree }) => {
  const { page } = tree;
  // tree 영역을 낮게 해 스크롤이 생기게 한다.
  await page.evaluate(() => {
    (document.querySelector('#tree') as HTMLElement).style.height = '120px';
  });
  const touch = await touchDevice(page);
  const box = (await page.locator('#tree').boundingBox())!;
  const from = await center(tree.title('docs-guide'));
  const treeScroll = () =>
    page.evaluate(() => {
      const el = document.querySelector('#tree') as HTMLElement;
      return { top: el.scrollTop, max: el.scrollHeight - el.clientHeight };
    });

  await touch.start(from.x, from.y);
  await page.waitForTimeout(HOLD);
  await touch.move(from.x, from.y, from.x, box.y + box.height - 12);

  // 손가락을 움직이지 않아도 끝까지 스크롤된다.
  await expect.poll(async () => (await treeScroll()).top).toBe((await treeScroll()).max);
  expect((await treeScroll()).max).toBeGreaterThan(0);

  // 그대로 떼면 손가락 아래에 온 마지막 node(readme) 기준으로 옮긴다.
  await expect(page.locator('.dt-drag-helper')).toHaveClass(/dt-drop-allowed|dt-drop-child/);
  await touch.end();
  await expect(tree.log).toContainText(/drop docs-guide "시작 가이드" (next|child) readme/);
  await tree.expectChildren('docs', ['docs-api', 'docs-changelog']);
});
