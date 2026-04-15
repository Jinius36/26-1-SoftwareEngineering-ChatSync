import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { EmailOtpType } from "@supabase/supabase-js";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  // next가 워크스페이스 하위 경로인 경우 루트로 대체
  // (db reset 후 해당 워크스페이스가 없을 수 있으므로)
  const rawNext = searchParams.get("next") ?? "/";
  const next = rawNext === "/" || rawNext === "/onboarding" || rawNext.startsWith("/login")
    ? rawNext
    : "/";

  // PKCE 코드 플로우 (OAuth, signInWithOtp PKCE 모드)
  const code = searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  // OTP 토큰 해시 플로우 (매직링크 기본 모드)
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  if (token_hash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ token_hash, type });
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
