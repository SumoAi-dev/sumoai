import type {
  CreateVoteRequest,
  UpdateVoteRequest,
  VoteClosedPayload,
  VoteCloseReason,
  VoteDetailResponse,
  VoteOptionInput,
} from '@sumo-ai/shared';
import { HttpError } from '#common/errors/http-error.util.ts';
import { parseUserId } from '#common/utils/user-id.util.ts';
import type {
  TransactionRunner,
  UserRepository,
  VoteOptionRecord,
  VoteRecord,
  VoteRepository,
  VoteRoom,
} from '#repositories';

// 경로의 id (방 · 투표). DB 의 숫자 id 를 문자열로 받는다.
const RESOURCE_ID_PATTERN = /^\d+$/;
// 마감할 투표를 한 번에 몇 개씩 가져올지
const CLOSE_BATCH_SIZE = 50;
// 방에 이보다 적게 있으면 모두 투표해도 바로 마감하지 않는다.
// 혼자 있는 방에서 투표하자마자 끝나면, 나중에 들어온 사람이 투표할 수 없다.
const MIN_MEMBERS_FOR_AUTO_CLOSE = 2;

// 트랜잭션 안에서 쓰는 저장소 메서드
type VoteTransactionRepositories = {
  userRepository: Pick<UserRepository, 'findById' | 'lockActive'>;
  voteRepository: Pick<
    VoteRepository,
    | 'findRoom'
    | 'isActiveMember'
    | 'findActiveMembers'
    | 'lockForRead'
    | 'deleteResponsesOfWithdrawnUsers'
    | 'createCardMessage'
    | 'findCardByClientMessageId'
    | 'updateCardMessageContent'
    | 'touchRoomLastMessage'
    | 'lockById'
    | 'create'
    | 'update'
    | 'softDelete'
    | 'findOptions'
    | 'createOptions'
    | 'updateOption'
    | 'deleteOptions'
    | 'findResponses'
    | 'replaceUserResponses'
    | 'markClosed'
    | 'createClosedMessage'
    | 'clearClosedMessage'
  >;
};

// 테스트에서 메모리 저장소를 넣을 수 있게 쓰는 메서드만 받는다.
type Deps = {
  voteRepository: Pick<VoteRepository, 'findExpiredOpenVoteIds' | 'findClosedResults'>;
  transactionRepository: TransactionRunner<VoteTransactionRepositories>;
};

// 수정할 때 받는 선택지 한 칸. id 가 있으면 기존 선택지다.
type UpdateOptionInput = VoteOptionInput & { id?: string };

// AI 질문에서 만든 투표의 결과. answer 는 정해진 답이고, 아무도 투표하지 않았으면 null 이다.
export type ClosedVoteResult = { itemKey: string; topic: string; answer: string | null };

function notFound() {
  return new HttpError(404, 'NOT_FOUND', '찾을 수 없습니다.');
}

// 탈퇴한 사람은 남은 액세스 토큰으로 와도 없는 사용자로 본다 (/auth/me 와 같은 응답).
function userNotFound() {
  return new HttpError(404, 'USER_NOT_FOUND', '사용자를 찾을 수 없습니다.');
}

function notRoomMember() {
  return new HttpError(403, 'NOT_ROOM_MEMBER', '이 방의 멤버가 아닙니다.');
}

function voteDeleted() {
  return new HttpError(410, 'VOTE_DELETED', '삭제된 투표예요.');
}

function voteClosed() {
  return new HttpError(409, 'VOTE_CLOSED', '마감된 투표예요.');
}

function notVoteCreator() {
  return new HttpError(403, 'NOT_VOTE_CREATOR', '투표를 만든 사람만 할 수 있어요.');
}

function deadlineInPast() {
  return new HttpError(400, 'DEADLINE_IN_PAST', '마감 시간은 지금보다 뒤여야 해요.');
}

function invalidOption() {
  return new HttpError(400, 'INVALID_OPTION', '이 투표에 없는 선택지예요.');
}

