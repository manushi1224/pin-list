import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { checkCommentRateLimit, getClientIp } from "@/lib/rate-limit";
import { publicCommentSchema } from "@/lib/validations/share";
import type { Comment, Share } from "@/types/database";

/**
 * Public POST endpoint for visitors to leave a comment on a shared wish.
 * Protected by:
 * 1. Per-IP sliding-window rate limiting
 * 2. Zod input validation (max lengths + UUID checks) + honeypot field
 * 3. Supabase RLS ("Public can add comments when allowed on a share")
 */
export async function POST(request: Request) {
  // 1. Check per-IP rate limit
  const clientIp = getClientIp(request);
  const rateLimit = checkCommentRateLimit(clientIp);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: `You're commenting too quickly. Please wait ${rateLimit.retryAfterSeconds} seconds and try again.`,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      }
    );
  }

  // 2. Parse & validate JSON payload
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request body." },
      { status: 400 }
    );
  }

  const parsed = publicCommentSchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstMessage =
      parsed.error.issues[0]?.message || "Please check your name and message.";
    return NextResponse.json(
      { ok: false, error: firstMessage },
      { status: 400 }
    );
  }

  const { slug, wishId, authorName, body, website } = parsed.data;

  // 3. Honeypot check: bots often fill hidden fields
  if (website && website.trim().length > 0) {
    return NextResponse.json(
      { ok: false, error: "Could not post comment." },
      { status: 400 }
    );
  }

  const supabase = createClient();

  // 4. Verify share exists and currently allows comments
  const { data: share, error: shareError } = await supabase
    .from("shares")
    .select("id, slug, allow_comments")
    .eq("slug", slug)
    .maybeSingle<Pick<Share, "id" | "slug" | "allow_comments">>();

  if (shareError || !share) {
    return NextResponse.json(
      { ok: false, error: "This wishlist link is no longer active." },
      { status: 404 }
    );
  }

  if (!share.allow_comments) {
    return NextResponse.json(
      { ok: false, error: "Comments are disabled for this wishlist." },
      { status: 403 }
    );
  }

  // 5. Insert comment (Supabase RLS also verifies wishId belongs to this share)
  const { data: insertedComment, error: insertError } = await supabase
    .from("comments")
    .insert({
      share_id: share.id,
      wish_id: wishId,
      author_name: authorName,
      body,
    })
    .select("id, share_id, wish_id, author_name, body, created_at")
    .single<Comment>();

  if (insertError || !insertedComment) {
    return NextResponse.json(
      { ok: false, error: "Could not post your comment. Please try again." },
      { status: 400 }
    );
  }

  revalidatePath(`/w/${share.slug}`);
  revalidatePath("/list");

  return NextResponse.json(
    { ok: true, comment: insertedComment },
    { status: 201 }
  );
}
