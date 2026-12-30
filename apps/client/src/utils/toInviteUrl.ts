const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL ?? 'http://localhost:8081';

export function toInviteUrl(inviteCode: string): string {
  return `${WEB_URL}/invite/${encodeURIComponent(inviteCode)}`;
}
