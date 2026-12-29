// 화면에 보이는 오류 문구 모음. 문구를 바꿀 때는 여기만 고친다.
// 기준: 「오류 처리 작업 지시서」 표 (시안 4 · ⑥ 오류 줄)

export const ERROR_MESSAGES = {
  // 공통
  network: '인터넷 연결을 확인하고 다시 시도해 주세요.',
  server: '잠시 후 다시 시도해 주세요.',

  // 로그인 · 약관
  loginFailed: '로그인하지 못했어요. 다시 시도해 주세요.',
  wrongPassword: '이메일 또는 비밀번호가 맞지 않아요.',
  accountSuspended: '이용이 정지된 계정이에요.',
  signupFailed: '가입하지 못했어요. 다시 시도해 주세요.',
  emailAlreadyUsed: '이미 가입된 이메일이에요',
  loginBlocked: '여러 번 틀려서 잠시 막혔어요. 1분 뒤에 다시 시도해 주세요.',
  googleButtonLoadFailed: '구글 로그인 버튼을 불러오지 못했어요.',
  termsSaveFailed: '동의를 저장하지 못했어요. 다시 시도해 주세요.',
  // [제안] 시안 없음: 앱이 보여 준 약관이 서버의 현재 버전과 다를 때 (409 OUTDATED_TERMS)
  termsOutdated: '약관이 바뀌었어요. 앱을 다시 열어 새 약관을 확인해 주세요.',
  sessionExpired: '다시 로그인해 주세요.',

  // 로그아웃
  logoutFailedTitle: '로그아웃하지 못했어요',
  logoutFailedDescription: '인터넷 연결을 확인하고 다시 시도해 주세요.',

  // 회원 탈퇴
  withdrawFailed: '탈퇴하지 못했어요. 다시 시도해 주세요.',

  // 채팅방. 없는 방이거나 내가 멤버가 아닐 때 (404 ROOM_NOT_FOUND)
  roomNotFound: '채팅방을 찾을 수 없어요.',

  // 프로필 수정
  profileSaveFailed: '저장하지 못했어요 · 입력한 내용은 그대로예요',
} as const;
