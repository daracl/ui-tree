/**
 * 옵션 병합. core 의 objectDeepMerge 는 배열 안의 객체까지 복사하므로 쓰지 않는다.
 * (items 의 원본 item 이 node.orgin 에 그대로 남아야 한다)
 */
export function objectMerge(...value: any[]): any {
  let dst: any = {},
    src,
    p;

  const args = value;

  while (args.length > 0) {
    src = args.splice(0, 1)[0];
    if (Object.prototype.toString.call(src) == '[object Object]') {
      for (p in src) {
        // 프로토타입을 바꾸는 키는 병합하지 않는다. (JSON.parse 로 만든 옵션 · 서버 응답 대비)
        if (p === '__proto__' || p === 'constructor' || p === 'prototype') continue;
        if (src.hasOwnProperty(p)) {
          if (Object.prototype.toString.call(src[p]) == '[object Object]') {
            dst[p] = objectMerge(dst[p] || {}, src[p]);
          } else {
            dst[p] = src[p];
          }
        }
      }
    }
  }

  return dst;
}
