import { ImageResponse } from "next/og";
import { getPublicShareBySlug } from "@/lib/public-share";

export const alt = "Shared Wishlist on Pinlist";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

/**
 * Generates a crisp 1200x630 OpenGraph preview card for WhatsApp & social sharing.
 * Built into Next.js 14 (zero external cost).
 */
export default async function OpenGraphImage({
  params,
}: {
  params: { slug: string };
}) {
  const data = await getPublicShareBySlug(params.slug);

  const ownerName = data?.owner.name ?? "Pinlist";
  const wishCount = data?.wishes.length ?? 0;
  const wishWord = wishCount === 1 ? "wish" : "wishes";
  const headline = data
    ? `${ownerName}'s Wishlist`
    : "Pinlist — Personal Wishlist";
  const subtitle = data
    ? `${wishCount} ${wishWord} shared with you · Tap to browse`
    : "Save, organize, and share your wishes with friends.";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          backgroundColor: "#0E0E10",
          backgroundImage:
            "radial-gradient(circle at 85% 15%, rgba(194, 65, 12, 0.45), transparent 50%), radial-gradient(circle at 15% 85%, rgba(127, 29, 29, 0.4), transparent 55%)",
          color: "#FFFFFF",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top Brand Pill */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              padding: "10px 22px",
              borderRadius: "9999px",
              background: "linear-gradient(135deg, #C2410C 0%, #7F1D1D 100%)",
              fontSize: "24px",
              fontWeight: 700,
              letterSpacing: "0.06em",
            }}
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#F5C842"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
              <path d="M20 3v4" />
              <path d="M22 5h-4" />
            </svg>
            <span>PINLIST</span>
          </div>

          <div
            style={{
              display: "flex",
              padding: "10px 22px",
              borderRadius: "9999px",
              backgroundColor: "#1C1C1F",
              border: "1px solid #2A2A30",
              color: "#F5C842",
              fontSize: "22px",
              fontWeight: 600,
            }}
          >
            Public Wishlist
          </div>
        </div>

        {/* Center Title & Subtitle */}
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              fontSize: "74px",
              fontWeight: 800,
              lineHeight: 1.08,
              color: "#FFFFFF",
              letterSpacing: "-0.02em",
            }}
          >
            {headline}
          </div>
          <div
            style={{
              fontSize: "30px",
              color: "#D4D4D8",
              fontWeight: 500,
            }}
          >
            {subtitle}
          </div>
        </div>

        {/* Bottom CTA Strip */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid #2A2A30",
            paddingTop: "28px",
          }}
        >
          <div style={{ fontSize: "22px", color: "#A1A1AA" }}>
            No login needed · Browse gift ideas & priorities
          </div>
          <div
            style={{
              display: "flex",
              padding: "12px 26px",
              borderRadius: "14px",
              backgroundColor: "#F5C842",
              color: "#0E0E10",
              fontSize: "22px",
              fontWeight: 700,
            }}
          >
            Open Wishlist →
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
