// 로그에 남길 때 이메일을 가린다. 'admin@example.com' → 'a***@example.com'
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  return `${email.slice(0, 1)}***${email.slice(at)}`;
}
