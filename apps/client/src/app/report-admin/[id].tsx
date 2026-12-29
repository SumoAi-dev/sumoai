import {
  REPORT_REASON_LABELS,
  type AdminReportDetail,
  type ReportTargetType,
} from '@sumo-ai/shared';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import {
  getAdminReport,
  postAdminReportReview,
  postAdminReportSuspend,
  postAdminReportWithdraw,
} from '@/lib/api';
import { useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/providers/ToastProvider';
import { theme } from '@/styles/theme';
import { goBackOrReplace } from '@/utils/goBackOrReplace';

const TARGET_LABEL: Record<ReportTargetType, string> = {
  ai_message: 'AI 대화',
  message: '유저 메시지',
  user: '사람 신고',
};

type Punishment = 'suspend' | 'withdraw';

const PUNISHMENT_TEXT: Record<
  Punishment,
  { title: string; description: string; confirmLabel: string }
> = {
  suspend: {
    title: '일시 정지할까요?',
    description: '로그인과 채팅이 바로 막혀요.',
    confirmLabel: '정지하기',
  },
  withdraw: {
    title: '탈퇴 처리할까요?',
    description: '개인정보를 지우고 모든 방에서 내보내요.\n되돌릴 수 없어요.',
    confirmLabel: '탈퇴 처리',
  },
};

function formatTime(value: string | null) {
  if (!value) {
    return '없음';
  }
  return new Date(value).toLocaleString('ko-KR');
}

// 신고 한 건의 스냅샷과 피신고자 처분.
export default function AdminReportDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { accessToken } = useAuth();
  const { showToast } = useToast();
  const [report, setReport] = useState<AdminReportDetail | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isActing, setIsActing] = useState(false);
  const [punishment, setPunishment] = useState<Punishment | null>(null);
  // 조회를 시작하거나 처분이 끝날 때마다 올린다. 번호가 달라진 옛 조회 응답은 버려서 처분 결과를 덮지 않는다.
  const loadVersion = useRef(0);

  useEffect(() => {
    if (!accessToken || !id) {
      return undefined;
    }
    loadVersion.current += 1;
    const version = loadVersion.current;
    let isMounted = true;
    const isCurrent = () => isMounted && version === loadVersion.current;
    getAdminReport(accessToken, id)
      .then((body) => {
        if (isCurrent()) {
          setReport(body.report);
          setErrorText(null);
        }
        return undefined;
      })
      .catch(() => {
        if (isCurrent()) {
          setErrorText('신고를 불러오지 못했어요.');
        }
      });
    return () => {
      isMounted = false;
    };
  }, [accessToken, id]);

  const runAction = async (action: 'review' | Punishment) => {
    if (!accessToken || !id || isActing) {
      return;
    }
    setIsActing(true);
    try {
      const body =
        action === 'review'
          ? await postAdminReportReview(accessToken, id)
          : action === 'suspend'
            ? await postAdminReportSuspend(accessToken, id)
            : await postAdminReportWithdraw(accessToken, id);
      loadVersion.current += 1;
      setReport(body.report);
      setErrorText(null);
      showToast(
        action === 'review'
          ? '확인 완료로 바꿨어요'
          : action === 'suspend'
            ? '일시 정지했어요'
            : '탈퇴 처리했어요',
      );
    } catch {
      showToast('처리하지 못했어요. 다시 시도해 주세요.');
    } finally {
      setIsActing(false);
    }
  };

  const handlePunishCancel = () => setPunishment(null);
  const handlePunishConfirm = () => {
    if (!punishment || isActing) {
      return;
    }
    setPunishment(null);
    void runAction(punishment);
  };

  const canPunish =
    report?.reportedUser !== null &&
    report?.reportedUser !== undefined &&
    !report.reportedUser.isWithdrawn;

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => goBackOrReplace('/report-admin')}>
          <Text style={styles.back}>목록</Text>
        </Pressable>
        <Text style={styles.title} accessibilityRole="header">
          신고 내용
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        {errorText && <Text style={styles.note}>{errorText}</Text>}
        {report && (
          <>
            <Text style={styles.kind}>{TARGET_LABEL[report.targetType]}</Text>
            <Text style={styles.line}>상태: {report.status === 'open' ? '미확인' : '확인함'}</Text>
            <Text style={styles.line}>
              사유: {report.reason ? REPORT_REASON_LABELS[report.reason] : '사유 없음'}
            </Text>
            <Text style={styles.line}>신고 시각: {formatTime(report.createdAt)}</Text>
            <Text style={styles.line}>확인 시각: {formatTime(report.reviewedAt)}</Text>
            <Text style={styles.line}>신고자: {report.reporterNickname ?? '알 수 없음'}</Text>
            <Text style={styles.line}>
              피신고자:{' '}
              {report.reportedUser
                ? `${report.reportedUser.nickname ?? '탈퇴한 사용자'}${
                    report.reportedUser.isSuspended ? ' · 정지됨' : ''
                  }${report.reportedUser.isWithdrawn ? ' · 탈퇴됨' : ''}`
                : report.reportedNickname
                  ? `${report.reportedNickname} · 계정 확인 안 됨`
                  : '없음'}
            </Text>
            <Text style={styles.line}>방: {report.roomTitle ?? '없음'}</Text>

            <Text style={styles.section}>앞 대화</Text>
            {report.snapshot.before.length === 0 ? (
              <Text style={styles.note}>없음</Text>
            ) : (
              report.snapshot.before.map((line, index) => (
                <Text key={`before-${index}`} style={styles.chat}>
                  {line.author}: {line.content}
                </Text>
              ))
            )}

            <Text style={styles.section}>신고된 내용</Text>
            <Text style={styles.chat}>
              {report.snapshot.target.author ? `${report.snapshot.target.author}: ` : ''}
              {report.snapshot.target.content ?? '(내용 없음)'}
            </Text>

            <Text style={styles.section}>뒤 대화</Text>
            {report.snapshot.after.length === 0 ? (
              <Text style={styles.note}>없음</Text>
            ) : (
              report.snapshot.after.map((line, index) => (
                <Text key={`after-${index}`} style={styles.chat}>
                  {line.author}: {line.content}
                </Text>
              ))
            )}

            <View style={[styles.actions, isActing && styles.actionsBusy]}>
              <Pressable
                accessibilityRole="button"
                disabled={isActing}
                onPress={() => void runAction('review')}
                style={styles.secondaryButton}
              >
                <Text style={styles.secondaryText}>확인 완료</Text>
              </Pressable>
              {canPunish && (
                <>
                  <Pressable
                    accessibilityRole="button"
                    disabled={isActing}
                    onPress={() => setPunishment('suspend')}
                    style={styles.secondaryButton}
                  >
                    <Text style={styles.secondaryText}>일시 정지</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    disabled={isActing}
                    onPress={() => setPunishment('withdraw')}
                    style={styles.dangerButton}
                  >
                    <Text style={styles.dangerText}>탈퇴 처리</Text>
                  </Pressable>
                </>
              )}
            </View>
          </>
        )}
      </ScrollView>

      {punishment && (
        <ConfirmDialog
          isVisible
          title={PUNISHMENT_TEXT[punishment].title}
          description={`대상: ${report?.reportedUser?.nickname ?? '알 수 없음'}\n${PUNISHMENT_TEXT[punishment].description}`}
          cancelLabel="취소"
          confirmLabel={PUNISHMENT_TEXT[punishment].confirmLabel}
          cancelVariant="muted"
          confirmVariant="danger"
          onCancel={handlePunishCancel}
          onConfirm={handlePunishConfirm}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.color.bg.surface },
  header: { paddingHorizontal: 20, paddingVertical: 12, gap: 8 },
  back: { ...theme.typography.body15, color: theme.color.brand.primary },
  title: { ...theme.typography.title22, color: theme.color.text.primary },
  body: { paddingHorizontal: 20, paddingBottom: 40, gap: 6 },
  kind: { ...theme.typography.caption13Medium, color: theme.color.brand.primary },
  line: { ...theme.typography.body15, color: theme.color.text.primary },
  section: {
    ...theme.typography.body15Medium,
    marginTop: 12,
    color: theme.color.text.primary,
  },
  chat: {
    ...theme.typography.body15,
    padding: 10,
    borderRadius: 10,
    backgroundColor: theme.color.bg.neutral,
    color: theme.color.text.secondary,
  },
  note: { ...theme.typography.body15, color: theme.color.text.tertiary },
  actions: { marginTop: 18, gap: 8 },
  actionsBusy: { opacity: 0.5 },
  secondaryButton: {
    height: 48,
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.color.bg.muted,
  },
  secondaryText: { ...theme.typography.body15Medium, color: theme.color.text.primary },
  dangerButton: {
    height: 48,
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.color.status.error,
  },
  dangerText: { ...theme.typography.body15Medium, color: theme.color.text.onDark },
});
