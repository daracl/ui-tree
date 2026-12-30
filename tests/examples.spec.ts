// 모든 예제 페이지가 오류 없이 열리는지 확인한다. (예제를 추가하면 자동으로 포함된다)
import { readdirSync } from 'node:fs';
import { expect, test } from './treePage';

// index 는 예제 탐색기, test 는 tree 를 쓰지 않는 시제품이다.
const EXCLUDE = ['index', 'test'];
const names = readdirSync('uitest')
  .filter((file) => file.endsWith('.html'))
  .map((file) => file.replace('.html', ''))
  .filter((name) => !EXCLUDE.includes(name));

for (const name of names) {
  test(`예제 ${name}`, ({ tree }) => tree.open(name));
}

test('예제 탐색기에서 예제를 고르면 미리보기가 바뀐다', async ({ page }) => {
  await page.goto('index.html');
  await page.locator('#fileList a', { hasText: '키보드 조작' }).click();

  await expect(page.frameLocator('#exampleFrame').locator('h1')).toHaveText('키보드 조작');
});
