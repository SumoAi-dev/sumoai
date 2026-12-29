import {
  REPORT_REASON_LABELS,
  type AdminReportListItem,
  type ReportTargetType,
} from '@sumo-ai/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getAdminReports } from '@/lib/api';
import { toAppError } from '@/lib/appError';
import { useAuth } from '@/providers/AuthProvider';
import { theme } from '@/styles/theme';
import { goBackOrReplace } from '@/utils/goBackOrReplace';

const TARGET_LABEL: Record<ReportTargetType, string> = {
  ai_message: 'AI 대화',
  message: '유저 메시지',
  user: '사람 신고',
};

function formatTime(value: string) {
  return new Date(value).toLocaleString('ko-KR', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// 쌓인 신고 목록. 한 줄을 누르면 스냅샷과 처분 화면으로 간다.
export default function AdminReportsScreen() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const [reports, setReports] = useState<AdminReportListItem[]>([]);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // 상세에서 처리하고 돌아오면 상태가 바뀌어 있으므로, 화면이 다시 보일 때마다 불러온다.
  const loadReports = useCallback(() => {
    if (!accessToken) {
      return undefined;
    }
    let isCurrent = true;
    getAdminReports(accessToken)
      .then((body) => {
        if (isCurrent) {
          setReports(body.reports);
          setErrorText(null);
        }
        return undefined;
      })
      .catch((error: unknown) => {
        if (!isCurrent) {
          return;
        }
        const appError = toAppError(error);
        setErrorText(
          appError.kind === 'forbidden'
            ? '관리자만 볼 수 있어요.'
            : '신고 목록을 불러오지 못했어요.',
        );
      })
      .finally(() => {
        if (isCurrent) {
          setIsLoading(false);
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [accessToken]);
  useFocusEffect(loadReports);

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => goBackOrReplace('/my-info')}>
          <Text style={styles.back}>뒤로</Text>
        </Pressable>
        <Text style={styles.title} accessibilityRole="header">
          신고 관리
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.list}>
        {isLoading && <Text style={styles.note}>불러오는 중이에요</Text>}
        {errorText && <Text style={styles.note}>{errorText}</Text>}
        {!isLoading && !errorText && reports.length === 0 && (
          <Text style={styles.note}>아직 신고가 없어요</Text>
        )}
        {reports.map((report) => (
          <Pressable
            key={report.id}
            accessibilityRole="button"
            onPress={() =>
              router.push({ pathname: '/report-admin/[id]', params: { id: report.id } })
            }
            style={styles.card}
          >
            <View style={styles.row}>
              <Text style={styles.kind}>{TARGET_LABEL[report.targetType]}</Text>
              <Text style={styles.status}>{report.status === 'open' ? '미확인' : '확인함'}</Text>
            </View>
            <Text style={styles.preview} numberOfLines={2}>
              {report.preview}
            </Text>
            <Text style={styles.meta}>
              {report.reason ? REPORT_REASON_LABELS[report.reason] : '사유 없음'} ·{' '}
              {report.roomTitle ?? '방 없음'} · {formatTime(report.createdAt)}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.color.bg.surface },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 8,
  },
  back: { ...theme.typography.body15, color: theme.color.brand.primary },
  title: { ...theme.typography.title22, color: theme.color.text.primary },
  list: { paddingHorizontal: 20, paddingBottom: 32, gap: 10 },
  note: { ...theme.typography.body15, color: theme.color.text.tertiary },
  card: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: theme.color.bg.neutral,
    gap: 6,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  kind: { ...theme.typography.caption13Medium, color: theme.color.brand.primary },
  status: { ...theme.typography.caption13, color: theme.color.text.tertiary },
  preview: { ...theme.typography.body15, color: theme.color.text.primary },
  meta: { ...theme.typography.small12, color: theme.color.text.placeholder },
});
