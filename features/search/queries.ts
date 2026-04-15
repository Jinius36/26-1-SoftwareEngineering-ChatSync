import { createClient } from "@/lib/supabase/server";
import type { SearchResult } from "./schema";

export async function searchMessages(
  workspaceId: string,
  query: string,
  limit = 30
): Promise<SearchResult[]> {
  if (!query.trim()) return [];

  const supabase = await createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any).rpc("search_messages", {
    p_workspace_id: workspaceId,
    p_query: query,
    p_limit: limit,
  });

  if (error || !data) return [];
  return data as SearchResult[];
}
