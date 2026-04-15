import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const cookieStore = await cookies();
  const allCookies = cookieStore.getAll();

  const supabase = await createClient();

  // 1. Auth 상태 확인
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  // 2. DB에서 auth.uid() 직접 확인
  const { data: uidData, error: uidError } = await supabase
    .rpc("get_auth_uid" as never);

  // 3. 세션 확인
  const { data: { session } } = await supabase.auth.getSession();

  return NextResponse.json({
    cookieNames: allCookies.map((c) => c.name),
    hasSession: !!session,
    sessionUserId: session?.user?.id ?? null,
    accessTokenPrefix: session?.access_token?.slice(0, 20) ?? null,
    authUser: user?.id ?? null,
    authUserError: userError?.message ?? null,
    dbAuthUid: uidData,
    dbAuthUidError: uidError?.message ?? null,
  });
}
