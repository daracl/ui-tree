// 열기 · 닫기 애니메이션 (Web Animations API)
// element.animate 가 없거나 OS 에서 '동작 줄이기'를 켠 경우에는 애니메이션 없이 바로 끝낸다.

const SLIDE_DURATION = 180;

// 진행 중인 애니메이션. 같은 element 를 다시 열거나 닫으면 취소하고 현재 높이에서 이어 간다.
const RUNNING = new WeakMap<Element, Animation>();

function isAnimatable(el: HTMLElement): boolean {
  if (typeof el.animate !== 'function') return false;

  return !(typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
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

  const animation = el.animate(
    [
      { height: `${startHeight}px`, opacity: ratio(startHeight), overflow: 'hidden' },
      { height: `${endHeight}px`, opacity: ratio(endHeight), overflow: 'hidden' },
    ],
    // 남은 거리에 비례한 시간. (도중에 방향을 바꿔도 속도가 같다)
    { duration: Math.max(60, SLIDE_DURATION * (Math.abs(endHeight - startHeight) / fullHeight)), easing: 'ease-out' },
  );

  RUNNING.set(el, animation);
  animation.onfinish = () => {
    if (RUNNING.get(el) === animation) {
      RUNNING.delete(el);
      done();
    }
  };
}
