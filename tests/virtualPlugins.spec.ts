// virtual 옵션 : 플러그인의 콜백 · 터치 끌기 · 한 화면 단위 이동이 가상 화면에서도 기본 화면과 같게 동작한다.
import type { Page } from '@playwright/test';
import type { TreePage } from './treePage';
import { expect, test } from './treePage';

test.use({ hasTouch: true });

// 길게 누르기로 drag 가 시작될 때까지 기다리는 시간 (Dnd 의 TOUCH_HOLD_DELAY 보다 길게)
const HOLD = 400;

/**
 * 가상 화면 예제의 tree 를 콜백이 있는 작은 tree 로 다시 만든다.
 * 콜백이 막을지는 window.pluginFlags 로 정하고, 호출 기록은 window.pluginLog 에 남긴다.
 */
async function createTree(tree: TreePage, large = false) {
  await tree.open('virtual');
  await tree.page.evaluate((isLarge) => {
    const w = window as any;
    const flags = (w.pluginFlags = { sameParent: false, blockMove: '', blockRemove: false });
    const log: string[] = (w.pluginLog = []);

    w.Daracl.tree.instance('#tree').destroy();
    w.Daracl.tree.create('#tree', {
      items: isLarge ? w.TREE_DATA.large(300) : w.TREE_DATA.flat(),
      virtual: true,
      openDepth: -1,
      plugins: {
        dnd: {
          // 같은 부모 안에서 순서만 바꿀 수 있다.
          allow: ({ item, dropItem, position }: any) => {
            if (flags.sameParent && (position === 'child' || item.pid !== dropItem.pid)) return false;
          },
          drop: ({ item, dropItem, position }: any) => {
            log.push(`drop ${item.id} ${position} ${dropItem.id}`);
          },
        },
        keydown: {
          keyNavHandler: ({ code, item }: any) => {
            log.push(`nav ${code} ${item.id}`);
            if (flags.blockMove === String(item.id)) return false;
          },
          remove: ({ item }: any) => {
            log.push(`remove ${item.id}`);
            if (flags.blockRemove) return false;
          },
        },
        edit: {},
      },
    });
  }, large);
  await expect(tree.page.locator('#tree .dt-root.dt-virtual>li[data-dt-id]').first()).toBeVisible();
}

const setFlag = (tree: TreePage, name: string, value: unknown) =>
  tree.page.evaluate(([flagName, flagValue]) => {
    (window as any).pluginFlags[flagName as string] = flagValue;
  }, [name, value] as const);
const pluginLog = (tree: TreePage) => tree.page.evaluate(() => (window as any).pluginLog as string[]);
const parentId = (tree: TreePage, id: string) =>
  tree.page.evaluate((nodeId) => (window as any).Daracl.tree.instance('#tree').getNodeInfo(nodeId).pid, id);
const childIds = (tree: TreePage, id: string) =>
  tree.page.evaluate(
    (nodeId) => (window as any).Daracl.tree.instance('#tree').getNodeInfo(nodeId).childNodes.map((node: any) => String(node.id)),
    id,
  );
const rowIds = (tree: TreePage) =>
  tree.page.locator('#tree .dt-root>li[data-dt-id]').evaluateAll((els) => els.map((el) => el.getAttribute('data-dt-id')));
const focusId = (tree: TreePage) =>
  tree.page.evaluate(() => document.querySelector('#tree .dt-node.dt-focus')?.closest('li')?.getAttribute('data-dt-id') ?? null);

/** 실제 터치 이벤트를 보낸다. */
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
    async move(fromX: number, fromY: number, toX: number, toY: number, steps = 6) {
      for (let i = 1; i <= steps; i++) {
        await send('touchMove', fromX + ((toX - fromX) * i) / steps, fromY + ((toY - fromY) * i) / steps);
      }
    },
  };
}

