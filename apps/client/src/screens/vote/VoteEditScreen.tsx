import { VOTE_RULES, type VoteDetailResponse } from '@sumo-ai/shared';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '@/components/ui/Button';
import ScreenHeader from '@/components/ui/ScreenHeader';
import AddOptionButton from '@/screens/vote/components/form/AddOptionButton';
import ChipGroup, { type Chip } from '@/screens/vote/components/form/ChipGroup';
import DeadlineEditor, {
  type DeadlineEditorHandle,
} from '@/screens/vote/components/form/DeadlineEditor';
import DeadlineFields from '@/screens/vote/components/form/DeadlineFields';
import FieldErrorText from '@/screens/vote/components/form/FieldErrorText';
import FormNoticeBox from '@/screens/vote/components/form/FormNoticeBox';
import MultipleChoiceRow from '@/screens/vote/components/form/MultipleChoiceRow';
import VoteInputField from '@/screens/vote/components/form/VoteInputField';
import { addHours, formatDeadlineDate, formatDeadlineTime } from '@/screens/vote/deadlineFormat';
import {
  applyEditMode,
  buildUpdateBody,
  createEmptyOption,
  getEditMode,
  getTooManyOptionsError,
  NO_FORM_ERRORS,
  mergeLatestVote,
  toDraft,
  validateDraft,
  type VoteDraft,
  type VoteFormErrors,
} from '@/screens/vote/voteForm';
import { theme } from '@/styles/theme';

type ExtensionKey = '1' | '3' | '24';

const EXTENSION_CHIPS: readonly Chip<ExtensionKey>[] = [
  { key: '1', label: '1시간 연장' },
  { key: '3', label: '3시간 연장' },
  { key: '24', label: '하루 연장' },
];

const FULL_NOTICE = {
  title: '아직 아무도 투표하지 않았어요',
  description:
    '주제, 선택지, 투표 방식, 마감 시간을 모두 바꿀 수 있어요. 누군가 투표하면 선택지 추가와 마감 연장만 할 수 있어요.',
};
const LIMITED_DESCRIPTION =
  '주제, 기존 선택지, 투표 방식은 바꿀 수 없어요. 선택지를 더하거나 마감 시간을 늘릴 수는 있어요.';

interface VoteEditScreenProps {
  vote: VoteDetailResponse;
  now: Date;
  isSubmitting: boolean;
  onBackPress: () => void;
  // 서버가 입력을 거절하면 칸별 문구를 돌려준다
  onSubmit: (draft: VoteDraft) => Promise<VoteFormErrors>;
}

