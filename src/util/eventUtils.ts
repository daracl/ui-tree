import { EventManager } from '@daracl/core';

// 모든 tree 가 함께 쓴다. 같은 영역에 tree 를 다시 만들 때 이전 tree 의 이벤트를 eventOff 로 지울 수 있다.
const eventManager = new EventManager();

/**
 * 이벤트 등록. listener 가 false 를 돌려주면 기본 동작과 전파를 막는다.
 */
export const eventOn: EventManager['on'] = (...args) => eventManager.on(...args);

/**
 * 이벤트 해제
 */
export const eventOff: EventManager['off'] = (...args) => eventManager.off(...args);
