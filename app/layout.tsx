import type { Metadata, Viewport } from "next";
import { Anton, Inter } from "next/font/google";
import Script from "next/script";
import { GoogleAnalytics } from "@next/third-parties/google";
import { Toaster } from "sonner";
import AnalyticsRouteTracker from "@/components/analytics/AnalyticsRouteTracker";
import CookieConsentBanner from "@/components/analytics/CookieConsentBanner";
import { ANALYTICS_CONSENT_STORAGE_KEY } from "@/lib/analytics";
import "./globals.css";

// Display font for headings (Anton only has weight 400)
const anton = Anton({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-anton",
  display: "swap",
});

// Body font for UI, labels, and descriptions
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

// Resolve the base URL so OpenGraph images (WhatsApp/Twitter previews) use absolute URLs
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "Pinlist",
  title: {
    default: "Pinlist — Your Personal Wishlist",
    template: "%s | Pinlist",
  },
  description: "Save, organize, and share your wishes with friends.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Pinlist",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      {
        url: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: "#0E0E10",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Only load Google Analytics in production when NEXT_PUBLIC_GA_ID is configured
  const gaId =
    process.env.NODE_ENV === "production"
      ? process.env.NEXT_PUBLIC_GA_ID?.trim() || undefined
      : undefined;

  const consentInitScript = `
    window.dataLayer = window.dataLayer || [];
    function gtag(){window.dataLayer.push(arguments);}
    gtag('consent', 'default', {
      analytics_storage: 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      wait_for_update: 500
    });
    try {
      var savedConsent = window.localStorage.getItem('${ANALYTICS_CONSENT_STORAGE_KEY}');
      if (savedConsent === 'granted') {
        gtag('consent', 'update', { analytics_storage: 'granted' });
      }
    } catch (e) {}
    var rawPath = window.location.pathname || '/';
    var isSharePage = /^\\/w\\/[^/]+/.test(rawPath);
    var sanitizedPath = isSharePage ? '/w/[slug]' : rawPath;
    var pageDefaults = {
      page_path: sanitizedPath,
      page_location: window.location.origin + sanitizedPath
    };
    if (isSharePage) {
      pageDefaults.page_title = 'Shared Wishlist | Pinlist';
    }
    gtag('set', pageDefaults);
  `;

  return (
    <html lang="en" className={`${anton.variable} ${inter.variable} dark`}>
      <body className="min-h-screen bg-background font-sans text-white antialiased">
        {children}
        <Toaster
          theme="dark"
          position="top-center"
          richColors
          toastOptions={{
            style: {
              background: "#1C1C1F",
              border: "1px solid #2A2A30",
              color: "#FFFFFF",
              borderRadius: "1rem",
            },
          }}
        />
        {gaId && (
          <>
            <Script
              id="ga-consent-default"
              strategy="beforeInteractive"
              dangerouslySetInnerHTML={{ __html: consentInitScript }}
            />
            <GoogleAnalytics gaId={gaId} />
            <AnalyticsRouteTracker />
            <CookieConsentBanner enabled={true} />
          </>
        )}
      </body>
    </html>
  );
}