function parseResourceId(id: string): number {
  const value = Number(id);
  if (!RESOURCE_ID_PATTERN.test(id) || !Number.isSafeInteger(value)) {
    throw notFound();
  }
  return value;
}

// 선택지 id 는 요청 body 에서 온다. 숫자가 아니면 이 투표에 없는 선택지로 본다.
function parseOptionId(id: string): number {
  const value = Number(id);
  if (!RESOURCE_ID_PATTERN.test(id) || !Number.isSafeInteger(value)) {
    throw invalidOption();
  }
  return value;
}

// 마감 시각이 지났거나 마감으로 저장된 투표. 상태는 저장값이 아니라 지금 시각으로 계산한다 (명세 29).
function isClosed(vote: VoteRecord, now: Date): boolean {
  return vote.status === 'closed' || vote.deadlineAt.getTime() <= now.getTime();
}

function toOptionInput(option: VoteOptionInput, position: number) {
  return { label: option.title, description: option.description ?? '', position };
}

function isSameOption(saved: VoteOptionRecord, input: UpdateOptionInput): boolean {
  return saved.label === input.title && (saved.description ?? '') === (input.description ?? '');
}

function toAnswer(winners: VoteClosedPayload['winners']): string | null {
  if (winners.length === 0) {
    return null;
  }
  const titles = winners.map((winner) => winner.title).join(', ');
  return winners.length > 1 ? `${titles} (동점)` : titles;
}

// 투표: 만들기 · 보기 · 투표하기 · 수정 · 삭제 (명세 28~32) · 마감
export class VoteService {
  private readonly voteRepository: Deps['voteRepository'];
  private readonly transactionRepository: Deps['transactionRepository'];

  constructor({ voteRepository, transactionRepository }: Deps) {
    this.voteRepository = voteRepository;
    this.transactionRepository = transactionRepository;
  }

  // 28. 투표 만들기. 투표 저장과 방의 투표 카드 메시지를 한 트랜잭션에서 만든다.
  async createVote(
    userId: string,
    roomId: string,
    input: CreateVoteRequest,
  ): Promise<VoteDetailResponse> {
    const viewerId = parseUserId(userId);
    const roomNumber = parseResourceId(roomId);
    const deadlineAt = new Date(input.deadline);
    const isAiGenerated = input.isAiGenerated ?? false;

    const voteId = await this.transactionRepository.run(async (repositories) => {
      const { voteRepository } = repositories;
      await this.lockActiveUser(repositories, viewerId);
      const room = await voteRepository.findRoom(roomNumber);
      if (!room) {
        throw notFound();
      }
      if (!(await voteRepository.isActiveMember(room.id, viewerId))) {
        throw notRoomMember();
      }

      // 앱이 답을 못 받아 다시 보낸 경우. 사용자 줄을 잠근 뒤 찾으므로 동시에 두 번 와도 하나만 만든다.
      const existing = await voteRepository.findCardByClientMessageId(
        viewerId,
        input.clientMessageId,
      );
      if (existing) {
        if (existing.roomId !== room.id || existing.voteId === null) {
          throw new HttpError(
            400,
            'VALIDATION_FAILED',
            '다른 메시지에 이미 쓴 clientMessageId 입니다.',
          );
        }
        return existing.voteId;
      }
      // 새로 만들 때만 검사한다. 이미 만든 투표는 그사이 마감 시각이 지났어도 돌려줘야 한다.
      if (deadlineAt.getTime() <= Date.now()) {
        throw deadlineInPast();
      }

      const message = await voteRepository.createCardMessage({
        roomId: room.id,
        senderId: viewerId,
        topic: input.topic,
        clientMessageId: input.clientMessageId,
      });
      const vote = await voteRepository.create({
        roomId: room.id,
        messageId: message.id,
        createdBy: viewerId,
        source: isAiGenerated ? 'ai' : 'manual',
        // 직접 만든 투표는 이유가 없다 (명세 28)
        reason: isAiGenerated ? (input.reason ?? null) : null,
        itemKey: input.itemKey ?? null,
        title: input.topic,
        isMultiSelect: input.isMultipleChoice,
        deadlineAt,
      });
      await voteRepository.createOptions(
        vote.id,
        input.options.map((option, position) => toOptionInput(option, position)),
      );
      await voteRepository.touchRoomLastMessage(room.id, message);
      return vote.id;
    });

    return this.getVote(userId, String(voteId));
  }

