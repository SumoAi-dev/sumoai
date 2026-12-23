import { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { theme } from '@/styles/theme';

// 웹(브라우저) 전용 구글 로그인 버튼. 폰에서는 같은 이름의 GoogleSignInButton.tsx 를 쓴다.
// 구글이 브라우저용으로 주는 Google Identity Services 로 공식 버튼을 그리고,
// 로그인하면 받는 ID 토큰(credential)을 onIdToken 으로 넘긴다. 서버는 이 토큰을 POST /auth/google 로 검증한다.
// 구글 클라우드의 웹 클라이언트 "승인된 JavaScript 원본"에 http://localhost:8081 이 있어야 동작한다.

const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '';
const BUTTON_WIDTH = 320;

type CredentialResponse = { credential?: string };

type GoogleAccountsId = {
  initialize: (options: {
    client_id: string;
    callback: (response: CredentialResponse) => void;
  }) => void;
  renderButton: (parent: HTMLElement, options: Record<string, string | number>) => void;
};

declare global {
  interface Window {
    google?: { accounts: { id: GoogleAccountsId } };
  }
}

interface GoogleSignInButtonProps {
  // 폰 버튼(GoogleSignInButton.tsx)과 같은 props 를 받는다. 웹에서는 onIdToken 만 쓴다.
  onPress: () => void;
  onIdToken: (idToken: string) => void;
}

// 스크립트는 화면이 여러 번 그려져도 한 번만 넣는다.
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
    script.addEventListener('error', () =>
      reject(new Error('구글 로그인 스크립트를 불러오지 못했다')),
    );
    document.head.append(script);
  });
  return scriptPromise;
}

function GoogleSignInButton({ onIdToken }: GoogleSignInButtonProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  // 구글 콜백은 처음 한 번만 등록하므로, 바뀐 onIdToken 을 ref 로 따라간다.
  const onIdTokenRef = useRef(onIdToken);

  useEffect(() => {
    onIdTokenRef.current = onIdToken;
  }, [onIdToken]);

  useEffect(() => {
    if (!GOOGLE_WEB_CLIENT_ID) {
      return undefined;
    }
    let isCancelled = false;

    const renderGoogleButton = async () => {
      try {
        await loadGoogleScript();
      } catch (error) {
        console.warn('[login] 구글 로그인 스크립트 로드 실패', error);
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
      });
    };

    void renderGoogleButton();
    return () => {
      isCancelled = true;
    };
  }, []);

  if (!GOOGLE_WEB_CLIENT_ID) {
    return (
      <Text style={styles.missing}>
        env/.env.development 에 EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID 를 넣고 다시 실행해 주세요.
      </Text>
    );
  }

  return (
    <View style={styles.wrap}>
      <div ref={containerRef} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    minHeight: 44,
  },
  missing: {
    ...theme.typography.small12,
    textAlign: 'center',
    color: theme.color.status.error,
  },
});

export default GoogleSignInButton;
