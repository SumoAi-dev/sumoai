import type {
  GoogleLoginResponse,
  LoginResponse,
  MeResponse,
  RefreshTokenResponse,
  SignupCodeResponse,
  VerifySignupCodeResponse,
} from '@sumo-ai/shared';
import { Router, type Request, type RequestHandler } from 'express';
import { asyncHandler } from '#common/utils/async-handler.util.ts';
import { getAuthUserId } from '#middlewares';
import type { AuthService, EmailAuthService } from '#services';
import {
  emailLoginSchema,
  googleLoginSchema,
  logoutSchema,
  refreshTokenSchema,
  signupCodeSchema,
  signupSchema,
  verifySignupCodeSchema,
} from './auth.dto.ts';

type Deps = {
  authService: AuthService;
  emailAuthService: EmailAuthService;
  requireAuth: RequestHandler;
};

// 시도 횟수를 세는 데 쓰는 접속 주소.
// TODO: 로드밸런서 뒤에 배포하면 모두 같은 주소로 보인다. 배포할 때 Express 의 trust proxy 를 맞춘다.
function clientIp(req: Request): string {
  return req.ip ?? 'unknown';
}

// /auth 아래 경로. controller.ts 에서 /auth 에 붙는다.
export class AuthController {
  readonly router = Router();

  constructor({ authService, emailAuthService, requireAuth }: Deps) {
    // 로그인 (처음이면 가입까지)
    this.router.post(
      '/google',
      asyncHandler(async (req, res) => {
        const { idToken } = googleLoginSchema.parse(req.body);
        const body: GoogleLoginResponse = await authService.loginWithGoogle(idToken);
        res.json(body);
      }),
    );

    // 이메일 + 비밀번호 로그인
    this.router.post(
      '/login',
      asyncHandler(async (req, res) => {
        const { email, password } = emailLoginSchema.parse(req.body);
        const body: LoginResponse = await emailAuthService.login(email, password, clientIp(req));
        res.json(body);
      }),
    );

    // 이메일 회원가입 1: 인증번호 보내기
    this.router.post(
      '/signup/code',
      asyncHandler(async (req, res) => {
        const { email } = signupCodeSchema.parse(req.body);
        const body: SignupCodeResponse = await emailAuthService.sendSignupCode(
          email,
          clientIp(req),
        );
        res.json(body);
      }),
    );

    // 이메일 회원가입 2: 인증번호 확인
    this.router.post(
      '/signup/verify',
      asyncHandler(async (req, res) => {
        const { email, code } = verifySignupCodeSchema.parse(req.body);
        const body: VerifySignupCodeResponse = await emailAuthService.verifySignupCode(email, code);
        res.json(body);
      }),
    );

    // 이메일 회원가입 3: 약관에 동의하고 계정 만들기
    this.router.post(
      '/signup',
      asyncHandler(async (req, res) => {
        const body: LoginResponse = await emailAuthService.signup(signupSchema.parse(req.body));
        res.status(201).json(body);
      }),
    );

    // 액세스 토큰이 만료됐을 때 새 토큰 받기
    this.router.post(
      '/refresh',
      asyncHandler(async (req, res) => {
        const { refreshToken } = refreshTokenSchema.parse(req.body);
        const body: RefreshTokenResponse = await authService.refresh(refreshToken);
        res.json(body);
      }),
    );

    // 로그아웃. 이미 지워진 토큰이어도 성공으로 응답한다.
    this.router.post(
      '/logout',
      asyncHandler(async (req, res) => {
        const { refreshToken } = logoutSchema.parse(req.body);
        await authService.logout(refreshToken);
        res.status(204).end();
      }),
    );

    // 내 정보. 확인 미들웨어(requireAuth)를 통과해야 한다.
    this.router.get(
      '/me',
      requireAuth,
      asyncHandler(async (_req, res) => {
        const body: MeResponse = await authService.getMe(getAuthUserId(res));
        res.json(body);
      }),
    );
  }
}
