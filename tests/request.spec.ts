// 서버 연동 (request 플러그인의 url 방식)
import { expect, test } from './treePage';

test.beforeEach(({ tree }) => tree.open('request'));

test('여러 폴더를 함께 열어도 로딩 표시가 모두 사라진다', async ({ tree }) => {
  const loader = tree.page.locator('.dt-loader');

  await tree.expander('docs').click();
  await tree.expander('test').click();
  await expect(loader.first()).toBeVisible();

  await tree.expectChildren('docs', ['docs-guide', 'docs-api', 'docs-changelog']);
  await tree.expectChildren('test', ['test-unit', 'test-e2e']);
  await expect(loader).toHaveCount(0);
});

test('실패하면 닫히고 다시 열면 불러온다', async ({ tree }) => {
  await tree.page.check('#fail');
  await tree.expander('docs').click();
  await expect(tree.log).toContainText('error search docs');
  await expect(tree.li('docs')).not.toHaveClass(/dt-open/);

  await tree.page.uncheck('#fail');
  await tree.expander('docs').click();
  await expect(tree.row('docs-guide')).toBeVisible();
});

test('생성하면 서버 id 로 바뀌고, 이름을 바꿀 때만 수정 요청을 보낸다', async ({ tree }) => {
  await tree.title('readme').click();
  await tree.action('create');
  await tree.expectChildren('readme', ['srv-1']);
  await expect(tree.row('srv-1')).toHaveClass(/dt-selected/);

  const input = tree.page.locator('#tree .dt-input');
  await tree.title('srv-1').dblclick();
  await expect(input).toBeFocused();
  await input.press('Enter');
  await expect(input).toHaveCount(0);
  await expect(tree.log).not.toContainText('modify');

  await tree.title('srv-1').dblclick();
  await expect(input).toBeFocused();
  await input.fill('이름');
  await input.press('Enter');
  await expect(tree.log).toContainText('POST modify {"id":"srv-1"');
  await expect(tree.title('srv-1')).toHaveText('이름');
});
