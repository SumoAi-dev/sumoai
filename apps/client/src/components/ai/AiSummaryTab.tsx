import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Avatar from '@/components/ai/Avatar';
import EmphasisText from '@/components/ai/EmphasisText';
import Icon from '@/components/ai/Icon';
import { theme } from '@/styles/theme';

export type DecidedItem = { key: string; label: string; value: string };

export type OpenItemOption = { label: string; description: string };

export type OpenItem = {
  id: string;
  label: string;
  chip: string;
  question: string;
  reason: string;
  evidence: string;
  options: OpenItemOption[];
  status: 'open' | 'voting' | 'decided';
  voteId: string | null;
};

export type SummaryRow = { label: string; value: string };

export type MemberSummary = { name: string; messageCount: number; summary: string; isMe: boolean };

export type Summary = {
  version: number;
  status: 'idle' | 'analyzing' | 'failed';
  analyzedAt: string | null;
  messageCount: number;
  memberCount: number;
  pendingMessageCount: number;
  decided: DecidedItem[];
  open: OpenItem[];
  todos: { member: string; task: string }[];
  others: string[];
  details: SummaryRow[];
  members: MemberSummary[];
};

// AI 시트의 '요약' 탭: ① 전체 정리(접기 · 펼치기) ② 사람별 요약(접기 · 펼치기)
// 시안: AI 진행 · 요약 (사람별 접힘 · 펼침 · 전체 정리 펼침) / 빈 화면 · 요약
type AiSummaryTabProps = {
  summary: Summary;
  onSummarize: () => void;
};

// 접혔을 때 사람별 요약을 몇 명까지 보여 줄지. 그다음 한 명은 흐리게 보인다.
const COLLAPSED_MEMBER_COUNT = 3;

function AiSummaryTab({ summary, onSummarize }: AiSummaryTabProps) {
  const insets = useSafeAreaInsets();
  const [isAllOpen, setIsAllOpen] = useState(false);
  const [isMembersOpen, setIsMembersOpen] = useState(false);

  if (summary.analyzedAt === null) {
    return (
      <View style={styles.empty}>
        <View style={styles.emptyIcon}>
          {[12, 12, 7].map((width, index) => (
            <View key={index} style={[styles.emptyLine, { width }]} />
          ))}
        </View>
        <Text style={styles.emptyTitle}>정리된 내용이 아직 없습니다.</Text>
        <Text style={styles.emptyBody}>
          대화가 쌓이면 AI가{'\n'}사람별 요약과 전체 정리를 만들어 줘요.
        </Text>
        <Pressable onPress={onSummarize} accessibilityRole="button" style={styles.emptyButton}>
          <Text style={styles.emptyButtonText}>지금 정리하기</Text>
        </Pressable>
      </View>
    );
  }

  const baseRows: SummaryRow[] = [
    { label: '정해짐', value: summary.decided.map((item) => item.value).join(' · ') },
    { label: '논의 중', value: summary.open.map((item) => item.label).join(' · ') },
    {
      label: '할 일',
      value: summary.todos.map((todo) => `**${todo.member}** ${todo.task}`).join(' · '),
    },
    { label: '기타 대화', value: summary.others.join(' · ') },
  ].filter((row) => row.value !== '');
  const rows = isAllOpen ? [...baseRows, ...summary.details] : baseRows;

  const visibleMembers = isMembersOpen
    ? summary.members
    : summary.members.slice(0, COLLAPSED_MEMBER_COUNT);
  const fadedMember = isMembersOpen ? undefined : summary.members[COLLAPSED_MEMBER_COUNT];
  const memberChevron = isMembersOpen ? 'chevronUp' : 'chevronDown';

  return (
    <>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <SectionTitle
          number={1}
          title="전체 정리"
          note={`메시지 ${summary.messageCount}개를 합쳐서`}
        />
        <View style={styles.allCard}>
          {rows.map((row, index) => (
            <View
              key={row.label}
              style={[styles.allRow, index < rows.length - 1 && styles.allRowDivider]}
            >
              <Text style={styles.allLabel}>{row.label}</Text>
              <EmphasisText text={row.value} style={styles.allValue} />
            </View>
          ))}
          {summary.details.length > 0 && (
            <Pressable
              onPress={() => setIsAllOpen((isOpen) => !isOpen)}
              accessibilityRole="button"
              accessibilityLabel={isAllOpen ? '전체 정리 접기' : '전체 정리 펼치기'}
              style={styles.allToggle}
            >
              <Icon
                name={isAllOpen ? 'chevronUp' : 'chevronDown'}
                size={16}
                color={theme.color.brand.primary}
                strokeWidth={2.2}
              />
            </Pressable>
          )}
        </View>

        <Pressable
          onPress={() => setIsMembersOpen((isOpen) => !isOpen)}
          accessibilityRole="button"
          accessibilityLabel={isMembersOpen ? '사람별 요약 접기' : '사람별 요약 펼치기'}
          style={styles.memberHeader}
        >
          <View style={styles.flex}>
            <SectionTitle number={2} title="사람별 요약" note="한 사람씩 요약" />
          </View>
          <View style={styles.memberToggle}>
            <Icon
              name={memberChevron}
              size={16}
              color={theme.color.text.tertiary}
              strokeWidth={2.2}
            />
          </View>
        </Pressable>
        <View style={styles.members}>
          {visibleMembers.map((member, index) => (
            <MemberRow key={member.name} member={member} hasDivider={index > 0} />
          ))}
          {fadedMember && (
            <Pressable
              onPress={() => setIsMembersOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="사람별 요약 더 보기"
              style={styles.faded}
            >
              <MemberRow member={fadedMember} hasDivider />
              <View style={styles.fadeCover} pointerEvents="none" />
            </Pressable>
          )}
        </View>
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, theme.space.md) }]}>
        <Text style={styles.footerText}>
          메시지 {summary.messageCount}개 모두 기록 · {summary.memberCount}명 모두 이야기했어요
        </Text>
      </View>
    </>
  );
}