  // 29. 투표 상세 조회. 탈퇴하지 않은 방 멤버만 볼 수 있다.
  // 투표 · 선택지 · 표를 읽는 사이에 바뀌면 서로 어긋나므로, 투표 줄에 읽기 잠금을 걸고 함께 읽는다.
  async getVote(userId: string, voteId: string): Promise<VoteDetailResponse> {
    const viewerId = parseUserId(userId);
    const voteNumber = parseResourceId(voteId);

    return this.transactionRepository.run(async (repositories) => {
      const { userRepository, voteRepository } = repositories;
      const viewer = await userRepository.findById(viewerId);
      if (!viewer || viewer.deletedAt !== null) {
        throw userNotFound();
      }
      const vote = await voteRepository.lockForRead(voteNumber);
      if (!vote) {
        throw notFound();
      }
      const room = await voteRepository.findRoom(vote.roomId);
      if (!room) {
        throw notFound();
      }
      if (!(await voteRepository.isActiveMember(room.id, viewerId))) {
        throw notRoomMember();
      }
      if (vote.deletedAt !== null) {
        throw voteDeleted();
      }
      return this.toDetail(repositories, vote, room, viewerId);
    });
  }

  // 30. 투표하기 · 선택 바꾸기. 내 표를 요청한 선택지로 덮어쓴다.
  // 이 표로 방 멤버가 모두 투표했으면 바로 마감하고, 마감된 투표를 돌려준다.
  async castBallot(
    userId: string,
    voteId: string,
    optionIds: readonly string[],
  ): Promise<VoteDetailResponse> {
    const viewerId = parseUserId(userId);
    const voteNumber = parseResourceId(voteId);
    const chosenIds = [...new Set(optionIds.map(parseOptionId))];

    await this.transactionRepository.run(async (repositories) => {
      const { voteRepository } = repositories;
      const vote = await this.lockVisibleVote(repositories, voteNumber, viewerId);
      if (isClosed(vote, new Date())) {
        throw voteClosed();
      }
      const options = await voteRepository.findOptions(vote.id);
      const savedIds = new Set(options.map((option) => option.id));
      if (!chosenIds.every((id) => savedIds.has(id))) {
        throw invalidOption();
      }
      if (!vote.isMultiSelect && chosenIds.length > 1) {
        throw new HttpError(400, 'TOO_MANY_OPTIONS', '하나만 고를 수 있는 투표예요.');
      }
      await voteRepository.replaceUserResponses(vote.id, viewerId, chosenIds);
      if (await this.hasEveryMemberVoted(voteRepository, vote)) {
        await this.finishVote(voteRepository, vote, { reason: 'all_voted', closedAt: new Date() });
      }
    });

    return this.getVote(userId, voteId);
  }

