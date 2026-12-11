import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Run middleware on all routes EXCEPT:
     * - _next/static (static JS/CSS bundles)
     * - _next/image (Next.js image optimization)
     * - favicon.ico and common static/PWA asset extensions
     */
    "/((?!_next/static|_next/image|favicon.ico|sw\\.js|swe-worker-.*\\.js|workbox-.*\\.js|manifest\\.json|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|webmanifest)$).*)",
  ],
};
