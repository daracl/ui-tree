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

  test('Home · End · PageUp · PageDown 으로 이동하고 focus node 가 화면에 보인다', async ({ tree }) => {
    const { keyboard } = tree.page;
    const focusId = () => tree.page.evaluate(() => document.querySelector('#tree .dt-node.dt-focus')?.closest('li')?.getAttribute('data-dt-id'));
    const ids = await tree.page.locator('#tree .dt-children li').evaluateAll((els) => els.map((el) => el.getAttribute('data-dt-id')));

    await keyboard.press('End');
    await expect(tree.row('readme')).toHaveClass(/dt-focus/);
    await expect(tree.row('readme')).toBeInViewport();

    await keyboard.press('Home');
    await expect(tree.row('docs')).toHaveClass(/dt-focus/);
    await expect(tree.row('docs')).toBeInViewport();
    expect(await tree.page.evaluate(() => window.scrollY)).toBe(0);

    // 한 번에 여러 줄을 옮기되 마지막까지 가지는 않는다.
    await keyboard.press('PageDown');
    const moved = ids.indexOf((await focusId())!);
    expect(moved).toBeGreaterThan(1);
    expect(moved).toBeLessThan(ids.length - 1);
    await expect(tree.row(ids[moved]!)).toBeInViewport();

    await keyboard.press('PageUp');
    await expect(tree.row('docs')).toHaveClass(/dt-focus/);
  });

  test('keyNavHandler 가 false 를 돌려주면 이동하지 않는다', async ({ tree }) => {
    const { keyboard } = tree.page;

    await tree.page.locator('#blockMove').check();
    await tree.title('src').click();
    await keyboard.press('ArrowLeft'); // src 를 닫으면 다음 node 가 test 다.
    await keyboard.press('ArrowDown');
    await expect(tree.log).toContainText('ArrowDown → test 이동 막음');
    await expect(tree.row('test')).not.toHaveClass(/dt-focus/);

    await tree.page.locator('#blockMove').uncheck();
    // 앞의 click 과 300ms 안에 이어지면 더블 클릭으로 처리되어 src 가 다시 열린다.
    await tree.page.waitForTimeout(350);
    await tree.title('src').click();
    await keyboard.press('ArrowDown');
    await expect(tree.row('test')).toHaveClass(/dt-focus/);
  });

  test('remove 가 false 를 돌려주면 Delete 로 삭제하지 않는다', async ({ tree }) => {
    const { keyboard } = tree.page;

    await tree.page.locator('#blockRemove').check();
    await tree.title('docs-api').click();
    await keyboard.press('Delete');
    await expect(tree.log).toContainText('docs-api 삭제 막음');
    await expect(tree.row('docs-api')).toBeVisible();

    await tree.page.locator('#blockRemove').uncheck();
    // 앞의 click 과 300ms 안에 이어지면 더블 클릭으로 처리되어 이름 편집이 시작된다.
    await tree.page.waitForTimeout(350);
    await tree.title('docs-api').click();
    await keyboard.press('Delete');
    await expect(tree.row('docs-api')).toHaveCount(0);
  });

  test('Delete 는 선택 node 만 삭제한다', async ({ tree }) => {
    await tree.title('docs-api').click();
    await tree.page.keyboard.press('Delete');
    await tree.page.keyboard.press('Delete');

    await tree.expectChildren('docs', ['docs-guide', 'docs-changelog']);
    await tree.expectChildren('', ['docs', 'src', 'test', 'readme']);
  });
});

test('node 를 누르면 숨은 요소가 focus 를 받는다', async ({ tree }) => {
  await tree.open('keydown');
  await tree.title('docs').click();
  await expect(tree.page.locator('#tree .dt-focus-target')).toBeFocused();
});

