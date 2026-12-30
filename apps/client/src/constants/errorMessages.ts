// 화면에 보이는 오류 문구 모음. 문구를 바꿀 때는 여기만 고친다.
// 기준: 「오류 처리 작업 지시서」 표 (시안 4 · ⑥ 오류 줄)

export const ERROR_MESSAGES = {
  // 공통
  network: '인터넷 연결을 확인하고 다시 시도해 주세요.',
  server: '잠시 후 다시 시도해 주세요.',

  // 로그인 · 약관
  loginFailed: '로그인하지 못했어요. 다시 시도해 주세요.',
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
  voteBallotFailed: '투표가 반영되지 않았어요',
  voteClosed: '마감된 투표예요. 더 이상 고르거나 바꿀 수 없어요.',
  voteDeleted: '삭제된 투표예요.',
  voteUpdateFailed: '수정하지 못했어요. 다시 시도해 주세요.',
  voteStartedWhileEditing: '그사이 투표한 사람이 생겨서 선택지 추가 · 마감 연장만 할 수 있어요.',
  voteCloseFailed: '마감하지 못했어요. 다시 시도해 주세요.',
  voteDeleteFailed: '투표를 삭제하지 못했어요. 다시 시도해 주세요.',
  voteNotCreator: '올린 사람만 수정 · 삭제할 수 있어요.',
} as const;
