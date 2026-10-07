import fs from "node:fs";
import path from "node:path";
import app from "../src/app";
import { prisma } from "../src/config/prisma";
import { UPLOAD_PATHS } from "../src/config/upload";

const TEST_PORT = 4324;
const BASE = `http://127.0.0.1:${TEST_PORT}`;

const PNG_BYTES = Buffer.from(
  "89504e470d0a1a0a0000000d494844520000000100000001080600000" +
    "01f15c4890000000d49444154789c6360000002000100" +
    "86d6e1b00000000049454e44ae426082",
  "hex",
);

// Minimal PDF bytes (multer only checks mimetype)
const PDF_BYTES = Buffer.from("%PDF-1.4\n%âãÏÓ\n%%EOF\n", "utf-8");

async function req(method: string, path: string, body?: unknown, token?: string) {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

async function upload(
  path: string,
  token: string,
  bytes: Buffer,
  mime: string,
  filename: string,
) {
  const form = new FormData();
  form.append("file", new Blob([bytes], { type: mime }), filename);
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

async function main() {
  const server = app.listen(TEST_PORT);
  await new Promise<void>((resolve) => server.once("listening", resolve));

  const checks: Array<[string, boolean]> = [];
  const stamp = Date.now();
  const ownerEmail = `media_owner_${stamp}@test.local`;
  const otherEmail = `media_other_${stamp}@test.local`;
  const uploadedKeys: string[] = [];
  let ownerId: string | undefined;
  let otherId: string | undefined;
  let profileId: string | undefined;
  let otherProfileId: string | undefined;

  try {
    const ownerReg = await req("POST", "/api/auth/register", {
      email: ownerEmail, password: "TestPass123", role: "PROFILE_OWNER",
    });
    const ownerToken = ownerReg.json?.data?.token as string;
    ownerId = ownerReg.json?.data?.user?.id as string;

    const otherReg = await req("POST", "/api/auth/register", {
      email: otherEmail, password: "TestPass123", role: "PROFILE_OWNER",
    });
    const otherToken = otherReg.json?.data?.token as string;
    otherId = otherReg.json?.data?.user?.id as string;

    const p1 = await req("POST", "/api/profile",
      { displayName: "Media Owner" }, ownerToken);
    profileId = p1.json?.data?.id as string;

    const p2 = await req("POST", "/api/profile",
      { displayName: "Other Owner" }, otherToken);
    otherProfileId = p2.json?.data?.id as string;

    // 1. Empty list
    const empty = await req("GET", `/api/profile/${profileId}/media`);
    checks.push(["initial media list → 200", empty.status === 200]);
    checks.push(["initial media list empty", (empty.json?.data?.items ?? []).length === 0]);

    // 2. Upload image
    const img1 = await upload(`/api/profile/${profileId}/media/image`,
      ownerToken, PNG_BYTES, "image/png", "photo1.png");
    checks.push(["upload image → 201", img1.status === 201]);
    checks.push(["image category is 'image'", img1.json?.data?.category === "image"]);
    checks.push(["image fileName preserved", img1.json?.data?.fileName === "photo1.png"]);
    checks.push([
      "image url starts with /uploads/media/images/",
      typeof img1.json?.data?.url === "string" &&
        img1.json.data.url.startsWith("/uploads/media/images/"),
    ]);
    const img1Id = img1.json?.data?.id as string;
    const img1Url = img1.json?.data?.url as string;
    if (img1Url) uploadedKeys.push(img1Url);

    // 3. File exists + served
    const img1Disk = path.join(UPLOAD_PATHS.root, img1Url.replace(/^\/uploads\//, ""));
    checks.push(["image file exists on disk", fs.existsSync(img1Disk)]);
    const img1Serve = await fetch(`${BASE}${img1Url}`);
    checks.push(["image served statically → 200", img1Serve.status === 200]);

    // 4. Upload PDF
    const doc1 = await upload(`/api/profile/${profileId}/media/document`,
      ownerToken, PDF_BYTES, "application/pdf", "resume.pdf");
    checks.push(["upload document → 201", doc1.status === 201]);
    checks.push(["document category is 'document'", doc1.json?.data?.category === "document"]);
    checks.push([
      "document url starts with /uploads/media/documents/",
      typeof doc1.json?.data?.url === "string" &&
        doc1.json.data.url.startsWith("/uploads/media/documents/"),
    ]);
    const doc1Id = doc1.json?.data?.id as string;
    if (doc1.json?.data?.url) uploadedKeys.push(doc1.json.data.url);

    // 5. List has 2
    const list2 = await req("GET", `/api/profile/${profileId}/media`);
    checks.push(["list has 2 items", (list2.json?.data?.items ?? []).length === 2]);

    // 6. Duplicate filename → 409
    const dup = await upload(`/api/profile/${profileId}/media/image`,
      ownerToken, PNG_BYTES, "image/png", "photo1.png");
    checks.push(["duplicate name → 409", dup.status === 409]);

    // 7. Invalid mime → 400
    const badType = await upload(`/api/profile/${profileId}/media/image`,
      ownerToken, Buffer.from("hi"), "text/plain", "hi.txt");
    checks.push(["invalid mime for image → 400", badType.status === 400]);

    // 8. Non-owner cannot upload → 403
    const forbidden = await upload(`/api/profile/${profileId}/media/image`,
      otherToken, PNG_BYTES, "image/png", "nope.png");
    checks.push(["non-owner upload → 403", forbidden.status === 403]);

    // 9. Unauthenticated → 401
    const form = new FormData();
    form.append("file", new Blob([PNG_BYTES], { type: "image/png" }), "anon.png");
    const unauth = await fetch(`${BASE}/api/profile/${profileId}/media/image`, {
      method: "POST", body: form,
    });
    checks.push(["unauthenticated → 401", unauth.status === 401]);

    // 10. Profile details include media
    const slug = p1.json?.data?.slug as string;
    const details = await req("GET", `/api/profile/slug/${slug}/details`);
    checks.push(["details include media", Array.isArray(details.json?.data?.media)]);
    checks.push(["details media count is 2", (details.json?.data?.media ?? []).length === 2]);
    checks.push([
      "details media item has url",
      (details.json?.data?.media ?? []).every(
        (m: { url?: string }) => typeof m.url === "string" && m.url.startsWith("/uploads/"),
      ),
    ]);

    // 11. Delete media
    const del = await req("DELETE", `/api/profile/${profileId}/media/${img1Id}`,
      undefined, ownerToken);
    checks.push(["delete media → 200", del.status === 200]);
    checks.push(["file gone from disk after delete", !fs.existsSync(img1Disk)]);

    const list3 = await req("GET", `/api/profile/${profileId}/media`);
    checks.push(["list has 1 after delete", (list3.json?.data?.items ?? []).length === 1]);

    // 12. Delete again → 404
    const delAgain = await req("DELETE", `/api/profile/${profileId}/media/${img1Id}`,
      undefined, ownerToken);
    checks.push(["delete again → 404", delAgain.status === 404]);

    // 13. Non-owner delete → 403
    const otherDel = await req("DELETE", `/api/profile/${profileId}/media/${doc1Id}`,
      undefined, otherToken);
    checks.push(["non-owner delete → 403", otherDel.status === 403]);
  } finally {
    // Cleanup files
    for (const url of uploadedKeys) {
      const disk = path.join(UPLOAD_PATHS.root, url.replace(/^\/uploads\//, ""));
      try { if (fs.existsSync(disk)) fs.unlinkSync(disk); } catch { /* ignore */ }
    }
    if (profileId) {
      await prisma.media.deleteMany({ where: { profileId } });
      await prisma.profile.deleteMany({ where: { id: profileId } });
    }
    if (otherProfileId) {
      await prisma.media.deleteMany({ where: { profileId: otherProfileId } });
      await prisma.profile.deleteMany({ where: { id: otherProfileId } });
    }
    if (ownerId) await prisma.user.deleteMany({ where: { id: ownerId } });
    if (otherId) await prisma.user.deleteMany({ where: { id: otherId } });

    await prisma.$disconnect();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  let allPassed = true;
  for (const [name, ok] of checks) {
    console.log(`${name}: ${ok ? "PASS" : "FAIL"}`);
    if (!ok) allPassed = false;
  }
  console.log(allPassed ? "ALL CHECKS PASSED" : "SOME CHECKS FAILED");
  process.exit(allPassed ? 0 : 1);
}

main().catch(async (err) => {
  console.error("SMOKE TEST CRASHED:", err instanceof Error ? err.message : err);
  try { await prisma.$disconnect(); } catch { /* ignore */ }
  process.exit(1);
});