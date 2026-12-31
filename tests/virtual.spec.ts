// virtual 옵션 : 50만 개 node 를 보이는 줄만 그려 조작한다.
import type { Locator } from '@playwright/test';
import type { TreePage } from './treePage';
import { expect, test } from './treePage';

const COUNT = 500000;
// 펼쳤을 때 맨 아래에 오는 node (마지막 자식을 따라 내려간 끝)
const LAST_ROW = '111110';

const rowCount = (tree: TreePage) => tree.page.locator('#tree .dt-root>li[data-dt-id]').count();
const rowIds = (tree: TreePage) =>
  tree.page.locator('#tree .dt-root>li[data-dt-id]').evaluateAll((els) => els.map((el) => el.getAttribute('data-dt-id')));
const scrollTop = (tree: TreePage) => tree.page.locator('#tree').evaluate((el) => el.scrollTop);
// 스크롤한 뒤 줄을 다시 그릴 때까지 기다린다.
const scrollTo = async (tree: TreePage, top: number) => {
  await tree.page.locator('#tree').evaluate((el, value) => {
    el.scrollTop = value;
  }, top);
  await tree.page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
};

// 줄 전체가 tree 영역 안에 보이는지 확인한다. (toBeInViewport 는 소수 좌표를 반올림해 경계의 줄을 잘린 것으로 본다)
const expectInView = async (row: Locator) => {
  await expect
    .poll(() =>
      row.evaluate((el) => {
        const container = el.closest('.daracl-tree')!;
        const top = container.getBoundingClientRect().top + container.clientTop;
        const rect = el.getBoundingClientRect();
        return rect.top >= top - 0.01 && rect.bottom <= top + container.clientHeight + 0.01;
      }))
    .toBe(true);
};

test.beforeEach(async ({ tree }) => {
  await tree.open('virtual');
});

test('50만 개를 만들어도 보이는 줄만 그린다', async ({ tree }) => {
  await expect(tree.log).toContainText('생성 500,000개');
  expect(await rowCount(tree)).toBeLessThan(60);
  expect(await tree.page.locator('#tree .dt-children').count()).toBe(0);
  expect(await tree.page.evaluate(() => (window as any).Daracl.tree.instance('#tree').config.dataManager.getViewItemCount())).toBe(COUNT);
});

test('스크롤하면 그 위치의 줄을 그리고 마지막 node 까지 보인다', async ({ tree }) => {
  const maxTop = await tree.page.locator('#tree').evaluate((el) => el.scrollHeight - el.clientHeight);

  await scrollTo(tree, maxTop / 2);
  const middle = (await rowIds(tree)).map(Number);
  expect(middle[0]).toBeGreaterThan(1000);
  // 줄은 위에서 아래 순서로 이어진다.
  await expect(tree.row(String(middle[8]))).toBeInViewport();

  await scrollTo(tree, maxTop);
  await expect(tree.row(LAST_ROW)).toBeVisible();
  await expectInView(tree.row(LAST_ROW));

  await scrollTo(tree, 0);
  await expectInView(tree.row('0'));
  expect(await rowCount(tree)).toBeLessThan(60);
});

test('줄이 겹치거나 비지 않고 28px 간격으로 놓인다', async ({ tree }) => {
  const maxTop = await tree.page.locator('#tree').evaluate((el) => el.scrollHeight - el.clientHeight);

  for (const top of [0, 37, maxTop * 0.3, maxTop - 11, maxTop]) {
    await scrollTo(tree, top);
    const boxes = await tree.page.locator('#tree .dt-root>li[data-dt-id]').evaluateAll((els) =>
      els.map((el) => el.getBoundingClientRect().top));
    const view = await tree.page.locator('#tree').evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return { top: rect.top + el.clientTop, bottom: rect.top + el.clientTop + el.clientHeight };
    });

    for (let i = 1; i < boxes.length; i++) {
      expect(Math.abs(boxes[i] - boxes[i - 1] - 28)).toBeLessThan(0.01);
    }
    // 보이는 영역이 줄로 채워져 있다.
    expect(boxes[0]).toBeLessThanOrEqual(view.top + 0.5);
    expect(boxes[boxes.length - 1] + 28).toBeGreaterThanOrEqual(view.bottom - 0.5);
  }
});

