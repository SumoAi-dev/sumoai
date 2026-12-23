import type { AuthUser } from '@sumo-ai/shared';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { deleteMe, postConsents, postGoogleLogin, postLogout } from '@/lib/api';

// 서버 로그인으로 받은 토큰과 사용자. 메모리에만 두므로 새로고침하거나 앱을 다시 켜면 사라진다.
// TODO: 폰에서는 SecureStore 에 저장하기 (개발 빌드 작업 때)
interface Session {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

interface AuthContextValue {
  // 약관 동의까지 끝나야 true. 이 값에 따라 _layout 이 로그인 전 · 후 화면 묶음을 바꾼다.
  isLoggedIn: boolean;
  hasAgreedTerms: boolean;
  // 회원 탈퇴 직후 로그인 화면에 안내를 띄운다.
  hasWithdrawn: boolean;
  // 서버 로그인한 사용자. 가짜 로그인(signInWithMock)이면 null
  user: AuthUser | null;
  accessToken: string | null;
  // 구글 ID 토큰으로 서버 로그인. 이미 약관에 동의한 사람이면 바로 isLoggedIn 이 true 가 된다.
  signInWithGoogle: (idToken: string) => Promise<{ hasAgreedTerms: boolean }>;
  // 서버 없이 들어가는 가짜 로그인. 폰(Expo Go)에서 구글 로그인을 붙이기 전까지 화면 확인용
  signInWithMock: () => void;
  completeSignUp: () => Promise<void>;
  signOut: () => Promise<void>;
  withdraw: () => Promise<void>;
  clearWithdrawNotice: () => void;
  // 닉네임을 바꾼 뒤처럼 서버가 준 새 사용자 정보로 바꾼다
  updateUser: (user: AuthUser) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthProviderProps {
  children: ReactNode;
}

function AuthProvider({ children }: AuthProviderProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [isMockSession, setIsMockSession] = useState(false);
  const [hasAgreedTerms, setHasAgreedTerms] = useState(false);
  const [hasWithdrawn, setHasWithdrawn] = useState(false);

  const isLoggedIn = (session !== null || isMockSession) && hasAgreedTerms;

  const clearSession = () => {
    setSession(null);
    setIsMockSession(false);
    setHasAgreedTerms(false);
  };

  const signInWithGoogle = async (idToken: string) => {
    const result = await postGoogleLogin(idToken);
    setSession({
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      user: result.user,
    });
    setIsMockSession(false);
    setHasAgreedTerms(result.hasAgreedTerms);
    setHasWithdrawn(false);
    return { hasAgreedTerms: result.hasAgreedTerms };
  };

  const signInWithMock = () => {
    setSession(null);
    setIsMockSession(true);
    setHasAgreedTerms(false);
    setHasWithdrawn(false);
  };

  // 약관 동의 화면의 "동의하고 시작하기". 서버 로그인이면 동의를 저장한다.
  const completeSignUp = async () => {
    if (session) {
      const result = await postConsents(session.accessToken);
      setHasAgreedTerms(result.hasAgreedTerms);
      return;
    }
    setHasAgreedTerms(true);
  };

  // 서버 요청이 실패해도 이 기기에서는 로그아웃한다. 리프레시 토큰은 서버에서 만료되면 끝난다.
  const signOut = async () => {
    if (session) {
      await postLogout(session.refreshToken).catch((error: unknown) => {
        console.warn('[auth] 로그아웃 요청 실패', error);
      });
    }
    clearSession();
  };

  // 탈퇴는 서버에서 성공해야 로그아웃한다. 실패하면 에러를 그대로 던진다.
  const withdraw = async () => {
    if (session) {
      await deleteMe(session.accessToken);
    }
    clearSession();
    setHasWithdrawn(true);
  };

  const clearWithdrawNotice = () => {
    setHasWithdrawn(false);
  };

  const updateUser = (user: AuthUser) => {
    setSession((current) => (current ? { ...current, user } : current));
  };

  return (
    <AuthContext
      value={{
        isLoggedIn,
        hasAgreedTerms,
        hasWithdrawn,
        user: session?.user ?? null,
        accessToken: session?.accessToken ?? null,
        signInWithGoogle,
        signInWithMock,
        completeSignUp,
        signOut,
        withdraw,
        clearWithdrawNotice,
        updateUser,
      }}
    >
      {children}
    </AuthContext>
  );
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (value === null) {
    throw new Error('useAuth 는 AuthProvider 안에서만 쓸 수 있다.');
  }
  return value;
}

export default AuthProvider;
