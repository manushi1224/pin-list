"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Camera,
  Check,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  Tag,
  Trash2,
  User,
  Wallet,
  X,
} from "lucide-react";
import {
  createCategory,
  deleteCategory,
  updateCategory,
  updateProfileSettings,
} from "@/app/(app)/settings/actions";
import { compressImageFile } from "@/lib/image-compression";
import { WISH_IMAGES_BUCKET, buildWishImagePath } from "@/lib/storage";
import { createClient } from "@/lib/supabase/client";
import {
  CATEGORY_COLORS,
  CATEGORY_EMOJIS,
  SETTINGS_CURRENCIES,
  type SettingsCurrencyCode,
} from "@/lib/validations/settings";
import type { Category } from "@/types/database";

interface SettingsClientProps {
  userId: string;
  email: string;
  initialName: string;
  initialAvatarUrl: string | null;
  initialCurrency: SettingsCurrencyCode;
  initialCategories: Category[];
  wishCountByCategory: Record<string, number>;
  loadError: string | null;
}

function getInitials(name: string, email: string): string {
  const source = name.trim() || email.trim();
  if (!source) return "W";
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export default function SettingsClient({
  userId,
  email,
  initialName,
  initialAvatarUrl,
  initialCurrency,
  initialCategories,
  wishCountByCategory,
  loadError,
}: SettingsClientProps) {
  const router = useRouter();
  const supabase = createClient();
  const avatarInputRef = useRef<HTMLInputElement>(null);

  // ---- Profile & Currency state ----
  const [name, setName] = useState(initialName);
  const [avatarUrl, setAvatarUrl] = useState<string>(initialAvatarUrl ?? "");
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [currency, setCurrency] =
    useState<SettingsCurrencyCode>(initialCurrency);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  // ---- Categories state ----
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [counts, setCounts] =
    useState<Record<string, number>>(wishCountByCategory);

  // Add / Edit category form state
  const [isCategoryFormOpen, setIsCategoryFormOpen] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(
    null
  );
  const [catName, setCatName] = useState("");
  const [catEmoji, setCatEmoji] = useState<string>(CATEGORY_EMOJIS[0]);
  const [catColor, setCatColor] = useState<string>(CATEGORY_COLORS[0]);
  const [isSavingCategory, setIsSavingCategory] = useState(false);

  // Delete confirmation modal state
  const [categoryToDelete, setCategoryToDelete] = useState<Category | null>(
    null
  );
  const [isDeletingCategory, setIsDeletingCategory] = useState(false);

  const initials = getInitials(name, email);
  const showAvatarImage = Boolean(avatarUrl && !avatarFailed);

  // ---- Avatar Upload (compressed client-side -> Supabase Storage) ----
  async function handleAvatarChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    // Reset input so re-selecting the same file works
    event.target.value = "";
    if (!file) return;

    setIsUploadingAvatar(true);
    try {
      const compressed = await compressImageFile(file, {
        maxWidth: 400,
        quality: 0.8,
      });

      const storagePath = buildWishImagePath(userId);
      const { error: uploadError } = await supabase.storage
        .from(WISH_IMAGES_BUCKET)
        .upload(storagePath, compressed.blob, {
          contentType: "image/jpeg",
          upsert: false,
        });

      if (uploadError) {
        throw new Error(
          "Could not upload avatar. Please check your Storage bucket setup."
        );
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from(WISH_IMAGES_BUCKET).getPublicUrl(storagePath);

      setAvatarUrl(publicUrl);
      setAvatarFailed(false);
      toast.success("Avatar uploaded! Click Save profile to apply.");
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Could not upload avatar. Please try again.";
      toast.error(message);
    } finally {
      setIsUploadingAvatar(false);
    }
  }

  function handleRemoveAvatar() {
    setAvatarUrl("");
    setAvatarFailed(false);
  }

  // ---- Save Profile & Currency ----
  async function handleSaveProfile(event: React.FormEvent) {
    event.preventDefault();
    setIsSavingProfile(true);

    const result = await updateProfileSettings({
      name: name.trim(),
      avatar_url: avatarUrl.trim(),
      currency,
    });

    setIsSavingProfile(false);

    if (result.error) {
      toast.error(result.error);
      return;
    }

    toast.success("Profile settings saved!");
    router.refresh();
  }

  // ---- Category Form Helpers ----
  function openCreateCategoryForm() {
    setEditingCategoryId(null);
    setCatName("");
    setCatEmoji(CATEGORY_EMOJIS[0]);
    setCatColor(CATEGORY_COLORS[0]);
    setIsCategoryFormOpen(true);
  }

  function openEditCategoryForm(category: Category) {
    setEditingCategoryId(category.id);
    setCatName(category.name);
    setCatEmoji(category.emoji);
    setCatColor(category.color);
    setIsCategoryFormOpen(true);
  }

  function closeCategoryForm() {
    setIsCategoryFormOpen(false);
    setEditingCategoryId(null);
    setCatName("");
  }

  async function handleSaveCategory(event: React.FormEvent) {
    event.preventDefault();
    setIsSavingCategory(true);

    const payload = {
      name: catName.trim(),
      emoji: catEmoji.trim() || "✨",
      color: catColor,
    };

    if (editingCategoryId) {
      const result = await updateCategory(editingCategoryId, payload);
      setIsSavingCategory(false);

      if (result.error || !result.category) {
        toast.error(result.error ?? "Could not update category.");
        return;
      }

      setCategories((prev) =>
        prev.map((c) => (c.id === editingCategoryId ? result.category! : c))
      );
      toast.success(`Updated "${result.category.name}".`);
      closeCategoryForm();
      router.refresh();
    } else {
      const result = await createCategory(payload);
      setIsSavingCategory(false);

      if (result.error || !result.category) {
        toast.error(result.error ?? "Could not create category.");
        return;
      }

      setCategories((prev) => [...prev, result.category!]);
      setCounts((prev) => ({ ...prev, [result.category!.id]: 0 }));
      toast.success(`Added "${result.category.name}" category!`);
      closeCategoryForm();
      router.refresh();
    }
  }

  async function handleConfirmDeleteCategory() {
    if (!categoryToDelete) return;
    const target = categoryToDelete;

    setIsDeletingCategory(true);
    const result = await deleteCategory(target.id);
    setIsDeletingCategory(false);

    if (result.error) {
      toast.error(result.error);
      return;
    }

    setCategories((prev) => prev.filter((c) => c.id !== target.id));
    setCategoryToDelete(null);

    const moved = result.movedWishesCount ?? 0;
    if (moved > 0) {
      toast.success(
        `Deleted "${target.name}". Moved ${moved} ${
          moved === 1 ? "wish" : "wishes"
        } to Uncategorized.`
      );
    } else {
      toast.success(`Deleted "${target.name}".`);
    }
    router.refresh();
  }

  // ---- Logout ----
  async function handleLogout() {
    setIsSigningOut(true);
    try {
      await supabase.auth.signOut();
      toast.success("Logged out. See you soon!");
      router.replace("/login");
      router.refresh();
    } catch {
      toast.error("Could not log out. Please try again.");
      setIsSigningOut(false);
    }
  }

  return (
    <div className="space-y-6 px-4 py-6 md:px-0 md:py-0">
      {/* Page heading */}
      <div>
        <h1 className="font-display text-3xl tracking-wide text-white sm:text-4xl">
          SETTINGS
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Customize your profile, default currency, and wishlist categories.
        </p>
      </div>

      {/* Load error banner if anything failed on the server */}
      {loadError && (
        <div
          role="alert"
          className="rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200"
        >
          {loadError}
        </div>
      )}

      {/* ===================================================================== */}
      {/* 1. PROFILE & DEFAULT CURRENCY SECTION                                 */}
      {/* ===================================================================== */}
      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
            <User className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-xl tracking-wide text-white">
              PROFILE &amp; CURRENCY
            </h2>
            <p className="text-xs text-zinc-400">
              Your name, avatar, and default currency for new wishes.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="mt-6 space-y-6">
          {/* Avatar upload row */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="relative h-20 w-20 shrink-0">
              {showAvatarImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt="Your avatar"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="h-20 w-20 rounded-full border-2 border-border object-cover"
                />
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-border bg-accent text-xl font-bold text-accent-foreground">
                  {initials}
                </div>
              )}

              {isUploadingAvatar && (
                <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/60">
                  <Loader2 className="h-6 w-6 animate-spin text-accent" />
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={isUploadingAvatar}
                  className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-white transition-all duration-150 hover:border-zinc-600 hover:bg-card-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Camera className="h-3.5 w-3.5 text-accent" />
                  <span>
                    {isUploadingAvatar ? "Uploading..." : "Change photo"}
                  </span>
                </button>

                {avatarUrl && (
                  <button
                    type="button"
                    onClick={handleRemoveAvatar}
                    disabled={isUploadingAvatar}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-medium text-zinc-400 transition-all duration-150 hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300 active:scale-[0.98]"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
              <p className="text-xs text-zinc-500">
                JPG, PNG, or WebP. Automatically compressed before upload.
              </p>
            </div>
          </div>

          {/* Name + Email inputs */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="settings-display-name"
                className="block text-xs font-medium text-zinc-300"
              >
                Display name
              </label>
              <input
                id="settings-display-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={60}
                placeholder="Your name"
                className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 transition focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="settings-email"
                className="block text-xs font-medium text-zinc-300"
              >
                Email
              </label>
              <input
                id="settings-email"
                type="email"
                value={email}
                disabled
                className="w-full cursor-not-allowed rounded-xl border border-border bg-background/50 px-3.5 py-2.5 text-sm text-zinc-400"
              />
            </div>
          </div>

          {/* Default Currency Selector */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-accent" />
              <span className="text-xs font-medium text-zinc-300">
                Default currency
              </span>
            </div>

            <div
              role="radiogroup"
              aria-label="Default currency"
              className="grid grid-cols-2 gap-2.5 sm:grid-cols-4"
            >
              {SETTINGS_CURRENCIES.map((item) => {
                const isSelected = currency === item.code;
                return (
                  <button
                    key={item.code}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => setCurrency(item.code)}
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-left transition-all duration-150 active:scale-[0.98] ${
                      isSelected
                        ? "border-accent bg-accent/15 text-white shadow-sm"
                        : "border-border bg-background text-zinc-300 hover:border-zinc-600 hover:bg-card-hover"
                    }`}
                  >
                    <div>
                      <p className="text-sm font-bold">
                        {item.symbol} {item.code}
                      </p>
                      <p className="text-[11px] text-zinc-400">{item.name}</p>
                    </div>
                    {isSelected && (
                      <Check className="h-4 w-4 shrink-0 text-accent" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Save button */}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSavingProfile || isUploadingAvatar}
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground shadow-sm transition-all duration-150 hover:bg-accent-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSavingProfile ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" strokeWidth={2.5} />
                  <span>Save profile</span>
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* ===================================================================== */}
      {/* 2. CATEGORY MANAGEMENT SECTION                                        */}
      {/* ===================================================================== */}
      <section
        id="categories"
        className="rounded-2xl border border-border bg-card p-5 sm:p-6"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
              <Tag className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl tracking-wide text-white">
                CATEGORIES ({categories.length})
              </h2>
              <p className="text-xs text-zinc-400">
                Create, rename, or customize the filter pills on your wishlist.
              </p>
            </div>
          </div>

          {!isCategoryFormOpen && (
            <button
              type="button"
              onClick={openCreateCategoryForm}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-accent-foreground shadow-sm transition-all duration-150 hover:bg-accent-hover active:scale-[0.98] sm:text-sm"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} />
              <span>Add category</span>
            </button>
          )}
        </div>

        {/* Add / Edit Category Panel */}
        {isCategoryFormOpen && (
          <form
            onSubmit={handleSaveCategory}
            className="mt-5 space-y-4 rounded-2xl border border-accent/40 bg-background p-4 sm:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-sans text-sm font-semibold text-white">
                {editingCategoryId ? "Edit category" : "New category"}
              </h3>
              <button
                type="button"
                onClick={closeCategoryForm}
                aria-label="Close category form"
                className="rounded-lg p-1 text-zinc-400 transition hover:bg-card-hover hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Live pill preview */}
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <span>Preview:</span>
              <span
                style={{
                  backgroundColor: `${catColor}22`,
                  borderColor: `${catColor}55`,
                  color: catColor,
                }}
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium"
              >
                <span>{catEmoji || "✨"}</span>
                <span>{catName.trim() || "Category name"}</span>
              </span>
            </div>

            {/* Category Name input */}
            <div className="space-y-1.5">
              <label
                htmlFor="category-name-input"
                className="block text-xs font-medium text-zinc-300"
              >
                Category name
              </label>
              <input
                id="category-name-input"
                type="text"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                required
                maxLength={40}
                placeholder="e.g. Travel, Gaming, Skincare..."
                className="w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 transition focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>

            {/* Emoji Picker */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-300">Emoji</span>
                <input
                  type="text"
                  value={catEmoji}
                  onChange={(e) => setCatEmoji(e.target.value)}
                  maxLength={8}
                  aria-label="Custom emoji"
                  className="w-16 rounded-lg border border-border bg-card px-2 py-1 text-center text-sm text-white focus:border-accent focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-12">
                {CATEGORY_EMOJIS.map((emoji) => {
                  const selected = catEmoji === emoji;
                  return (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => setCatEmoji(emoji)}
                      aria-label={`Select emoji ${emoji}`}
                      aria-pressed={selected}
                      className={`flex h-9 items-center justify-center rounded-xl border text-base transition-all duration-150 active:scale-95 ${
                        selected
                          ? "border-accent bg-accent/20 shadow-sm"
                          : "border-border bg-card hover:border-zinc-600 hover:bg-card-hover"
                      }`}
                    >
                      {emoji}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Color Picker */}
            <div className="space-y-2">
              <span className="block text-xs font-medium text-zinc-300">
                Pill color
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {CATEGORY_COLORS.map((hex) => {
                  const selected =
                    catColor.toLowerCase() === hex.toLowerCase();
                  return (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setCatColor(hex)}
                      aria-label={`Select color ${hex}`}
                      aria-pressed={selected}
                      style={{ backgroundColor: hex }}
                      className={`flex h-8 w-8 items-center justify-center rounded-full transition-all duration-150 hover:scale-110 active:scale-95 ${
                        selected
                          ? "ring-2 ring-white ring-offset-2 ring-offset-background"
                          : "opacity-85 hover:opacity-100"
                      }`}
                    >
                      {selected && (
                        <Check className="h-4 w-4 text-zinc-950" strokeWidth={3} />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Form Actions */}
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={closeCategoryForm}
                disabled={isSavingCategory}
                className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-zinc-300 transition hover:bg-card-hover hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingCategory}
                className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground transition-all duration-150 hover:bg-accent-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSavingCategory ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>
                    {editingCategoryId ? "Save changes" : "Create category"}
                  </span>
                )}
              </button>
            </div>
          </form>
        )}

        {/* Category List */}
        {categories.length > 0 ? (
          <ul className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {categories.map((category) => {
              const wishCount = counts[category.id] ?? 0;
              return (
                <li
                  key={category.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background px-3.5 py-3 transition-all duration-150 hover:border-zinc-700"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      style={{
                        backgroundColor: `${category.color}22`,
                        borderColor: `${category.color}55`,
                        color: category.color,
                      }}
                      className="inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium"
                    >
                      <span className="shrink-0">{category.emoji}</span>
                      <span className="truncate">{category.name}</span>
                    </span>
                    <span className="shrink-0 text-xs text-zinc-500">
                      {wishCount} {wishCount === 1 ? "wish" : "wishes"}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditCategoryForm(category)}
                      aria-label={`Edit ${category.name}`}
                      title="Edit category"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-card-hover hover:text-white active:scale-95"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCategoryToDelete(category)}
                      aria-label={`Delete ${category.name}`}
                      title="Delete category"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-red-500/15 hover:text-red-400 active:scale-95"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="mt-5 rounded-xl border border-dashed border-border bg-background/50 px-4 py-8 text-center">
            <p className="text-sm font-medium text-zinc-300">
              No custom categories yet
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Add categories like Home, Tech, or Books to organize your wishes.
            </p>
          </div>
        )}
      </section>

      {/* ===================================================================== */}
      {/* 3. ACCOUNT / LOGOUT SECTION                                           */}
      {/* ===================================================================== */}
      <section className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:p-6">
        <div>
          <h2 className="font-display text-xl tracking-wide text-white">
            SESSION
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Signed in as <span className="text-zinc-200">{email}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={isSigningOut}
          className="inline-flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-sm font-semibold text-red-300 transition-all duration-150 hover:bg-red-500/20 hover:text-red-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSigningOut ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Logging out...</span>
            </>
          ) : (
            <>
              <LogOut className="h-4 w-4" />
              <span>Log out</span>
            </>
          )}
        </button>
      </section>

      {/* ===================================================================== */}
      {/* DELETE CATEGORY CONFIRMATION MODAL                                    */}
      {/* ===================================================================== */}
      {categoryToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-category-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl">
            <h2
              id="delete-category-title"
              className="font-display text-2xl tracking-wide text-white"
            >
              DELETE CATEGORY?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-300">
              Are you sure you want to delete{" "}
              <span className="font-semibold text-white">
                {categoryToDelete.emoji} {categoryToDelete.name}
              </span>
              ?
            </p>
            <p className="mt-2 rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs text-zinc-400">
              Your wishes will stay safe — any wishes in this category will be
              moved to <span className="font-semibold text-zinc-200">Uncategorized</span>.
            </p>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setCategoryToDelete(null)}
                disabled={isDeletingCategory}
                className="rounded-xl border border-border px-4 py-2.5 text-xs font-semibold text-zinc-300 transition hover:bg-card-hover hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteCategory}
                disabled={isDeletingCategory}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-semibold text-white transition-all duration-150 hover:bg-red-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isDeletingCategory ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete category</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
