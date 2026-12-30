import {
  createContext,
  useContext,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react';
import type { SignupDraft } from '@/lib/signupDraft';

interface SignupContextValue {
  // 이메일로 가입하는 중이면 값이 있다. 가입을 마치거나 다른 방법으로 로그인하면 비운다.
  draft: SignupDraft | null;
  setDraft: Dispatch<SetStateAction<SignupDraft | null>>;
  // 서버가 이메일을 거절한 이유 (이미 가입된 이메일). 회원가입 화면의 이메일 칸 아래에 보여 준다.
  emailError: string | null;
  setEmailError: (message: string | null) => void;
}

const SignupContext = createContext<SignupContextValue | null>(null);

interface SignupProviderProps {
  children: ReactNode;
}

function SignupProvider({ children }: SignupProviderProps) {
  const [draft, setDraft] = useState<SignupDraft | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const value = useMemo(
    () => ({ draft, setDraft, emailError, setEmailError }),
    [draft, emailError],
  );

  return <SignupContext value={value}>{children}</SignupContext>;
}

export function useSignup(): SignupContextValue {
  const value = useContext(SignupContext);
  if (value === null) {
    throw new Error('useSignup 은 SignupProvider 안에서만 쓸 수 있다.');
  }
  return value;
}

export default SignupProvider;
