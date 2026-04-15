import { z } from "zod";

export const UserProfileSchema = z.object({
  id: z.string().uuid(),
  display_name: z.string().min(1).max(80),
  avatar_url: z.string().url().nullable(),
  timezone: z.string().default("Asia/Seoul"),
  status_text: z.string().max(100).nullable(),
  status_emoji: z.string().max(10).nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type UserProfile = z.infer<typeof UserProfileSchema>;

export const UpdateProfileSchema = z.object({
  display_name: z.string().min(1, "이름을 입력하세요").max(80),
  status_text: z.string().max(100).optional(),
  status_emoji: z.string().max(10).optional(),
  timezone: z.string().optional(),
});

export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;

export const LoginSchema = z.object({
  email: z.string().email("올바른 이메일을 입력하세요"),
});

export type LoginInput = z.infer<typeof LoginSchema>;
