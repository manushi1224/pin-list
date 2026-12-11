"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  Check,
  ImagePlus,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  compressImageFile,
  formatFileSize,
} from "@/lib/image-compression";
import {
  WISH_IMAGES_BUCKET,
  buildWishImagePath,
} from "@/lib/storage";
import { getSafeExternalUrl } from "@/lib/wishes";

interface PhotoUploadFieldProps {
  /** Current image_url value stored in the form */
  value: string;
  /** Updates the form's image_url value */
  onChange: (nextUrl: string) => void;
  /** Called right after a new file is uploaded to Supabase Storage */
  onUploadedNewFile?: (publicUrl: string) => void;
  /** Called when the user removes the current photo */
  onRemoveCurrent?: (currentUrl: string) => void;
  /** Lets the parent form disable Submit while an upload is in progress */
  onUploadingChange?: (isUploading: boolean) => void;
  /** Optional product image returned by /api/link-preview */
  suggestedLinkImage?: string | null;
  /** Called when the user clicks "Use this image" on the link preview suggestion */
  onUseSuggestedImage?: (imageUrl: string) => void;
  /** Called when the user dismisses the link preview image suggestion */
  onDismissSuggestedImage?: () => void;
  /** Used as accessible alt text for the preview image */
  wishName?: string;
  /** Disables interaction while the form is submitting */
  disabled?: boolean;
  /** Validation error message from the form */
  error?: string;
}

type UploadPhase = "idle" | "compressing" | "uploading";

/**
 * Uploads a compressed JPEG Blob to Supabase Storage using XMLHttpRequest
 * so we can display real 0%–100% upload progress in the UI.
 */
function uploadBlobWithProgress(params: {
  url: string;
  anonKey: string;
  accessToken: string;
  blob: Blob;
  onProgress: (percent: number) => void;
  xhrRef: React.MutableRefObject<XMLHttpRequest | null>;
}): Promise<void> {
  const { url, anonKey, accessToken, blob, onProgress, xhrRef } = params;

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;

    xhr.open("POST", url, true);
    xhr.setRequestHeader("apikey", anonKey);
    xhr.setRequestHeader("Authorization", `Bearer ${accessToken}`);
    xhr.setRequestHeader("Content-Type", "image/jpeg");
    xhr.setRequestHeader("cache-control", "3600");
    xhr.setRequestHeader("x-upsert", "false");

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        // Reserve 0–15% for browser compression, 15–98% for network upload
        const ratio = event.loaded / event.total;
        const percent = Math.min(98, Math.round(15 + ratio * 83));
        onProgress(percent);
      }
    };

    xhr.onload = () => {
      xhrRef.current = null;
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
        return;
      }

      // Try to read a helpful error message from Supabase Storage's JSON response
      let serverMessage = "";
      try {
        const parsed = JSON.parse(xhr.responseText) as {
          message?: string;
          error?: string;
        };
        serverMessage = parsed.message || parsed.error || "";
      } catch {
        // Ignore non-JSON error responses
      }

      if (
        xhr.status === 404 ||
        serverMessage.toLowerCase().includes("bucket not found")
      ) {
        reject(
          new Error(
            'Storage bucket "wish-images" was not found. Run supabase/storage.sql in your Supabase SQL Editor first.'
          )
        );
        return;
      }

      if (xhr.status === 401 || xhr.status === 403) {
        reject(
          new Error(
            "You don't have permission to upload right now. Please check your Storage policies or sign in again."
          )
        );
        return;
      }

      reject(
        new Error(
          serverMessage || "Upload failed. Please try again with another photo."
        )
      );
    };

    xhr.onerror = () => {
      xhrRef.current = null;
      reject(new Error("Network error while uploading photo. Please try again."));
    };

    xhr.onabort = () => {
      xhrRef.current = null;
      reject(new DOMException("Upload cancelled", "AbortError"));
    };

    xhr.send(blob);
  });
}

