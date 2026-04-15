import { z } from "zod";

export const ChannelSchema = z.object({
  id: z.string().uuid(),
  workspace_id: z.string().uuid(),
  name: z.string(),
  type: z.enum(["public", "private", "dm"]),
  topic: z.string().nullable(),
  description: z.string().nullable(),
  is_archived: z.boolean(),
  created_by: z.string().uuid(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type Channel = z.infer<typeof ChannelSchema>;

export const CreateChannelSchema = z.object({
  name: z
    .string()
    .min(1, "채널명을 입력하세요")
    .max(80, "80자 이하로 입력하세요")
    .regex(/^[a-z0-9가-힣ㄱ-ㅎㅏ-ㅣ-]+$/, "소문자, 숫자, 한글, 하이픈만 허용됩니다"),
  type: z.enum(["public", "private"]).default("public"),
  description: z.string().max(250).optional(),
});

export type CreateChannelInput = z.infer<typeof CreateChannelSchema>;

export const UpdateChannelSchema = z.object({
  name: z
    .string()
    .min(1, "채널명을 입력하세요")
    .max(80)
    .regex(/^[a-z0-9가-힣ㄱ-ㅎㅏ-ㅣ-]+$/, "소문자, 숫자, 한글, 하이픈만 허용됩니다")
    .optional(),
  topic: z.string().max(250).nullable().optional(),
  description: z.string().max(1000).nullable().optional(),
});

export type UpdateChannelInput = z.infer<typeof UpdateChannelSchema>;
