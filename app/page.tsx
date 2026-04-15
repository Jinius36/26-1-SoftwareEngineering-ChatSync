import { redirect } from "next/navigation";
import { getSession } from "@/features/auth/queries";
import { getMyWorkspaces } from "@/features/workspace/queries";

export default async function RootPage() {
  const user = await getSession();
  if (!user) redirect("/login");

  const workspaces = await getMyWorkspaces();
  if (workspaces.length > 0) {
    redirect(`/${workspaces[0].slug}`);
  }

  redirect("/onboarding");
}
