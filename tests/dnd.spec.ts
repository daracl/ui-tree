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

test('root node 가운데에 놓으면 최상위 마지막으로 간다', async ({ tree }) => {
  await tree.open('rootNode');
  await tree.drag('docs-guide', 'root', 'child');

  await tree.expectChildren('root', ['docs', 'src', 'test', 'readme', 'docs-guide']);
});
