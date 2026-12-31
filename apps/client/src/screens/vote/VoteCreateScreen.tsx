import { VOTE_RULES } from '@sumo-ai/shared';
import { useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '@/components/ui/Button';
import ScreenHeader from '@/components/ui/ScreenHeader';
import AddOptionButton from '@/screens/vote/components/form/AddOptionButton';
import AiTipButton from '@/screens/vote/components/form/AiTipButton';
import DeadlineEditor, {
  type DeadlineEditorHandle,
} from '@/screens/vote/components/form/DeadlineEditor';
import FieldErrorText from '@/screens/vote/components/form/FieldErrorText';
import FormNoticeBox from '@/screens/vote/components/form/FormNoticeBox';
import MultipleChoiceRow from '@/screens/vote/components/form/MultipleChoiceRow';
import VoteInputField from '@/screens/vote/components/form/VoteInputField';
import { getQuickChipDeadline } from '@/screens/vote/quickDeadline';
import type { VoteAiDraft } from '@/screens/vote/voteAiDraft';
import {
  createEmptyOption,
  createOptions,
  NO_FORM_ERRORS,
  validateDraft,
  type VoteDraft,
  type VoteFormErrors,
} from '@/screens/vote/voteForm';
import { theme } from '@/styles/theme';

interface VoteCreateScreenProps {
  // 달력의 오늘 · 빠른 선택 칩 계산 기준
  now: Date;
  // AI 질문으로 채운 초안. 없으면 null (빈 칸에서 시작한다). 처음 한 번만 쓴다.
  aiDraft: VoteAiDraft | null;
  isSubmitting: boolean;
  onBackPress: () => void;
  // 서버가 입력을 거절하면 칸별 문구를 돌려준다
  onSubmit: (draft: VoteDraft) => Promise<VoteFormErrors>;
}

// 투표 만들기. 빈 칸에서 시작하고, AI 초안이 있으면 채운 채로 시작한다 (AI 가 채운 칸은 연파랑).
function VoteCreateScreen({
  now,
  aiDraft,
  isSubmitting,
  onBackPress,
  onSubmit,
}: VoteCreateScreenProps) {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const deadlineEditorRef = useRef<DeadlineEditorHandle>(null);

  const [topic, setTopic] = useState(aiDraft?.topic ?? '');
  const [initialOptions] = useState(() => createOptions(aiDraft?.optionTitles ?? []));
  const [options, setOptions] = useState(initialOptions);
  const [isTipOpen, setIsTipOpen] = useState(true);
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
        {aiDraft && isTipOpen ? (
          <FormNoticeBox
            tone="ai"
            title="AI가 채팅을 읽고 만들었어요"
            description={aiDraft.reason ?? '확인하고 고친 뒤 투표를 만들어 주세요.'}
          />
        ) : null}

        <View style={styles.labelRow}>
          <Text style={styles.label}>주제</Text>
          {aiDraft ? (
            <AiTipButton isOpen={isTipOpen} onPress={() => setIsTipOpen((current) => !current)} />
          ) : null}
        </View>
        <VoteInputField
          value={topic}
          placeholder="주제를 입력해주세요"
          tone={aiDraft ? 'ai' : 'new'}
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
            tone={
              initialOptions.some((initial) => initial.key === option.key && initial.text !== '')
                ? 'ai'
                : 'new'
            }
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
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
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

export default VoteCreateScreen;
