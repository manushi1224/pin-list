// Browser-side image compression using the built-in HTML5 Canvas API.
// Resizes wide images down to max 1000px width and encodes as JPEG (~0.7 quality)
// so uploads are fast and stay well within Supabase's free Storage tier.

export interface CompressedImageResult {
  blob: Blob;
  width: number;
  height: number;
  originalSize: number;
  compressedSize: number;
}

const DEFAULT_MAX_WIDTH = 1000;
const DEFAULT_JPEG_QUALITY = 0.72;
const MAX_INPUT_FILE_BYTES = 20 * 1024 * 1024; // 20 MB raw safety limit

/**
 * Formats byte counts into a friendly string like "145 KB" or "1.4 MB".
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

/**
 * Loads a File into a drawable image source (prefers createImageBitmap,
 * with a standard Image element fallback for older browsers).
 */
async function loadDrawableImage(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall through to HTMLImageElement fallback
    }
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(
        new Error(
          "Could not read this image. Please try a JPG, PNG, or WebP photo."
        )
      );
    };

    img.src = objectUrl;
  });
}

/**
 * Compresses an image File in the browser:
 * - Scales down proportionally if width > maxWidth (default 1000px)
 * - Never upscales small images
 * - Encodes to JPEG at ~0.72 quality
 */
export async function compressImageFile(
  file: File,
  options?: { maxWidth?: number; quality?: number }
): Promise<CompressedImageResult> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please choose an image file (JPG, PNG, WebP, or GIF).");
  }

  if (file.size > MAX_INPUT_FILE_BYTES) {
    throw new Error("That image is too large (max 20 MB before compression).");
  }

  const maxWidth = options?.maxWidth ?? DEFAULT_MAX_WIDTH;
  const quality = options?.quality ?? DEFAULT_JPEG_QUALITY;

  const { source, width, height, cleanup } = await loadDrawableImage(file);

  try {
    // Only shrink if wider than maxWidth; keep original dimensions if already smaller
    const scale = width > maxWidth ? maxWidth / width : 1;
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Your browser could not process this image.");
    }

    // Fill a clean white background first so transparent PNGs don't turn black as JPEG
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, 0, 0, targetWidth, targetHeight);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) {
            resolve(result);
          } else {
            reject(new Error("Could not compress this image. Please try another."));
          }
        },
        "image/jpeg",
        quality
      );
    });

    return {
      blob,
      width: targetWidth,
      height: targetHeight,
      originalSize: file.size,
      compressedSize: blob.size,
    };
  } finally {
    cleanup();
  }
}