async function center(tree: TreePage, id: string) {
  const box = (await tree.title(id).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test.describe('dnd', () => {
  test('allow 가 false 인 위치에서는 ✖ 로 표시하고 놓아도 옮기지 않는다', async ({ tree }) => {
    await createTree(tree);
    await setFlag(tree, 'sameParent', true);
    const helper = tree.page.locator('.dt-drag-helper');

    // 다른 부모의 자식으로는 놓을 수 없다.
    await tree.startDrag(tree.title('docs-guide'));
    await tree.dragTo('test', 'child');
    await expect(helper).toBeVisible();
    await expect(helper).not.toHaveClass(/dt-drop-/);
    await tree.page.mouse.up();

    expect(await parentId(tree, 'docs-guide')).toBe('docs');
    expect(await pluginLog(tree)).toEqual([]);

    // 같은 부모 안에서는 옮긴다.
    await tree.startDrag(tree.title('docs-guide'));
    await tree.dragTo('docs-changelog', 'next');
    await expect(helper).toHaveClass(/dt-drop-allowed/);
    await tree.page.mouse.up();

    expect(await childIds(tree, 'docs')).toEqual(['docs-api', 'docs-changelog', 'docs-guide']);
    expect((await rowIds(tree)).slice(0, 4)).toEqual(['docs', 'docs-api', 'docs-changelog', 'docs-guide']);
    expect(await pluginLog(tree)).toEqual(['drop docs-guide next docs-changelog']);
  });

  test('터치 : 길게 누른 뒤 끌어 놓으면 옮긴다', async ({ tree }) => {
    await createTree(tree);
    const { page } = tree;
    const touch = await touchDevice(page);
    const from = await center(tree, 'docs-guide');
    const to = await center(tree, 'test');
    const helper = page.locator('.dt-drag-helper');

    await touch.start(from.x, from.y);
    await page.waitForTimeout(HOLD);
    await expect(helper).toBeVisible();
    await expect(helper).toHaveText('시작 가이드');

    await touch.move(from.x, from.y, from.x, to.y);
    await expect(helper).toHaveClass(/dt-drop-child/);
    await touch.end();

    await expect(helper).toBeHidden();
    expect(await childIds(tree, 'docs')).toEqual(['docs-api', 'docs-changelog']);
    expect(await childIds(tree, 'test')).toEqual(['test-unit', 'test-e2e', 'docs-guide']);
    expect(await pluginLog(tree)).toEqual(['drop docs-guide child test']);
    // 옮긴 node 의 줄이 새 위치에 그려진다.
    const ids = await rowIds(tree);
    expect(ids.indexOf('docs-guide')).toBe(ids.indexOf('test-e2e') + 1);
  });

  test('터치 : allow 가 false 인 위치에 놓으면 옮기지 않는다', async ({ tree }) => {
    await createTree(tree);
    await setFlag(tree, 'sameParent', true);
    const { page } = tree;
    const touch = await touchDevice(page);
    const from = await center(tree, 'docs-guide');
    const to = await center(tree, 'test');

    await touch.start(from.x, from.y);
    await page.waitForTimeout(HOLD);
    await touch.move(from.x, from.y, from.x, to.y);
    await expect(page.locator('.dt-drag-helper')).not.toHaveClass(/dt-drop-/);
    await touch.end();

    expect(await parentId(tree, 'docs-guide')).toBe('docs');
    expect(await pluginLog(tree)).toEqual([]);
  });

  test('터치 : 누르자마자 움직이면 끌지 않는다 (스크롤로 처리한다)', async ({ tree }) => {
    await createTree(tree);
    const { page } = tree;
    const touch = await touchDevice(page);
    const from = await center(tree, 'docs-guide');
    const to = await center(tree, 'test');

    await touch.start(from.x, from.y);
    await touch.move(from.x, from.y, from.x, to.y);
    await expect(page.locator('.dt-drag-helper')).toBeHidden();
    await touch.end();

    expect(await parentId(tree, 'docs-guide')).toBe('docs');
    expect(await pluginLog(tree)).toEqual([]);
  });
});

test.describe('keydown', () => {
  test('remove 가 false 를 돌려주면 Delete 로 삭제하지 않는다', async ({ tree }) => {
    await createTree(tree);
    const { keyboard } = tree.page;

    await setFlag(tree, 'blockRemove', true);
    await tree.title('docs-api').click();
    await keyboard.press('Delete');
    expect(await pluginLog(tree)).toContain('remove docs-api');
    await expect(tree.row('docs-api')).toBeVisible();
    expect(await childIds(tree, 'docs')).toEqual(['docs-guide', 'docs-api', 'docs-changelog']);

    await setFlag(tree, 'blockRemove', false);
    await keyboard.press('Delete');
    await expect(tree.li('docs-api')).toHaveCount(0);
    expect(await childIds(tree, 'docs')).toEqual(['docs-guide', 'docs-changelog']);
  });

  test('keyNavHandler 가 false 를 돌려주면 이동하지 않는다', async ({ tree }) => {
    await createTree(tree);
    const { keyboard } = tree.page;

    await setFlag(tree, 'blockMove', 'docs-api');
    await tree.title('docs-guide').click();
    await keyboard.press('ArrowDown');
    expect(await pluginLog(tree)).toContain('nav ArrowDown docs-api');
    // 막으면 focus 가 옮겨지지 않는다. (click 만 한 상태라 focus 표시는 아직 없다)
    expect(await focusId(tree)).toBeNull();
    await expect(tree.row('docs-guide')).toHaveClass(/dt-selected/);

    await setFlag(tree, 'blockMove', '');
    await keyboard.press('ArrowDown');
    expect(await focusId(tree)).toBe('docs-api');

    // End · PageDown 같은 한 화면 단위 이동도 막을 수 있다.
    await setFlag(tree, 'blockMove', 'readme');
    await keyboard.press('End');
    expect(await pluginLog(tree)).toContain('nav End readme');
    expect(await focusId(tree)).toBe('docs-api');
  });

  test('Home · End · PageUp · PageDown 으로 이동하고 focus node 의 줄을 그린다', async ({ tree }) => {
    await createTree(tree, true);
    const { page } = tree;
    const { keyboard } = page;
    const viewIds = await page.evaluate(() =>
      (window as any).Daracl.tree.instance('#tree').config.dataManager.getViewItems().map((node: any) => String(node.id)));
    // 줄 전체가 tree 영역 안에 보이는지 여부
    const inView = (id: string) =>
      tree.row(id).evaluate((el) => {
        const container = el.closest('.daracl-tree')!;
        const top = container.getBoundingClientRect().top + container.clientTop;
        const rect = el.getBoundingClientRect();
        return rect.top >= top - 0.5 && rect.bottom <= top + container.clientHeight + 0.5;
      });

    await tree.title(viewIds[0]).click();

    // 한 번에 여러 줄을 옮기되 마지막까지 가지는 않는다.
    await keyboard.press('PageDown');
    const first = viewIds.indexOf((await focusId(tree))!);
    expect(first).toBeGreaterThan(1);
    expect(first).toBeLessThan(viewIds.length - 1);

    await keyboard.press('PageDown');
    const second = viewIds.indexOf((await focusId(tree))!);
    expect(second - first).toBe(first);
    await expect.poll(() => inView(viewIds[second])).toBe(true);

    // End : 화면 밖에 있던 마지막 줄을 그리고 focus 한다.
    await keyboard.press('End');
    const lastId = viewIds[viewIds.length - 1];
    expect(await focusId(tree)).toBe(lastId);
    await expect.poll(() => inView(lastId)).toBe(true);
    expect(await rowIds(tree)).not.toContain(viewIds[0]);

    await keyboard.press('PageUp');
    expect(viewIds.indexOf((await focusId(tree))!)).toBe(viewIds.length - 1 - first);

    await keyboard.press('Home');
    expect(await focusId(tree)).toBe(viewIds[0]);
    await expect.poll(() => inView(viewIds[0])).toBe(true);
    expect(await page.locator('#tree').evaluate((el) => el.scrollTop)).toBe(0);
  });
});
