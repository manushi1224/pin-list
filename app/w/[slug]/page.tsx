import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PublicWishlistClient from "@/components/share/PublicWishlistClient";
import { getPublicShareBySlug } from "@/lib/public-share";

interface PublicWishlistPageProps {
  params: {
    slug: string;
  };
}

/**
 * Generates OpenGraph & Twitter meta tags so shared links preview cleanly
 * on WhatsApp, iMessage, Telegram, and social apps.
 */
export async function generateMetadata({
  params,
}: PublicWishlistPageProps): Promise<Metadata> {
  const data = await getPublicShareBySlug(params.slug);

  if (!data) {
    return {
      title: "Wishlist not found — WishNest",
      description: "This shared wishlist link is unavailable or has been disabled.",
      robots: { index: false, follow: false },
    };
  }

  const wishCount = data.wishes.length;
  const wishWord = wishCount === 1 ? "wish" : "wishes";
  const title = `${data.owner.name}'s Wishlist — WishNest`;
  const description =
    wishCount > 0
      ? `Browse ${data.owner.name}'s ${wishCount} ${wishWord} on WishNest. No account needed!`
      : `Check out ${data.owner.name}'s wishlist on WishNest.`;

  const ogImageUrl = `/w/${data.share.slug}/opengraph-image`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      siteName: "WishNest",
      url: `/w/${data.share.slug}`,
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${data.owner.name}'s Wishlist on WishNest`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
    },
  };
}

export default async function PublicWishlistPage({
  params,
}: PublicWishlistPageProps) {
  const data = await getPublicShareBySlug(params.slug);

  if (!data) {
    notFound();
  }

  return (
    <PublicWishlistClient
      slug={data.share.slug}
      owner={data.owner}
      categories={data.categories}
      wishes={data.wishes}
      hidePrices={data.share.hide_prices}
      allowComments={data.share.allow_comments}
      initialCommentsByWishId={data.commentsByWishId}
    />
  );
}
