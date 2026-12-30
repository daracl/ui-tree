// node 오른쪽 버튼 (buttons · buttonViewMode)
import { expect, test } from './treePage';

test.beforeEach(({ tree }) => tree.open('nodeButton'));

test('hover 는 마우스를 올린 node 와 선택한 node 에만 보인다', async ({ tree }) => {
  const visible = tree.page.locator('.dt-node-buttons:visible');
  await expect(visible).toHaveCount(0);

  await tree.row('readme').hover();
  await expect(visible).toHaveCount(1);
  await expect(tree.button('readme', '삭제')).toBeVisible();

  await tree.title('docs').click();
  await tree.page.mouse.move(5, 5);
  await expect(visible).toHaveCount(1);
  await expect(tree.button('docs', '삭제')).toBeVisible();
});

test('always 는 모두 보이고 none 은 만들지 않는다', async ({ tree }) => {
  await tree.page.selectOption('#viewMode', 'always');
  await tree.page.mouse.move(5, 5);
  await expect(tree.button('docs', '삭제')).toBeVisible();
  await expect(tree.button('readme', '삭제')).toBeVisible();

  await tree.page.selectOption('#viewMode', 'none');
  await expect(tree.page.locator('.dt-node-button')).toHaveCount(0);
});

test('visible 이 참인 node 에만 표시한다', async ({ tree }) => {
  await tree.page.selectOption('#viewMode', 'always');

  await expect(tree.button('docs', '하위 추가')).toHaveCount(1);
  await expect(tree.button('readme', '하위 추가')).toHaveCount(0);
});

test('클릭하면 콜백만 호출하고 node 는 선택하지 않는다', async ({ tree }) => {
  await tree.row('docs').hover();
  await tree.button('docs', '하위 추가').click();

  await expect(tree.log).toContainText('button add docs');
  await expect(tree.li('docs').locator('>.dt-children>li')).toHaveCount(4);
  await expect(tree.log).not.toContainText('click');
  await expect(tree.selected).toHaveCount(0);
});

test('버튼에서는 drag 가 시작되지 않는다', async ({ tree }) => {
  await tree.row('readme').hover();
  await tree.startDrag(tree.button('readme', '삭제'));
  await tree.dragTo('docs', 'child');

  await expect(tree.page.locator('.dt-dragging')).toHaveCount(0);
  await tree.page.mouse.up();
  await expect(tree.li('docs').locator('>.dt-children>li')).toHaveCount(3);
});

test('Tab 으로 이동해 Enter 로 누른다', async ({ tree }) => {
  await tree.title('docs-api').click();
  await tree.page.mouse.move(5, 5);
  await tree.page.keyboard.press('Tab');
  await expect(tree.button('docs-api', '이름 바꾸기')).toBeFocused();
  await tree.page.keyboard.press('Tab');
  await tree.page.keyboard.press('Enter');

  await expect(tree.li('docs-api')).toHaveCount(0);
});

test('편집 중 다른 버튼을 누르면 편집을 끝낸다', async ({ tree }) => {
  const input = tree.page.locator('#tree .dt-input');

  await tree.row('readme').hover();
  await tree.button('readme', '이름 바꾸기').click();
  await expect(input).toBeFocused();
  await input.fill('NEW');
  await tree.row('docs').hover();
  await tree.button('docs', '하위 추가').click();

  await expect(input).toHaveCount(0);
  await expect(tree.title('readme')).toHaveText('NEW');
});

test('이름이 길어도 버튼과 겹치지 않는다', async ({ tree }) => {
  await tree.page.selectOption('#viewMode', 'always');
  const content = (await tree.row('long').locator('>span').first().boundingBox())!;
  const buttons = (await tree.row('long').locator('.dt-node-buttons').boundingBox())!;
  const row = (await tree.row('long').boundingBox())!;

  expect(content.x + content.width).toBeLessThanOrEqual(buttons.x + 0.5);
  expect(buttons.x + buttons.width).toBeLessThanOrEqual(row.x + row.width + 0.5);
});