export default function PhotoUploadField({
  value,
  onChange,
  onUploadedNewFile,
  onRemoveCurrent,
  onUploadingChange,
  suggestedLinkImage = null,
  onUseSuggestedImage,
  onDismissSuggestedImage,
  wishName = "",
  disabled = false,
  error,
}: PhotoUploadFieldProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);

  const [uploadPhase, setUploadPhase] = useState<UploadPhase>("idle");
  const [progress, setProgress] = useState(0);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [sizeInfo, setSizeInfo] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [suggestedFailed, setSuggestedFailed] = useState(false);

  const isUploading = uploadPhase !== "idle";
  const safeCurrentUrl = getSafeExternalUrl(value);
  const safeSuggestedUrl = getSafeExternalUrl(suggestedLinkImage);

  // Show the "Use this image" suggestion whenever link preview found a different image
  const showSuggestedBanner = Boolean(
    safeSuggestedUrl &&
      !suggestedFailed &&
      safeSuggestedUrl !== safeCurrentUrl &&
      !isUploading
  );

  // Notify parent form whenever uploading state changes
  useEffect(() => {
    onUploadingChange?.(isUploading);
  }, [isUploading, onUploadingChange]);

  // Reset image error state when the active URL changes
  useEffect(() => {
    setPreviewFailed(false);
  }, [value]);

  // Reset suggested image error state when a new link preview image arrives
  useEffect(() => {
    setSuggestedFailed(false);
  }, [suggestedLinkImage]);

  // Abort any in-flight upload on unmount
  useEffect(() => {
    const ref = xhrRef;
    return () => {
      ref.current?.abort();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (localPreviewUrl) {
        URL.revokeObjectURL(localPreviewUrl);
      }
    };
  }, [localPreviewUrl]);

  function openFilePicker() {
    if (disabled || isUploading) return;
    fileInputRef.current?.click();
  }

  function openCameraPicker() {
    if (disabled || isUploading) return;
    cameraInputRef.current?.click();
  }

  function cancelUpload() {
    xhrRef.current?.abort();
    setUploadPhase("idle");
    setProgress(0);
    setLocalPreviewUrl(null);
  }

  async function handleFileSelected(file: File | null | undefined) {
    if (!file || disabled || isUploading) return;

    setUploadError(null);
    setSizeInfo(null);

    if (!file.type.startsWith("image/")) {
      setUploadError("Please choose an image file (JPG, PNG, WebP, or GIF).");
      return;
    }

    // Show an instant local preview while compressing and uploading
    const previewUrl = URL.createObjectURL(file);
    setLocalPreviewUrl(previewUrl);
    setUploadPhase("compressing");
    setProgress(8);

    try {
      // 1. Compress in the browser (max width 1000px, JPEG quality ~0.72)
      const compressed = await compressImageFile(file, {
        maxWidth: 1000,
        quality: 0.72,
      });

      setProgress(15);
      setUploadPhase("uploading");

      // 2. Verify the user is signed in and get their access token
      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error("Please log in again to upload a photo.");
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error("Your session expired. Please refresh and sign in again.");
      }

      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!supabaseUrl || !supabaseAnonKey) {
        throw new Error("Supabase environment variables are missing.");
      }

      // 3. Upload into the user's own folder: <user_id>/<uuid>.jpg
      const storagePath = buildWishImagePath(user.id);
      const uploadEndpoint = `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/${WISH_IMAGES_BUCKET}/${storagePath}`;

      await uploadBlobWithProgress({
        url: uploadEndpoint,
        anonKey: supabaseAnonKey,
        accessToken: session.access_token,
        blob: compressed.blob,
        onProgress: setProgress,
        xhrRef,
      });

      // 4. Build the public URL and save it into the form
      const {
        data: { publicUrl },
      } = supabase.storage.from(WISH_IMAGES_BUCKET).getPublicUrl(storagePath);

      onUploadedNewFile?.(publicUrl);
      onChange(publicUrl);
      setPreviewFailed(false);
      setSizeInfo(
        `Saved as ${formatFileSize(compressed.compressedSize)} (${compressed.width}×${compressed.height})`
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        // User cancelled intentionally — no error banner needed
        return;
      }
      const message =
        err instanceof Error
          ? err.message
          : "Could not upload this photo. Please try again.";
      setUploadError(message);
    } finally {
      setUploadPhase("idle");
      setProgress(0);
      setLocalPreviewUrl(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      if (cameraInputRef.current) cameraInputRef.current.value = "";
    }
  }

  function handleInputChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    void handleFileSelected(file);
  }

  function handleDragOver(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (disabled || isUploading) return;
    if (!isDragging) setIsDragging(true);
  }

  function handleDragLeave(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
      return;
    }
    setIsDragging(false);
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    if (disabled || isUploading) return;

    const file = event.dataTransfer.files?.[0];
    void handleFileSelected(file);
  }

  function handleRemove() {
    if (disabled || isUploading) return;
    const current = value.trim();
    if (current) {
      onRemoveCurrent?.(current);
    }
    onChange("");
    setSizeInfo(null);
    setUploadError(null);
    setPreviewFailed(false);
  }

  function handleUseSuggested() {
    if (!safeSuggestedUrl || disabled || isUploading) return;
    setUploadError(null);
    setSizeInfo(null);
    setPreviewFailed(false);
    if (onUseSuggestedImage) {
      onUseSuggestedImage(safeSuggestedUrl);
    } else {
      onChange(safeSuggestedUrl);
    }
  }

  return (
    <div className="space-y-2.5">
      {/* Header row */}
      <div className="flex items-center justify-between gap-2">
        <span className="block text-sm font-medium text-zinc-200">
          Photo <span className="font-normal text-zinc-500">(optional)</span>
        </span>

        {safeCurrentUrl && !isUploading && (
          <button
            type="button"
            disabled={disabled}
            onClick={handleRemove}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-zinc-400 transition hover:bg-zinc-800 hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Remove photo</span>
          </button>
        )}
      </div>

      {/* Hidden file inputs:
          1. Standard picker (gallery + camera choice on mobile, file browser on desktop)
          2. Direct rear camera shortcut for mobile */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        disabled={disabled || isUploading}
        onChange={handleInputChange}
        className="sr-only"
        aria-label="Upload wish photo"
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        disabled={disabled || isUploading}
        onChange={handleInputChange}
        className="sr-only"
        aria-label="Take a photo with camera"
      />

      {/* Link preview image suggestion ("Use this image") */}
      {showSuggestedBanner && safeSuggestedUrl && (
        <div className="flex items-center gap-3 rounded-2xl border border-accent/35 bg-accent/10 p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={safeSuggestedUrl}
            alt="Product image found from link"
            referrerPolicy="no-referrer"
            onError={() => setSuggestedFailed(true)}
            className="h-14 w-14 shrink-0 rounded-xl bg-zinc-900 object-cover ring-1 ring-white/10"
          />

          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-accent">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>Image found from link</span>
            </p>
            <p className="mt-0.5 text-xs text-zinc-300">
              Use the product photo automatically, or upload your own below.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              disabled={disabled}
              onClick={handleUseSuggested}
              className="inline-flex items-center gap-1 rounded-xl bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground transition hover:bg-accent-hover disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Use this image</span>
            </button>

            {onDismissSuggestedImage && (
              <button
                type="button"
                disabled={disabled}
                onClick={onDismissSuggestedImage}
                aria-label="Dismiss suggested image"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-black/30 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main area: Uploading -> Preview -> Empty Dropzone */}
      {isUploading ? (
        <div className="rounded-2xl border border-accent/40 bg-background/60 p-4">
          <div className="flex items-center gap-4">
            {localPreviewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={localPreviewUrl}
                alt="Uploading preview"
                className="h-20 w-20 shrink-0 rounded-xl bg-zinc-900 object-cover opacity-80 ring-1 ring-border"
              />
            ) : (
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-zinc-800/80 text-accent">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-sm font-medium text-white">
                  <Loader2 className="h-4 w-4 animate-spin text-accent" />
                  <span>
                    {uploadPhase === "compressing"
                      ? "Compressing photo..."
                      : `Uploading photo... ${progress}%`}
                  </span>
                </p>

                <button
                  type="button"
                  onClick={cancelUpload}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Cancel</span>
                </button>
              </div>

              {/* Progress bar */}
              <div
                role="progressbar"
                aria-valuenow={progress}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-2 w-full overflow-hidden rounded-full bg-zinc-800"
              >
                <div
                  style={{ width: `${Math.max(8, progress)}%` }}
                  className="h-full rounded-full bg-accent transition-all duration-200 ease-out"
                />
              </div>

              <p className="text-xs text-zinc-400">
                Optimizing to max 1000px JPEG to keep uploads fast.
              </p>
            </div>
          </div>
        </div>
      ) : safeCurrentUrl ? (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`overflow-hidden rounded-2xl border transition ${
            isDragging
              ? "border-accent bg-accent/10 ring-2 ring-accent/30"
              : "border-border bg-background/60"
          }`}
        >
          <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
            {!previewFailed ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={safeCurrentUrl}
                alt={wishName.trim() || "Wish photo preview"}
                referrerPolicy="no-referrer"
                onError={() => setPreviewFailed(true)}
                className="h-40 w-full shrink-0 rounded-xl bg-zinc-900 object-cover ring-1 ring-border sm:h-28 sm:w-28"
              />
            ) : (
              <div className="flex h-28 w-full shrink-0 flex-col items-center justify-center gap-1 rounded-xl bg-zinc-900 text-zinc-400 sm:w-28">
                <AlertCircle className="h-5 w-5 text-amber-400" />
                <span className="text-[11px]">Preview error</span>
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-2.5">
              <div>
                <p className="text-sm font-medium text-white">
                  {previewFailed
                    ? "Couldn't load this image preview"
                    : "Photo attached"}
                </p>
                <p className="mt-0.5 text-xs text-zinc-400">
                  {previewFailed
                    ? "Try uploading a photo from your device instead."
                    : sizeInfo
                      ? sizeInfo
                      : "Drag a new image here or tap Replace to change it."}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={openFilePicker}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold text-zinc-200 transition hover:border-accent/60 hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Replace photo</span>
                </button>

                <button
                  type="button"
                  disabled={disabled}
                  onClick={handleRemove}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background/80 px-3.5 py-2 text-xs font-semibold text-zinc-300 transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          onClick={openFilePicker}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              openFilePicker();
            }
          }}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          aria-disabled={disabled}
          className={`group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-7 text-center transition focus:outline-none focus:ring-2 focus:ring-accent ${
            isDragging
              ? "border-accent bg-accent/10"
              : "border-zinc-700/90 bg-background/50 hover:border-accent/60 hover:bg-background/80"
          } ${disabled ? "pointer-events-none opacity-60" : ""}`}
        >
          <div
            className={`flex h-12 w-12 items-center justify-center rounded-2xl transition ${
              isDragging
                ? "bg-accent text-accent-foreground"
                : "bg-zinc-800/90 text-zinc-300 group-hover:bg-accent/15 group-hover:text-accent"
            }`}
          >
            {isDragging ? (
              <UploadCloud className="h-6 w-6" />
            ) : (
              <ImagePlus className="h-6 w-6" />
            )}
          </div>

          <p className="mt-3 text-sm font-semibold text-white">
            {isDragging ? "Drop photo to upload" : "Add a photo"}
          </p>

          <p className="mt-1 hidden text-xs text-zinc-400 sm:block">
            Drag and drop an image here, or click to browse
          </p>
          <p className="mt-1 text-xs text-zinc-400 sm:hidden">
            Tap to pick from your gallery or take a photo
          </p>

          {/* Dedicated mobile buttons for one-tap Gallery vs Camera */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:hidden">
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200">
              <ImagePlus className="h-3.5 w-3.5 text-accent" />
              <span>Gallery</span>
            </span>

            <button
              type="button"
              disabled={disabled}
              onClick={(event) => {
                event.stopPropagation();
                openCameraPicker();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 transition active:bg-zinc-700"
            >
              <Camera className="h-3.5 w-3.5 text-accent" />
              <span>Camera</span>
            </button>
          </div>

          <p className="mt-3 text-[11px] text-zinc-500">
            JPG, PNG, or WebP · Auto-compressed to max 1000px
          </p>
        </div>
      )}

      {/* Upload or validation error */}
      {(uploadError || error) && (
        <p
          role="alert"
          className="flex items-start gap-1.5 text-xs font-medium text-red-400"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{uploadError ?? error}</span>
        </p>
      )}
    </div>
  );
}
