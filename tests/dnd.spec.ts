// drag & drop
import { expect, test } from './treePage';

test.describe('기본 이동', () => {
  test.beforeEach(({ tree }) => tree.open('dnd'));

  test('가운데에 놓으면 마지막 자식이 된다', async ({ tree }) => {
    await tree.drag('docs-guide', 'test', 'child');

    await tree.expectChildren('docs', ['docs-api', 'docs-changelog']);
    await tree.expectChildren('test', ['test-unit', 'test-e2e', 'docs-guide']);
    await expect(tree.log).toContainText('drop docs-guide "시작 가이드" child test');
  });

  test('위 · 아래 가장자리에 놓으면 앞 · 뒤로 간다', async ({ tree }) => {
    await tree.drag('docs-changelog', 'docs-guide', 'prev');
    await tree.expectChildren('docs', ['docs-changelog', 'docs-guide', 'docs-api']);

    await tree.drag('docs-changelog', 'docs-api', 'next');
    await tree.expectChildren('docs', ['docs-guide', 'docs-api', 'docs-changelog']);
  });

  test('최상위로 옮긴 node 가 화면에 남는다', async ({ tree }) => {
    await tree.drag('docs-guide', 'src', 'prev');

    await tree.expectChildren('', ['docs', 'docs-guide', 'src', 'test', 'readme']);
    await expect(tree.row('docs-guide')).toBeVisible();
  });

  test('닫힌 폴더에 놓으면 폴더가 열린다', async ({ tree }) => {
    await tree.drag('readme', 'src-utils', 'child');

    await expect(tree.row('readme')).toBeVisible();
    await tree.expectChildren('src-utils', ['src-utils-date', 'src-utils-string', 'readme']);
  });

  test('inside 가 first 면 첫 자식이 된다', async ({ tree }) => {
    await tree.page.selectOption('#inside', 'first');
    await tree.drag('readme', 'test', 'child');

    await tree.expectChildren('test', ['readme', 'test-unit', 'test-e2e']);
  });

  test('자신의 하위 node 로는 놓을 수 없다', async ({ tree }) => {
    await tree.drag('docs', 'docs-api', 'child');

    await tree.expectChildren('', ['docs', 'src', 'test', 'readme']);
    await tree.expectChildren('docs', ['docs-guide', 'docs-api', 'docs-changelog']);
    await expect(tree.log).not.toContainText('drop');
  });

  test('drag 중에만 표시가 나오고, 놓은 대상은 선택되지 않는다', async ({ tree }) => {
    const helper = tree.page.locator('.dt-drag-helper');

    await tree.startDrag(tree.title('readme'));
    await tree.dragTo('docs-api', 'prev');
    await expect(helper).toBeVisible();
    await expect(helper).toHaveText('README.md');
    await expect(tree.page.locator('.dt-drop-helper')).toBeVisible();

    await tree.page.mouse.up();
    await expect(helper).toBeHidden();
    await expect(tree.page.locator('.dt-drop-helper')).toBeHidden();
    await expect(tree.selected).toHaveCount(0);
    await expect(tree.log).not.toContainText('click');
  });

  test('트리 밖에 놓으면 옮기지 않는다', async ({ tree }) => {
    await tree.startDrag(tree.title('readme'));
    await tree.dragTo('docs', 'child');
    await tree.page.mouse.move(1000, 30, { steps: 5 });
    await tree.page.mouse.up();

    await tree.expectChildren('', ['docs', 'src', 'test', 'readme']);
  });

  test('선택한 다른 node 는 함께 이동하지 않는다', async ({ tree }) => {
    await tree.title('docs-api').click();
    await tree.drag('docs-guide', 'test', 'child');

    await tree.expectChildren('docs', ['docs-api', 'docs-changelog']);
  });
});

test('여러 node 를 선택해 옮기면 순서를 유지한다', async ({ tree }) => {
  await tree.open('dndMultiple');
  await tree.title('docs-guide').click();
  await tree.title('docs-api').click({ modifiers: ['Control'] });
  await tree.drag('docs-guide', 'src-components-button', 'next');

  await tree.expectChildren('docs', ['docs-changelog']);
  await tree.expectChildren('src-components', [
    'src-components-button',
    'docs-guide',
    'docs-api',
    'src-components-dialog',
    'src-components-tree',
  ]);
});

test('start · drop 콜백이 false 를 돌려주면 막는다', async ({ tree }) => {
  await tree.open('dndCallback');

  await tree.startDrag(tree.title('readme'));
  await expect(tree.log).toContainText('잠긴 node');
  await expect(tree.page.locator('.dt-drag-helper.dt-dragging')).toHaveCount(0);
  await tree.page.mouse.up();

  await tree.drag('docs-guide', 'test-unit', 'child');
  await expect(tree.log).toContainText('파일 아래에는 놓을 수 없다');
  await tree.expectChildren('docs', ['docs-guide', 'docs-api', 'docs-changelog']);
});

