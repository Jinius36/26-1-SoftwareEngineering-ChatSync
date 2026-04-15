import { z } from "zod";

export const WorkspaceSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(80),
  slug: z.string().regex(/^[a-z0-9][a-z0-9\-]{1,48}[a-z0-9]$/),
  icon_url: z.string().url().nullable(),
  description: z.string().nullable(),
  created_by: z.string().uuid(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type Workspace = z.infer<typeof WorkspaceSchema>;

export const CreateWorkspaceSchema = z.object({
  name: z.string().min(1, "워크스페이스 이름을 입력하세요").max(80),
  slug: z
    .string()
    .min(3, "슬러그는 3자 이상이어야 합니다")
    .max(50)
    .regex(/^[a-z0-9][a-z0-9\-]*[a-z0-9]$/, "소문자, 숫자, 하이픈만 사용 가능합니다"),
});

export type CreateWorkspaceInput = z.infer<typeof CreateWorkspaceSchema>;

export const ChannelSummarySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  type: z.enum(["public", "private", "dm"]),
  is_archived: z.boolean(),
});

export type ChannelSummary = z.infer<typeof ChannelSummarySchema>;

export type WorkspaceWithRole = {
  id: string;
  name: string;
  slug: string;
  icon_url: string | null;
  role: "owner" | "admin" | "member" | "guest";
  last_visited_at: string | null;
};

export const DmChannelSummarySchema = z.object({
  channel_id: z.string().uuid(),
  partner_id: z.string().uuid(),
  partner_name: z.string(),
  partner_avatar: z.string().nullable(),
});

export type DmChannelSummary = z.infer<typeof DmChannelSummarySchema>;

export const WorkspaceInviteSchema = z.object({
  id: z.string().uuid(),
  workspace_id: z.string().uuid(),
  token: z.string(),
  created_by: z.string().uuid(),
  expires_at: z.string(),
  max_uses: z.number().nullable(),
  use_count: z.number(),
  created_at: z.string(),
});

export type WorkspaceInvite = z.infer<typeof WorkspaceInviteSchema>;
