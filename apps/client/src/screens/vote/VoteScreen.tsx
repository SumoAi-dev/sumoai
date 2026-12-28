import type { VoteDetailResponse } from '@sumo-ai/shared';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import ErrorBanner from '@/components/ui/ErrorBanner';
import InfoBox from '@/components/ui/InfoBox';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import ParticipantList from '@/screens/vote/components/ParticipantList';
import VoteHeaderActions from '@/screens/vote/components/VoteHeaderActions';
import VoteHeaderInfo from '@/screens/vote/components/VoteHeaderInfo';
import VoteOptionResultCard from '@/screens/vote/components/VoteOptionResultCard';
import VoteOptionSelectCard from '@/screens/vote/components/VoteOptionSelectCard';
import {
  getDeadlineLabel,
  getSourceLabel,
  isDeadlineSoon,
  isVoteClosed,
} from '@/screens/vote/voteLabels';
import { getSelectedOptionIds, toggleOptionId } from '@/screens/vote/voteSelection';
import { theme } from '@/styles/theme';

const SELECT_GUIDE_MESSAGE =
  '투표하면 지금까지의 결과를 볼 수 있어요. 마감 전까지는 선택을 바꿀 수 있어요.';
const CLOSED_GUIDE_MESSAGE =
  '결과는 채팅방에도 올라갔고, AI 요약의 「정해짐」에 반영돼요. 이제 선택은 바꿀 수 없어요.';

interface VoteScreenProps {
  vote: VoteDetailResponse;
  now: Date;
  // 투표 제출을 기다리는 중 · 실패했는지
  isSubmitting: boolean;
  hasSubmitFailed: boolean;
  isDeleting: boolean;
  onBackPress: () => void;
  onEditPress: () => void;
  onToChatPress: () => void;
  // 저장에 성공하면 true
  onSubmit: (optionIds: string[]) => Promise<boolean>;
  onDelete: () => Promise<void>;
}

