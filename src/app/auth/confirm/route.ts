import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";

/**
 * Target of the links in Supabase emails (sign-up confirmation, password
 * reset). Exchanges the one-time code for a session, then continues to `next`.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = safeNextPath(searchParams.get("next"));

  const supabase = await createClient();
  let errorMessage: string | null = null;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    errorMessage = error?.message ?? null;
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    errorMessage = error?.message ?? null;
  } else {
    errorMessage = searchParams.get("error_description") ?? "The link is invalid or has expired.";
  }

  if (errorMessage) {
    const url = new URL("/login", request.url);
    url.searchParams.set("error", errorMessage);
    return NextResponse.redirect(url);
  }
  return NextResponse.redirect(new URL(next, request.url));
}
