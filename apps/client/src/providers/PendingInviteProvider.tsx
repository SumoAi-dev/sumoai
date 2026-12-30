// 로그인하고 방 참여할 때 방 참여 코드에 대해 기억해야 하기 때문에
// Context 사용해서 전역으로 기억하게 함

import { createContext, useContext, useState, type ReactNode } from 'react';

interface PendingInviteContextValue {
  // "로그인하고 참여하기"를 누른 초대 코드. 없으면 null
  pendingInviteCode: string | null;
  savePendingInvite: (inviteCode: string) => void;
  clearPendingInvite: () => void;
}

const PendingInviteContext = createContext<PendingInviteContextValue | null>(null);

interface PendingInviteProviderProps {
  children: ReactNode;
}

function PendingInviteProvider({ children }: PendingInviteProviderProps) {
  // 코드
  const [pendingInviteCode, setPendingInviteCode] = useState<string | null>(null);

  const savePendingInvite = (inviteCode: string) => {
    setPendingInviteCode(inviteCode);
  };
  const clearPendingInvite = () => setPendingInviteCode(null);
  return (
    <PendingInviteContext value={{ pendingInviteCode, savePendingInvite, clearPendingInvite }}>
      {children}
    </PendingInviteContext>
  );
}

export function usePendingInvite(): PendingInviteContextValue {
  const value = useContext(PendingInviteContext);
  if (value === null) {
    throw new Error('usePendingInvite 는 PendingInviteProvider 안에서만 쓸 수 있다.');
  }
  return value;
}

export default PendingInviteProvider;
