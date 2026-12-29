import type { VoteDetailResponse } from '@sumo-ai/shared';

// 투표 화면에서 고른 선택지 계산. 하나만 고르는 투표도 길이 1인 목록으로 다뤄 같은 코드를 쓴다.

type SelectableVote = Pick<VoteDetailResponse, 'isMultipleChoice' | 'myOptionIds' | 'options'>;

// 지금 골라져 있는 선택지.
// pressedIds: 이번에 누른 선택지. 아직 안 눌렀으면 null (눌렀다가 다 끈 [] 와 다르다)
export function getSelectedOptionIds(
  vote: SelectableVote,
  pressedIds: readonly string[] | null,
): string[] {
  // 고르는 사이 투표가 수정돼 없어진 선택지는 뺀다
  const pressed = pressedIds?.filter((id) => vote.options.some((option) => option.id === id));
  if (vote.isMultipleChoice) {
    return pressed ?? vote.myOptionIds;
  }
  // 하나만 고르는 투표: 누른 것, 없으면 내 표, 그것도 없으면 시안대로 첫 번째 선택지
  const selectedId = pressed?.[0] ?? vote.myOptionIds[0] ?? vote.options[0]?.id;
  return selectedId === undefined ? [] : [selectedId];
}

// 선택지를 눌렀을 때의 새 목록. 하나만 고르는 투표는 그것으로 바꾸고, 여러 개면 켜거나 끈다.
export function toggleOptionId(
  vote: Pick<SelectableVote, 'isMultipleChoice'>,
  selectedIds: readonly string[],
  optionId: string,
): string[] {
  if (!vote.isMultipleChoice) {
    return [optionId];
  }
  return selectedIds.includes(optionId)
    ? selectedIds.filter((id) => id !== optionId)
    : [...selectedIds, optionId];
}
