import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  FRIENDLY_FETCH_ERROR,
  fetchLinkPreview,
} from "@/lib/link-preview";

// Node.js runtime is required for DNS + IP checks used in SSRF protection
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Allow enough time for the primary fetch (10s) plus the Microlink fallback (15s)
export const maxDuration = 30;

const requestSchema = z.object({
  url: z.string().trim().min(1).max(2048),
});

/**
 * POST /api/link-preview
 * Body: { "url": "https://..." }
 *
 * Fetches a product page server-side and extracts title, description, image,
 * price, and currency from JSON-LD, Open Graph, Twitter Card, and meta tags.
 */
export async function POST(request: Request) {
  // 1. Require a logged-in user so this endpoint cannot be abused as an open proxy
  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { ok: false, error: "Please log in to use link auto-fill." },
      { status: 401 }
    );
  }

  // 2. Parse and validate the JSON body
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: FRIENDLY_FETCH_ERROR },
      { status: 400 }
    );
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: FRIENDLY_FETCH_ERROR },
      { status: 400 }
    );
  }

  // 3. Safely fetch and parse metadata (SSRF protection, primary 10s fetch + 15s Microlink fallback)
  const result = await fetchLinkPreview(parsed.data.url);

  if (!result.ok || !result.data) {
    return NextResponse.json(
      { ok: false, error: result.error ?? FRIENDLY_FETCH_ERROR },
      { status: result.status }
    );
  }

  return NextResponse.json(
    { ok: true, data: result.data },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