function VoteScreen({
  vote,
  now,
  isSubmitting,
  hasSubmitFailed,
  isDeleting,
  onBackPress,
  onEditPress,
  onToChatPress,
  onSubmit,
  onDelete,
}: VoteScreenProps) {
  const insets = useSafeAreaInsets();
  const deadline = new Date(vote.deadline);
  const isClosed = isVoteClosed(vote, now);
  const hasVoted = vote.myOptionIds.length > 0;

  // 사용자가 누른 선택지. 아직 안 눌렀으면 null
  const [pressedOptionIds, setPressedOptionIds] = useState<readonly string[] | null>(null);
  // 「선택 바꾸기」를 눌러 다시 고르는 중인지
  const [isChangingChoice, setIsChangingChoice] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  const selectedOptionIds = getSelectedOptionIds(vote, pressedOptionIds);
  const isSelecting = !isClosed && (!hasVoted || isChangingChoice);

  const voteCounts = vote.options.map((option) => option.voteCount);
  const maxVoteCount = Math.max(0, ...voteCounts);

  const getGuideMessage = () => {
    if (isClosed) {
      return CLOSED_GUIDE_MESSAGE;
    }
    if (isSelecting) {
      return SELECT_GUIDE_MESSAGE;
    }
    const waitingNames = vote.participants
      .filter((participant) => !participant.hasVoted)
      .map((participant) => `${participant.name}님`);
    const waitingMessage =
      waitingNames.length > 0
        ? `${waitingNames.join(', ')}이 아직 투표하지 않았어요.`
        : '모두 투표했어요.';
    return `투표했어요. ${waitingMessage} 마감 전까지는 선택을 바꿀 수 있어요.`;
  };

  const handleSubmitPress = async () => {
    if (selectedOptionIds.length === 0) {
      return;
    }
    if (await onSubmit(selectedOptionIds)) {
      setIsChangingChoice(false);
    }
  };

  const handleChangeChoicePress = () => {
    setPressedOptionIds(null);
    setIsChangingChoice(true);
  };

  const handleDeleteConfirm = async () => {
    await onDelete();
    setIsDeleteDialogOpen(false);
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScreenHeader
        title={vote.roomTitle}
        onBackPress={onBackPress}
        right={
          // 결과 화면(투표한 뒤)에는 시안에 버튼이 없다. 「선택 바꾸기」로 들어오면 보인다.
          vote.canDelete && (isSelecting || isClosed) ? (
            <VoteHeaderActions
              canEdit={vote.canEdit && !isClosed}
              canDelete={vote.canDelete}
              onEditPress={onEditPress}
              onDeletePress={() => setIsDeleteDialogOpen(true)}
            />
          ) : null
        }
      />

      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        {hasSubmitFailed && !isClosed ? (
          <ErrorBanner
            message={ERROR_MESSAGES.voteBallotFailed}
            onRetry={() => void handleSubmitPress()}
          />
        ) : null}
        <VoteHeaderInfo
          isAiGenerated={vote.isAiGenerated}
          sourceLabel={getSourceLabel(vote)}
          topic={vote.topic}
          deadlineLabel={getDeadlineLabel(deadline, now, isClosed)}
          isDeadlineSoon={!isClosed && isDeadlineSoon(deadline, now)}
          participationLabel={`${vote.votedCount} / ${vote.memberCount} 참여`}
          selectionLabel={vote.isMultipleChoice ? '여러 개 선택 가능' : '1개만 선택'}
        />

        {vote.options.map((option, index) => {
          if (isSelecting) {
            return (
              <VoteOptionSelectCard
                key={option.id}
                title={option.title}
                description={option.description}
                isMultiple={vote.isMultipleChoice}
                isSelected={selectedOptionIds.includes(option.id)}
                onPress={() =>
                  setPressedOptionIds(toggleOptionId(vote, selectedOptionIds, option.id))
                }
              />
            );
          }
          const voteCount = voteCounts[index] ?? 0;
          return (
            <VoteOptionResultCard
              key={option.id}
              title={option.title}
              description={option.description}
              voteCount={voteCount}
              // 참여한 사람 중 몇 %가 골랐는지. 여러 개 고르는 투표는 합이 100%를 넘을 수 있다.
              percent={vote.votedCount > 0 ? Math.round((voteCount / vote.votedCount) * 100) : 0}
              isMultiple={vote.isMultipleChoice}
              isMine={vote.myOptionIds.includes(option.id)}
              isWinner={maxVoteCount > 0 && voteCount === maxVoteCount}
              isClosed={isClosed}
            />
          );
        })}

        <InfoBox message={getGuideMessage()} style={styles.guide} />

        <Text style={styles.sectionLabel}>참여 현황</Text>
        <ParticipantList participants={vote.participants} />
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, theme.space.md) }]}>
        {isSelecting ? (
          <>
            {vote.isMultipleChoice && selectedOptionIds.length > 0 ? (
              <Text style={styles.selectedCount}>{selectedOptionIds.length}개 선택함</Text>
            ) : null}
            <Button
              label="투표하기"
              onPress={() => void handleSubmitPress()}
              isDisabled={isSubmitting || selectedOptionIds.length === 0}
            />
          </>
        ) : null}
        {!isSelecting && !isClosed ? (
          <View style={styles.footerRow}>
            <Button
              label="선택 바꾸기"
              variant="outline"
              onPress={handleChangeChoicePress}
              style={styles.changeButton}
            />
            <Button label="채팅방으로" variant="dark" onPress={onToChatPress} style={styles.fill} />
          </View>
        ) : null}
        {isClosed ? <Button label="채팅방으로" variant="dark" onPress={onToChatPress} /> : null}
      </View>

      <ConfirmDialog
        isVisible={isDeleteDialogOpen}
        title="투표를 삭제할까요?"
        description={
          vote.votedCount > 0
            ? `${vote.votedCount}명이 이미 투표했어요.\n삭제하면 투표와 결과가 모두 사라지고\n되돌릴 수 없어요.`
            : undefined
        }
        cancelLabel="취소"
        confirmLabel="삭제"
        cancelVariant="muted"
        confirmVariant="danger"
        onCancel={() => setIsDeleteDialogOpen(false)}
        onConfirm={() => {
          // 삭제를 기다리는 동안 두 번 눌러도 한 번만 보낸다
          if (!isDeleting) {
            void handleDeleteConfirm();
          }
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.color.bg.surface,
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    paddingTop: 20,
    paddingHorizontal: theme.space.xl,
    paddingBottom: theme.space.xl,
    gap: 10,
  },
  guide: {
    marginTop: theme.space.xs,
  },
  sectionLabel: {
    ...theme.typography.caption13Medium,
    color: theme.color.text.tertiary,
    marginTop: theme.space.md,
  },
  footer: {
    paddingTop: theme.space.md,
    paddingHorizontal: theme.space.xl,
  },
  selectedCount: {
    ...theme.typography.caption13Medium,
    color: theme.color.brand.primary,
    textAlign: 'center',
    marginBottom: theme.space.sm,
  },
  footerRow: {
    flexDirection: 'row',
    gap: theme.space.sm,
  },
  changeButton: {
    width: 120,
    paddingHorizontal: 0,
  },
  fill: {
    flex: 1,
  },
});

export default VoteScreen;
