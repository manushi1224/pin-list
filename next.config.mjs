import withSerwistInit from "@serwist/next";

const withSerwist = withSerwistInit({
  // Source service worker written in TypeScript
  swSrc: "app/sw.ts",
  // Compiled service worker output served from /sw.js
  swDest: "public/sw.js",
  // Disable in development so you never fight stale caches while coding
  disable: process.env.NODE_ENV === "development",
  // Precache the offline fallback route so it's always available without internet
  additionalPrecacheEntries: [{ url: "/offline", revision: "1" }],
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Recommended for cleaner production builds
  reactStrictMode: true,
};

export default withSerwist(nextConfig);
