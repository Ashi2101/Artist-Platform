import fs from "node:fs";
import path from "node:path";
import app from "../src/app";
import { prisma } from "../src/config/prisma";
import { UPLOAD_PATHS } from "../src/config/upload";

const TEST_PORT = 4323;
const BASE = `http://127.0.0.1:${TEST_PORT}`;

// 1x1 transparent PNG
const PNG_BYTES = Buffer.from(
  "89504e470d0a1a0a0000000d494844520000000100000001080600000" +
    "01f15c4890000000d49444154789c6360000002000100" +
    "86d6e1b00000000049454e44ae426082",
  "hex",
);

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

async function uploadImage(profileId: string, token: string, bytes: Buffer, filename: string) {
  const form = new FormData();
  const blob = new Blob([bytes], { type: "image/png" });
  form.append("image", blob, filename);
  const res = await fetch(`${BASE}/api/profile/${profileId}/image`, {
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
  const ownerEmail = `img_owner_${stamp}@test.local`;
  const customerEmail = `img_cust_${stamp}@test.local`;
  const uploadedUrls: string[] = [];
  let ownerId: string | undefined;
  let customerId: string | undefined;
  let profileId: string | undefined;

  try {
    const ownerReg = await req("POST", "/api/auth/register", {
      email: ownerEmail, password: "TestPass123", role: "PROFILE_OWNER",
    });
    const ownerToken = ownerReg.json?.data?.token as string;
    ownerId = ownerReg.json?.data?.user?.id as string;

    const custReg = await req("POST", "/api/auth/register", {
      email: customerEmail, password: "TestPass123", role: "CUSTOMER",
    });
    const custToken = custReg.json?.data?.token as string;
    customerId = custReg.json?.data?.user?.id as string;

    const p = await req("POST", "/api/profile",
      { displayName: "Image Test Owner" }, ownerToken);
    profileId = p.json?.data?.id as string;

    checks.push(["profile created without imageUrl",
      p.json?.data?.imageUrl === null]);

    // Upload 1
    const up1 = await uploadImage(profileId!, ownerToken, PNG_BYTES, "a.png");
    checks.push(["upload image → 200", up1.status === 200]);
    checks.push(["response has imageUrl",
      typeof up1.json?.data?.imageUrl === "string" &&
      up1.json.data.imageUrl.startsWith("/uploads/profile-images/")]);
    if (up1.json?.data?.imageUrl) uploadedUrls.push(up1.json.data.imageUrl);

    // File exists on disk
    const firstUrl = up1.json?.data?.imageUrl as string;
    const firstDiskPath = path.join(UPLOAD_PATHS.root, firstUrl.replace(/^\/uploads\//, ""));
    checks.push(["file exists on disk", fs.existsSync(firstDiskPath)]);

    // Statically served
    const staticRes = await fetch(`${BASE}${firstUrl}`);
    checks.push(["file served statically → 200", staticRes.status === 200]);

    // Profile GET returns imageUrl
    const got = await req("GET", `/api/profile/${profileId}`, undefined, ownerToken);
    checks.push(["GET profile returns imageUrl",
      got.json?.data?.imageUrl === firstUrl]);

    // Upload 2 — replaces and old deleted
    const up2 = await uploadImage(profileId!, ownerToken, PNG_BYTES, "b.png");
    checks.push(["replace image → 200", up2.status === 200]);
    const secondUrl = up2.json?.data?.imageUrl as string;
    if (secondUrl) uploadedUrls.push(secondUrl);

    checks.push(["new imageUrl is different", secondUrl !== firstUrl]);
    checks.push(["old file deleted from disk", !fs.existsSync(firstDiskPath)]);

    // Non-owner cannot upload
    const forbidden = await uploadImage(profileId!, custToken, PNG_BYTES, "c.png");
    checks.push(["non-owner upload → 403", forbidden.status === 403]);

    // Unauthenticated → 401
    const form = new FormData();
    form.append("image", new Blob([PNG_BYTES], { type: "image/png" }), "d.png");
    const unauth = await fetch(`${BASE}/api/profile/${profileId}/image`, {
      method: "POST",
      body: form,
    });
    checks.push(["unauthenticated upload → 401", unauth.status === 401]);

    // Invalid mime type
    const badForm = new FormData();
    badForm.append("image", new Blob([Buffer.from("hi")], { type: "text/plain" }), "e.txt");
    const badRes = await fetch(`${BASE}/api/profile/${profileId}/image`, {
      method: "POST",
      headers: { Authorization: `Bearer ${ownerToken}` },
      body: badForm,
    });
    checks.push(["invalid mime → 400", badRes.status === 400]);

    // No file
    const emptyForm = new FormData();
    const noFile = await fetch(`${BASE}/api/profile/${profileId}/image`, {
      method: "POST",
      headers: { Authorization: `Bearer ${ownerToken}` },
      body: emptyForm,
    });
    checks.push(["no file → 400", noFile.status === 400]);

    // Delete image
    const del = await req("DELETE", `/api/profile/${profileId}/image`,
      undefined, ownerToken);
    checks.push(["delete image → 200", del.status === 200]);
    checks.push(["imageUrl is null after delete", del.json?.data?.imageUrl === null]);
    checks.push(["file deleted from disk",
      !fs.existsSync(path.join(UPLOAD_PATHS.root, secondUrl.replace(/^\/uploads\//, "")))]);

    // GET now returns null
    const got2 = await req("GET", `/api/profile/${profileId}`, undefined, ownerToken);
    checks.push(["GET imageUrl is null", got2.json?.data?.imageUrl === null]);
  } finally {
    // Cleanup files
    for (const url of uploadedUrls) {
      const disk = path.join(UPLOAD_PATHS.root, url.replace(/^\/uploads\//, ""));
      try { if (fs.existsSync(disk)) fs.unlinkSync(disk); } catch { /* ignore */ }
    }
    // Cleanup DB in correct order
    if (profileId) {
      await prisma.profile.deleteMany({ where: { id: profileId } });
    }
    if (customerId) await prisma.user.deleteMany({ where: { id: customerId } });
    if (ownerId) await prisma.user.deleteMany({ where: { id: ownerId } });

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