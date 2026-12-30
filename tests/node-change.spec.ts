// node 추가 · 삭제 · 이동(부모 변경) · 지연 로딩
import { expect, test } from './treePage';

test('선택 node 아래와 최상위에 추가한다', async ({ tree }) => {
  await tree.open('addRemove');
  await tree.title('test').click();
  await tree.action('addChild');
  await tree.expectChildren('test', ['test-unit', 'test-e2e', 'add-1']);

  await tree.action('addRoot');
  await tree.expectChildren('', ['docs', 'src', 'test', 'readme', 'add-2']);
});

test('파일 아래에 추가하면 폴더로 바뀌어 열리고, 삭제하면 파일로 돌아온다', async ({ tree }) => {
  await tree.open('addRemove');
  const icon = tree.row('readme').locator('i.dt-icon');

  await tree.title('readme').click();
  await tree.action('addChild');
  await expect(tree.row('add-1')).toBeVisible();
  await expect(icon).toHaveClass(/dt-folder/);
  await expect(tree.row('readme')).toHaveClass(/dt-selected/);

  await tree.title('add-1').click();
  await tree.action('remove');
  await expect(tree.li('add-1')).toHaveCount(0);
  await expect(icon).toHaveClass(/dt-file/);
  await expect(tree.expander('readme')).not.toHaveClass(/dt-visible/);
});

test('폴더를 삭제하면 하위 node 도 함께 없어진다', async ({ tree }) => {
  await tree.open('addRemove');
  await tree.title('src').click();
  await tree.action('remove');

  await tree.expectChildren('', ['docs', 'test', 'readme']);
  await expect(tree.page.locator('#state')).not.toContainText('src');
});

test('기존 id 로 추가하면 이름과 부모가 바뀐다', async ({ tree }) => {
  await tree.open('addRemove');
  await tree.title('readme').click();
  await tree.action('update');
  await expect(tree.title('readme')).toHaveText('README.md *');

  await tree.action('reparent');
  await tree.expectChildren('docs', ['docs-guide', 'docs-changelog']);
  await tree.expectChildren('test', ['test-unit', 'test-e2e', 'docs-api']);
});

test('자식이 부모보다 먼저 온 데이터도 모두 부모 아래에 그린다', async ({ tree }) => {
  await tree.open('unorderedData');

  await expect(tree.li('src-utils').locator('>.dt-children>li')).toHaveCount(2);
  await expect(tree.li('docs').locator('>.dt-children>li')).toHaveCount(3);
});

test('지연 로딩은 처음 열 때만 자식을 요청한다', async ({ tree }) => {
  await tree.open('lazyLoad');

  await tree.expander('n-d1').click();
  await expect(tree.row('n-d1-f1')).toBeVisible();
  await expect(tree.log).toContainText('요청 2 n-d1');

  await tree.expander('n-d1').click();
  await expect(tree.row('n-d1-f1')).toBeHidden();
  await tree.expander('n-d1').click();
  await expect(tree.row('n-d1-f1')).toBeVisible();
  await expect(tree.log).not.toContainText('요청 3');
});
