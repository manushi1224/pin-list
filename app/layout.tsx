import type { Metadata, Viewport } from "next";
import { Anton, Inter } from "next/font/google";
import { Toaster } from "sonner";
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
  applicationName: "WishNest",
  title: {
    default: "WishNest — Your Personal Wishlist",
    template: "%s | WishNest",
  },
  description: "Save, organize, and share your wishes with friends.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "WishNest",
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
      </body>
    </html>
  );
}
