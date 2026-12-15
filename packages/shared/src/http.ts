// client 와 api 가 같이 쓰는 HTTP 응답 타입.

export type HealthResponse = {
  ok: true;
  service: 'api';
  time: string;
};
