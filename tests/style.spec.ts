// 테마 · 줄 전체 선택처럼 CSS 로 정해지는 표시
import { expect, test } from './treePage';

const background = (el: Element) => getComputedStyle(el).backgroundColor;

test('data-daracl-theme 으로 dark 테마를 적용한다', async ({ tree }) => {
  await tree.open('theme');
  await tree.action('light');
  const light = await tree.page.locator('#tree').evaluate(background);
  await tree.action('dark');
  const dark = await tree.page.locator('#tree').evaluate(background);

  expect(light).toBe('rgb(255, 255, 255)');
  expect(dark).not.toBe(light);
});

test('hover 색과 선택 색이 다르고, 선택 node 는 hover 해도 선택 색을 유지한다', async ({ tree }) => {
  await tree.open('basic');
  const [selected, hover] = await tree.page.evaluate(() =>
    ['--dui-selected-bg', '--dui-hover-bg'].map((name) => {
      const el = document.body.appendChild(document.createElement('div'));
      el.style.backgroundColor = `var(${name})`;
      return getComputedStyle(el).backgroundColor;
    }));
  expect(selected).not.toBe(hover);

  // click 한 뒤에도 마우스는 docs 위에 있다.
  await tree.title('docs').click();
  await expect(tree.title('docs')).toHaveCSS('background-color', selected);

  await tree.title('readme').hover();
  await expect(tree.title('readme')).toHaveCSS('background-color', hover);
  await expect(tree.title('docs')).toHaveCSS('background-color', selected);
});

test('selectOnWholeRow 는 줄 전체에 선택 색을 넣는다', async ({ tree }) => {
  await tree.open('wholeRow');
  await tree.title('docs').click();
  await expect(tree.row('docs')).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');

  const other = tree.page.locator('#tree2 [data-dt-id="docs"]>.dt-node');
  await other.locator('.dt-node-title').click();
  await expect(other).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
});
