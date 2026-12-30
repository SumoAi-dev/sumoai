import type { AuthUser, EmailLoginRequest, SignupRequest } from '@sumo-ai/shared';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { GoogleLoginResponse } from '@sumo-ai/shared';
import {
  ApiError,
  deleteMe,
  getMe,
  postConsents,
  postDevLogin,
  postEmailLogin,
  postGoogleLogin,
  postLogout,
  postSignup,
} from '@/lib/api';
import { toAppError } from '@/lib/appError';
import { clearRoomSessions } from '@/lib/roomSession';
import { tokenStore } from '@/lib/session';

// 서버 로그인으로 받은 토큰과 사용자. 리프레시 토큰은 tokenStore 만 갖고 있다.
// 폰은 리프레시 토큰을 SecureStore 에도 저장해서, 앱을 다시 켜면 로그인을 되살린다.
// 웹은 저장하지 않으므로 새로고침하면 사라진다.
interface Session {
  accessToken: string;
  user: AuthUser;
}

// 서버 로그인 결과. isCurrent 가 false 면 기다리는 사이 다른 로그인 · 로그아웃으로 바뀐 늦은 응답이라
// 세션에 적용하지 않았다. 부른 쪽은 이때 화면을 옮기거나 실패 안내를 띄우지 않는다.
export interface SignInResult {
  isCurrent: boolean;
  hasAgreedTerms: boolean;
}

// 앱을 켤 때 저장된 로그인을 확인하는 단계. failed 는 서버에 닿지 못한 것이고, 다시 시도할 수 있다.
export type RestoreStatus = 'loading' | 'done' | 'failed';

interface AuthContextValue {
  // done 이 되기 전에는 로그인했는지 아직 모른다
  restoreStatus: RestoreStatus;
  retryRestore: () => void;
  // 약관 동의까지 끝나야 true. 이 값에 따라 _layout 이 로그인 전 · 후 화면 묶음을 바꾼다.
  isLoggedIn: boolean;
  // 로그인은 했지만 약관 동의는 아직일 수도 있다 (가짜 로그인 포함)
  hasSession: boolean;
  // 서버가 준 role 이 admin 인지. 화면을 나누는 데만 쓰고, 진짜로 막는 것은 서버다.
  isAdmin: boolean;
  hasAgreedTerms: boolean;
  // 회원 탈퇴 직후 로그인 화면에 안내를 띄운다.
  hasWithdrawn: boolean;
  // 서버 로그인한 사용자. 가짜 로그인(signInWithMock)이면 null
  user: AuthUser | null;
  accessToken: string | null;
  // 구글 ID 토큰으로 서버 로그인. 이미 약관에 동의한 사람이면 바로 isLoggedIn 이 true 가 된다.
  signInWithGoogle: (idToken: string) => Promise<SignInResult>;
  signInWithEmail: (input: EmailLoginRequest) => Promise<SignInResult>;
  // 이메일 확인과 약관 동의를 마친 뒤 가입한다. 성공하면 바로 isLoggedIn 이 true 가 된다.
  signUpWithEmail: (input: Omit<SignupRequest, 'consents'>) => Promise<SignInResult>;
  // 개발용 로그인: 구글 없이 고른 사용자(시드의 재영 · 민지 …)로 서버 로그인. 개발 중에만 쓴다.
  signInAsDevUser: (userId: string) => Promise<SignInResult>;
  // 서버 없이 들어가는 가짜 로그인. 폰(Expo Go)에서 구글 로그인을 붙이기 전까지 화면 확인용
  signInWithMock: () => void;
  completeSignUp: () => Promise<void>;
  signOut: () => Promise<void>;
  withdraw: () => Promise<void>;
  clearWithdrawNotice: () => void;
  // 닉네임을 바꾼 뒤처럼 서버가 준 새 사용자 정보로 바꾼다
  updateUser: (user: AuthUser) => void;
}