  // 31. 투표 수정. 만든 사람만, 마감 전에만 할 수 있다.
  // 아직 아무도 투표하지 않았으면 모두 바꿀 수 있다.
  // 한 명이라도 투표했으면 선택지 추가와 마감 연장만 된다 (시안 4: 주제 · 기존 선택지 · 투표 방식은 잠금).
  async updateVote(
    userId: string,
    voteId: string,
    input: UpdateVoteRequest,
  ): Promise<VoteDetailResponse> {
    const viewerId = parseUserId(userId);
    const voteNumber = parseResourceId(voteId);

    await this.transactionRepository.run(async (repositories) => {
      const { voteRepository } = repositories;
      const vote = await this.lockVisibleVote(repositories, voteNumber, viewerId);
      if (vote.createdBy !== viewerId) {
        throw notVoteCreator();
      }
      const now = new Date();
      if (isClosed(vote, now)) {
        throw voteClosed();
      }
      const hasVotes = (await voteRepository.findResponses(vote.id)).length > 0;

      const isTopicChanged = input.topic !== undefined && input.topic !== vote.title;
      const isMultiSelectChanged =
        input.isMultipleChoice !== undefined && input.isMultipleChoice !== vote.isMultiSelect;
      if (hasVotes && (isTopicChanged || isMultiSelectChanged)) {
        throw new HttpError(
          409,
          'VOTE_ALREADY_STARTED',
          '투표가 시작돼서 주제와 투표 방식은 바꿀 수 없어요.',
        );
      }

      const deadlineAt = input.deadline === undefined ? undefined : new Date(input.deadline);
      if (deadlineAt && deadlineAt.getTime() <= now.getTime()) {
        throw deadlineInPast();
      }
      if (hasVotes && deadlineAt && deadlineAt.getTime() < vote.deadlineAt.getTime()) {
        throw new HttpError(
          409,
          'VOTE_ALREADY_STARTED',
          '투표가 시작돼서 마감 시간은 늘리기만 할 수 있어요.',
        );
      }

      if (input.options) {
        await this.applyOptions(voteRepository, vote.id, input.options, hasVotes);
      }

      await voteRepository.update(vote.id, {
        ...(isTopicChanged ? { title: input.topic } : {}),
        ...(isMultiSelectChanged ? { isMultiSelect: input.isMultipleChoice } : {}),
        ...(deadlineAt ? { deadlineAt } : {}),
      });
      if (isTopicChanged && input.topic !== undefined) {
        await voteRepository.updateCardMessageContent(vote.messageId, input.topic);
      }
    });

    return this.getVote(userId, voteId);
  }

  // 32. 투표 삭제. 만든 사람만 할 수 있고, 마감된 투표도 지울 수 있다. 실제로는 deletedAt 만 찍는다.
  // 마감된 투표면 채팅방에 올라간 결과도 지운다.
  async deleteVote(userId: string, voteId: string): Promise<void> {
    const viewerId = parseUserId(userId);
    const voteNumber = parseResourceId(voteId);

    await this.transactionRepository.run(async (repositories) => {
      const { voteRepository } = repositories;
      const vote = await this.lockVisibleVote(repositories, voteNumber, viewerId);
      if (vote.createdBy !== viewerId) {
        throw notVoteCreator();
      }
      await voteRepository.softDelete(vote.id);
      await voteRepository.clearClosedMessage(vote.roomId, vote.id);
    });
  }

  // 만든 사람이 마감 시간 전에 직접 마감한다. 이미 마감됐으면 409 라서 결과 메시지가 두 번 올라오지 않는다.
  async closeVoteNow(userId: string, voteId: string): Promise<VoteDetailResponse> {
    const viewerId = parseUserId(userId);
    const voteNumber = parseResourceId(voteId);

    await this.transactionRepository.run(async (repositories) => {
      const vote = await this.lockVisibleVote(repositories, voteNumber, viewerId);
      if (vote.createdBy !== viewerId) {
        throw notVoteCreator();
      }
      const now = new Date();
      if (isClosed(vote, now)) {
        throw voteClosed();
      }
      await this.finishVote(repositories.voteRepository, vote, { reason: 'owner', closedAt: now });
    });

    return this.getVote(userId, voteId);
  }

