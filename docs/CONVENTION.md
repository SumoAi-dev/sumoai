# 코드 컨벤션

## 이름 짓기

| 대상                      | 규칙             | 예                                  |
| ------------------------- | ---------------- | ----------------------------------- |
| 변수 · 함수               | camelCase        | `userName`, `getUserProfile`        |
| 클래스 · 컴포넌트 · 타입  | PascalCase       | `UserService`, `ProfileCard`        |
| 상수                      | UPPER_SNAKE_CASE | `MAX_RETRY_COUNT`                   |
| 불리언                    | `is` · `has` · `can` · `should` 로 시작 | `isLoading`, `hasPermission`, `canEdit`, `shouldRetry` |

### 상수

- 모듈 최상위에 있고 바뀌지 않는 **원시값과 설정값**만 UPPER_SNAKE_CASE 로 쓴다.
- 함수 안의 `const`, 계산해서 만든 값, 함수와 인스턴스는 camelCase 로 쓴다.

```ts
const MAX_RETRY_COUNT = 3;
const API_TIMEOUT_MS = 10_000;

function fetchUser() {
  const retryCount = 0; // 함수 안이라 camelCase
}
```

### 약어

약어도 일반 단어처럼 첫 글자만 대문자로 쓴다.

```ts
userId; // userID ❌
apiUrl; // APIURL ❌
HttpClient; // HTTPClient ❌
```

### 타입

- 인터페이스에 `I` 를 붙이지 않는다. `User` 로 쓰고 `IUser` 로 쓰지 않는다.
- 컴포넌트 props 타입은 `컴포넌트명Props` 로 짓는다. 예: `ProfileCardProps`

### 이벤트 핸들러

props 로 받는 쪽은 `on` 으로, 컴포넌트 안에서 구현하는 쪽은 `handle` 로 시작한다. 둘의 짝을 맞춘다.

```tsx
type ProfileCardProps = { onPress: () => void };

function ProfileScreen() {
  const handlePress = () => {};
  return <ProfileCard onPress={handlePress} />;
}
```

## 파일 · 폴더

- 폴더 이름은 모두 kebab-case 로 쓴다. 예: `user-profile/`

### api (서버)

파일은 kebab-case 로 쓰고, 뒤에 역할을 점으로 붙인다. 예: `user-profile.service.ts`

| 접미사           | 용도                                   |
| ---------------- | -------------------------------------- |
| `.controller.ts` | 요청을 받고 응답을 만든다              |
| `.service.ts`    | 비즈니스 로직                          |
| `.repository.ts` | DB 접근                                |
| `.dto.ts`        | 요청 · 응답 데이터 형태 (zod 스키마 포함) |
| `.module.ts`     | 한 기능의 controller · service · repository 를 묶어 등록 |
| `.provider.ts`   | DI 컨테이너에 등록하는 외부 의존성 (DB 등) |
| `.middleware.ts` | Express 미들웨어                       |
| `.type.ts`       | 타입 정의만 모은 파일                  |
| `.util.ts`       | 순수 헬퍼 함수                         |
| `.constant.ts`   | 상수 모음                              |
| `.test.ts`       | 테스트                                 |

### client (React Native)

| 대상                | 규칙       | 예                                |
| ------------------- | ---------- | --------------------------------- |
| 컴포넌트            | PascalCase | `ProfileCard.tsx`                 |
| 훅                  | camelCase  | `useUserProfile.ts`               |
| 그 밖의 파일        | camelCase  | `queryKeys.ts`, `formatDate.ts`   |
| 테스트              | 대상 파일명 + `.test` | `client.test.ts`        |

- `src/app/` 아래 Expo Router 라우트 파일은 URL 이 되므로 kebab-case 로 쓴다. 예: `user-profile.tsx`
- `_layout.tsx`, `index.tsx`, `[id].tsx` 처럼 Expo Router 가 정한 이름은 그대로 쓴다.

## Git

### 태그

커밋 메시지와 브랜치 이름에 같은 태그를 쓴다. 아래 여섯 개만 쓴다.

| 태그       | 용도                                            |
| ---------- | ----------------------------------------------- |
| `feat`     | 새 기능                                         |
| `fix`      | 버그 수정                                       |
| `refactor` | 동작은 그대로 두고 코드 구조만 개선             |
| `style`    | 색상 · 폰트 · 레이아웃 등 화면 스타일, 코드 포맷 |
| `docs`     | 문서                                            |
| `chore`    | 설정 · 패키지 · 빌드 등 그 밖의 작업            |

### 커밋 메시지

`태그: 제목` 형식으로 쓴다. 태그는 소문자로 쓰고, 콜론 뒤에 한 칸 띄운다.

```
feat: 채팅방 정보 패널 추가
fix: 뒤로 가기가 동작하지 않던 문제 수정
```

### 브랜치 이름

`태그/브랜치명` 형식으로 쓴다. 반드시 영어로 쓰고, 띄어쓰기가 필요하면 `-` 로 잇는다.

```
feat/chat-room-ui
fix/back-navigation
feat/채팅방        ❌ 한글
feat/chat_room_ui  ❌ 밑줄
chat-room-ui       ❌ 태그 없음
```

`main` 과 `develop` 은 예외다.
