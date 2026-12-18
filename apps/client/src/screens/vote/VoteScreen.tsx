import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '@/components/ui/Button';
import InfoBox from '@/components/ui/InfoBox';
import PencilIcon from '@/components/ui/icons/PencilIcon';
import ScreenHeader from '@/components/ui/ScreenHeader';
import ParticipantList from '@/screens/vote/components/ParticipantList';
import VoteHeaderInfo from '@/screens/vote/components/VoteHeaderInfo';
import VoteOptionResultCard from '@/screens/vote/components/VoteOptionResultCard';
import VoteOptionSelectCard from '@/screens/vote/components/VoteOptionSelectCard';
import { theme } from '@/styles/theme';
import type { Vote, VoteOption } from '@/screens/vote/voteMock';

const SELECT_GUIDE_MESSAGE =
  '투표하면 지금까지의 결과를 볼 수 있어요. 마감 전까지는 선택을 바꿀 수 있어요.';
const CLOSED_GUIDE_MESSAGE =
  '결과는 채팅방에도 올라갔고, AI 요약의 「정해짐」에 반영돼요. 이제 선택은 바꿀 수 없어요.';

interface VoteScreenProps {
  vote: Vote;
}

// 화면 상태를 쓰지 않는 버튼 동작은 컴포넌트 밖에 둔다. 지금은 어디로 가야 하는지 기록만 한다.
function handleBackPress() {
  console.log('[vote.back] 채팅방(투표 카드가 있는 곳)으로 돌아가기');
}

function handleEditPress() {
  console.log('[vote.edit] 투표 수정 화면');
}

function handleToChatPress() {
  console.log('[vote.toChat] 채팅방으로 돌아가기');
}

function VoteScreen({ vote }: VoteScreenProps) {
  const insets = useSafeAreaInsets();
  const isClosed = vote.status === 'closed';

  // 내가 제출한 선택지. 서버 없이 화면 안에서만 바뀐다.
  const [myOptionId, setMyOptionId] = useState(vote.myOptionId);
  // 투표 전 화면에서 지금 고르고 있는 선택지. 시안대로 처음에는 첫 번째 선택지가 골라져 있다.
  const [selectedOptionId, setSelectedOptionId] = useState(
    vote.myOptionId ?? vote.options[0]?.id ?? null,
  );
  // true 면 투표 후(결과) 화면, false 면 투표 전(선택) 화면
  const [isShowingResult, setIsShowingResult] = useState(vote.myOptionId !== null);

  const isSelecting = !isClosed && !isShowingResult;

  // mock 의 표 수에는 처음 내 표가 들어 있다. 화면에서 바꾼 내 표를 반영해서 다시 센다.
  const getVoteCount = (option: VoteOption) =>
    option.voteCount - (vote.myOptionId === option.id ? 1 : 0) + (myOptionId === option.id ? 1 : 0);

  const voteCounts = vote.options.map(getVoteCount);
  const totalVoteCount = voteCounts.reduce((sum, count) => sum + count, 0);
  const maxVoteCount = Math.max(0, ...voteCounts);

  const participants = vote.participants.map((participant) =>
    participant.isMe ? { ...participant, hasVoted: myOptionId !== null } : participant,
  );
  const votedCount = participants.filter((participant) => participant.hasVoted).length;
  const participationLabel = `${votedCount} / ${participants.length} 참여`;

  const getGuideMessage = () => {
    if (isClosed) {
      return CLOSED_GUIDE_MESSAGE;
    }
    if (isSelecting) {
      return SELECT_GUIDE_MESSAGE;
    }
    const waitingNames = participants
      .filter((participant) => !participant.hasVoted)
      .map((participant) => `${participant.name}님`);
    const waitingMessage =
      waitingNames.length > 0
        ? `${waitingNames.join(', ')}이 아직 투표하지 않았어요.`
        : '모두 투표했어요.';
    return `투표했어요. ${waitingMessage} 마감 전까지는 선택을 바꿀 수 있어요.`;
  };

  const handleOptionPress = (optionId: string) => {
    setSelectedOptionId(optionId);
  };

  const handleSubmitPress = () => {
    if (selectedOptionId === null) {
      return;
    }
    console.log('[vote.submit] 투표 제출', selectedOptionId);
    setMyOptionId(selectedOptionId);
    setIsShowingResult(true);
  };

  const handleChangeChoicePress = () => {
    console.log('[vote.change] 선택 바꾸기');
    setSelectedOptionId(myOptionId ?? selectedOptionId);
    setIsShowingResult(false);
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScreenHeader
        title={vote.roomName}
        onBackPress={handleBackPress}
        right={
          vote.canEdit && isSelecting ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="투표 수정하기"
              onPress={handleEditPress}
              style={styles.editButton}
            >
              <PencilIcon />
              <Text style={styles.editLabel}>수정</Text>
            </Pressable>
          ) : null
        }
      />

      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        <VoteHeaderInfo
          isAiGenerated={vote.isAiGenerated}
          sourceLabel={vote.sourceLabel}
          topic={vote.topic}
          deadlineLabel={vote.deadlineLabel}
          isDeadlineSoon={!isClosed && vote.isDeadlineSoon}
          participationLabel={participationLabel}
          selectionLabel={vote.selectionLabel}
        />

        {vote.options.map((option, index) => {
          if (isSelecting) {
            return (
              <VoteOptionSelectCard
                key={option.id}
                title={option.title}
                description={option.description}
                isSelected={selectedOptionId === option.id}
                onPress={() => handleOptionPress(option.id)}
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
              percent={totalVoteCount > 0 ? Math.round((voteCount / totalVoteCount) * 100) : 0}
              isMine={myOptionId === option.id}
              isWinner={maxVoteCount > 0 && voteCount === maxVoteCount}
              isClosed={isClosed}
            />
          );
        })}

        <InfoBox message={getGuideMessage()} style={styles.guide} />

        <Text style={styles.sectionLabel}>참여 현황</Text>
        <ParticipantList participants={participants} />
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, theme.space.md) }]}>
        {isSelecting ? <Button label="투표하기" onPress={handleSubmitPress} /> : null}
        {!isSelecting && !isClosed ? (
          <View style={styles.footerRow}>
            <Button
              label="선택 바꾸기"
              variant="outline"
              onPress={handleChangeChoicePress}
              style={styles.changeButton}
            />
            <Button
              label="채팅방으로"
              variant="dark"
              onPress={handleToChatPress}
              style={styles.fill}
            />
          </View>
        ) : null}
        {isClosed ? <Button label="채팅방으로" variant="dark" onPress={handleToChatPress} /> : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.color.bg.surface,
  },
  editButton: {
    height: 36,
    paddingHorizontal: theme.space.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.xs,
  },
  editLabel: {
    ...theme.typography.body14,
    color: theme.color.text.secondary,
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
