import { StyleSheet, Text, View } from 'react-native';
import AiMarkIcon from '@/components/ui/icons/AiMarkIcon';
import LockIcon from '@/components/ui/icons/LockIcon';
import { theme } from '@/styles/theme';

// ai: AI 가 만들었다는 안내 (연파랑) · locked: 이미 투표가 시작돼 못 바꾼다는 안내 (회색)
type FormNoticeTone = 'ai' | 'locked';

interface FormNoticeBoxProps {
  tone: FormNoticeTone;
  title: string;
  description: string;
}

function FormNoticeBox({ tone, title, description }: FormNoticeBoxProps) {
  const isAi = tone === 'ai';

  return (
    <View style={[styles.box, isAi ? styles.boxAi : styles.boxLocked]}>
      <View style={styles.icon}>
        {isAi ? <AiMarkIcon /> : <LockIcon color={theme.color.text.tertiary} />}
      </View>
      <View style={styles.texts}>
        <Text style={[styles.title, isAi ? styles.titleAi : styles.titleLocked]}>{title}</Text>
        <Text style={styles.description}>{description}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: theme.space.md,
    paddingHorizontal: 14,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    marginBottom: theme.space.xs,
  },
  boxAi: {
    backgroundColor: theme.color.brand.primarySoft,
    borderColor: theme.color.brand.primaryBorder,
  },
  boxLocked: {
    backgroundColor: theme.color.bg.subtle,
    borderColor: theme.color.border.divider,
  },
  icon: {
    marginTop: 2,
  },
  texts: {
    flex: 1,
  },
  title: {
    ...theme.typography.caption13Medium,
  },
  titleAi: {
    color: theme.color.brand.primary,
  },
  titleLocked: {
    color: theme.color.text.primary,
  },
  description: {
    ...theme.typography.caption13,
    color: theme.color.text.secondary,
  },
});

export default FormNoticeBox;