test('allow 가 false 인 위치는 ✖ 로 보이고 놓아도 drop 을 호출하지 않는다', async ({ tree }) => {
  await tree.open('dndCallback');
  await tree.page.locator('#sameParent').check();
  const helper = tree.page.locator('.dt-drag-helper');

  // 다른 부모의 뒤
  await tree.startDrag(tree.title('docs-guide'));
  await tree.dragTo('test-unit', 'next');
  await expect(helper).toBeVisible();
  await expect(helper).not.toHaveClass(/dt-drop-allowed|dt-drop-child/);
  await expect(tree.page.locator('.dt-drop-helper')).toBeHidden();
  await tree.page.mouse.up();

  await expect(tree.log).not.toContainText('drop');
  await tree.expectChildren('docs', ['docs-guide', 'docs-api', 'docs-changelog']);

  // 같은 부모 안에서는 옮긴다.
  await tree.drag('docs-guide', 'docs-changelog', 'next');
  await tree.expectChildren('docs', ['docs-api', 'docs-changelog', 'docs-guide']);
});

test('drop 이 false 를 돌려준 뒤 다음 drag 를 시작할 때 이전 표시가 남지 않는다', async ({ tree }) => {
  await tree.open('dndCallback');
  const helper = tree.page.locator('.dt-drag-helper');

  await tree.drag('docs-guide', 'test-unit', 'child');
  await expect(tree.log).toContainText('파일 아래에는 놓을 수 없다');
  await expect(helper).not.toHaveClass(/dt-drop-allowed|dt-drop-child/);

  await tree.startDrag(tree.title('docs-api'));
  await expect(helper).toHaveClass(/dt-dragging/);
  await expect(helper).not.toHaveClass(/dt-drop-allowed|dt-drop-child/);
  await tree.page.mouse.up();
});

test.describe('drag 표시 위치', () => {
  test.beforeEach(({ tree }) => tree.open('dnd'));

  const docSize = (page: any) =>
    page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]);

  test('drag 를 시작하거나 화면 끝으로 가져가도 문서 크기가 바뀌지 않는다', async ({ tree }) => {
    const { page } = tree;
    const before = await docSize(page);
    const view = page.viewportSize()!;

    await tree.startDrag(tree.title('readme'));
    await expect(page.locator('.dt-drag-helper')).toBeVisible();
    expect(await docSize(page)).toEqual(before);

    await tree.dragTo('docs-api', 'child');
    expect(await docSize(page)).toEqual(before);

    // 화면 아래 끝 · 오른쪽 끝
    await page.mouse.move(view.width / 2, view.height - 2, { steps: 5 });
    expect(await docSize(page)).toEqual(before);
    await page.mouse.move(view.width - 2, view.height / 2, { steps: 5 });
    expect(await docSize(page)).toEqual(before);

    await page.mouse.up();
    expect(await docSize(page)).toEqual(before);
  });

  test('스크롤된 페이지에서도 마우스 옆에 붙어 다니고 놓는 위치가 맞다', async ({ tree }) => {
    const { page } = tree;

    // 페이지를 세로로 스크롤할 수 있게 위에 빈 영역을 넣고 내린다.
    await page.evaluate(() => {
      const spacer = document.createElement('div');
      spacer.style.height = '1500px';
      document.body.prepend(spacer);
      document.documentElement.style.overflow = 'auto';
      document.body.style.overflow = 'visible';
      document.body.style.height = 'auto';
      window.scrollTo(0, 1400);
    });
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(1000);

    await tree.startDrag(tree.title('docs-changelog'));
    await tree.dragTo('docs-guide', 'prev');

    // 마지막 마우스 위치(dragTo 의 끝)에서 margin(10px)만큼 떨어져 있다.
    const titleBox = (await tree.title('docs-guide').boundingBox())!;
    const rowBox = (await tree.row('docs-guide').boundingBox())!;
    const helperBox = (await page.locator('.dt-drag-helper').boundingBox())!;
    expect(Math.abs(helperBox.x - (titleBox.x + titleBox.width / 2 + 1 + 10))).toBeLessThanOrEqual(1);
    expect(Math.abs(helperBox.y - (rowBox.y + 2 + 10))).toBeLessThanOrEqual(1);

    await page.mouse.up();
    await tree.expectChildren('docs', ['docs-changelog', 'docs-guide', 'docs-api']);

    await tree.drag('docs-changelog', 'docs-api', 'next');
    await tree.expectChildren('docs', ['docs-guide', 'docs-api', 'docs-changelog']);

    await tree.drag('docs-guide', 'test', 'child');
    await tree.expectChildren('test', ['test-unit', 'test-e2e', 'docs-guide']);
  });

  test('drag 한 뒤 tree 를 다시 만들어도 drag 표시가 남지 않는다', async ({ tree }) => {
    const { page } = tree;
    const count = () => page.locator('.dt-drag-helper').count();

    await tree.drag('docs-guide', 'test', 'child');
    expect(await count()).toBe(1);

    for (let i = 0; i < 3; i++) {
      // inside 를 바꾸면 예제가 tree 를 새로 만든다.
      await page.selectOption('#inside', i % 2 === 0 ? 'first' : 'last');
      expect(await count()).toBe(0);
      await tree.drag('docs-api', 'test', 'child');
      expect(await count()).toBe(1);
    }
  });
});

