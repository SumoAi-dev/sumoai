import Anthropic from '@anthropic-ai/sdk';

// Claude API 클라이언트. 키는 env/.env.development 의 ANTHROPIC_API_KEY 를 SDK 가 직접 읽는다
// (없으면 `ant auth login` 으로 로그인한 프로필을 쓴다).
// AiService 가 처음 AI 를 부를 때 만들어진다. 그래서 키가 없어도 서버는 뜨고, AI 요청만 실패한다.
export function createAnthropic() {
  return new Anthropic();
}

export type AnthropicClient = ReturnType<typeof createAnthropic>;