  // 마감 시각이 지난 투표를 마감하고, 채팅방에 결과 메시지를 올린다. 스케줄러가 1분마다 부른다.
  // 투표마다 한 트랜잭션에서 줄을 잠근 뒤 아직 open 인지 다시 보므로, 서버가 여러 대여도 한 번만 처리된다.
  // CLOSE_BATCH_SIZE 개씩, 밀린 투표가 없을 때까지 이어서 처리한다. 마감한 개수를 돌려준다.
  // 한 투표가 실패해도 나머지는 계속 처리한다. 실패한 투표는 이번 차례에서 빼고 다음 차례에 다시 해 본다.
  async closeExpiredVotes(now = new Date()): Promise<number> {
    // 이번 차례에 해 봤지만 마감하지 못한 투표
    const skippedIds = new Set<number>();
    let closedCount = 0;
    while (true) {
      // 마감하지 못한 투표는 오래된 순서의 앞자리에 계속 남는다. 그 수만큼 더 가져와야 뒤의 투표까지 닿는다.
      const expiredIds = await this.voteRepository.findExpiredOpenVoteIds(
        now,
        CLOSE_BATCH_SIZE + skippedIds.size,
      );
      const voteIds = expiredIds.filter((voteId) => !skippedIds.has(voteId));
      if (voteIds.length === 0) {
        return closedCount;
      }
      for (const voteId of voteIds) {
        if (await this.tryCloseVote(voteId, now)) {
          closedCount += 1;
        } else {
          skippedIds.add(voteId);
        }
      }
    }
  }

  // AI 요약에 넣을 투표 결과. 방 멤버인지는 부르는 쪽이 먼저 확인한다.
  async listClosedResults(roomId: number): Promise<ClosedVoteResult[]> {
    const results = new Map<string, ClosedVoteResult>();
    for (const { topic, payload } of await this.voteRepository.findClosedResults(roomId)) {
      // 직접 만든 투표는 이어진 AI 질문이 없다
      if (payload.itemKey !== null) {
        // 같은 질문으로 다시 투표했으면 나중 결과로 덮어쓴다
        results.set(payload.itemKey, {
          itemKey: payload.itemKey,
          topic,
          answer: toAnswer(payload.winners),
        });
      }
    }
    return [...results.values()];
  }

  private async tryCloseVote(voteId: number, now: Date): Promise<boolean> {
    try {
      return await this.transactionRepository.run(({ voteRepository }) =>
        this.closeExpiredVote(voteRepository, voteId, now),
      );
    } catch (error) {
      console.error('[vote] 투표 마감 처리 실패', { voteId }, error);
      return false;
    }
  }

  private async closeExpiredVote(
    voteRepository: VoteTransactionRepositories['voteRepository'],
    voteId: number,
    now: Date,
  ): Promise<boolean> {
    const vote = await voteRepository.lockById(voteId);
    // 잠그는 사이 다른 서버가 이미 마감했거나, 지워졌거나, 마감이 연장됐으면 건너뛴다.
    if (
      !vote ||
      vote.status !== 'open' ||
      vote.deletedAt !== null ||
      vote.deadlineAt.getTime() > now.getTime()
    ) {
      return false;
    }
    // 처리한 시각은 최대 1분 늦을 수 있어서, 실제 마감 시각을 적는다.
    await this.finishVote(voteRepository, vote, { reason: 'deadline', closedAt: vote.deadlineAt });
    return true;
  }

  // 지금 방에 있는 사람이 모두 투표했는지. 표 수가 아니라 사람으로 보고, 나갔거나 탈퇴한 사람은 뺀다.
  private async hasEveryMemberVoted(
    voteRepository: VoteTransactionRepositories['voteRepository'],
    vote: VoteRecord,
  ): Promise<boolean> {
    const members = await voteRepository.findActiveMembers(vote.roomId);
    if (members.length < MIN_MEMBERS_FOR_AUTO_CLOSE) {
      return false;
    }
    const responses = await voteRepository.findResponses(vote.id);
    const voterIds = new Set(responses.map((response) => response.userId));
    return members.every((member) => voterIds.has(member.userId));
  }

