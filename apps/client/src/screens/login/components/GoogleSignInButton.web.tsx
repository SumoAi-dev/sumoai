import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import { theme } from '@/styles/theme';

// 웹(브라우저) 전용 구글 로그인 버튼. 폰에서는 같은 이름의 GoogleSignInButton.tsx 를 쓴다.
// 구글이 브라우저용으로 주는 Google Identity Services 로 공식 버튼을 그리고,
// 로그인하면 받는 ID 토큰(credential)을 onIdToken 으로 넘긴다. 서버는 이 토큰을 POST /auth/google 로 검증한다.
// 구글 클라우드의 웹 클라이언트 "승인된 JavaScript 원본"에 http://localhost:8081 이 있어야 동작한다.

const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '';
const BUTTON_WIDTH = 320;

type CredentialResponse = { credential?: string };

// 구글 공식 버튼 모양 옵션. click_listener 는 사용자가 버튼을 누른 순간 (구글 창이 열리기 전) 불린다.
type GoogleButtonOptions = {
  theme: string;
  size: string;
  text: string;
  shape: string;
  width: number;
  locale: string;
  click_listener?: () => void;
};

type GoogleAccountsId = {
  initialize: (options: {
    client_id: string;
    callback: (response: CredentialResponse) => void;
  }) => void;
  renderButton: (parent: HTMLElement, options: GoogleButtonOptions) => void;
};

declare global {
  interface Window {
    google?: { accounts: { id: GoogleAccountsId } };
  }
}

interface GoogleSignInButtonProps {
  // 폰 버튼(GoogleSignInButton.tsx)과 같은 props 를 받는다. 웹에서는 onIdToken · onSignInStart 를 쓴다.
  onPress: () => void;
  onIdToken: (idToken: string) => void;
  // 버튼을 누른 순간. 로그인을 마치기 전이라도 개발용 자동 로그인을 멈출 수 있게 알린다.
  onSignInStart?: () => void;
}

// 스크립트는 화면이 여러 번 그려져도 한 번만 넣는다. 받기에 실패하면 비워서 다음에 다시 받게 한다.
let scriptPromise: Promise<void> | null = null;

function loadGoogleScript(): Promise<void> {
  if (window.google?.accounts) {
    return Promise.resolve();
  }
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GIS_SCRIPT_SRC;
    script.async = true;
    script.addEventListener('load', () => resolve());
    script.addEventListener('error', () => {
      // 실패한 Promise 를 계속 쓰면 네트워크가 돌아와도 버튼을 못 만든다. 비우고 태그도 지운다.
      scriptPromise = null;
      script.remove();
      reject(new Error('구글 로그인 스크립트를 불러오지 못했다'));
    });
    document.head.append(script);
  });
  return scriptPromise;
}

interface GoogleButtonSlotProps {
  onIdToken: (idToken: string) => void;
  onSignInStart?: () => void;
  onLoadFailed: () => void;
}

// 구글 공식 버튼을 그리는 자리. 한 번 그려질 때(마운트) 스크립트를 받아 버튼을 만든다.
// 다시 시도할 때는 부모가 key 를 바꿔 이 자리를 새로 만들어서, 처음부터 다시 받게 한다.
function GoogleButtonSlot({ onIdToken, onSignInStart, onLoadFailed }: GoogleButtonSlotProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  // 구글 콜백 · 실패 알림은 처음 한 번만 등록하므로, 바뀐 함수를 ref 로 따라간다.
  const onIdTokenRef = useRef(onIdToken);
  const onSignInStartRef = useRef(onSignInStart);
  const onLoadFailedRef = useRef(onLoadFailed);

  useEffect(() => {
    onIdTokenRef.current = onIdToken;
    onSignInStartRef.current = onSignInStart;
    onLoadFailedRef.current = onLoadFailed;
  }, [onIdToken, onSignInStart, onLoadFailed]);

  useEffect(() => {
    let isCancelled = false;

    const renderGoogleButton = async () => {
      try {
        await loadGoogleScript();
      } catch (error) {
        console.warn('[login] 구글 로그인 스크립트 로드 실패', error);
        if (!isCancelled) {
          onLoadFailedRef.current();
        }
        return;
      }
      const container = containerRef.current;
      const google = window.google;
      if (isCancelled || !container || !google) {
        return;
      }
      google.accounts.id.initialize({
        client_id: GOOGLE_WEB_CLIENT_ID,
        callback: (response) => {
          if (response.credential) {
            onIdTokenRef.current(response.credential);
          }
        },
      });
      google.accounts.id.renderButton(container, {
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'rectangular',
        width: BUTTON_WIDTH,
        locale: 'ko',
        click_listener: () => onSignInStartRef.current?.(),
      });
    };

    void renderGoogleButton();
    return () => {
      isCancelled = true;
    };
  }, []);

  return <div ref={containerRef} />;
}

function GoogleSignInButton({ onIdToken, onSignInStart }: GoogleSignInButtonProps) {
  // 스크립트 받기에 실패했는지. 실패하면 안내와 「다시 시도」를 보여 준다.
  const [hasLoadFailed, setHasLoadFailed] = useState(false);
  // 「다시 시도」를 누를 때마다 1씩 올려 버튼 자리(key)를 새로 만든다.
  const [loadAttempt, setLoadAttempt] = useState(0);

  const handleRetryPress = () => {
    setHasLoadFailed(false);
    setLoadAttempt((attempt) => attempt + 1);
  };

  if (!GOOGLE_WEB_CLIENT_ID) {
    return (
      <Text style={styles.missing}>
        env/.env.development 에 EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID 를 넣고 다시 실행해 주세요.
      </Text>
    );
  }

  return (
    <View style={styles.wrap}>
      {hasLoadFailed ? (
        <View style={styles.failed}>
          <Text style={styles.failedText}>{ERROR_MESSAGES.googleButtonLoadFailed}</Text>
          <Pressable accessibilityRole="button" onPress={handleRetryPress}>
            <Text style={styles.retry}>다시 시도</Text>
          </Pressable>
        </View>
      ) : null}
      <GoogleButtonSlot
        key={loadAttempt}
        onIdToken={onIdToken}
        onSignInStart={onSignInStart}
        onLoadFailed={() => setHasLoadFailed(true)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    minHeight: 44,
  },
  failed: {
    alignItems: 'center',
    gap: theme.space.xs,
  },
  failedText: {
    ...theme.typography.body14,
    color: theme.color.text.secondary,
  },
  retry: {
    ...theme.typography.body14SemiBold,
    color: theme.color.status.error,
  },
  missing: {
    ...theme.typography.small12,
    textAlign: 'center',
    color: theme.color.status.error,
  },
});

export default GoogleSignInButton;