// 저장된 로그인으로 새 토큰과 내 정보를 받는다. 저장된 것이 없거나 더 쓸 수 없으면 null.
// 서버에 닿지 못하거나 서버 오류(5xx)면 저장된 것을 남겨 두고 에러를 던진다.
async function loadSavedSession(): Promise<Session | null> {
  try {
    const accessToken = await tokenStore.restore();
    if (accessToken === null) {
      return null;
    }
    const { user, hasAgreedTerms } = await getMe(accessToken);
    if (!hasAgreedTerms) {
      // 약관에 동의하기 전에 앱을 껐거나 약관이 바뀌었다. 다시 로그인하면 약관 동의 화면으로 간다.
      tokenStore.clear();
      return null;
    }
    // 내 정보를 받는 사이 토큰이 바뀌었을 수 있어서 가장 새것을 쓴다
    return { accessToken: tokenStore.getAccessToken() ?? accessToken, user };
  } catch (error) {
    // 정지 · 탈퇴한 계정처럼 서버가 거절했으면 저장된 로그인을 버린다
    if (error instanceof ApiError && error.status < 500) {
      tokenStore.clear();
      return null;
    }
    throw error;
  }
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
  const [restoreStatus, setRestoreStatus] = useState<RestoreStatus>('loading');
  // 로그인 · 로그아웃할 때마다 1씩 올리는 번호. 서버 응답을 기다리는 동안 다른 사람으로 바뀌었으면
  // (번호가 달라졌으면) 늦게 온 응답을 버려서, 지금 세션을 엉뚱하게 바꾸지 않는다.
  const sessionGeneration = useRef(0);

  const hasSession = session !== null || isMockSession;
  const isLoggedIn = hasSession && hasAgreedTerms;
  const isAdmin = session?.user.role === 'admin';

  const startNewSession = () => {
    sessionGeneration.current += 1;
    clearRoomSessions();
    return sessionGeneration.current;
  };

  const isCurrentSession = (generation: number) => sessionGeneration.current === generation;

  const clearSession = () => {
    startNewSession();
    tokenStore.clear();
    setSession(null);
    setIsMockSession(false);
    setHasAgreedTerms(false);
  };

  // 토큰을 새로 받았으면 화면에도 새 토큰을 주고, 받을 수 없으면 로그인 화면으로 보낸다.
  useEffect(() => {
    tokenStore.setListener({
      onRefreshed: ({ accessToken }) =>
        setSession((current) => (current ? { ...current, accessToken } : current)),
      onExpired: () => {
        sessionGeneration.current += 1;
        setSession(null);
        setHasAgreedTerms(false);
      },
    });
    return () => tokenStore.setListener(null);
  }, []);

  // 앱을 켤 때 저장된 로그인을 되살린다. 실패한 뒤 「다시 시도」로 loading 이 되면 한 번 더 한다.
  useEffect(() => {
    if (restoreStatus !== 'loading') {
      return;
    }
    const restore = async () => {
      try {
        const savedSession = await loadSavedSession();
        if (savedSession) {
          setSession(savedSession);
          setHasAgreedTerms(true);
        }
        setRestoreStatus('done');
      } catch (error) {
        console.warn('[auth] 저장된 로그인을 확인하지 못함', error);
        setRestoreStatus('failed');
      }
    };
    void restore();
  }, [restoreStatus]);

  const retryRestore = () => {
    setRestoreStatus('loading');
  };

  // 서버 로그인 응답을 받는 공통 순서. 구글 · 이메일 · 개발용 로그인과 이메일 가입이 같이 쓴다.
  // 기다리는 사이 다른 로그인 · 로그아웃이 시작됐으면 성공이든 실패든 isCurrent: false 로 조용히 끝낸다.
  const signInWith = async (login: () => Promise<GoogleLoginResponse>): Promise<SignInResult> => {
    const generation = startNewSession();
    let result: GoogleLoginResponse;
    try {
      result = await login();
    } catch (error) {
      if (!isCurrentSession(generation)) {
        return { isCurrent: false, hasAgreedTerms: false };
      }
      throw error;
    }
    if (!isCurrentSession(generation)) {
      return { isCurrent: false, hasAgreedTerms: result.hasAgreedTerms };
    }
    tokenStore.start(result);
    setSession({
      accessToken: result.accessToken,
      user: result.user,
    });
    setIsMockSession(false);
    setHasAgreedTerms(result.hasAgreedTerms);
    setHasWithdrawn(false);
    return { isCurrent: true, hasAgreedTerms: result.hasAgreedTerms };
  };

  const signInWithGoogle = (idToken: string) => signInWith(() => postGoogleLogin(idToken));

  const signInWithEmail = (input: EmailLoginRequest) => signInWith(() => postEmailLogin(input));

  const signUpWithEmail = (input: Omit<SignupRequest, 'consents'>) =>
    signInWith(() => postSignup(input));

  const signInAsDevUser = (userId: string) => signInWith(() => postDevLogin(userId));

  const signInWithMock = () => {
    startNewSession();
    tokenStore.clear();
    setSession(null);
    setIsMockSession(true);
    setHasAgreedTerms(false);
    setHasWithdrawn(false);
  };

  // 약관 동의 화면의 "동의하고 시작하기". 서버 로그인이면 동의를 저장한다.
  // 저장을 기다리는 동안 다른 사람으로 바뀌었으면 결과를 적용하지 않는다.
  const completeSignUp = async () => {
    if (session) {
      const generation = sessionGeneration.current;
      const result = await postConsents(session.accessToken);
      if (isCurrentSession(generation)) {
        setHasAgreedTerms(result.hasAgreedTerms);
      }
      return;
    }
    setHasAgreedTerms(true);
  };

  // 로그아웃. 인터넷이 끊겨 서버에 닿지 못하면 에러를 던진다 → 화면이 "로그아웃하지 못했어요" 팝업으로 다시 시도를 묻는다.
  // 서버가 오류로 답하면(5xx 등) 이 기기에서는 그대로 로그아웃한다. 서버에 남은 리프레시 토큰은 만료되면 못 쓴다.
  // 요청은 15초 안에 답이 없으면 끊기므로(lib/api/client.ts), 버튼이 영영 기다리지 않는다.
  const signOut = async () => {
    if (session) {
      const generation = sessionGeneration.current;
      try {
        await tokenStore.signOut(postLogout);
      } catch (error) {
        if (toAppError(error).kind === 'network') {
          throw error;
        }
        console.warn('[auth] 로그아웃 요청 실패. 이 기기에서는 로그아웃한다.', error);
      }
      if (!isCurrentSession(generation)) {
        return;
      }
    }
    clearSession();
  };

  // 탈퇴는 서버에서 성공해야 로그아웃한다. 실패하면 에러를 그대로 던진다.
  const withdraw = async () => {
    if (session) {
      const generation = sessionGeneration.current;
      await deleteMe(session.accessToken);
      if (!isCurrentSession(generation)) {
        return;
      }
    }
    clearSession();
    setHasWithdrawn(true);
  };

  const clearWithdrawNotice = () => {
    setHasWithdrawn(false);
  };

  // 닉네임을 바꾼 뒤처럼 서버가 준 사용자 정보로 바꾼다. 지금 로그인한 사람의 정보일 때만 적용한다.
  const updateUser = (user: AuthUser) => {
    setSession((current) => (current?.user.id === user.id ? { ...current, user } : current));
  };

  return (
    <AuthContext
      value={{
        restoreStatus,
        retryRestore,
        isLoggedIn,
        hasSession,
        isAdmin,
        hasAgreedTerms,
        hasWithdrawn,
        user: session?.user ?? null,
        accessToken: session?.accessToken ?? null,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        signInAsDevUser,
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
