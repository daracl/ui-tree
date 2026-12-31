// toolbar : tree 위쪽의 검색어 칸 · 전체 펼치기 · 접기 · 사용자 버튼과 스크롤 영역 분리
import type { TreePage } from './treePage';
import { expect, test } from './treePage';

test.beforeEach(({ tree }) => tree.open('toolbar'));

const part = (tree: TreePage, selector: string) => ({
  toolbar: tree.page.locator(`${selector}>.dt-toolbar`),
  body: tree.page.locator(`${selector}>.dt-body`),
  input: tree.page.locator(`${selector} .dt-toolbar-input`),
  count: tree.page.locator(`${selector} .dt-toolbar-count`),
  button: (name: string) => tree.page.locator(`${selector} [data-dt-toolbar-name="${name}"]`),
  li: (id: string) => tree.page.locator(`${selector} [data-dt-id="${id}"]`),
  row: (id: string) => tree.page.locator(`${selector} [data-dt-id="${id}"]>.dt-node`),
  current: tree.page.locator(`${selector} .dt-node.dt-highlight-current`),
});

/** element 가 스크롤 영역의 보이는 범위(toolbar 아래) 안에 있는지 */
const isInBody = (tree: TreePage, selector: string, target: string) =>
  tree.page.evaluate(
    ([bodySelector, targetSelector]) => {
      const body = document.querySelector(bodySelector)!.getBoundingClientRect();
      const rect = document.querySelector(targetSelector)!.getBoundingClientRect();
      return rect.top >= body.top - 1 && rect.bottom <= body.bottom + 1;
    },
    [`${selector}>.dt-body`, target],
  );

// 기본 화면(#tree)과 가상 화면(#tree2)에서 같은 결과가 나와야 한다.
for (const [name, selector, text, total] of [
  ['기본 화면', '#tree', 'ts', 6],
  ['가상 화면', '#tree2', '199', 12],
] as const) {
  test.describe(name, () => {
    test('toolbar 는 스크롤 영역 위에 있고 스크롤해도 움직이지 않는다', async ({ tree }) => {
      const { toolbar, body, button } = part(tree, selector);

      await button('expandAll').click();
      const before = await toolbar.boundingBox();
      const size = await body.evaluate((el) => {
        el.scrollTop = 60;
        return { top: el.scrollTop, isLong: el.scrollHeight > el.clientHeight };
      });

      expect(size.isLong).toBe(true);
      expect(size.top).toBe(60);
      expect(await toolbar.boundingBox()).toEqual(before);
      // tree 영역 자신은 스크롤되지 않는다.
      expect(await tree.page.locator(selector).evaluate((el) => [el.scrollTop, el.scrollHeight - el.clientHeight])).toEqual([0, 0]);
      // 스크롤 영역은 toolbar 바로 아래에서 시작한다.
      const bodyBox = (await body.boundingBox())!;
      expect(Math.round(bodyBox.y)).toBe(Math.round(before!.y + before!.height));
    });

    test('검색어 칸에서 검색하고 Enter · Shift + Enter · 버튼으로 결과를 옮긴다', async ({ tree }) => {
      const { input, count, button, current } = part(tree, selector);

      await expect(button('searchNext')).toBeDisabled();
      await input.fill(text);
      await input.press('Enter');
      await expect(count).toHaveText(`1 / ${total}`);
      await expect(current).toHaveCount(1);
      expect(await isInBody(tree, selector, `${selector} .dt-node.dt-highlight-current`)).toBe(true);

      await input.press('Enter');
      await expect(count).toHaveText(`2 / ${total}`);
      await input.press('Shift+Enter');
      await input.press('Shift+Enter');
      await expect(count).toHaveText(`${total} / ${total}`);
      // 마지막 결과가 화면 밖에 있었어도 toolbar 에 가려지지 않고 보인다.
      await expect(current).toHaveCount(1);
      expect(await isInBody(tree, selector, `${selector} .dt-node.dt-highlight-current`)).toBe(true);

      await button('searchNext').click();
      await expect(count).toHaveText(`1 / ${total}`);
      await button('searchPrev').click();
      await expect(count).toHaveText(`${total} / ${total}`);
      // 버튼을 눌러도 검색어 칸의 focus 가 유지된다.
      await expect(input).toBeFocused();

      await input.press('Escape');
      await expect(input).toHaveValue('');
      await expect(count).toBeHidden();
      await expect(tree.page.locator(`${selector} .dt-node.dt-highlight`)).toHaveCount(0);
      await expect(button('searchNext')).toBeDisabled();
    });

    test('결과가 없으면 0 / 0 을 표시한다', async ({ tree }) => {
      const { input, count, button } = part(tree, selector);

      await input.fill('없는 이름');
      await input.press('Enter');
      await expect(count).toHaveText('0 / 0');
      await expect(button('searchPrev')).toBeDisabled();
    });

    test('전체 펼치기 · 접기 버튼으로 열고 닫는다', async ({ tree }) => {
      const { button, li } = part(tree, selector);
      const [parentId, childId] = selector === '#tree' ? ['src-components', 'src-components-button'] : ['1', '11'];

      await button('expandAll').click();
      await expect(li(parentId)).toHaveClass(/dt-open/);
      await expect(li(childId).locator('>.dt-node')).toBeVisible();

      await button('collapseAll').click();
      await expect(li(childId).locator('>.dt-node')).toBeHidden();
    });

    test('검색어를 넣는 동안에는 tree 의 키 동작이 없고, node 를 누른 뒤에는 키로 이동한다', async ({ tree }) => {
      const { input, row, button } = part(tree, selector);
      const [firstId, nextId] = selector === '#tree' ? ['docs', 'docs-guide'] : ['1', '11'];
      const count = () => tree.page.locator(`${selector} [data-dt-id]`).count();

      await button('expandAll').click();
      await row(firstId).locator('.dt-node-title').click();
      await expect(row(firstId)).toHaveClass(/dt-selected/);
      const before = await count();

      // 검색어 칸 : Delete · 방향키 · space 는 글자 입력에만 쓴다.
      await input.click();
      await input.pressSequentially('a b');
      await input.press('Delete');
      await input.press('ArrowDown');
      await expect(input).toHaveValue('a b');
      expect(await count()).toBe(before);
      await expect(row(firstId)).toHaveClass(/dt-selected/);

      // node 를 누르면 tree 가 키 입력을 받는다. toolbar 의 버튼을 눌러도 유지된다.
      await tree.page.waitForTimeout(350);
      await row(firstId).locator('.dt-node-title').click();
      await button('expandAll').click();
      await tree.page.keyboard.press('ArrowDown');
      await expect(row(nextId)).toHaveClass(/dt-focus/);
    });

    test('drag 할 때 위치 선이 대상 node 줄에 맞게 나온다', async ({ tree }) => {
      const { row, body } = part(tree, selector);
      const [fromId, toId] = selector === '#tree' ? ['docs-changelog', 'docs-guide'] : ['5', '3'];
      const helperLine = tree.page.locator(`${selector} .dt-drop-helper`);

      await body.evaluate((el) => {
        el.scrollTop = 0;
      });
      const title = (id: string) => row(id).locator('.dt-node-title');
      await tree.startDrag(title(fromId));

      const rowBox = (await row(toId).boundingBox())!;
      const titleBox = (await title(toId).boundingBox())!;
      await tree.page.mouse.move(titleBox.x + titleBox.width / 2, rowBox.y + 2, { steps: 6 });
      await tree.page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await tree.page.mouse.move(titleBox.x + titleBox.width / 2 + 1, rowBox.y + 2);

      await expect(helperLine).toBeVisible();
      const lineBox = (await helperLine.boundingBox())!;
      expect(Math.abs(lineBox.y - rowBox.y)).toBeLessThanOrEqual(3);
      // 위치 선은 스크롤 영역 안에 있다.
      expect(await helperLine.evaluate((el) => el.parentElement!.className)).toBe('dt-body');

      await tree.page.mouse.up();
      await expect(helperLine).toBeHidden();
    });
  });
}