  // 투표를 마감으로 저장하고 채팅방에 결과 메시지를 올린다. 세 가지 마감(시간 · 직접 · 모두 투표)이 함께 쓴다.
  // 투표 줄을 잠그고 아직 open 인지 확인한 뒤에만 부른다. 그래야 같은 투표가 두 번 마감되지 않는다.
  private async finishVote(
    voteRepository: VoteTransactionRepositories['voteRepository'],
    vote: VoteRecord,
    { reason, closedAt }: { reason: VoteCloseReason; closedAt: Date },
  ): Promise<void> {
    // 마감 전에 탈퇴한 사람의 표가 어떤 이유로든 남아 있으면, 세기 전에 지운다 (안전망).
    await voteRepository.deleteResponsesOfWithdrawnUsers(vote.id, closedAt);
    await voteRepository.markClosed(vote.id, closedAt, reason);

    const room = await voteRepository.findRoom(vote.roomId);
    if (!room) {
      // 방이 지워졌으면 결과를 올릴 곳이 없다. 마감만 한다.
      return;
    }
    const [options, responses, members] = await Promise.all([
      voteRepository.findOptions(vote.id),
      voteRepository.findResponses(vote.id),
      voteRepository.findActiveMembers(room.id),
    ]);
    const countByOptionId = new Map<number, number>();
    for (const response of responses) {
      countByOptionId.set(response.optionId, (countByOptionId.get(response.optionId) ?? 0) + 1);
    }
    const maxCount = Math.max(0, ...countByOptionId.values());
    const message = await voteRepository.createClosedMessage({
      roomId: room.id,
      topic: vote.title,
      payload: {
        voteId: vote.id,
        itemKey: vote.itemKey,
        isMultipleChoice: vote.isMultiSelect,
        votedCount: new Set(responses.map((response) => response.userId)).size,
        memberCount: members.length,
        closeReason: reason,
        closedByUserId: reason === 'owner' ? vote.createdBy : null,
        winners:
          maxCount === 0
            ? []
            : options
                .filter((option) => countByOptionId.get(option.id) === maxCount)
                .map((option) => ({
                  optionId: option.id,
                  title: option.label,
                  voteCount: maxCount,
                })),
      },
    });
    await voteRepository.touchRoomLastMessage(room.id, message);
  }

  // 탈퇴하지 않은 사용자인지 보고 그 줄을 잠근다. 탈퇴도 같은 줄을 잠그므로,
  // 확인한 직후에 탈퇴가 끝나고 그 뒤에 표가 저장되는 일이 없다.
  private async lockActiveUser(
    { userRepository }: Pick<VoteTransactionRepositories, 'userRepository'>,
    userId: number,
  ): Promise<void> {
    if (!(await userRepository.lockActive(userId))) {
      throw userNotFound();
    }
  }

  // 사용자 줄과 투표 줄을 잠그고, 있는 투표인지 · 내가 그 방 멤버인지 · 지워지지 않았는지 확인한다.
  // 탈퇴와 같은 순서(사용자 → 투표)로 잠가서 서로를 기다리며 멈추지 않게 한다.
  private async lockVisibleVote(
    repositories: VoteTransactionRepositories,
    voteId: number,
    viewerId: number,
  ): Promise<VoteRecord> {
    const { voteRepository } = repositories;
    await this.lockActiveUser(repositories, viewerId);
    const vote = await voteRepository.lockById(voteId);
    if (!vote || !(await voteRepository.findRoom(vote.roomId))) {
      throw notFound();
    }
    if (!(await voteRepository.isActiveMember(vote.roomId, viewerId))) {
      throw notRoomMember();
    }
    if (vote.deletedAt !== null) {
      throw voteDeleted();
    }
    return vote;
  }