test('root node 가운데에 놓으면 최상위 마지막으로 간다', async ({ tree }) => {
  await tree.open('rootNode');
  await tree.drag('docs-guide', 'root', 'child');

  await tree.expectChildren('root', ['docs', 'src', 'test', 'readme', 'docs-guide']);
});

test.describe('자동 스크롤', () => {
  const treeScroll = (page: any) =>
    page.evaluate(() => {
      const el = document.querySelector('#tree') as HTMLElement;
      return { top: el.scrollTop, max: el.scrollHeight - el.clientHeight };
    });

  test('tree 영역의 아래 · 위 끝에 대고 있으면 스크롤되고, 가려져 있던 node 에 놓을 수 있다', async ({ tree }) => {
    const { page } = tree;
    await tree.open('dnd');
    // tree 영역을 낮게 해 스크롤이 생기게 한다.
    await page.evaluate(() => {
      (document.querySelector('#tree') as HTMLElement).style.height = '120px';
    });
    const box = (await page.locator('#tree').boundingBox())!;
    expect((await treeScroll(page)).max).toBeGreaterThan(0);

    // 아래 끝 : 마우스를 움직이지 않아도 끝까지 스크롤된다.
    await tree.startDrag(tree.title('docs-guide'));
    await page.mouse.move(box.x + 100, box.y + box.height - 12, { steps: 5 });
    await expect.poll(async () => (await treeScroll(page)).top).toBe((await treeScroll(page)).max);

    // 그대로 놓으면 스크롤로 마우스 아래에 온 마지막 node(readme) 기준으로 옮긴다.
    await expect(page.locator('.dt-drag-helper')).toHaveClass(/dt-drop-allowed|dt-drop-child/);
    await page.mouse.up();
    await expect(tree.log).toContainText(/drop docs-guide "시작 가이드" (next|child) readme/);
    await tree.expectChildren('docs', ['docs-api', 'docs-changelog']);

    // 위 끝 : 맨 위까지 되돌아간다.
    await tree.startDrag(tree.title('readme'));
    await page.mouse.move(box.x + 100, box.y + 8, { steps: 5 });
    await expect.poll(async () => (await treeScroll(page)).top).toBe(0);
    await page.mouse.up();
  });

  test('가운데에서는 스크롤하지 않는다', async ({ tree }) => {
    const { page } = tree;
    await tree.open('dnd');
    await page.evaluate(() => {
      (document.querySelector('#tree') as HTMLElement).style.height = '120px';
    });
    const box = (await page.locator('#tree').boundingBox())!;

    await tree.startDrag(tree.title('docs-guide'));
    await page.mouse.move(box.x + 100, box.y + box.height / 2, { steps: 5 });
    await page.waitForTimeout(300);
    expect((await treeScroll(page)).top).toBe(0);
    await page.mouse.up();
  });

  test.describe('페이지', () => {
    // 페이지가 세로로 스크롤되는 화면 크기
    test.use({ viewport: { width: 1280, height: 320 } });

    test('tree 영역을 더 스크롤할 수 없으면 화면 끝에서 페이지를 스크롤한다', async ({ tree }) => {
      const { page } = tree;
      await tree.open('dnd');
      await tree.title('docs-guide').scrollIntoViewIfNeeded();
      const before = await page.evaluate(() => window.scrollY);
      const point = (await tree.title('docs-guide').boundingBox())!;

      await tree.startDrag(tree.title('docs-guide'));
      await page.mouse.move(point.x + 20, 315, { steps: 5 });
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before + 100);

      // 화면 끝에서 벗어나면 멈춘다.
      await page.mouse.move(point.x + 20, 160, { steps: 5 });
      await page.waitForTimeout(100);
      const stopped = await page.evaluate(() => window.scrollY);
      await page.waitForTimeout(200);
      expect(await page.evaluate(() => window.scrollY)).toBe(stopped);
      await page.mouse.up();
    });
  });
});