test('사용자 버튼을 누르면 click 이 호출된다', async ({ tree }) => {
  const { button } = part(tree, '#tree');

  await expect(button('reload')).toHaveAttribute('title', '새로고침');
  await button('reload').click();
  await expect(tree.log).toContainText(/toolbar reload node \d+개/);
});

test('가상 화면의 사용자 버튼(글자 있음)은 오른쪽 끝에 있고, 선택한 node 아래에 추가한다', async ({ tree }) => {
  const { button, toolbar, row, li } = part(tree, '#tree2');

  await expect(button('add')).toHaveText('추가');
  await expect(button('expandAll')).toHaveAttribute('title', '모두 펼치기');
  const toolbarBox = (await toolbar.boundingBox())!;
  const addBox = (await button('add').boundingBox())!;
  expect(toolbarBox.x + toolbarBox.width - (addBox.x + addBox.width)).toBeLessThan(12);

  await button('add').click();
  await expect(tree.log).toContainText('먼저 node 를 선택하세요.');

  await row('2').locator('.dt-node-title').click();
  await button('add').click();
  await expect(tree.log).toContainText('toolbar add 2 아래에 new-');
  await expect(li('2')).toHaveClass(/dt-open/);
});

test('setToolbarItems 로 버튼을 더하면 넘치는 버튼은 다음 줄로 가고 스크롤 영역이 줄어든다', async ({ tree }) => {
  const { toolbar, body, input, count, button } = part(tree, '#tree');

  await input.fill('ts');
  await input.press('Enter');
  await input.press('Enter');
  const oneLine = (await toolbar.boundingBox())!.height;
  const bodyHeight = (await body.boundingBox())!.height;

  for (let i = 0; i < 14; i++) await tree.action('addButton');
  await expect(button('extra14')).toBeVisible();
  // 입력하던 검색어와 위치는 그대로다.
  await expect(input).toHaveValue('ts');
  await expect(count).toHaveText('2 / 6');

  const wrapped = (await toolbar.boundingBox())!.height;
  expect(wrapped).toBeGreaterThan(oneLine);
  expect(Math.round((await body.boundingBox())!.height)).toBe(Math.round(bodyHeight - (wrapped - oneLine)));

  await button('extra14').click();
  await expect(tree.log).toContainText('toolbar extra14');

  await tree.action('resetButton');
  await expect(button('extra1')).toHaveCount(0);
  expect((await toolbar.boundingBox())!.height).toBe(oneLine);
});

test('tree.search 를 직접 호출하면 toolbar 의 검색어 칸과 위치에 반영된다', async ({ tree }) => {
  const { input, count } = part(tree, '#tree');

  await tree.action('apiSearch');
  await expect(input).toHaveValue('ts');
  await expect(count).toHaveText('1 / 6');
});