  // 수정 후 전체 선택지 목록을 저장한다.
  // - 투표 전: 목록 순서대로 위치를 다시 매기고, 목록에 없는 기존 선택지는 지운다.
  // - 투표 후: 기존 선택지는 그대로 있어야 하고(내용 · 개수), 새 선택지만 뒤에 붙인다.
  private async applyOptions(
    voteRepository: VoteTransactionRepositories['voteRepository'],
    voteId: number,
    inputs: readonly UpdateOptionInput[],
    hasVotes: boolean,
  ): Promise<void> {
    const saved = await voteRepository.findOptions(voteId);
    const savedById = new Map(saved.map((option) => [option.id, option]));

    const inputIds = inputs.flatMap((option) =>
      option.id === undefined ? [] : [parseOptionId(option.id)],
    );
    if (new Set(inputIds).size !== inputIds.length || !inputIds.every((id) => savedById.has(id))) {
      throw invalidOption();
    }

    if (hasVotes) {
      const isLockedKept = saved.every((option) => {
        // "06" 과 "6" 을 같은 선택지로 보도록 숫자로 비교한다.
        const input = inputs.find(
          (item) => item.id !== undefined && parseOptionId(item.id) === option.id,
        );
        return input !== undefined && isSameOption(option, input);
      });
      if (!isLockedKept) {
        throw new HttpError(
          409,
          'OPTION_LOCKED',
          '투표가 시작돼서 기존 선택지는 바꾸거나 뺄 수 없어요.',
        );
      }
      const nextPosition = Math.max(-1, ...saved.map((option) => option.position)) + 1;
      await voteRepository.createOptions(
        voteId,
        inputs
          .filter((option) => option.id === undefined)
          .map((option, index) => toOptionInput(option, nextPosition + index)),
      );
      return;
    }

    for (const [position, input] of inputs.entries()) {
      if (input.id !== undefined) {
        await voteRepository.updateOption(parseOptionId(input.id), toOptionInput(input, position));
      }
    }
    await voteRepository.createOptions(
      voteId,
      inputs.flatMap((input, position) =>
        input.id === undefined ? [toOptionInput(input, position)] : [],
      ),
    );
    const keptIds = new Set(inputIds);
    await voteRepository.deleteOptions(
      saved.filter((option) => !keptIds.has(option.id)).map((option) => option.id),
    );
  }

  private async toDetail(
    { userRepository, voteRepository }: VoteTransactionRepositories,
    vote: VoteRecord,
    room: VoteRoom,
    viewerId: number,
  ): Promise<VoteDetailResponse> {
    const options = await voteRepository.findOptions(vote.id);
    const responses = await voteRepository.findResponses(vote.id);
    const members = await voteRepository.findActiveMembers(room.id);
    const creator = await userRepository.findById(vote.createdBy);

    const now = new Date();
    const status = isClosed(vote, now) ? 'closed' : 'open';
    const isMine = vote.createdBy === viewerId;
    const voterIds = new Set(responses.map((response) => response.userId));
    const countByOptionId = new Map<number, number>();
    for (const response of responses) {
      countByOptionId.set(response.optionId, (countByOptionId.get(response.optionId) ?? 0) + 1);
    }

    return {
      id: String(vote.id),
      roomId: String(room.id),
      roomTitle: room.title,
      topic: vote.title,
      isAiGenerated: vote.source === 'ai',
      reason: vote.reason,
      itemKey: vote.itemKey,
      isMultipleChoice: vote.isMultiSelect,
      deadline: vote.deadlineAt.toISOString(),
      status,
      // 마감 시각이 지났지만 스케줄러가 아직 저장하지 않은 투표는 시간이 지나 마감된 것으로 본다
      closedAt: status === 'closed' ? (vote.closedAt ?? vote.deadlineAt).toISOString() : null,
      closeReason: status === 'closed' ? (vote.closeReason ?? 'deadline') : null,
      createdBy:
        creator && creator.deletedAt === null
          ? { userId: String(creator.id), name: creator.nickname ?? '' }
          : null,
      createdAt: vote.createdAt.toISOString(),
      votedCount: voterIds.size,
      memberCount: members.length,
      canEdit: isMine && status === 'open',
      canClose: isMine && status === 'open',
      canDelete: isMine,
      myOptionIds: responses
        .filter((response) => response.userId === viewerId)
        .map((response) => String(response.optionId)),
      options: options.map((option) => ({
        id: String(option.id),
        title: option.label,
        description: option.description ?? '',
        voteCount: countByOptionId.get(option.id) ?? 0,
      })),
      participants: members.map((member) => ({
        userId: String(member.userId),
        name: member.nickname ?? '',
        hasVoted: voterIds.has(member.userId),
        isMe: member.userId === viewerId,
      })),
    };
  }
}