function SectionTitle({ number, title, note }: { number: number; title: string; note: string }) {
  return (
    <Text style={styles.sectionTitle}>
      <Text style={styles.sectionNumber}>{number} </Text>
      {title}
      <Text style={styles.sectionNote}> · {note}</Text>
    </Text>
  );
}

function MemberRow({ member, hasDivider }: { member: MemberSummary; hasDivider: boolean }) {
  return (
    <View style={[styles.memberRow, hasDivider && styles.memberDivider]}>
      <Avatar label={member.name} tone={member.isMe ? 'me' : 'member'} />
      <View style={styles.flex}>
        <Text style={styles.memberMeta}>
          {member.name} · 메시지 {member.messageCount}개
        </Text>
        <Text style={styles.memberSummary}>{member.summary}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  scroll: { flex: 1 },
  content: {
    paddingTop: 14,
    paddingHorizontal: 20,
    paddingBottom: theme.space.md,
    gap: theme.space.md,
  },
  sectionTitle: { ...theme.typography.caption13Medium, color: theme.color.text.primary },
  sectionNumber: { color: theme.color.brand.primary },
  sectionNote: { ...theme.typography.caption13, color: theme.color.text.placeholder },
  allCard: {
    paddingTop: theme.space.xs,
    paddingHorizontal: 14,
    paddingBottom: 14,
    marginBottom: 14,
    borderWidth: 1.5,
    borderColor: theme.color.brand.primary,
    backgroundColor: theme.color.brand.primarySoft,
    borderRadius: theme.radius.md,
  },
  allRow: { flexDirection: 'row', gap: 10, paddingVertical: 6 },
  allRowDivider: { borderBottomWidth: 1, borderBottomColor: theme.color.brand.primaryLine },
  allLabel: { ...theme.typography.caption13, width: 56, color: theme.color.text.tertiary },
  allValue: {
    ...theme.typography.caption13,
    flex: 1,
    minWidth: 0,
    color: theme.color.text.primary,
  },
  allToggle: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: -15,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: theme.color.brand.primary,
    backgroundColor: theme.color.bg.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberHeader: {
    marginTop: theme.space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: theme.space.sm,
    borderTopWidth: 1,
    borderTopColor: theme.color.border.divider,
  },
  memberToggle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.color.border.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  members: { marginTop: -theme.space.sm },
  memberRow: { flexDirection: 'row', gap: 10, paddingVertical: theme.space.sm },
  memberDivider: { borderTopWidth: 1, borderTopColor: theme.color.border.divider },
  memberMeta: { ...theme.typography.small12, color: theme.color.text.tertiary },
  memberSummary: { ...theme.typography.caption13, marginTop: 3, color: theme.color.text.primary },
  faded: { height: 52, overflow: 'hidden' },
  // 시안은 아래로 갈수록 하얘지는 그라디언트. 웹에서 안 그려져서 반투명 흰 덮개로 대신했다.
  fadeCover: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(255,255,255,.65)' },
  footer: {
    paddingTop: theme.space.md,
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderTopColor: theme.color.border.divider,
  },
  footerText: {
    ...theme.typography.small12,
    textAlign: 'center',
    color: theme.color.text.tertiary,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.space.xxl,
    paddingBottom: 80,
  },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: theme.color.brand.primary,
    justifyContent: 'center',
    paddingLeft: 17,
    gap: 4,
  },
  emptyLine: { height: 1.8, borderRadius: 1, backgroundColor: theme.color.text.onDark },
  emptyTitle: {
    ...theme.typography.body16SemiBold,
    marginTop: 14,
    color: theme.color.text.primary,
  },
  emptyBody: {
    ...theme.typography.caption13,
    marginTop: 6,
    textAlign: 'center',
    color: theme.color.text.tertiary,
  },
  emptyButton: {
    marginTop: 14,
    height: 44,
    paddingHorizontal: 20,
    justifyContent: 'center',
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.color.brand.primaryBorder,
    backgroundColor: theme.color.brand.primarySoft,
  },
  emptyButtonText: { ...theme.typography.body14Medium, color: theme.color.brand.primary },
});

export default AiSummaryTab;