test('선택 · 키보드 이동 · Space', async ({ tree }) => {
  const { keyboard } = tree.page;

  await tree.title('1').click();
  await expect(tree.row('1')).toHaveClass(/dt-selected/);

  await keyboard.press('ArrowDown');
  await expect(tree.row('11')).toHaveClass(/dt-focus/);
  await keyboard.press('Space');
  await expect(tree.row('11')).toHaveClass(/dt-selected/);
  expect(await scrollTop(tree)).toBe(0);
  expect(await tree.page.evaluate(() => window.scrollY)).toBe(0);

  await keyboard.press('End');
  await expect(tree.row(LAST_ROW)).toHaveClass(/dt-focus/);
  await expectInView(tree.row(LAST_ROW));

  await keyboard.press('ArrowUp');
  await expect(tree.row('111109')).toHaveClass(/dt-focus/);
  await keyboard.press('PageUp');
  await expectInView(tree.page.locator('#tree .dt-node.dt-focus'));

  await keyboard.press('Home');
  await expect(tree.row('0')).toHaveClass(/dt-focus/);
  expect(await scrollTop(tree)).toBe(0);
  // 스크롤해서 돌아와도 선택이 남아 있다.
  await expect(tree.row('11')).toHaveClass(/dt-selected/);
});

test('마지막 node 를 선택하면 그 줄로 이동한다', async ({ tree }) => {
  await tree.action('last');

  await expect(tree.row('499999')).toHaveClass(/dt-selected/);
  await expectInView(tree.row('499999'));
  expect(await rowCount(tree)).toBeLessThan(60);
});

test('닫고 열기', async ({ tree }) => {
  await tree.expander('1').click();
  await expect(tree.row('11')).toHaveCount(0);
  await expect(tree.row('2')).toBeVisible();
  await expect(tree.li('1')).not.toHaveClass(/dt-open/);

  await tree.expander('1').click();
  await expect(tree.row('11')).toBeVisible();

  await tree.action('allClose');
  expect(await rowIds(tree)).toEqual(['0']);
  await tree.action('allOpen');
  expect(await rowCount(tree)).toBeGreaterThan(10);
});

test('체크박스는 화면에 없는 하위 node 까지 바꾼다', async ({ tree }) => {
  await tree.row('1').locator('.dt-checkbox').click();

  await expect(tree.row('1').locator('.dt-checkbox')).toHaveClass(/dt-checked/);
  await expect(tree.row('11').locator('.dt-checkbox')).toHaveClass(/dt-checked/);
  await expect(tree.row('0').locator('.dt-checkbox')).toHaveClass(/dt-indeterminate/);

  await tree.action('state');
  // node 1 과 하위 node 111,110개, 일부만 체크된 상위 node(0)
  await expect(tree.log).toContainText('체크 111,112');
});

test('drag & drop 으로 옮긴다', async ({ tree }) => {
  await tree.expander('1').click();
  await tree.expander('2').click();

  await tree.drag('3', '1', 'prev');
  expect((await rowIds(tree)).slice(0, 4)).toEqual(['0', '3', '31', '311']);

  await scrollTo(tree, 0);
  await tree.drag('31', '0', 'child');
  const parentId = await tree.page.evaluate(() => (window as any).Daracl.tree.instance('#tree').getNodeInfo(31).pid);
  expect(parentId).toBe(0);
});

test('drag 중에 아래 끝에 대고 있으면 자동으로 스크롤되고, 새로 그려진 줄에 놓을 수 있다', async ({ tree }) => {
  const { page } = tree;
  const box = (await page.locator('#tree').boundingBox())!;
  // 하위 node 가 없는 node 를 옮긴다. (상위 node 는 자신의 하위로 놓을 수 없다)
  const dragId = (await rowIds(tree)).find((id) => id!.length === 6)!;
  const place = () =>
    page.evaluate((id) => {
      const instance = (window as any).Daracl.tree.instance('#tree');
      const node = instance.getNodeInfo(Number(id));
      return `${node.pid}:${instance.getNodeInfo(node.pid).childNodes.indexOf(node)}`;
    }, dragId);
  const before = await place();

  await tree.startDrag(tree.title(dragId));
  await page.mouse.move(box.x + 120, box.y + box.height - 4, { steps: 5 });
  // 처음에 그려져 있던 줄이 모두 지나갈 만큼 스크롤될 때까지 기다린다.
  await expect.poll(() => scrollTop(tree), { timeout: 15000 }).toBeGreaterThan(700);

  // 끝에서 벗어나 멈춘 뒤, 마우스 아래에 새로 그려진 줄에 놓는다.
  await page.mouse.move(box.x + 120, box.y + box.height / 2, { steps: 5 });
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.mouse.move(box.x + 121, box.y + box.height / 2);
  const stopped = await scrollTop(tree);
  await expect(page.locator('.dt-drag-helper')).toHaveClass(/dt-drop-allowed|dt-drop-child/);
  await page.waitForTimeout(200);
  expect(await scrollTop(tree)).toBe(stopped);
  await page.mouse.up();

  // 다른 위치로 옮겨졌다.
  expect(await place()).not.toBe(before);
});