test.describe('Space 는 어디를 누른 뒤에도 스크롤하지 않는다', () => {
  const expectNoScroll = async (tree: TreePage) => {
    // 페이지도 스크롤할 수 있게 한다.
    await tree.page.evaluate(() => {
      document.body.style.minHeight = '3000px';
    });
    const position = () => tree.page.evaluate(() => [document.querySelector('#tree')!.scrollTop, window.scrollY]);
    const before = await position();
    await tree.page.keyboard.press('Space');
    await tree.page.waitForTimeout(300); // 스크롤 애니메이션이 있으면 끝나기를 기다린다.
    expect(await position()).toEqual(before);
  };

  test('node 버튼', async ({ tree }) => {
    await tree.open('nodeButton');
    await tree.row('readme').hover();
    await tree.button('readme', '삭제').click();
    await expectNoScroll(tree);
  });

  test('이름 편집을 끝낸 뒤', async ({ tree }) => {
    await tree.open('edit');
    await tree.title('docs-api').dblclick();
    await expect(tree.page.locator('#tree .dt-input')).toBeFocused();
    await tree.page.keyboard.press('Enter');
    await expect(tree.page.locator('#tree .dt-input')).toHaveCount(0);
    await expectNoScroll(tree);
  });

  test('이름 편집을 Enter 로 끝내면 그 node 에서 이어서 이동한다', async ({ tree }) => {
    await tree.open('keydown');
    await tree.title('docs').click();
    await tree.page.keyboard.press('ArrowDown');
    await tree.page.keyboard.press('F2');
    await expect(tree.page.locator('#tree .dt-input')).toBeFocused();
    await tree.page.keyboard.press('Enter');
    await expect(tree.page.locator('#tree .dt-focus-target')).toBeFocused();
    await tree.page.keyboard.press('ArrowDown');
    await expect(tree.row('docs-api')).toHaveClass(/dt-focus/);
  });

  test('node 아래 빈 영역', async ({ tree }) => {
    await tree.open('search');
    const box = (await tree.page.locator('#tree').boundingBox())!;
    await tree.page.mouse.click(box.x + box.width / 2, box.y + box.height - 20);
    await expectNoScroll(tree);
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

test.describe('검색 결과 이동', () => {
  const position = (tree: TreePage) => tree.page.locator('#position');
  const current = (tree: TreePage) => tree.page.locator('#tree .dt-node.dt-highlight-current');
  const currentId = (tree: TreePage) => current(tree).evaluate((el) => el.parentElement!.getAttribute('data-dt-id'));

  test.beforeEach(async ({ tree }) => {
    await tree.open('search');
    // "ts" : Button.ts · Dialog.ts · Tree.ts · dateUtils.ts · stringUtils.ts · index.ts
    await tree.action('search');
  });

  test('다음 · 이전으로 옮기고 현재 결과와 위치를 표시한다', async ({ tree }) => {
    await expect(position(tree)).toHaveText('1 / 6');
    await expect(current(tree)).toHaveCount(1);
    expect(await currentId(tree)).toBe('src-components-button');

    await tree.action('searchNext');
    await expect(position(tree)).toHaveText('2 / 6');
    expect(await currentId(tree)).toBe('src-components-dialog');
    await expect(tree.row('src-components-dialog')).toHaveClass(/dt-focus/);
    // 다른 결과의 강조는 그대로다.
    await expect(tree.page.locator('#tree .dt-highlight')).toHaveCount(6);
    await expect(tree.log).toContainText('searchNext src-components-dialog (2 / 6)');

    // 현재 결과는 배경색으로 구분된다.
    const background = (id: string) => tree.title(id).evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(await background('src-components-dialog')).not.toBe(await background('src-components-tree'));

    await tree.action('searchPrev');
    await expect(position(tree)).toHaveText('1 / 6');
    // 첫 결과에서 이전 → 마지막 결과
    await tree.action('searchPrev');
    await expect(position(tree)).toHaveText('6 / 6');
    expect(await currentId(tree)).toBe('src-index');
    // 마지막 결과에서 다음 → 첫 결과
    await tree.action('searchNext');
    await expect(position(tree)).toHaveText('1 / 6');
    expect(await currentId(tree)).toBe('src-components-button');
  });

  test('결과가 들어 있는 폴더를 닫아도 다시 열고 옮긴다', async ({ tree }) => {
    await tree.expander('src-utils').click();
    await expect(tree.li('src-utils')).not.toHaveClass(/dt-open/);

    for (let i = 0; i < 3; i++) await tree.action('searchNext');

    await expect(position(tree)).toHaveText('4 / 6');
    await expect(tree.li('src-utils')).toHaveClass(/dt-open/);
    await expect(tree.row('src-utils-date')).toBeVisible();
    await expect(tree.row('src-utils-date')).toHaveClass(/dt-highlight-current/);
  });

  test('검색어 칸에서 Enter 는 다음, Shift + Enter 는 이전이다', async ({ tree }) => {
    const input = tree.page.locator('#searchText');

    await input.press('Enter');
    await expect(position(tree)).toHaveText('2 / 6');
    await input.press('Shift+Enter');
    await expect(position(tree)).toHaveText('1 / 6');

    // 검색어를 바꾸면 새로 검색한다.
    await input.fill('문서');
    await input.press('Enter');
    await expect(position(tree)).toHaveText('1 / 2');
    expect(await currentId(tree)).toBe('docs');
  });

  test('결과가 없으면 0 / 0 이고 옮기지 않는다', async ({ tree }) => {
    await tree.page.fill('#searchText', '없는 이름');
    await tree.action('search');
    await expect(position(tree)).toHaveText('0 / 0');

    await tree.action('searchNext');
    await expect(tree.log).toContainText('searchNext 결과 없음');
    await expect(current(tree)).toHaveCount(0);
  });
});
