import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '@/components/ui/Button';
import ScreenHeader from '@/components/ui/ScreenHeader';
import AddOptionButton from '@/screens/vote/components/form/AddOptionButton';
import ChipGroup, { type Chip } from '@/screens/vote/components/form/ChipGroup';
import DeadlineFields from '@/screens/vote/components/form/DeadlineFields';
import FormNoticeBox from '@/screens/vote/components/form/FormNoticeBox';
import MultipleChoiceRow from '@/screens/vote/components/form/MultipleChoiceRow';
import VoteInputField from '@/screens/vote/components/form/VoteInputField';
import { addHours, formatDeadlineDate, formatDeadlineTime } from '@/screens/vote/deadlineFormat';
import {
  MAX_OPTION_COUNT,
  type VoteEditForm,
  type VoteFormOption,
} from '@/screens/vote/voteFormMock';
import { theme } from '@/styles/theme';

type ExtensionKey = '1' | '3' | '24';

const EXTENSION_CHIPS: readonly Chip<ExtensionKey>[] = [
  { key: '1', label: '1시간 연장' },
  { key: '3', label: '3시간 연장' },
  { key: '24', label: '하루 연장' },
];

const LOCKED_DESCRIPTION =
  '주제, 기존 선택지, 투표 방식은 바꿀 수 없어요. 선택지를 더하거나 마감 시간을 늘릴 수는 있어요.';

// 화면 상태를 쓰지 않는 버튼 동작. 지금은 어디로 가야 하는지 기록만 한다.
function handleBackPress() {
  console.log('[edit.back] 투표 상세로 돌아가기 (바꾼 내용은 버림)');
}

interface VoteEditScreenProps {
  form: VoteEditForm;
}

// 투표가 시작된 뒤의 수정 화면. 선택지 추가와 마감 연장만 된다.
function VoteEditScreen({ form }: VoteEditScreenProps) {
  const insets = useSafeAreaInsets();

  const [addedOptions, setAddedOptions] = useState<VoteFormOption[]>([]);
  // 고른 연장 칩. 같은 칩을 다시 누르면 취소한다.
  const [extensionKey, setExtensionKey] = useState<ExtensionKey | null>(null);

  const optionCount = form.options.length + addedOptions.length;
  const extensionHours = extensionKey === null ? 0 : Number(extensionKey);
  const deadline = addHours(form.deadline, extensionHours);
  // 시안처럼 빈 선택지 칸을 더하기만 해도 "바뀜"으로 본다.
  const hasChanges = addedOptions.length > 0 || extensionHours > 0;

  const handleOptionAdd = () => {
    setAddedOptions((current) =>
      form.options.length + current.length < MAX_OPTION_COUNT
        ? [...current, { id: `new-${Date.now()}`, text: '', tone: 'new' }]
        : current,
    );
  };

  const handleOptionChange = (optionId: string, text: string) => {
    setAddedOptions((current) =>
      current.map((option) => (option.id === optionId ? { ...option, text } : option)),
    );
  };

  const handleOptionDelete = (optionId: string) => {
    setAddedOptions((current) => current.filter((option) => option.id !== optionId));
  };

  const handleExtensionPress = (key: ExtensionKey) => {
    setExtensionKey((current) => (current === key ? null : key));
  };

  const handleSubmitPress = () => {
    console.log('[edit.submit] 수정 완료', { addedOptions, extensionHours });
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScreenHeader title="투표 수정" onBackPress={handleBackPress} />

      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
        keyboardShouldPersistTaps="handled"
      >
        <FormNoticeBox
          tone="locked"
          title={`${form.votedCount}명이 이미 투표했어요`}
          description={LOCKED_DESCRIPTION}
        />

        <Text style={styles.label}>주제</Text>
        <VoteInputField value={form.topic} placeholder="주제" tone="locked" />

        <Text style={[styles.label, styles.sectionGap]}>선택지</Text>
        {form.options.map((option, index) => (
          <VoteInputField
            key={option.id}
            value={option.text}
            placeholder={`${index + 1}번 선택지`}
            tone="locked"
            optionNumber={index + 1}
          />
        ))}
        {addedOptions.map((option, index) => (
          <VoteInputField
            key={option.id}
            value={option.text}
            placeholder="새 선택지"
            tone="new"
            optionNumber={form.options.length + index + 1}
            onChangeText={(text) => handleOptionChange(option.id, text)}
            onDeletePress={() => handleOptionDelete(option.id)}
          />
        ))}
        <AddOptionButton
          isMaxReached={optionCount >= MAX_OPTION_COUNT}
          maxOptionCount={MAX_OPTION_COUNT}
          onPress={handleOptionAdd}
        />

        <Text style={[styles.label, styles.sectionGap]}>투표 방식</Text>
        <MultipleChoiceRow isEnabled={form.isMultipleChoice} isLocked />

        <View style={[styles.deadlineLabelRow, styles.sectionGap]}>
          <Text style={styles.label}>마감 시간</Text>
          <Text style={styles.labelHint}>늘리기만 할 수 있어요</Text>
        </View>
        <DeadlineFields
          dateLabel={formatDeadlineDate(deadline)}
          timeLabel={formatDeadlineTime(deadline)}
          isHighlighted={extensionHours > 0}
        />
        <ChipGroup
          chips={EXTENSION_CHIPS}
          selectedKey={extensionKey}
          onChipPress={handleExtensionPress}
        />
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, theme.space.md) }]}>
        <Button label="수정 완료" onPress={handleSubmitPress} isDisabled={!hasChanges} />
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