test('이름 편집 · 삭제 버튼 · Delete', async ({ tree }) => {
  const { keyboard } = tree.page;

  await tree.title('11').click();
  await keyboard.press('F2');
  await expect(tree.page.locator('#tree .dt-input')).toBeFocused();
  await keyboard.type('!');
  await keyboard.press('Enter');
  await expect(tree.title('11')).toHaveText('node 11!');

  // 편집을 끝낸 뒤에도 키보드로 이어서 조작한다.
  await keyboard.press('ArrowDown');
  await expect(tree.row('111')).toHaveClass(/dt-focus/);

  await tree.row('111').hover();
  await tree.button('111', '삭제').click();
  await expect(tree.row('111')).toHaveCount(0);
  await expect(tree.row('112')).toBeVisible();

  await tree.title('112').click();
  await keyboard.press('Delete');
  await expect(tree.row('112')).toHaveCount(0);
});

test('검색하면 찾은 node 로 이동하고 강조한다', async ({ tree }) => {
  await tree.action('allClose');
  await tree.action('search');

  await expect(tree.log).toContainText('검색 결과 15 건');
  // 처음 찾은 node 로 이동해 focus 를 주고, 찾은 node 는 강조한다.
  const focusRow = tree.page.locator('#tree .dt-node.dt-focus');
  await expect(focusRow).toHaveClass(/dt-highlight/);
  await expect(focusRow).toContainText('49999');
  await expectInView(focusRow);

  await tree.page.evaluate(() => (window as any).Daracl.tree.instance('#tree').getNodeInfo(499995).focus());
  await expect(tree.row('499995')).toHaveClass(/dt-highlight/);
  await expectInView(tree.row('499995'));
});

test('스크롤한 직후(줄을 다시 그리기 전)에도 줄 영역이 화면에 남아 빈 영역이 보이지 않는다', async ({ tree }) => {
  // 스크롤 위치를 바꾼 바로 그 시점(다시 그리기 전)의 화면 위치를 잰다.
  const state = await tree.page.locator('#tree').evaluate((el) => {
    el.scrollTop = 200000;
    const top = el.getBoundingClientRect().top + el.clientTop;
    const root = el.querySelector('.dt-root')!.getBoundingClientRect();
    const rows = Array.from(el.querySelectorAll('.dt-root>li')).map((row) => row.getBoundingClientRect());
    return {
      rootTop: root.top - top,
      rootBottom: root.bottom - top,
      viewHeight: el.clientHeight,
      // 보이는 영역을 위에서 아래까지 줄이 덮고 있는지
      covered: rows.some((rect) => rect.top <= top + 1) && rows.some((rect) => rect.bottom >= top + el.clientHeight - 1),
    };
  });

  expect(Math.abs(state.rootTop)).toBeLessThanOrEqual(1);
  expect(Math.abs(state.rootBottom - state.viewHeight)).toBeLessThanOrEqual(1);
  expect(state.covered).toBe(true);
});

