import { VOTE_RULES } from '@sumo-ai/shared';
import { useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '@/components/ui/Button';
import ScreenHeader from '@/components/ui/ScreenHeader';
import AddOptionButton from '@/screens/vote/components/form/AddOptionButton';
import DeadlineEditor, {
  type DeadlineEditorHandle,
} from '@/screens/vote/components/form/DeadlineEditor';
import FieldErrorText from '@/screens/vote/components/form/FieldErrorText';
import MultipleChoiceRow from '@/screens/vote/components/form/MultipleChoiceRow';
import VoteInputField from '@/screens/vote/components/form/VoteInputField';
import { getQuickChipDeadline } from '@/screens/vote/quickDeadline';
import {
  createEmptyOption,
  NO_FORM_ERRORS,
  validateDraft,
  type VoteDraft,
  type VoteFormErrors,
} from '@/screens/vote/voteForm';
import { theme } from '@/styles/theme';

interface VoteCreateScreenProps {
  // 달력의 오늘 · 빠른 선택 칩 계산 기준
  now: Date;
  isSubmitting: boolean;
  onBackPress: () => void;
  // 서버가 입력을 거절하면 칸별 문구를 돌려준다
  onSubmit: (draft: VoteDraft) => Promise<VoteFormErrors>;
}

// 투표 만들기. 빈 칸에서 시작한다.
// TODO: AI 투표 초안 API(명세 27)가 생기면 AI 가 채운 값과 「AI가 채팅을 읽고 만들었어요」 안내
//       (AiTipButton · FormNoticeBox tone="ai")를 여기에 붙인다.
function VoteCreateScreen({ now, isSubmitting, onBackPress, onSubmit }: VoteCreateScreenProps) {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const deadlineEditorRef = useRef<DeadlineEditorHandle>(null);

  const [topic, setTopic] = useState('');
  const [options, setOptions] = useState(() => [createEmptyOption(), createEmptyOption()]);
  const [isMultipleChoice, setIsMultipleChoice] = useState(false);
  // 처음 마감은 다음 날 00:00. 칩을 켰다가 끄면 이 값으로 돌아온다.
  const [initialDeadline] = useState(() => getQuickChipDeadline('tonight', now));
  const [pickedDeadline, setPickedDeadline] = useState(initialDeadline);
  const [errors, setErrors] = useState(NO_FORM_ERRORS);

  const handleTopicChange = (text: string) => {
    setTopic(text);
    setErrors((current) => ({ ...current, topic: null }));
  };

  const handleOptionChange = (key: string, text: string) => {
    setOptions((current) =>
      current.map((option) => (option.key === key ? { ...option, text } : option)),
    );
    setErrors((current) => ({ ...current, options: null }));
  };

  const showErrors = (nextErrors: VoteFormErrors) => {
    setErrors(nextErrors);
    if (nextErrors.topic !== null) {
      scrollRef.current?.scrollTo({ y: 0 });
    }
  };

  const handleSubmitPress = async () => {
    const deadline = deadlineEditorRef.current?.confirm() ?? pickedDeadline;
    setPickedDeadline(deadline);
    const formErrors = validateDraft({ topic, options });
    if (formErrors.topic !== null || formErrors.options !== null) {
      showErrors(formErrors);
      return;
    }
    showErrors(await onSubmit({ topic, options, isMultipleChoice, deadline }));
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScreenHeader title="투표 만들기" onBackPress={onBackPress} />

      <ScrollView
        ref={scrollRef}
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.label}>주제</Text>
        <VoteInputField
          value={topic}
          placeholder="주제를 입력해주세요"
          tone="new"
          maxLength={VOTE_RULES.topicMaxLength}
          hasError={errors.topic !== null}
          onChangeText={handleTopicChange}
        />
        <FieldErrorText message={errors.topic} />

        <Text style={[styles.label, styles.sectionGap]}>선택지</Text>
        {options.map((option, index) => (
          <VoteInputField
            key={option.key}
            value={option.text}
            placeholder={`${index + 1}번 선택지`}
            tone="new"
            optionNumber={index + 1}
            maxLength={VOTE_RULES.optionTitleMaxLength}
            onChangeText={(text) => handleOptionChange(option.key, text)}
            onDeletePress={() =>
              setOptions((current) => current.filter((item) => item.key !== option.key))
            }
            canDelete={options.length > VOTE_RULES.minOptionCount}
          />
        ))}
        <FieldErrorText message={errors.options} />
        <AddOptionButton
          isMaxReached={options.length >= VOTE_RULES.maxOptionCount}
          maxOptionCount={VOTE_RULES.maxOptionCount}
          onPress={() => setOptions((current) => [...current, createEmptyOption()])}
        />

        <Text style={[styles.label, styles.sectionGap]}>투표 방식</Text>
        <MultipleChoiceRow
          isEnabled={isMultipleChoice}
          isLocked={false}
          onToggle={setIsMultipleChoice}
        />

        <Text style={[styles.label, styles.sectionGap]}>마감 시간</Text>
        <DeadlineEditor
          ref={deadlineEditorRef}
          value={pickedDeadline}
          resetValue={initialDeadline}
          now={now}
          onChange={setPickedDeadline}
        />
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, theme.space.md) }]}>
        <Button
          label="투표 생성하기"
          onPress={() => void handleSubmitPress()}
          isDisabled={isSubmitting}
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
  label: {
    ...theme.typography.body14Medium,
    color: theme.color.text.primary,
  },
  sectionGap: {
    marginTop: 10,
  },
  footer: {
    paddingTop: theme.space.md,
    paddingHorizontal: theme.space.xl,
  },
});

export default VoteCreateScreen;
