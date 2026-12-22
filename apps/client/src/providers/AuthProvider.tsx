import { createContext, useContext, useState, type ReactNode } from 'react';

interface AuthContextValue {
  // 약관 동의까지 끝나야 true. 이 값에 따라 _layout 이 로그인 전 · 후 화면 묶음을 바꾼다.
  isLoggedIn: boolean;
  hasAgreedTerms: boolean;
  signInWithGoogle: () => void;
  completeSignUp: () => void;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthProviderProps {
  children: ReactNode;
}

// TODO(백엔드): 구글 로그인. 지금은 성공했다고 치고 아무것도 하지 않는다.
function signInWithGoogle() {}

// 가짜 로그인 상태. 저장하지 않으므로 앱을 다시 켜면 로그아웃 상태로 시작한다.
// TODO(백엔드): 진짜 구글 로그인 + 토큰 저장(SecureStore 등)으로 바꾸기
function AuthProvider({ children }: AuthProviderProps) {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [hasAgreedTerms, setHasAgreedTerms] = useState(false);

  const completeSignUp = () => {
    // TODO(백엔드): 약관 동의 저장
    setHasAgreedTerms(true);
    setIsLoggedIn(true);
  };

  const signOut = () => {
    // TODO(백엔드): 로그아웃 요청 · 저장된 토큰 지우기
    setIsLoggedIn(false);
  };

  return (
    <AuthContext value={{ isLoggedIn, hasAgreedTerms, signInWithGoogle, completeSignUp, signOut }}>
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