test.describe('애니메이션', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });

  test('접을 때는 사라지는 줄의 사본을 줄였다가 지우고, 펼칠 때는 새 줄의 높이를 늘린다', async ({ tree }) => {
    const { page } = tree;

    // 접기 : 줄은 바로 바뀌고, 사본이 잠깐 있다가 없어진다.
    await page.evaluate(() => {
      const root = document.querySelector('#tree .dt-root')!;
      const log = ((window as any).closingLog = [] as number[]);
      new MutationObserver(() => log.push(root.querySelectorAll('.dt-closing-row').length)).observe(root, { childList: true });
    });
    await tree.expander('1').click();
    expect((await rowIds(tree)).slice(0, 3)).toEqual(['0', '1', '2']);
    await expect(page.locator('#tree .dt-closing-row')).toHaveCount(0);
    expect(Math.max(...(await page.evaluate(() => (window as any).closingLog as number[])))).toBeGreaterThan(0);

    // 펼치기 : 새로 나온 줄의 높이가 0 근처에서 시작해 원래 높이가 된다.
    const heights = await page.evaluate(
      () =>
        new Promise<number[]>((resolve) => {
          const result: number[] = [];
          const started = performance.now();
          const sample = () => {
            const row = document.querySelector('#tree .dt-root>li[data-dt-id="11"]');
            if (row) result.push(row.getBoundingClientRect().height);
            if (performance.now() - started < 700) requestAnimationFrame(sample);
            else resolve(result);
          };
          (document.querySelector('#tree [data-dt-id="1"] .dt-expander') as HTMLElement).click();
          requestAnimationFrame(sample);
        }),
    );
    const fullHeight = heights[heights.length - 1];
    expect(fullHeight).toBeGreaterThan(20);
    expect(Math.min(...heights)).toBeLessThan(fullHeight / 2);
    // 높이는 줄어들지 않고 늘어나기만 한다.
    expect(heights.every((height, i) => i === 0 || height >= heights[i - 1] - 0.01)).toBe(true);

    expect((await rowIds(tree)).slice(0, 3)).toEqual(['0', '1', '11']);
  });

  test('펼치는 도중에 접으면 그때의 높이에서 이어서 접는다 (튀지 않는다)', async ({ tree }) => {
    const { page } = tree;
    await tree.expander('1').click();
    await expect(page.locator('#tree .dt-closing-row')).toHaveCount(0);

    // node 1 을 펼치다가 도중에 접고, 하위 줄(펼치는 중에는 node 11, 접는 중에는 그 사본)의 높이를 frame 마다 기록한다.
    const result = await page.evaluate(
      () =>
        new Promise<{ atClose: number; full: number; after: number[] }>((resolve) => {
          // 줄을 다시 그리면 element 가 바뀌므로 누를 때마다 찾는다.
          const expander = () => document.querySelector('#tree [data-dt-id="1"] .dt-expander') as HTMLElement;
          const full = document.querySelector('#tree .dt-root>li[data-dt-id="1"]')!.getBoundingClientRect().height;
          const height = (selector: string) => document.querySelector(`#tree .dt-root>li${selector}`)?.getBoundingClientRect().height ?? 0;
          const after: number[] = [];
          let atClose = 0;
          let isClosed = false;

          expander().click();
          const started = performance.now();
          const sample = () => {
            const elapsed = performance.now() - started;
            if (isClosed) {
              after.push(height('.dt-closing-row'));
            } else if (elapsed >= 100) {
              isClosed = true;
              atClose = height('[data-dt-id="11"]');
              expander().click();
              after.push(height('.dt-closing-row'));
            }
            if (elapsed < 900) requestAnimationFrame(sample);
            else resolve({ atClose, full, after });
          };
          requestAnimationFrame(sample);
        }),
    );

    // 펼쳐지는 도중에 접었다.
    expect(result.atClose).toBeGreaterThan(0);
    expect(result.atClose).toBeLessThan(result.full - 1);
    // 사본은 그때의 높이에서 시작해(원래 높이로 튀지 않는다) 줄어들기만 하다가 없어진다.
    expect(Math.abs(result.after[0] - result.atClose)).toBeLessThanOrEqual(1);
    expect(result.after.every((value, index) => index === 0 || value <= result.after[index - 1] + 0.01)).toBe(true);
    expect(result.after[result.after.length - 1]).toBe(0);
    expect((await rowIds(tree)).slice(0, 3)).toEqual(['0', '1', '2']);
    await expect(page.locator('#tree .dt-closing-row')).toHaveCount(0);
  });
});

// node 의 위치(tree 영역 위쪽 기준, px). 줄이 그려져 있지 않으면 null
const nodeTop = (tree: TreePage, id: string) =>
  tree.page.evaluate((nodeId) => {
    const container = document.querySelector('#tree')!;
    const node = container.querySelector(`.dt-root>li[data-dt-id="${nodeId}"]>.dt-node`);
    return node ? Math.round(node.getBoundingClientRect().top - container.getBoundingClientRect().top) : null;
  }, id);

