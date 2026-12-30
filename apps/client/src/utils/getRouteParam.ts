// 주소의 파라미터 하나. 같은 이름이 여러 번 오면 첫 번째를 쓰고, 비어 있으면 undefined
export function getRouteParam(value: string | string[] | undefined): string | undefined {
  return (Array.isArray(value) ? value[0] : value) || undefined;
}
