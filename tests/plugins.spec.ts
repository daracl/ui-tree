// checkbox · 이름 편집 · 키보드 · 검색
import type { TreePage } from './treePage';
import { expect, test } from './treePage';

test.describe('checkbox', () => {
  const checkbox = (tree: TreePage, id: string) => tree.row(id).locator('.dt-checkbox');

  test.beforeEach(({ tree }) => tree.open('checkbox'));

  test('부모를 체크하면 자식이, 자식을 모두 체크하면 부모가 체크된다', async ({ tree }) => {
    await checkbox(tree, 'test').click();
    await expect(checkbox(tree, 'test-unit')).toHaveClass(/dt-checked/);
    await expect(checkbox(tree, 'test-e2e')).toHaveClass(/dt-checked/);

    await checkbox(tree, 'test-unit').click();
    await expect(checkbox(tree, 'test')).toHaveClass(/dt-indeterminate/);

    await checkbox(tree, 'test-unit').click();
    await expect(checkbox(tree, 'test')).toHaveClass(/dt-checked/);
    await expect(checkbox(tree, 'test')).not.toHaveClass(/dt-indeterminate/);
  });

  test('체크한 유일한 자식을 삭제하면 부모의 일부 선택이 풀린다', async ({ tree }) => {
    await expect(checkbox(tree, 'docs')).toHaveClass(/dt-indeterminate/);

    await tree.title('docs-guide').click();
    await tree.action('remove');
    await expect(checkbox(tree, 'docs')).not.toHaveClass(/dt-indeterminate|dt-checked/);
  });
});

test.describe('이름 편집', () => {
  const input = (tree: TreePage) => tree.page.locator('#tree .dt-input');

  test.beforeEach(({ tree }) => tree.open('edit'));

  test('더블 클릭해 바꾸고 Enter 로 끝낸다', async ({ tree }) => {
    await tree.title('docs-api').dblclick();
    await expect(input(tree)).toBeFocused();
    await input(tree).fill('  새 이름 ');
    await input(tree).press('Enter');

    await expect(input(tree)).toHaveCount(0);
    await expect(tree.title('docs-api')).toHaveText('새 이름');
  });

  test('F2 로 시작하고, 편집 중 Delete 는 node 를 지우지 않는다', async ({ tree }) => {
    await tree.title('docs-api').click();
    await tree.page.keyboard.press('F2');
    await expect(input(tree)).toBeFocused();
    await input(tree).press('Home');
    await input(tree).press('Delete');

    await expect(input(tree)).toHaveValue('PI 문서');
    await expect(tree.li('docs-api')).toHaveCount(1);
  });

  test('before 가 false 면 시작하지 않고, after 가 false 면 편집을 유지한다', async ({ tree }) => {
    await tree.title('readme').dblclick();
    await expect(tree.log).toContainText('편집 불가');
    await expect(input(tree)).toHaveCount(0);

    await tree.title('docs-api').dblclick();
    await expect(input(tree)).toBeFocused();
    await input(tree).fill('');
    await input(tree).press('Enter');
    await expect(tree.log).toContainText('편집 유지');
    await expect(input(tree)).toBeFocused();
  });

  test('이름에 넣은 HTML 은 글자로 표시한다', async ({ tree }) => {
    await tree.title('docs-api').dblclick();
    await expect(input(tree)).toBeFocused();
    await input(tree).fill('<img src=x>');
    await input(tree).press('Enter');

    await expect(tree.title('docs-api')).toHaveText('<img src=x>');
    await expect(tree.page.locator('#tree img')).toHaveCount(0);
  });
});

test.describe('키보드', () => {
  test.beforeEach(async ({ tree }) => {
    await tree.open('keydown');
    await tree.title('docs').click();
  });

  test('방향키로 이동하고 여닫는다', async ({ tree }) => {
    const { keyboard } = tree.page;

    await keyboard.press('ArrowDown');
    await expect(tree.row('docs-guide')).toHaveClass(/dt-focus/);
    await keyboard.press('ArrowUp');
    await expect(tree.row('docs')).toHaveClass(/dt-focus/);
    await keyboard.press('ArrowLeft');
    await expect(tree.row('docs-guide')).toBeHidden();
    await keyboard.press('ArrowDown');
    await expect(tree.row('src')).toHaveClass(/dt-focus/);
    await keyboard.press('ArrowUp');
    await keyboard.press('ArrowRight');
    await expect(tree.row('docs-guide')).toBeVisible();
  });

  test('Enter · Space 로 선택하고 Space 는 스크롤하지 않는다', async ({ tree }) => {
    const { keyboard } = tree.page;

    await keyboard.press('ArrowDown');
    await keyboard.press('Space');
    await expect(tree.row('docs-guide')).toHaveClass(/dt-selected/);
    expect(await tree.page.locator('#tree').evaluate((el) => el.scrollTop)).toBe(0);
    expect(await tree.page.evaluate(() => window.scrollY)).toBe(0);

    await keyboard.press('ArrowDown');
    await keyboard.press('Enter');
    await expect(tree.row('docs-api')).toHaveClass(/dt-selected/);
  });

  test('Delete 는 선택 node 만 삭제한다', async ({ tree }) => {
    await tree.title('docs-api').click();
    await tree.page.keyboard.press('Delete');
    await tree.page.keyboard.press('Delete');

    await tree.expectChildren('docs', ['docs-guide', 'docs-changelog']);
    await tree.expectChildren('', ['docs', 'src', 'test', 'readme']);
  });
});

test.describe('검색', () => {
  test('찾은 node 를 강조하고 상위 node 를 연다', async ({ tree }) => {
    await tree.open('search');
    await tree.action('search');

    await expect(tree.row('src-utils-date')).toBeVisible();
    await expect(tree.row('src-utils-date')).toHaveClass(/dt-highlight/);
    await expect(tree.page.locator('#tree .dt-highlight')).toHaveCount(6);
    await expect(tree.row('docs')).not.toHaveClass(/dt-highlight/);
  });

  test('callback 으로 검색 방식을 바꾼다', async ({ tree }) => {
    await tree.open('search');
    await tree.page.selectOption('#mode', 'custom');
    await tree.page.fill('#searchText', 'Tree');
    await tree.action('search');

    await expect(tree.page.locator('#tree .dt-highlight')).toHaveCount(1);
    await expect(tree.row('src-components-tree')).toHaveClass(/dt-highlight/);
  });
});
