import { redirect } from "next/navigation";
import { getSession } from "@/features/auth/queries";
import { getWorkspaceBySlug } from "@/features/workspace/queries";
import { searchMessages } from "@/features/search/queries";
import { SearchInput } from "@/features/search/components/SearchInput";

interface Props {
  params: Promise<{ wsSlug: string }>;
  searchParams: Promise<{ q?: string }>;
}

export default async function SearchPage({ params, searchParams }: Props) {
  const { wsSlug } = await params;
  const { q = "" } = await searchParams;

  const user = await getSession();
  if (!user) redirect("/login");

  const workspace = await getWorkspaceBySlug(wsSlug);
  if (!workspace) redirect("/");

  const results = q.trim() ? await searchMessages(workspace.id, q) : [];

  return (
    // key prop으로 q가 바뀔 때 SearchInput을 재마운트하여 로컬 state 초기화
    <SearchInput
      key={q}
      workspaceSlug={wsSlug}
      initialQuery={q}
      initialResults={results}
    />
  );
}
