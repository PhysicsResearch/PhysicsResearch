import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseConfig } from "./env";

/** Pages anyone can open without signing in. */
function isPublicPath(pathname: string) {
  return pathname === "/" || pathname === "/login" || pathname.startsWith("/auth/");
}

/**
 * Runs before every page: refreshes the Supabase session cookie and sends
 * visitors who are not signed in to the login page.
 */
export async function updateSession(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const config = getSupabaseConfig();

  if (!config) {
    // Not configured yet: only the public pages work (they show setup help).
    return isPublicPath(pathname) ? NextResponse.next() : NextResponse.redirect(new URL("/", request.url));
  }

  // When the confirmation address is not in Supabase's allowed Redirect URLs,
  // email links fall back to the Site URL ("/") with the one-time code
  // attached. Finish the login anyway.
  if (pathname === "/" && request.nextUrl.searchParams.has("code")) {
    const confirmUrl = request.nextUrl.clone();
    confirmUrl.pathname = "/auth/confirm";
    return NextResponse.redirect(confirmUrl);
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(config.url, config.key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        for (const [header, value] of Object.entries(headers ?? {})) response.headers.set(header, value);
      },
    },
  });

  // Validates the session (and refreshes it when needed). Keep this call
  // directly after createServerClient.
  const { data } = await supabase.auth.getClaims();

  if (!data?.claims && !isPublicPath(pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    loginUrl.searchParams.set("next", pathname + search);
    const redirect = NextResponse.redirect(loginUrl);
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }

  return response;
}
