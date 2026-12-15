const typesByExtension: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp",
  gif: "image/gif", mp4: "video/mp4", webm: "video/webm",
};

export const photoUploadTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
export const videoUploadTypes = ["video/mp4", "video/webm"];
export const allUploadTypes = [...photoUploadTypes, ...videoUploadTypes];
export const acceptFiles = (types: readonly string[]) =>
  [...types, ...Object.keys(typesByExtension).filter(ext => types.includes(typesByExtension[ext])).map(ext => "." + ext)].join(",");

// Android document providers can omit the MIME type or send application/octet-stream.
// This is a picker hint only; the Worker still checks the actual file signature.
export function normalizeUploadFile(file: File): File {
  const original = file.type.toLowerCase();
  if (original === "image/jpg" || original === "image/pjpeg") {
    return new File([file], file.name, {type: "image/jpeg", lastModified: file.lastModified});
  }
  if (original && original !== "application/octet-stream") return file;
  const ext = /\.([a-z0-9]+)$/i.exec(file.name)?.[1].toLowerCase() || "";
  const guessed = Object.hasOwn(typesByExtension, ext) ? typesByExtension[ext] : undefined;
  return guessed ? new File([file], file.name, {type: guessed, lastModified: file.lastModified}) : file;
}

export function uploadFacingError(code?: string, status?: number, githubStatus?: number): string {
  if (code === "category_image_limit") return "This category can hold up to 10 gallery photos across its projects. Replace an existing photo or choose another category.";
  if (status === 401 || code === "unauthorized") return "Your session has ended. Sign in again before uploading.";
  if (status === 403 || code === "forbidden") return "Only the owner can upload files to GitHub.";
  if (status === 413 || code === "file_too_large") return "Choose a file up to 20 MiB. For a larger reel, use its approved direct link.";
  if (code === "media_storage_not_configured") return "GitHub storage is not configured. You can still link an approved file.";
  if (code === "file_signature_mismatch") return "The file contents do not match its format. Export a fresh JPG, PNG, WebP, GIF, MP4 or WebM and try again.";
  if (code === "unsupported_media_type") return "Choose one of the image or video formats listed above.";
  if (code === "project_not_found") return "This project is no longer available. Refresh projects and choose an existing draft.";
  if (code === "media_upload_cleanup_required") return "The file reached GitHub, but could not be attached to this project. Check the media library before retrying.";
  if (githubStatus) return "GitHub refused the upload (HTTP " + githubStatus + "). Check the media repository connection.";
  return "Upload was not confirmed. Check your connection and try again.";
}