// node 를 선택해 화면에 그린 뒤, 사용자가 스크롤한 것처럼 조금 위로 옮긴다.
const showNode = async (tree: TreePage, id: number) => {
  await tree.page.evaluate((nodeId) => (window as any).Daracl.tree.instance('#tree').setSelectNode(nodeId), id);
  await scrollTo(tree, (await scrollTop(tree)) - 100);
};

// expander 를 누른다. (locator.click 은 누르기 전에 요소를 화면에 맞추려고 스크롤할 수 있어, 위치를 확인하는 테스트에서는 쓰지 않는다)
const pressExpander = (tree: TreePage, id: string) =>
  tree.page.evaluate((nodeId) => {
    (document.querySelector(`#tree .dt-root>li[data-dt-id="${nodeId}"] .dt-expander`) as HTMLElement).click();
  }, id);

// expander 를 누르고 frame 마다 node 위치를 기록한다.
const clickAndSample = (tree: TreePage, id: string, duration: number) =>
  tree.page.evaluate(
    ([nodeId, time]) =>
      new Promise<{ time: number; top: number | null }[]>((resolve) => {
        const container = document.querySelector('#tree')!;
        const node = () => container.querySelector(`.dt-root>li[data-dt-id="${nodeId}"]>.dt-node`);
        const samples: { time: number; top: number | null }[] = [];
        const started = performance.now();
        const sample = () => {
          const element = node();
          samples.push({
            time: performance.now() - started,
            top: element ? Math.round(element.getBoundingClientRect().top - container.getBoundingClientRect().top) : null,
          });
          if (performance.now() - started < (time as number)) requestAnimationFrame(sample);
          else resolve(samples);
        };
        (node()!.querySelector('.dt-expander') as HTMLElement).click();
        sample();
      }),
    [id, duration] as const,
  );

test('큰 tree 에서 스크롤한 뒤 접고 펼쳐도 node 가 제자리에 있다 (줄 수가 바뀌어도 보던 위치를 유지한다)', async ({ tree }) => {
  // 하위 node 가 많은 node : 접으면 줄 수가 크게 줄어 스크롤 위치의 환산 비율이 바뀐다.
  for (const id of [12, 3]) {
    await showNode(tree, id);
    const before = await nodeTop(tree, String(id));
    expect(before).toBeGreaterThan(50);

    await pressExpander(tree, String(id));
    await expect(tree.li(String(id))).not.toHaveClass(/dt-open/);
    expect(await nodeTop(tree, String(id))).toBe(before);

    // 펼쳐도 그 자리에 있다. (하위 node 가 한 화면보다 많아도 옮기지 않는다)
    await pressExpander(tree, String(id));
    await expect(tree.li(String(id))).toHaveClass(/dt-open/);
    await tree.page.waitForTimeout(300);
    expect(await nodeTop(tree, String(id))).toBe(before);
  }
});

test.describe('접고 펼칠 때의 스크롤', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });

  test('화면에 보이는 node 는 접을 때도 펼칠 때도 제자리에 있다', async ({ tree }) => {
    await showNode(tree, 12);
    const before = (await nodeTop(tree, '12'))!;

    // 접을 때는 움직이지 않는다.
    const closing = await clickAndSample(tree, '12', 700);
    expect(closing.every((sample) => sample.top === before)).toBe(true);

    // 펼치는 동안에도, 끝난 뒤에도 움직이지 않는다.
    const opening = await clickAndSample(tree, '12', 1200);
    expect(opening.every((sample) => sample.top === before)).toBe(true);
    await expect(tree.li('12')).toHaveClass(/dt-open/);
  });

  test('맨 아래 줄 근처의 node 를 펼쳐도 제자리에 있다 (자식은 화면 아래에 펼쳐진다)', async ({ tree }) => {
    await showNode(tree, 12);
    // node 12 를 화면 아래쪽 끝 가까이에 둔다.
    const viewHeight = await tree.page.locator('#tree').evaluate((el) => el.clientHeight);
    await scrollTo(tree, (await scrollTop(tree)) - Math.round((viewHeight - 200) / 1.5));
    await pressExpander(tree, '12');
    await expect(tree.page.locator('#tree .dt-closing-row')).toHaveCount(0);
    const before = (await nodeTop(tree, '12'))!;
    expect(before).toBeGreaterThan(viewHeight / 2);

    const opening = await clickAndSample(tree, '12', 1000);
    expect(opening.every((sample) => sample.top === before)).toBe(true);
  });

  test('맨 아래까지 스크롤한 상태에서 접으면 접히는 만큼 서서히 내려온다', async ({ tree }) => {
    const { page } = tree;
    await page.selectOption('#count', '10000');
    // 맨 아래 줄 : node 110 과 그 자식 10개
    await scrollTo(tree, 10000000);
    const before = (await nodeTop(tree, '110'))!;
    expect(before).not.toBeNull();

    const closing = await clickAndSample(tree, '110', 800);
    const tops = closing.map((sample) => sample.top!);

    // 누른 직후에는 제자리에 있고, 내려가기만 하다가 자식 10줄 높이만큼 내려온다.
    expect(Math.abs(tops[0] - before)).toBeLessThanOrEqual(2);
    expect(tops.every((top, index) => index === 0 || top >= tops[index - 1])).toBe(true);
    expect(new Set(tops).size).toBeGreaterThan(5);
    expect(tops[tops.length - 1] - before).toBeGreaterThan(200);
    await expect(page.locator('#tree .dt-closing-row')).toHaveCount(0);
  });
});

