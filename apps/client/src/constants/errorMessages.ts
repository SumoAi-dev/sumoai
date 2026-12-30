// 화면에 보이는 오류 문구 모음. 문구를 바꿀 때는 여기만 고친다.
// 기준: 「오류 처리 작업 지시서」 표 (시안 4 · ⑥ 오류 줄)

export const ERROR_MESSAGES = {
  // 공통
  network: '인터넷 연결을 확인하고 다시 시도해 주세요.',
  server: '잠시 후 다시 시도해 주세요.',

  // 로그인 · 약관
  loginFailed: '일시적인 문제로 로그인하지 못했어요. 잠시 후 다시 시도해 주세요.',
  // 비밀번호를 여러 번 틀려서 서버가 잠시 막았을 때 (429 TOO_MANY_REQUESTS)
  loginLocked: '로그인을 여러 번 시도해서 막혔어요. 잠시 후 다시 시도해 주세요.',
  loginNetwork: '서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.',
  googleLoginFailed: 'Google 로그인을 확인하지 못했어요. Google 버튼을 다시 눌러 주세요.',
  // 어느 쪽이 틀렸는지 알려 주지 않는다 (가입된 이메일을 알아낼 수 없게).
  // Google 안내도 Google 가입자에게만이 아니라 실패한 모든 사람에게 똑같이 보여 준다.
  loginWrong:
    '이메일 또는 비밀번호가 맞지 않아요. Google로 가입했다면 Google 버튼으로 로그인해 주세요.',
  tooManyRequests: '잠시 후 다시 시도해 주세요.',
  accountSuspended: '이용이 정지된 계정이에요.',
  emailTaken: '이미 가입된 이메일이에요. 로그인해 주세요.',
  emailUsedByGoogle: 'Google로 가입된 이메일이에요. Google로 로그인해 주세요.',
  emailUsedByPassword:
    '이메일과 비밀번호로 가입한 계정이에요. 위에 이메일과 비밀번호를 입력해 주세요.',

  // 이메일 회원가입
  passwordMismatch: '비밀번호가 서로 달라요.',
  codeSendFailed: '인증번호를 보내지 못했어요. 다시 시도해 주세요.',
  codeWrong: '인증번호가 맞지 않아요.',
  codeExpired: '인증번호가 만료됐어요. 다시 보내 주세요.',
  codeVerifyFailed: '인증번호를 확인하지 못했어요. 다시 시도해 주세요.',
  signupTokenExpired: '시간이 지나 처음부터 다시 해 주세요.',
  signupFailed: '가입하지 못했어요. 다시 시도해 주세요.',

  googleButtonLoadFailed: '구글 로그인 버튼을 불러오지 못했어요.',
  termsSaveFailed: '동의를 저장하지 못했어요. 다시 시도해 주세요.',
  // [제안] 시안 없음: 앱이 보여 준 약관이 서버의 현재 버전과 다를 때 (409 OUTDATED_TERMS)
  termsOutdated: '약관이 바뀌었어요. 앱을 다시 열어 새 약관을 확인해 주세요.',
  sessionExpired: '다시 로그인해 주세요.',
  // [제안] 시안 없음: 앱을 켤 때 저장된 로그인을 확인하지 못했을 때
  sessionRestoreFailed: '서버에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.',

  // 로그아웃
  logoutFailedTitle: '로그아웃하지 못했어요',
  logoutFailedDescription: '인터넷 연결을 확인하고 다시 시도해 주세요.',

  // 회원 탈퇴
  withdrawFailed: '탈퇴하지 못했어요. 다시 시도해 주세요.',

  // 채팅방. 없는 방이거나 내가 멤버가 아닐 때 (404 ROOM_NOT_FOUND)
  roomNotFound: '채팅방을 찾을 수 없어요.',
  roomLeaveFailed: '방에서 나가지 못했어요. 다시 시도해 주세요.',

  // 채팅방 만들기 · 초대
  roomCreateFailed: '채팅방을 만들지 못했어요. 다시 시도해 주세요.',
  inviteCopyFailed: '초대 링크를 복사하지 못했어요. 다시 시도해 주세요.',
  // 만료됐거나(410 INVITE_EXPIRED) 없는 코드일 때(404 INVITE_NOT_FOUND)
  inviteUnavailable: '만료되었거나 사용할 수 없는 초대 링크예요.',
  inviteJoinFailed: '채팅방에 참여하지 못했어요. 다시 시도해 주세요.',

  // 프로필 수정
  profileSaveFailed: '저장하지 못했어요 · 입력한 내용은 그대로예요',

  // 투표
  voteLoadFailed: '투표를 불러오지 못했어요',
  voteTopicEmpty: '주제를 입력해 주세요',
  voteOptionsTooFew: '선택지는 2개 이상 있어야 돼요',
  voteCreateFailed: '투표를 만들지 못했어요. 다시 시도해 주세요.',
  // 앞에서 답을 못 받았지만 저장된 투표가 있어서, 고친 내용 대신 그 투표를 보여 줄 때
  voteAlreadyCreated: '앞서 만든 투표가 있어요. 바꾸려면 수정을 눌러 주세요.',
  // 위와 같지만 이미 마감돼서 수정할 수 없을 때
  voteAlreadyCreatedClosed: '앞서 만든 투표가 있어요.',
  voteBallotFailed: '투표가 반영되지 않았어요',
  voteClosed: '마감된 투표예요. 더 이상 고르거나 바꿀 수 없어요.',
  voteDeleted: '삭제된 투표예요.',
  voteUpdateFailed: '수정하지 못했어요. 다시 시도해 주세요.',
  voteStartedWhileEditing: '그사이 투표한 사람이 생겨서 선택지 추가 · 마감 연장만 할 수 있어요.',
  voteCloseFailed: '마감하지 못했어요. 다시 시도해 주세요.',
  voteDeleteFailed: '투표를 삭제하지 못했어요. 다시 시도해 주세요.',
  voteNotCreator: '올린 사람만 수정 · 삭제할 수 있어요.',
} as const;
