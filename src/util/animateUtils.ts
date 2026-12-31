// 열기 · 닫기 애니메이션 (Web Animations API)
// element.animate 가 없거나 OS 에서 '동작 줄이기'를 켠 경우에는 애니메이션 없이 바로 끝낸다.

// 펼치는 높이가 클수록 오래 걸리게 한다. (낮은 영역은 빠르게, 높은 영역은 급하게 지나가지 않게)
const SLIDE_MIN_DURATION = 200;
const SLIDE_MAX_DURATION = 360;
// 높이 1px 마다 늘어나는 시간(ms)
const SLIDE_DURATION_PER_PX = 0.5;
// 도중에 방향을 바꿨을 때의 최소 시간
const SLIDE_SHORT_DURATION = 80;
// 천천히 시작해 천천히 멈춘다. (expander 화살표의 transition 과 같은 곡선이다)
const SLIDE_EASING = 'cubic-bezier(0.4, 0, 0.2, 1)';

// 진행 중인 애니메이션. 같은 element 를 다시 열거나 닫으면 취소하고 현재 높이에서 이어 간다.
const RUNNING = new WeakMap<Element, Animation>();

function isAnimatable(el: HTMLElement): boolean {
  if (typeof el.animate !== 'function') return false;

  return !(typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

/**
 * 전체 높이를 움직일 때 걸리는 시간(ms)
 */
function slideDuration(height: number): number {
  return Math.min(SLIDE_MAX_DURATION, SLIDE_MIN_DURATION + height * SLIDE_DURATION_PER_PX);
}

/**
 * 나란히 있는 줄(가상 화면의 줄)을 함께 펼치거나 접는다. 줄마다 높이를 0 에서 원래 높이까지(또는 반대로) 바꾼다.
 * 줄의 높이는 모두 같다고 본다.
 *
 * @param rows {HTMLElement[]} 대상 줄. 화면에 붙어 있어야 한다.
 * @param isOpen {boolean} true : 펼치기, false : 접기 (접은 뒤에는 높이 0 으로 남으므로 done 에서 지운다)
 * @param done {Function} 끝난 뒤 호출 (애니메이션을 하지 않으면 바로 호출). 취소하면 호출하지 않는다.
 * @param startRatio {number} 시작할 때의 펼쳐진 정도(0 ~ 1). 진행 중이던 애니메이션에서 이어 갈 때 지정한다. 기본값은 펼치기 0, 접기 1
 * @param shift 접을 때 함께 옮길 줄. element 를 distance(px)만큼 위로 올린 위치에서 시작해, 줄이 접힌 만큼 내려 원래 위치로 돌아온다.
 *   (맨 아래까지 스크롤한 상태에서 접으면 내용이 한 번에 내려오므로, 접히는 만큼만 내려오게 한다)
 * @returns 애니메이션을 취소하는 함수. 애니메이션을 하지 않았으면 null
 */
export function slideRows(
  rows: HTMLElement[],
  isOpen: boolean,
  done: () => void = () => {},
  startRatio: number = isOpen ? 0 : 1,
  shift?: { element: HTMLElement; distance: number },
): (() => void) | null {
  const rowHeight = rows.length > 0 && isAnimatable(rows[0]) ? rows[0].getBoundingClientRect().height : 0;
  const start = Math.max(0, Math.min(1, startRatio));
  const end = isOpen ? 1 : 0;

  // 이미 끝 상태면 움직일 것이 없다.
  if (rowHeight < 1 || start === end) {
    done();
    return null;
  }

  const frame = (ratio: number) => ({ height: `${rowHeight * ratio}px`, opacity: ratio, overflow: 'hidden' });
  const options: KeyframeAnimationOptions = {
    // 남은 거리에 비례한 시간. (도중에 방향을 바꿔도 속도가 같다)
    duration: Math.max(SLIDE_SHORT_DURATION, slideDuration(rowHeight * rows.length) * Math.abs(end - start)),
    easing: SLIDE_EASING,
    // 접은 줄은 지울 때까지 높이 0 을 유지한다.
    fill: isOpen ? 'none' : 'forwards',
  };

  const animations = rows.map((row) => row.animate([frame(start), frame(end)], options));

  // 접히는 높이가 distance 만큼 줄어든 때에 원래 위치에 닿는다.
  const closingHeight = rowHeight * rows.length * start;
  if (!isOpen && shift && shift.distance > 0 && closingHeight > 0) {
    const marginTop = parseFloat(shift.element.style.marginTop) || 0;
    animations.unshift(
      shift.element.animate(
        [
          { marginTop: `${marginTop - shift.distance}px`, offset: 0 },
          { marginTop: `${marginTop}px`, offset: Math.min(1, shift.distance / closingHeight) },
          { marginTop: `${marginTop}px`, offset: 1 },
        ],
        { duration: options.duration, easing: options.easing },
      ),
    );
  }

  let isCanceled = false;
  animations[animations.length - 1].onfinish = () => {
    if (!isCanceled) done();
  };

  return () => {
    isCanceled = true;
    for (const animation of animations) animation.cancel();
  };
}

/**
 * 높이를 바꾸며 펼치거나 접는다.
 * element 는 화면에 표시된 상태(display 가 none 이 아님)여야 한다.
 *
 * @param el {HTMLElement} 대상 element
 * @param isOpen {boolean} true : 펼치기, false : 접기
 * @param done {Function} 끝난 뒤 호출 (애니메이션을 하지 않으면 바로 호출). 도중에 취소되면 호출하지 않는다.
 */
export function slide(el: HTMLElement, isOpen: boolean, done: () => void = () => {}) {
  const running = RUNNING.get(el);

  // 진행 중이면 그때의 높이에서 시작한다.
  const currentHeight = running ? el.getBoundingClientRect().height : -1;
  if (running) {
    RUNNING.delete(el);
    running.cancel();
  }

  const fullHeight = isAnimatable(el) ? el.scrollHeight : 0;
  if (fullHeight < 1) {
    done();
    return;
  }

  const startHeight = currentHeight >= 0 ? currentHeight : isOpen ? 0 : fullHeight;
  const endHeight = isOpen ? fullHeight : 0;
  const ratio = (height: number) => Math.max(0, Math.min(1, height / fullHeight));

  const fullDuration = slideDuration(fullHeight);

  const animation = el.animate(
    [
      { height: `${startHeight}px`, opacity: ratio(startHeight), overflow: 'hidden' },
      { height: `${endHeight}px`, opacity: ratio(endHeight), overflow: 'hidden' },
    ],
    // 남은 거리에 비례한 시간. (도중에 방향을 바꿔도 속도가 같다)
    {
      duration: Math.max(SLIDE_SHORT_DURATION, fullDuration * (Math.abs(endHeight - startHeight) / fullHeight)),
      easing: SLIDE_EASING,
    },
  );

  RUNNING.set(el, animation);
  animation.onfinish = () => {
    if (RUNNING.get(el) === animation) {
      RUNNING.delete(el);
      done();
    }
  };
}