// 투표 수정. 화면은 하나이고, 투표한 사람 수에 따라 바꿀 수 있는 칸이 달라진다.
// - full (0명): 전부 수정 · limited (1명 이상): 선택지 추가 · 마감 연장만
// 수정하는 사이 누가 투표하면 vote 가 새로 오면서 같은 화면이 limited 로 바뀐다.
function VoteEditScreen({ vote, now, isSubmitting, onBackPress, onSubmit }: VoteEditScreenProps) {
  const insets = useSafeAreaInsets();
  const deadlineEditorRef = useRef<DeadlineEditorHandle>(null);
  const [isInfoOpen, setIsInfoOpen] = useState(false);
  const [errors, setErrors] = useState(NO_FORM_ERRORS);
  // 사용자가 입력한 값. 화면에는 지금 모드에 맞게 거른 draft 를 보여 준다.
  const [input, setInput] = useState<VoteDraft>(() => toDraft(vote));
  // input 이 출발한 투표. 새 투표가 오면 내가 바꾼 칸만 새 투표 위에 옮긴다.
  const [baseVote, setBaseVote] = useState(vote);
  if (baseVote !== vote) {
    setBaseVote(vote);
    setInput(mergeLatestVote(baseVote, vote, input));
  }

  const mode = getEditMode(vote);
  const isLimited = mode === 'limited';
  const draft = applyEditMode(vote, input, mode);
  const tooManyOptionsError = getTooManyOptionsError(draft.options);
  const hasChanges = buildUpdateBody(vote, draft) !== null;
  const savedDeadline = new Date(vote.deadline);
  const selectedExtensionKey =
    EXTENSION_CHIPS.find(
      (chip) => addHours(savedDeadline, Number(chip.key)).getTime() === draft.deadline.getTime(),
    )?.key ?? null;

  const updateInput = (changes: Partial<VoteDraft>) => {
    setInput((current) => ({ ...current, ...changes }));
    setErrors(NO_FORM_ERRORS);
  };

  const handleOptionChange = (key: string, text: string) => {
    updateInput({
      options: input.options.map((option) => (option.key === key ? { ...option, text } : option)),
    });
  };

  const handleOptionDelete = (key: string) => {
    updateInput({ options: input.options.filter((option) => option.key !== key) });
  };

  // 고른 칩을 다시 누르면 연장을 취소한다.
  const handleExtensionPress = (key: ExtensionKey) => {
    updateInput({
      deadline: key === selectedExtensionKey ? savedDeadline : addHours(savedDeadline, Number(key)),
    });
  };

  const handleSubmitPress = async () => {
    // 휠이 굴러가는 중이면 지금 보이는 값으로 확정한다 (limited 에는 휠이 없다)
    const deadline = deadlineEditorRef.current?.confirm() ?? draft.deadline;
    updateInput({ deadline });
    const formErrors = validateDraft(draft);
    if (formErrors.topic !== null || formErrors.options !== null) {
      setErrors(formErrors);
      return;
    }
    setErrors(await onSubmit({ ...draft, deadline }));
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScreenHeader
        title="투표 수정"
        onBackPress={onBackPress}
        right={
          isLimited ? null : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="수정할 수 있는 내용 안내"
              accessibilityState={{ expanded: isInfoOpen }}
              onPress={() => setIsInfoOpen((isOpen) => !isOpen)}
              hitSlop={8}
              style={styles.infoButton}
            >
              <Text style={styles.infoMark}>i</Text>
            </Pressable>
          )
        }
      />

      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
        keyboardShouldPersistTaps="handled"
      >
        {isLimited ? (
          <FormNoticeBox
            tone="locked"
            title={`${vote.votedCount}명이 이미 투표했어요`}
            description={LIMITED_DESCRIPTION}
          />
        ) : null}
        {!isLimited && isInfoOpen ? <FormNoticeBox tone="info" {...FULL_NOTICE} /> : null}

        <Text style={styles.label}>주제</Text>
        <VoteInputField
          value={draft.topic}
          placeholder="주제를 입력해주세요"
          tone={isLimited ? 'locked' : 'new'}
          maxLength={VOTE_RULES.topicMaxLength}
          hasError={errors.topic !== null}
          onChangeText={(topic) => updateInput({ topic })}
        />
        <FieldErrorText message={errors.topic} />

        <Text style={[styles.label, styles.sectionGap]}>선택지</Text>
        {draft.options.map((option, index) => {
          const isNew = option.savedId === null;
          return (
            <VoteInputField
              key={option.key}
              value={option.text}
              placeholder={isNew ? '새 선택지' : `${index + 1}번 선택지`}
              tone={isLimited && !isNew ? 'locked' : 'new'}
              optionNumber={index + 1}
              maxLength={VOTE_RULES.optionTitleMaxLength}
              onChangeText={(text) => handleOptionChange(option.key, text)}
              onDeletePress={
                draft.options.length > VOTE_RULES.minOptionCount
                  ? () => handleOptionDelete(option.key)
                  : undefined
              }
            />
          );
        })}
        <FieldErrorText message={tooManyOptionsError ?? errors.options} />
        <AddOptionButton
          isMaxReached={draft.options.length >= VOTE_RULES.maxOptionCount}
          maxOptionCount={VOTE_RULES.maxOptionCount}
          onPress={() => updateInput({ options: [...input.options, createEmptyOption()] })}
        />

        <Text style={[styles.label, styles.sectionGap]}>투표 방식</Text>
        <MultipleChoiceRow
          isEnabled={draft.isMultipleChoice}
          isLocked={isLimited}
          onToggle={(isMultipleChoice) => updateInput({ isMultipleChoice })}
        />

        <View style={[styles.deadlineLabelRow, styles.sectionGap]}>
          <Text style={styles.label}>마감 시간</Text>
          <Text style={styles.labelHint}>
            {isLimited ? '늘리기만 할 수 있어요' : '앞당기거나 늘릴 수 있어요'}
          </Text>
        </View>
        {isLimited ? (
          <>
            <DeadlineFields
              dateLabel={formatDeadlineDate(draft.deadline)}
              timeLabel={formatDeadlineTime(draft.deadline)}
              isHighlighted={draft.deadline.getTime() > savedDeadline.getTime()}
            />
            <ChipGroup
              chips={EXTENSION_CHIPS}
              selectedKey={selectedExtensionKey}
              onChipPress={handleExtensionPress}
            />
          </>
        ) : (
          <DeadlineEditor
            ref={deadlineEditorRef}
            value={input.deadline}
            now={now}
            onChange={(update) =>
              setInput((current) => ({ ...current, deadline: update(current.deadline) }))
            }
          />
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, theme.space.md) }]}>
        <Button
          label="수정 완료"
          onPress={() => void handleSubmitPress()}
          isDisabled={!hasChanges || isSubmitting || tooManyOptionsError !== null}
        />
      </View>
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
    paddingVertical: theme.space.lg,
    paddingHorizontal: theme.space.xl,
    gap: theme.space.sm,
  },
  infoButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoMark: {
    ...theme.typography.body14SemiBold,
    color: theme.color.brand.primary,
  },
  label: {
    ...theme.typography.body14Medium,
    color: theme.color.text.primary,
  },
  labelHint: {
    ...theme.typography.small12,
    color: theme.color.text.tertiary,
  },
  deadlineLabelRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: theme.space.sm,
  },
  sectionGap: {
    marginTop: 10,
  },
  footer: {
    paddingTop: theme.space.md,
    paddingHorizontal: theme.space.xl,
  },
});

export default VoteEditScreen;
