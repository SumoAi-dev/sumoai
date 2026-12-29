import type { VoteDetailResponse } from '@sumo-ai/shared';
import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '#common/utils/async-handler.util.ts';
import { getAuthUserId } from '#middlewares';
import type { VoteService } from '#services';
import { castBallotSchema, createVoteSchema, updateVoteSchema } from './vote.dto.ts';

// 경로의 :roomId · :voteId. 없거나 모양이 이상하면 빈 문자열을 넘겨 서비스가 404 로 돌려준다.
function pathParam(value: string | string[] | undefined): string {
  return typeof value === 'string' ? value : '';
}

type Deps = {
  voteService: VoteService;
  requireAuth: RequestHandler;
};

// 투표 경로 (명세 28~32). controller.ts 에서 / 에 붙는다. 모두 로그인이 필요하다.
//   POST   /rooms/:roomId/votes   투표 만들기
//   GET    /votes/:voteId         투표 상세
//   PUT    /votes/:voteId/ballot  투표하기 · 선택 바꾸기
//   PATCH  /votes/:voteId         투표 수정
//   DELETE /votes/:voteId         투표 삭제
//   POST   /votes/:voteId/close   지금 투표 마감하기 (만든 사람만)
export class VoteController {
  readonly router = Router();

  constructor({ voteService, requireAuth }: Deps) {
    this.router.post(
      '/rooms/:roomId/votes',
      requireAuth,
      asyncHandler(async (req, res) => {
        const input = createVoteSchema.parse(req.body);
        const body: VoteDetailResponse = await voteService.createVote(
          getAuthUserId(res),
          pathParam(req.params.roomId),
          input,
        );
        res.status(201).json(body);
      }),
    );

    this.router.get(
      '/votes/:voteId',
      requireAuth,
      asyncHandler(async (req, res) => {
        const body: VoteDetailResponse = await voteService.getVote(
          getAuthUserId(res),
          pathParam(req.params.voteId),
        );
        res.json(body);
      }),
    );

    this.router.put(
      '/votes/:voteId/ballot',
      requireAuth,
      asyncHandler(async (req, res) => {
        const { optionIds } = castBallotSchema.parse(req.body);
        const body: VoteDetailResponse = await voteService.castBallot(
          getAuthUserId(res),
          pathParam(req.params.voteId),
          optionIds,
        );
        res.json(body);
      }),
    );

    this.router.patch(
      '/votes/:voteId',
      requireAuth,
      asyncHandler(async (req, res) => {
        const input = updateVoteSchema.parse(req.body);
        const body: VoteDetailResponse = await voteService.updateVote(
          getAuthUserId(res),
          pathParam(req.params.voteId),
          input,
        );
        res.json(body);
      }),
    );

    this.router.delete(
      '/votes/:voteId',
      requireAuth,
      asyncHandler(async (req, res) => {
        await voteService.deleteVote(getAuthUserId(res), pathParam(req.params.voteId));
        res.status(204).end();
      }),
    );

    this.router.post(
      '/votes/:voteId/close',
      requireAuth,
      asyncHandler(async (req, res) => {
        const body: VoteDetailResponse = await voteService.closeVoteNow(
          getAuthUserId(res),
          pathParam(req.params.voteId),
        );
        res.json(body);
      }),
    );
  }
}