test('검색 결과를 다음 · 이전으로 옮기면 화면 밖의 결과도 그려서 보여 준다', async ({ tree }) => {
  const { page } = tree;
  const move = (name: 'searchNext' | 'searchPrev') =>
    page.evaluate((method) => {
      const result = (window as any).Daracl.tree.instance('#tree')[method]();
      return result ? { id: String(result.item.id), index: result.index, total: result.total } : null;
    }, name);
  const current = page.locator('#tree .dt-node.dt-highlight-current');

  // "49999" 가 들어 있는 node 를 찾는다. 결과는 화면 순서(위에서 아래)다.
  const ids = await page.evaluate(() =>
    (window as any).Daracl.tree.instance('#tree').search('49999').map((node: any) => String(node.id)));
  expect(ids.length).toBeGreaterThan(5);
  await expect(current).toHaveCount(1);
  await expect(tree.row(ids[0])).toHaveClass(/dt-highlight-current/);

  const next = (await move('searchNext'))!;
  expect(next).toEqual({ id: ids[1], index: 1, total: ids.length });
  await expectInView(tree.row(ids[1]));
  await expect(tree.row(ids[1])).toHaveClass(/dt-highlight-current/);
  await expect(tree.row(ids[1])).toHaveClass(/dt-focus/);
  await expect(current).toHaveCount(1);

  // 첫 결과에서 이전으로 → 마지막 결과 (멀리 떨어진 줄)
  await move('searchPrev');
  const last = (await move('searchPrev'))!;
  expect(last).toEqual({ id: ids[ids.length - 1], index: ids.length - 1, total: ids.length });
  await expectInView(tree.row(last.id));
  await expect(tree.row(last.id)).toHaveClass(/dt-highlight-current/);
  expect(await rowCount(tree)).toBeLessThan(60);

  // 다음 → 첫 결과로 돌아온다.
  const first = (await move('searchNext'))!;
  expect(first).toMatchObject({ id: ids[0], index: 0 });
  await expectInView(tree.row(ids[0]));
});

test('예제의 다음 · 이전 버튼으로 검색 결과를 옮기고 위치를 표시한다', async ({ tree }) => {
  const position = tree.page.locator('#position');
  const current = tree.page.locator('#tree .dt-node.dt-highlight-current');
  await expect(position).toHaveText('-');

  // 검색하기 전에는 옮길 결과가 없다.
  await tree.action('searchNext');
  await expect(tree.log).toContainText('searchNext 결과 없음');
  await expect(position).toHaveText('0 / 0');

  await tree.action('search');
  await expect(position).toHaveText('1 / 15');
  await expect(current).toHaveCount(1);

  await tree.action('searchNext');
  await expect(position).toHaveText('2 / 15');
  await expect(current).toHaveCount(1);
  await expectInView(current);
  await expect(current).toHaveClass(/dt-focus/);

  // 첫 결과에서 이전 → 마지막 결과
  await tree.action('searchPrev');
  await tree.action('searchPrev');
  await expect(position).toHaveText('15 / 15');
  await expectInView(current);
  await expect(tree.log).toContainText('(15 / 15)');

  // node 수를 바꿔 새로 만들면 표시를 지운다.
  await tree.page.selectOption('#count', '10000');
  await expect(position).toHaveText('-');
});
