// 표시 · 열기 닫기 · 선택
import { expect, test } from './treePage';

test('openDepth 까지 열린 상태로 그린다', async ({ tree }) => {
  await tree.open('basic');

  await tree.expectChildren('', ['docs', 'src', 'test', 'readme']);
  await expect(tree.title('docs')).toHaveText('문서');
  await expect(tree.row('docs-guide')).toBeVisible();
  await expect(tree.row('src-utils')).toBeVisible();
  await expect(tree.li('src-utils-date')).toHaveCount(0);

  await tree.page.selectOption('#openDepth', '-1');
  await expect(tree.row('src-utils-date')).toBeVisible();
});

test('tree 가 영역보다 길어도 맨 위부터 보인다', async ({ tree }) => {
  await tree.open('keydown');
  await tree.page.waitForTimeout(100); // 스크롤 위치는 다음 frame 에서 맞춘다.

  const size = await tree.page.locator('#tree').evaluate((el) => ({ top: el.scrollTop, isLong: el.scrollHeight > el.clientHeight }));
  expect(size).toEqual({ top: 0, isLong: true });
});

test('화살표를 누르면 접히고 다시 누르면 펼쳐진다', async ({ tree }) => {
  await tree.open('basic');

  await tree.expander('docs').click();
  await expect(tree.row('docs-guide')).toBeHidden();

  await tree.expander('docs').click();
  await expect(tree.row('docs-guide')).toBeVisible();
});

test('자식이 없는 node 에는 화살표가 없다', async ({ tree }) => {
  await tree.open('basic');

  await expect(tree.expander('docs')).toHaveClass(/dt-visible/);
  await expect(tree.expander('readme')).not.toHaveClass(/dt-visible/);
});

test('클릭하면 선택되고 콜백을 호출한다', async ({ tree }) => {
  await tree.open('basic');
  await tree.title('readme').click();

  await expect(tree.selected).toHaveCount(1);
  await expect(tree.row('readme')).toHaveClass(/dt-selected/);
  await expect(tree.log).toContainText('selectNode readme');
  await expect(tree.log).toContainText(' click readme');
});

test('더블 클릭하면 폴더를 접고 dblclick 콜백을 호출한다', async ({ tree }) => {
  await tree.open('basic');
  await tree.title('docs').dblclick();

  await expect(tree.log).toContainText('dblclick docs');
  await expect(tree.row('docs-guide')).toBeHidden();
});

test('multiple 이면 Ctrl + 클릭으로 여러 node 를 선택하고 해제한다', async ({ tree }) => {
  await tree.open('select');

  await tree.title('docs').click();
  await tree.title('readme').click({ modifiers: ['Control'] });
  await expect(tree.selected).toHaveCount(1);

  await tree.page.check('#multiple');
  await tree.title('docs').click();
  await tree.title('readme').click({ modifiers: ['Control'] });
  await tree.title('test').click({ modifiers: ['Control'] });
  await expect(tree.selected).toHaveCount(3);

  await tree.title('docs').click({ modifiers: ['Control'] });
  await expect(tree.selected).toHaveCount(2);
});

test('setSelectNode 는 닫힌 상위 node 를 열고 선택한다', async ({ tree }) => {
  await tree.open('select');
  await tree.action('set');

  await expect(tree.row('src-utils-date')).toBeVisible();
  await expect(tree.row('src-utils-date')).toHaveClass(/dt-selected/);
});

test('전체 열기 · 닫기, 하위 node 열기', async ({ tree }) => {
  await tree.open('openClose');

  await tree.action('allOpen');
  await expect(tree.row('src-components-tree')).toBeVisible();

  await tree.action('allClose');
  await expect(tree.row('docs-guide')).toBeHidden();
  await expect(tree.row('docs')).toBeVisible();

  await tree.action('openDeep');
  await expect(tree.row('src-utils-date')).toBeVisible();
});

test('enableRootNode 이면 root node 를 표시한다', async ({ tree }) => {
  await tree.open('rootNode');

  await expect(tree.title('root')).toHaveText('프로젝트');
  await tree.expectChildren('root', ['docs', 'src', 'test', 'readme']);
});

test.describe('애니메이션', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });

  test('닫는 동안 dt-closing 이 붙고 끝나면 숨긴다', async ({ tree }) => {
    await tree.open('basic');
    // 아주 짧은 상태라 화면을 확인하는 대신 class 변화를 기록한다.
    await tree.li('docs').evaluate((el) => {
      const classes: string[] = ((window as any).classLog = []);
      new MutationObserver(() => classes.push(el.className)).observe(el, { attributeFilter: ['class'] });
    });
    await tree.expander('docs').click();

    await expect(tree.row('docs-guide')).toBeHidden();
    await expect(tree.li('docs')).not.toHaveClass(/dt-closing/);
    expect((await tree.page.evaluate(() => (window as any).classLog)).join()).toContain('dt-closing');
  });

  test('닫히는 중에 다시 열면 열린 상태로 남는다', async ({ tree }) => {
    await tree.open('openClose');
    await tree.action('allOpen');
    await tree.action('toggle');

    await tree.page.waitForTimeout(600);
    await expect(tree.li('src')).toHaveClass(/dt-open/);
    await expect(tree.li('src')).not.toHaveClass(/dt-closing/);
    await expect(tree.row('src-index')).toBeVisible();
  });
});
