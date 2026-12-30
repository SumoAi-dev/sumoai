// react native 에는 서버 랜더링이 없어서 분기로 생각하지 않아도 됨.
// 그래서 브라우저 측면에서만 생각

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import AuthProvider from '@/providers/AuthProvider';
import ProfileProvider from '@/providers/ProfileProvider';
import SignupProvider from '@/providers/SignupProvider';
import SocketProvider from '@/providers/SocketProvider';
import ToastProvider from '@/providers/ToastProvider';
import PendingInviteProvider from './PendingInviteProvider';

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { staleTime: 60_000, retry: 1 } },
  });
}

interface AppProvidersProps {
  children: ReactNode;
}

function AppProviders({ children }: AppProvidersProps) {
  const [queryClient] = useState(makeQueryClient);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <SocketProvider>
          <ProfileProvider>
            <SignupProvider>
              <ToastProvider>
                <PendingInviteProvider>{children}</PendingInviteProvider>
              </ToastProvider>
            </SignupProvider>
          </ProfileProvider>
        </SocketProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default AppProviders;
