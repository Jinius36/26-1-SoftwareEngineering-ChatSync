import { z } from "zod";

export const SearchResultSchema = z.object({
  message_id: z.string().uuid(),
  channel_id: z.string().uuid(),
  channel_name: z.string(),
  channel_type: z.string(),
  user_id: z.string().uuid(),
  user_name: z.string(),
  body_text: z.string(),
  created_at: z.string(),
});

export type SearchResult = z.infer<typeof SearchResultSchema>;
