// 초대 링크를 브라우저에서 열었을 때 보이는 안내 페이지. 색은 앱의 theme.ts 와 맞춘다.
const PAGE_STYLE = `
  * { box-sizing: border-box; margin: 0; }
  body {
    min-height: 100vh; min-height: 100dvh; display: flex; align-items: center; justify-content: center;
    padding: 24px; background: #ffffff; color: #111113; text-align: center; word-break: keep-all;
    font-family: 'IBM Plex Sans KR', -apple-system, 'Noto Sans KR', sans-serif;
  }
  main { width: 100%; max-width: 360px; }
  h1 { font-size: 24px; line-height: 1.4; font-weight: 600; }
  p { margin-top: 12px; font-size: 15px; line-height: 1.5; color: #4a4a52; }
  a {
    display: block; margin-top: 12px; padding: 15px; border-radius: 12px;
    font-size: 16px; font-weight: 600; text-decoration: none;
  }
  .open { margin-top: 32px; background: #111113; color: #ffffff; }
  .install { border: 1px solid #dadadf; color: #111113; }
`;

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function renderPage(title: string, body: string): string {
  return `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta property="og:title" content="${title}" />
    <title>${title}</title>
    <style>${PAGE_STYLE}</style>
  </head>
  <body>
    <main>
      <h1>${title}</h1>
      ${body}
    </main>
  </body>
</html>
`;
}

type InvitePageInput = {
  // inviteParamsSchema 를 통과한 코드 (영문 · 숫자 · - · _)
  inviteCode: string;
  // 앱을 받는 주소. 없으면 설치 버튼 대신 안내 문구를 보여 준다
  installUrl: string | null;
};

export function renderInvitePage({ inviteCode, installUrl }: InvitePageInput): string {
  // 카카오톡처럼 앱 안에서 연 브라우저는 링크를 앱으로 넘기지 않아서, 앱이 있어도 이 페이지가 보인다.
  // 그래서 앱 고유 주소(app.config.ts 의 scheme)로 직접 여는 버튼을 둔다. 앱이 없으면 눌러도 반응이 없다.
  const install = installUrl
    ? `<a class="install" href="${escapeHtml(installUrl)}">앱 설치하기</a>
      <p>설치한 뒤 초대 링크를 다시 눌러 주세요.</p>`
    : '<p>앱이 없다면 초대한 사람에게 설치 방법을 물어봐 주세요.</p>';
  return renderPage(
    '채팅방에 초대받았어요',
    `<p>Sumo_AI 앱에서 초대를 확인하고 참여할 수 있어요. 지금은 Android 폰에서만 쓸 수 있어요.</p>
      <a class="open" href="sumoai://invite/${inviteCode}">앱에서 열기</a>
      ${install}`,
  );
}

export function renderInvalidInvitePage(): string {
  return renderPage(
    '초대 링크가 올바르지 않아요',
    '<p>링크가 잘렸을 수 있어요. 초대한 사람에게 링크를 다시 받아 주세요.</p>',
  );
}
