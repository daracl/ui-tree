// 아이콘 : 기본 아이콘(폴더 · 파일)과 사용자 정의 아이콘 (getIcon 옵션 · item 의 icon)
import type { Locator } from '@playwright/test';
import { expect, test } from './treePage';

const backgroundImage = (icon: Locator) => icon.evaluate((el) => getComputedStyle(el).backgroundImage);

test.beforeEach(({ tree }) => tree.open('icon'));

// 기본 화면(#tree)과 가상 화면(#tree2)에서 같은 결과가 나와야 한다.
for (const [name, selector] of [['기본 화면', '#tree'], ['가상 화면', '#tree2']] as const) {
  test.describe(name, () => {
    test('getIcon → item 의 icon → 기본 아이콘 순서로 아이콘을 그린다', async ({ tree }) => {
      const icon = (id: string) => tree.page.locator(`${selector} [data-dt-id="${id}"]>.dt-node .dt-node-title>.dt-icon`);

      // 기본 아이콘
      await expect(icon('src')).toHaveClass('dt-icon dt-folder');
      await expect(icon('docs-guide')).toHaveClass('dt-icon dt-file');

      // item 의 icon : class 가 붙고 기본 아이콘 class 는 없다.
      await expect(icon('docs')).toHaveClass('dt-icon icon-book');
      await expect(icon('docs-changelog')).toHaveClass('dt-icon icon-md');
      await expect(icon('readme')).toHaveClass('dt-icon icon-star');

      // getIcon 옵션
      await expect(icon('src-components-button')).toHaveClass('dt-icon icon-ts');
      await expect(icon('test-unit')).toHaveClass('dt-icon icon-check');
      // item 의 icon(별)보다 getIcon 이 먼저다.
      await expect(icon('src-index')).toHaveClass('dt-icon icon-ts');

      // 그림이 서로 다르다.
      const images = await Promise.all(['src', 'docs-guide', 'docs', 'docs-changelog', 'src-index', 'test-unit', 'readme'].map((id) => backgroundImage(icon(id))));
      expect(images.every((image) => image.startsWith('url('))).toBe(true);
      expect(new Set(images).size).toBe(images.length);
    });

    test('폴더의 사용자 정의 아이콘은 열고 닫을 때 그림이 바뀐다', async ({ tree }) => {
      const li = tree.page.locator(`${selector} [data-dt-id="docs"]`);
      const icon = li.locator('>.dt-node .dt-node-title>.dt-icon');
      const opened = await backgroundImage(icon);

      await li.locator('>.dt-node .dt-expander').click();
      await expect(li).not.toHaveClass(/dt-open/);
      await expect(icon).toHaveClass('dt-icon icon-book');
      const closed = await backgroundImage(icon);
      expect(closed).not.toBe(opened);

      // 앞의 click 과 300ms 안에 이어지면 더블 클릭으로 처리된다.
      await tree.page.waitForTimeout(350);
      await li.locator('>.dt-node .dt-expander').click();
      await expect(li).toHaveClass(/dt-open/);
      expect(await backgroundImage(icon)).toBe(opened);
    });
  });
}

test('node 를 누르면 icon 값을 로그에 남긴다', async ({ tree }) => {
  await tree.title('src-index').click();
  await expect(tree.log).toContainText('기본 화면 src-index getIcon: icon-ts icon: icon-star');

  await tree.page.locator('#tree2 [data-dt-id="src"] .dt-node-title').click();
  await expect(tree.log).toContainText('가상 화면 src getIcon: (없음) icon: (없음)');
});
