import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isClientEventName, isForeverVariant } from "@/lib/forever-code";
import { recordProductEvent } from "@/lib/forever-code.server";

export const dynamic = "force-dynamic";

/**
 * Records that a signed-in user saw the limit screen or clicked its Pro link.
 * Only these two event names are accepted from the browser. No IP is stored.
 */
export async function POST(request: Request) {
  let body: { name?: unknown; variant?: unknown; path?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  if (!isClientEventName(body.name)) {
    return NextResponse.json({ error: "Unknown event." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let admin;
  try {
    admin = createSupabaseAdminClient();
  } catch {
    return NextResponse.json({ ok: false }, { status: 503 });
  }
  const path =
    typeof body.path === "string" && body.path.startsWith("/") ? body.path : null;
  await recordProductEvent(admin, {
    userId: user.id,
    name: body.name,
    variant: isForeverVariant(body.variant) ? body.variant : null,
    path,
  });
  return NextResponse.json({ ok: true });
}
