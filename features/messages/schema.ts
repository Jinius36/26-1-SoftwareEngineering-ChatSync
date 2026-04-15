import { z } from "zod";
import { FileRecordSchema } from "@/features/files/schema";

// Tiptap JSONContent — stored as jsonb in Postgres
export const MessageBodySchema = z.record(z.string(), z.unknown());
export type MessageBody = Record<string, unknown>;

export const MessageSchema = z.object({
  id: z.string().uuid(),
  channel_id: z.string().uuid(),
  user_id: z.string().uuid(),
  body: MessageBodySchema,
  body_text: z.string().nullable(),
  parent_id: z.string().uuid().nullable(),
  edited_at: z.string().nullable(),
  deleted_at: z.string().nullable(),
  created_at: z.string(),
});

export type Message = z.infer<typeof MessageSchema>;

export const ReactionSchema = z.object({
  emoji: z.string(),
  user_id: z.string(),
});

export type Reaction = z.infer<typeof ReactionSchema>;

export const MessageWithProfileSchema = MessageSchema.extend({
  user_profiles: z
    .object({
      display_name: z.string(),
      avatar_url: z.string().nullable(),
    })
    .nullable(),
  reactions: z.array(ReactionSchema).optional().default([]),
  files: z.array(FileRecordSchema).optional().default([]),
});

export type MessageWithProfile = z.infer<typeof MessageWithProfileSchema>;

export const SendMessageSchema = z.object({
  content: z.string().min(1).max(10000).trim(),
});
