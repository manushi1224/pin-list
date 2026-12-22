"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Camera,
  Check,
  ExternalLink,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import {
  createCategory,
  deleteCategory,
  updateCategory,
  updateProfileSettings,
} from "@/app/(app)/settings/actions";
import GitHubIcon from "@/components/icons/GitHubIcon";
import CategoryIcon from "@/components/ui/CategoryIcon";
import { trackEvent } from "@/lib/analytics";
import { GITHUB_REPO_URL } from "@/lib/constants";
import { compressImageFile } from "@/lib/image-compression";
import { WISH_IMAGES_BUCKET, buildWishImagePath } from "@/lib/storage";
import { createClient } from "@/lib/supabase/client";
import { getPillTextColor } from "@/lib/wishes";
import {
  CATEGORY_COLORS,
  CATEGORY_ICON_OPTIONS,
  DEFAULT_CATEGORY_ICON,
  SETTINGS_CURRENCIES,
  normalizeCategoryIcon,
  type CategoryIconId,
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
  const [isDraggingAvatar, setIsDraggingAvatar] = useState(false);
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
  const [catIcon, setCatIcon] = useState<CategoryIconId>(
    CATEGORY_ICON_OPTIONS[0].id
  );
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
  async function uploadAvatarFile(file: File | null | undefined) {
    if (!file || isUploadingAvatar) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please drop an image file (JPG, PNG, WebP, or GIF).");
      return;
    }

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

  function handleAvatarChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Reset input so re-selecting the same file works
    event.target.value = "";
    void uploadAvatarFile(file);
  }

  function handleAvatarDragEnter(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (isUploadingAvatar) return;
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = "copy";
    }
    if (!isDraggingAvatar) setIsDraggingAvatar(true);
  }

  function handleAvatarDragOver(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (isUploadingAvatar) return;
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = "copy";
    }
    if (!isDraggingAvatar) setIsDraggingAvatar(true);
  }

  function handleAvatarDragLeave(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
      return;
    }
    setIsDraggingAvatar(false);
  }

  function handleAvatarDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    setIsDraggingAvatar(false);
    if (isUploadingAvatar) return;

    const file = event.dataTransfer.files?.[0];
    void uploadAvatarFile(file);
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
    setCatIcon(CATEGORY_ICON_OPTIONS[0].id);
    setCatColor(CATEGORY_COLORS[0]);
    setIsCategoryFormOpen(true);
  }

  function openEditCategoryForm(category: Category) {
    setEditingCategoryId(category.id);
    setCatName(category.name);
    setCatIcon(normalizeCategoryIcon(category.emoji));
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
      emoji: catIcon || DEFAULT_CATEGORY_ICON,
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
        `Deleted "${target.name}". Moved ${moved} ${moved === 1 ? "wish" : "wishes"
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
    <div className="mx-auto w-full max-w-2xl space-y-8 px-5 pb-10 pt-6 sm:px-6 md:px-7 md:pt-7">
      {/* Page heading — sentence-case Anton on pure dark canvas */}
      <header>
        <h1 className="font-display text-[2.5rem] leading-none text-white sm:text-5xl">
          Settings
        </h1>
      </header>

      {/* Load error banner if anything failed on the server */}
      {loadError && (
        <div
          role="alert"
          className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-200 ring-1 ring-red-500/30"
        >
          {loadError}
        </div>
      )}

      {/* ===================================================================== */}
      {/* 1. PROFILE & DEFAULT CURRENCY SECTION                                 */}
      {/* ===================================================================== */}
      <section className="space-y-5">
        <h2 className="font-sans text-sm font-semibold text-zinc-200">
          Profile &amp; currency
        </h2>

        <form onSubmit={handleSaveProfile} className="space-y-5">
          {/* Avatar upload row (supports click & drag-and-drop) */}
          <div
            onDragEnter={handleAvatarDragEnter}
            onDragOver={handleAvatarDragOver}
            onDragLeave={handleAvatarDragLeave}
            onDrop={handleAvatarDrop}
            className={`flex items-center gap-4 rounded-2xl border-2 border-dashed p-3.5 transition ${isDraggingAvatar
                ? "border-accent bg-accent/10"
                : "border-white/10 bg-card/50 hover:border-white/20"
              }`}
          >
            <div className="relative h-16 w-16 shrink-0 sm:h-20 sm:w-20">
              {showAvatarImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt="Your avatar"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="h-full w-full rounded-full object-cover ring-2 ring-white/15"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center rounded-full bg-accent text-xl font-bold text-accent-foreground">
                  {initials}
                </div>
              )}

              {isDraggingAvatar && !isUploadingAvatar && (
                <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/70">
                  <UploadCloud className="h-5 w-5 text-accent" />
                </div>
              )}

              {isUploadingAvatar && (
                <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/60">
                  <Loader2 className="h-5 w-5 animate-spin text-accent" />
                </div>
              )}
            </div>

            <div className="space-y-1.5">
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
                  className="inline-flex items-center gap-2 rounded-full bg-card px-4 py-2 text-xs font-medium text-white transition-all duration-150 hover:bg-card-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Camera className="h-3.5 w-3.5 text-zinc-300" />
                  <span>
                    {isUploadingAvatar ? "Uploading..." : "Change photo"}
                  </span>
                </button>

                {avatarUrl && (
                  <button
                    type="button"
                    onClick={handleRemoveAvatar}
                    disabled={isUploadingAvatar}
                    className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-xs font-medium text-zinc-400 transition-all duration-150 hover:bg-red-500/10 hover:text-red-300 active:scale-[0.98]"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
              <p className="text-xs text-zinc-500">
                {isDraggingAvatar
                  ? "Drop image to upload as your avatar"
                  : "Drag & drop an image here, or click Change photo. JPG, PNG, or WebP."}
              </p>
            </div>
          </div>

          {/* Name + Email inputs */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="settings-display-name"
                className="block text-xs font-medium text-zinc-400"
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
                className="w-full rounded-2xl bg-card px-4 py-3 text-sm text-white placeholder:text-zinc-500 transition focus:bg-[#222227] focus:outline-none focus:ring-2 focus:ring-accent/80"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="settings-email"
                className="block text-xs font-medium text-zinc-400"
              >
                Email
              </label>
              <input
                id="settings-email"
                type="email"
                value={email}
                disabled
                className="w-full cursor-not-allowed rounded-2xl bg-card/50 px-4 py-3 text-sm text-zinc-500"
              />
            </div>
          </div>

          {/* Default Currency Selector */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-zinc-400">
              Default currency
            </span>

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
                    className={`flex items-center justify-between rounded-2xl px-4 py-3 text-left transition-all duration-150 active:scale-[0.98] ${isSelected
                        ? "bg-white text-background shadow-sm"
                        : "bg-card text-zinc-200 hover:bg-card-hover hover:text-white"
                      }`}
                  >
                    <div>
                      <p className="text-sm font-semibold">
                        {item.symbol} {item.code}
                      </p>
                      <p
                        className={`text-[11px] ${isSelected ? "text-background/70" : "text-zinc-400"
                          }`}
                      >
                        {item.name}
                      </p>
                    </div>
                    {isSelected && (
                      <Check className="h-4 w-4 shrink-0 text-background" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Save button */}
          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={isSavingProfile || isUploadingAvatar}
              className="inline-flex items-center gap-2 rounded-full bg-accent px-6 py-2.5 text-sm font-semibold text-accent-foreground transition-all duration-150 hover:bg-accent-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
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
        className="space-y-4 border-t border-white/[0.06] pt-7"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-sans text-sm font-semibold text-zinc-200">
              Categories ({categories.length})
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Customize the pills on your wishlist.
            </p>
          </div>

          {!isCategoryFormOpen && (
            <button
              type="button"
              onClick={openCreateCategoryForm}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground transition-all duration-150 hover:bg-accent-hover active:scale-[0.98]"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
              <span>Add category</span>
            </button>
          )}
        </div>

        {/* Add / Edit Category Panel */}
        {isCategoryFormOpen && (
          <form
            onSubmit={handleSaveCategory}
            className="space-y-4 rounded-3xl bg-card p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-sans text-sm font-semibold text-white">
                {editingCategoryId ? "Edit category" : "New category"}
              </h3>
              <button
                type="button"
                onClick={closeCategoryForm}
                aria-label="Close category form"
                className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-400 transition hover:bg-white/[0.08] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Live solid pill preview matching WishCard */}
            <div className="flex items-center gap-2.5 text-xs text-zinc-400">
              <span>Preview:</span>
              <span
                style={{
                  backgroundColor: catColor,
                  color: getPillTextColor(catColor),
                }}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
              >
                <CategoryIcon icon={catIcon} className="h-3.5 w-3.5 shrink-0" />
                <span>{catName.trim() || "Category name"}</span>
              </span>
            </div>

            {/* Category Name input */}
            <div className="space-y-1.5">
              <label
                htmlFor="category-name-input"
                className="block text-xs font-medium text-zinc-400"
              >
                Name
              </label>
              <input
                id="category-name-input"
                type="text"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                required
                maxLength={40}
                placeholder="e.g. Travel, Gaming, Skincare..."
                className="w-full rounded-2xl bg-background px-4 py-2.5 text-sm text-white placeholder:text-zinc-500 transition focus:outline-none focus:ring-2 focus:ring-accent/80"
              />
            </div>

            {/* Icon Picker */}
            <div className="space-y-2">
              <span className="block text-xs font-medium text-zinc-400">
                Icon
              </span>
              <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
                {CATEGORY_ICON_OPTIONS.map((option) => {
                  const selected = catIcon === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setCatIcon(option.id)}
                      title={option.label}
                      aria-label={`Select ${option.label} icon`}
                      aria-pressed={selected}
                      className={`flex h-9 items-center justify-center rounded-xl transition-all duration-150 active:scale-95 ${
                        selected
                          ? "bg-white/20 text-accent ring-2 ring-accent"
                          : "bg-background text-zinc-300 hover:bg-white/[0.08] hover:text-white"
                      }`}
                    >
                      <CategoryIcon icon={option.id} className="h-4 w-4" />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Color Picker */}
            <div className="space-y-2">
              <span className="block text-xs font-medium text-zinc-400">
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
                          ? "ring-2 ring-white ring-offset-2 ring-offset-card"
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
                className="rounded-full px-4 py-2 text-xs font-medium text-zinc-400 transition hover:bg-white/[0.06] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingCategory}
                className="inline-flex items-center gap-1.5 rounded-full bg-accent px-5 py-2 text-xs font-semibold text-accent-foreground transition-all duration-150 hover:bg-accent-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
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
          <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {categories.map((category) => {
              const wishCount = counts[category.id] ?? 0;
              return (
                <li
                  key={category.id}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-card px-4 py-3 transition-all duration-150 hover:bg-[#222227]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      style={{
                        backgroundColor: category.color,
                        color: getPillTextColor(category.color),
                      }}
                      className="inline-flex max-w-full items-center gap-1.5 rounded-full px-3 py-0.5 text-xs font-semibold"
                    >
                      <CategoryIcon
                        icon={category.emoji}
                        className="h-3.5 w-3.5 shrink-0"
                      />
                      <span className="truncate">{category.name}</span>
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-zinc-500">
                      {wishCount}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => openEditCategoryForm(category)}
                      aria-label={`Edit ${category.name}`}
                      title="Edit category"
                      className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 transition hover:bg-white/[0.08] hover:text-white active:scale-95"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCategoryToDelete(category)}
                      aria-label={`Delete ${category.name}`}
                      title="Delete category"
                      className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 transition hover:bg-red-500/15 hover:text-red-400 active:scale-95"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="rounded-2xl bg-card px-4 py-8 text-center">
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
      {/* 3. OPEN SOURCE & PRIVACY SECTION                                      */}
      {/* ===================================================================== */}
      <section className="flex flex-col items-start justify-between gap-4 border-t border-white/[0.06] pt-7 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-sans text-sm font-semibold text-zinc-200">
            About Pinlist
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Open source on GitHub. Check the code, report bugs, or manage
            analytics preferences.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/privacy"
            className="inline-flex items-center gap-1.5 rounded-full bg-card px-4 py-2.5 text-xs font-medium text-zinc-200 transition-all duration-150 hover:bg-card-hover hover:text-white active:scale-[0.98]"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-accent" />
            <span>Privacy</span>
          </Link>

          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              trackEvent("github_link_clicked", { location: "settings" })
            }
            className="inline-flex items-center gap-2 rounded-full bg-card px-4 py-2.5 text-xs font-medium text-zinc-200 transition-all duration-150 hover:bg-card-hover hover:text-white active:scale-[0.98]"
          >
            <GitHubIcon className="h-3.5 w-3.5 shrink-0" />
            <span>GitHub</span>
            <ExternalLink className="h-3 w-3 text-zinc-400" />
          </a>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 4. ACCOUNT / LOGOUT SECTION                                           */}
      {/* ===================================================================== */}
      <section className="flex flex-col items-start justify-between gap-4 border-t border-white/[0.06] pt-7 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-sans text-sm font-semibold text-zinc-200">
            Session
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Signed in as <span className="text-zinc-200">{email}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={isSigningOut}
          className="inline-flex items-center gap-2 rounded-full bg-red-500/10 px-5 py-2.5 text-xs font-semibold text-red-300 transition-all duration-150 hover:bg-red-500/20 hover:text-red-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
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
          <div className="w-full max-w-md rounded-3xl bg-card p-6 shadow-2xl ring-1 ring-white/10">
            <h2
              id="delete-category-title"
              className="font-display text-2xl text-white"
            >
              Delete category?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-300">
              Are you sure you want to delete{" "}
              <span className="inline-flex items-center gap-1.5 align-bottom font-semibold text-white">
                <CategoryIcon
                  icon={categoryToDelete.emoji}
                  className="h-3.5 w-3.5 shrink-0 text-accent"
                />
                <span>{categoryToDelete.name}</span>
              </span>
              ?
            </p>
            <p className="mt-3 rounded-2xl bg-background px-4 py-3 text-xs text-zinc-400">
              Your wishes will stay safe — any wishes in this category will be
              moved to <span className="font-semibold text-zinc-200">Uncategorized</span>.
            </p>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setCategoryToDelete(null)}
                disabled={isDeletingCategory}
                className="rounded-full px-4 py-2.5 text-xs font-medium text-zinc-400 transition hover:bg-white/[0.06] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteCategory}
                disabled={isDeletingCategory}
                className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-5 py-2.5 text-xs font-semibold text-white transition-all duration-150 hover:bg-red-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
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
