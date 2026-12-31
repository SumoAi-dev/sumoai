import {
  MAX_AI_ITEM_KEY_LENGTH,
  VOTE_RULES,
  type CastBallotRequest,
  type CreateVoteRequest,
  type UpdateVoteRequest,
} from '@sumo-ai/shared';
import { z } from 'zod';

// 요청 body 검사. 모양은 @sumo-ai/shared 의 요청 타입과 같아야 한다. 길이는 명세의 제안값(VOTE_RULES).

const idSchema = z.string().regex(/^\d+$/, 'id 형식이 올바르지 않아요.');

const topicSchema = z
  .string()
  .trim()
  .min(1, '주제를 입력해 주세요.')
  .max(VOTE_RULES.topicMaxLength, `주제는 ${VOTE_RULES.topicMaxLength}자 이하로 입력해 주세요.`);

const optionSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, '선택지를 입력해 주세요.')
    .max(
      VOTE_RULES.optionTitleMaxLength,
      `선택지는 ${VOTE_RULES.optionTitleMaxLength}자 이하로 입력해 주세요.`,
    ),
  description: z
    .string()
    .trim()
    .max(
      VOTE_RULES.optionDescriptionMaxLength,
      `설명은 ${VOTE_RULES.optionDescriptionMaxLength}자 이하로 입력해 주세요.`,
    )
    .optional(),
});

// 선택지 개수(2~5)와 같은 이름 중복 금지
function optionListSchema<T extends z.ZodType<{ title: string }>>(item: T) {
  return z
    .array(item)
    .min(VOTE_RULES.minOptionCount, `선택지는 ${VOTE_RULES.minOptionCount}개 이상이어야 해요.`)
    .max(VOTE_RULES.maxOptionCount, `선택지는 ${VOTE_RULES.maxOptionCount}개까지예요.`)
    .refine(
      (options) => new Set(options.map((option) => option.title)).size === options.length,
      '같은 선택지가 있어요.',
    );
}

const deadlineSchema = z.iso.datetime({
  offset: true,
  message: '마감 시간 형식이 올바르지 않아요.',
});

export const createVoteSchema = z.object({
  clientMessageId: z.uuid(),
  topic: topicSchema,
  options: optionListSchema(optionSchema),
  isMultipleChoice: z.boolean(),
  deadline: deadlineSchema,
  isAiGenerated: z.boolean().optional(),
  reason: z.string().trim().max(200).nullable().optional(),
  itemKey: z.string().trim().min(1).max(MAX_AI_ITEM_KEY_LENGTH).nullable().optional(),
}) satisfies z.ZodType<CreateVoteRequest>;

export const castBallotSchema = z.object({
  optionIds: z.array(idSchema).min(1, '선택지를 하나 이상 골라 주세요.'),
}) satisfies z.ZodType<CastBallotRequest>;

// 바꿀 값만 보낸다. 빈 body 는 받지 않는다.
export const updateVoteSchema = z
  .object({
    topic: topicSchema.optional(),
    options: optionListSchema(optionSchema.extend({ id: idSchema.optional() })).optional(),
    isMultipleChoice: z.boolean().optional(),
    deadline: deadlineSchema.optional(),
  })
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    message: '바꿀 내용을 보내 주세요.',
  }) satisfies z.ZodType<UpdateVoteRequest>;
