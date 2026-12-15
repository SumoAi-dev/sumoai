import { setupServer } from 'msw/node';

// 테스트용 가짜 api 서버. 기본 핸들러는 없고, 각 테스트에서 server.use(...) 로 응답을 정한다.
export const server = setupServer();
