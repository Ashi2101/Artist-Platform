import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import { randomUUID } from "node:crypto";

const UPLOADS_ROOT = path.join(process.cwd(), "uploads");
const PROFILE_IMAGES_DIR = path.join(UPLOADS_ROOT, "profile-images");
const MEDIA_IMAGES_DIR = path.join(UPLOADS_ROOT, "media", "images");
const MEDIA_DOCUMENTS_DIR = path.join(UPLOADS_ROOT, "media", "documents");

// Ensure directories exist on module load
for (const dir of [
  UPLOADS_ROOT,
  PROFILE_IMAGES_DIR,
  MEDIA_IMAGES_DIR,
  MEDIA_DOCUMENTS_DIR,
]) {
  fs.mkdirSync(dir, { recursive: true });
}

export const UPLOAD_PATHS = {
  root: UPLOADS_ROOT,
  profileImages: PROFILE_IMAGES_DIR,
  mediaImages: MEDIA_IMAGES_DIR,
  mediaDocuments: MEDIA_DOCUMENTS_DIR,
} as const;

const IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const DOCUMENT_MIMES = new Set([
  "application/pdf",
]);

const ALL_MIMES = new Set([...IMAGE_MIMES, ...DOCUMENT_MIMES]);

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024; // 10 MB

function makeStorage(destination: string): multer.StorageEngine {
  return multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, destination),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase().slice(0, 10);
      const safeExt = /^[.][a-z0-9]+$/.test(ext) ? ext : "";
      cb(null, `${randomUUID()}${safeExt}`);
    },
  });
}

export const uploadProfileImage = multer({
  storage: makeStorage(PROFILE_IMAGES_DIR),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!IMAGE_MIMES.has(file.mimetype)) {
      cb(new Error("Only JPEG, PNG, WEBP, or GIF images are allowed"));
      return;
    }
    cb(null, true);
  },
});

export const uploadMediaImage = multer({
  storage: makeStorage(MEDIA_IMAGES_DIR),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!IMAGE_MIMES.has(file.mimetype)) {
      cb(new Error("Only JPEG, PNG, WEBP, or GIF images are allowed"));
      return;
    }
    cb(null, true);
  },
});

export const uploadMediaDocument = multer({
  storage: makeStorage(MEDIA_DOCUMENTS_DIR),
  limits: { fileSize: MAX_DOCUMENT_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!DOCUMENT_MIMES.has(file.mimetype)) {
      cb(new Error("Only PDF documents are allowed"));
      return;
    }
    cb(null, true);
  },
});

export function isImageMime(mime: string): boolean {
  return IMAGE_MIMES.has(mime);
}

export function isAllowedMime(mime: string): boolean {
  return ALL_MIMES.has(mime);
}
/**
 * Best-effort deletion of a previously uploaded file given its public URL path
 * (e.g. "/uploads/profile-images/xxx.png"). Ignores anything outside UPLOADS_ROOT.
 */
export function deleteUploadedFile(urlPath: string | null | undefined): void {
  if (!urlPath || typeof urlPath !== "string") return;
  if (!urlPath.startsWith("/uploads/")) return;

  const rel = urlPath.slice("/uploads/".length);
  const resolved = path.resolve(path.join(UPLOADS_ROOT, rel));
  const rootResolved = path.resolve(UPLOADS_ROOT);

  if (!resolved.startsWith(rootResolved + path.sep)) return;

  try {
    if (fs.existsSync(resolved)) fs.unlinkSync(resolved);
  } catch {
    /* best-effort: ignore */
  }
}