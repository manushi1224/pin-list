// TypeScript types matching the Supabase schema in supabase/schema.sql

export type WishPriority =
  | "need_it_badly"
  | "want_so_bad"
  | "would_be_nice"
  | "just_a_wish"
  | "dream_big";

export type WishStatus = "wanted" | "got";

export interface Profile {
  id: string;
  name: string | null;
  avatar_url: string | null;
  currency: string;
  created_at: string;
}

export interface Category {
  id: string;
  user_id: string;
  name: string;
  emoji: string;
  color: string;
  created_at: string;
}

export interface Wish {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  link: string | null;
  price: number | null;
  currency: string;
  image_url: string | null;
  category_id: string | null;
  priority: WishPriority;
  status: WishStatus;
  position?: number;
  created_at: string;
}

export interface Share {
  id: string;
  user_id: string;
  slug: string;
  hide_prices: boolean;
  allow_comments: boolean;
  category_ids: string[];
  created_at: string;
}

export interface Comment {
  id: string;
  share_id: string;
  wish_id: string;
  author_name: string;
  body: string;
  created_at: string;
}
