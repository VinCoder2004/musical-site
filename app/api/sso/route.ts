import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseService } from "@/lib/supabase/admin";
import { verifySsoToken } from "@/lib/sso";

export const dynamic = "force-dynamic";

function done(request: Request, path: string) {
  const res = NextResponse.redirect(new URL(path, request.url));
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}
const deny = (request: Request, why: string) => {
  console.warn("sso denied:", why);
  return done(request, "/admin/login?denied=1");
};

export async function GET(request: Request) {
  const claims = verifySsoToken(new URL(request.url).searchParams.get("token"));
  if (!claims) return deny(request, "invalid or expired token");

  const service = supabaseService();

  const used = await service
    .from("musical_sso_used")
    .insert({ jti: claims.jti });
  if (used.error)
    return deny(
      request,
      used.error.code === "23505"
        ? "token replayed"
        : `jti store: ${used.error.message}`,
    );
  void service
    .from("musical_sso_used")
    .delete()
    .lt("used_at", new Date(Date.now() - 86_400_000).toISOString());

  await service.auth.admin.createUser({
    email: claims.email,
    email_confirm: true,
  });
  const link = await service.auth.admin.generateLink({
    type: "magiclink",
    email: claims.email,
  });
  const userId = link.data?.user?.id;
  const tokenHash = link.data?.properties?.hashed_token;
  if (link.error || !userId || !tokenHash)
    return deny(request, `generateLink: ${link.error?.message}`);

  const { data: existing, error: readErr } = await service
    .from("musical_admins")
    .select("active")
    .eq("user_id", userId)
    .maybeSingle();
  if (readErr) return deny(request, `admin read: ${readErr.message}`);
  if (existing && !existing.active)
    return deny(request, "admin is deactivated");
  if (!existing) {
    const { error } = await service
      .from("musical_admins")
      .insert({
        user_id: userId,
        full_name: claims.name,
        email: claims.email,
        role: "Staff",
      });
    if (error) return deny(request, `admin insert: ${error.message}`);
  }

  const supabase = await supabaseServer("admin");
  const { error: otpErr } = await supabase.auth.verifyOtp({
    type: "magiclink",
    token_hash: tokenHash,
  });
  if (otpErr) return deny(request, `verifyOtp: ${otpErr.message}`);

  return done(request, "/admin");
}
