import app from "../src/app";
import { prisma } from "../src/config/prisma";

const TEST_PORT = 4327;
const BASE = `http://127.0.0.1:${TEST_PORT}`;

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

async function main() {
  const server = app.listen(TEST_PORT);
  await new Promise<void>((resolve) => server.once("listening", resolve));

  const checks: Array<[string, boolean]> = [];
  const stamp = Date.now();
  const ownerEmail = `rev_owner_${stamp}@test.local`;
  const cust1Email = `rev_c1_${stamp}@test.local`;
  const cust2Email = `rev_c2_${stamp}@test.local`;
  const adminEmail = `rev_admin_${stamp}@test.local`;

  let ownerId: string | undefined;
  let c1Id: string | undefined;
  let c2Id: string | undefined;
  let adminId: string | undefined;
  let profileId: string | undefined;
  let profileSlug: string | undefined;

  try {
    // Owner
    const ownerReg = await req("POST", "/api/auth/register", {
      email: ownerEmail,
      password: "TestPass123",
      role: "PROFILE_OWNER",
    });
    const ownerToken = ownerReg.json?.data?.token as string;
    ownerId = ownerReg.json?.data?.user?.id as string;

    // Customer 1
    const c1Reg = await req("POST", "/api/auth/register", {
      email: cust1Email,
      password: "TestPass123",
      role: "CUSTOMER",
    });
    const c1Token = c1Reg.json?.data?.token as string;
    c1Id = c1Reg.json?.data?.user?.id as string;

    // Customer 2
    const c2Reg = await req("POST", "/api/auth/register", {
      email: cust2Email,
      password: "TestPass123",
      role: "CUSTOMER",
    });
    const c2Token = c2Reg.json?.data?.token as string;
    c2Id = c2Reg.json?.data?.user?.id as string;

    // Admin
    const { hashPassword } = await import("../src/utils/password");
    const adminPw = await hashPassword("AdminPass123");
    const admin = await prisma.user.create({
      data: { email: adminEmail, password: adminPw, role: "ADMIN" },
      select: { id: true },
    });
    adminId = admin.id;
    const adminLogin = await req("POST", "/api/auth/login", {
      email: adminEmail,
      password: "AdminPass123",
    });
    const adminToken = adminLogin.json?.data?.token as string;

    // Create profile
    const p = await req(
      "POST",
      "/api/profile",
      { displayName: "Review Test Owner" },
      ownerToken,
    );
    profileId = p.json?.data?.id as string;
    profileSlug = p.json?.data?.slug as string;

    // ===== INITIAL STATE =====
    const emptyList = await req("GET", `/api/profile/${profileId}/reviews`);
    checks.push(["initial list → 200", emptyList.status === 200]);
    checks.push([
      "initial list empty",
      (emptyList.json?.data?.items ?? []).length === 0,
    ]);
    checks.push([
      "initial average is null",
      emptyList.json?.data?.average === null,
    ]);
    checks.push([
      "initial total is 0",
      emptyList.json?.data?.total === 0,
    ]);

    // ===== OWNER CANNOT REVIEW OWN =====
    const ownRev = await req(
      "POST",
      `/api/profile/${profileId}/reviews`,
      { rating: 5, comment: "Me" },
      ownerToken,
    );
    checks.push(["owner self-review → 403", ownRev.status === 403]);

    // ===== CREATE REVIEW =====
    const rev1 = await req(
      "POST",
      `/api/profile/${profileId}/reviews`,
      { rating: 5, comment: "Excellent work, highly recommend!" },
      c1Token,
    );
    checks.push(["create review → 201", rev1.status === 201]);
    checks.push(["review rating saved", rev1.json?.data?.rating === 5]);
    checks.push([
      "review comment saved",
      rev1.json?.data?.comment === "Excellent work, highly recommend!",
    ]);
    checks.push([
      "review has reviewer info",
      typeof rev1.json?.data?.reviewer?.id === "string",
    ]);
    const review1Id = rev1.json?.data?.id as string;

    // ===== DUPLICATE =====
    const dup = await req(
      "POST",
      `/api/profile/${profileId}/reviews`,
      { rating: 3 },
      c1Token,
    );
    checks.push(["duplicate review → 409", dup.status === 409]);

    // ===== INVALID RATING =====
    const invalidRating = await req(
      "POST",
      `/api/profile/${profileId}/reviews`,
      { rating: 6 },
      c2Token,
    );
    checks.push(["rating 6 → 400", invalidRating.status === 400]);

    const zeroRating = await req(
      "POST",
      `/api/profile/${profileId}/reviews`,
      { rating: 0 },
      c2Token,
    );
    checks.push(["rating 0 → 400", zeroRating.status === 400]);

    const noRating = await req(
      "POST",
      `/api/profile/${profileId}/reviews`,
      { comment: "no rating" },
      c2Token,
    );
    checks.push(["missing rating → 400", noRating.status === 400]);

    // ===== UNAUTHENTICATED =====
    const unauth = await req(
      "POST",
      `/api/profile/${profileId}/reviews`,
      { rating: 4 },
    );
    checks.push(["unauthenticated → 401", unauth.status === 401]);

    // ===== SECOND REVIEW =====
    const rev2 = await req(
      "POST",
      `/api/profile/${profileId}/reviews`,
      { rating: 4, comment: "Great!" },
      c2Token,
    );
    checks.push(["second review → 201", rev2.status === 201]);

    // ===== LIST NOW HAS 2 =====
    const list2 = await req("GET", `/api/profile/${profileId}/reviews`);
    checks.push(["list has 2", (list2.json?.data?.items ?? []).length === 2]);
    checks.push(["average is 4.5", list2.json?.data?.average === 4.5]);
    checks.push(["total is 2", list2.json?.data?.total === 2]);
    checks.push([
      "distribution has 1 five and 1 four",
      list2.json?.data?.distribution?.[5] === 1 &&
        list2.json?.data?.distribution?.[4] === 1,
    ]);

    // ===== GET MY REVIEW =====
    const myRev = await req(
      "GET",
      `/api/profile/${profileId}/reviews/me`,
      undefined,
      c1Token,
    );
    checks.push(["get my review → 200", myRev.status === 200]);
    checks.push([
      "my review is correct",
      myRev.json?.data?.id === review1Id,
    ]);

    const noRev = await req(
      "GET",
      `/api/profile/${profileId}/reviews/me`,
      undefined,
      ownerToken,
    );
    checks.push(["no review returns null", noRev.json?.data === null]);

    // ===== UPDATE REVIEW =====
    const upd = await req(
      "PATCH",
      `/api/profile/${profileId}/reviews/${review1Id}`,
      { rating: 4, comment: "Updated my mind" },
      c1Token,
    );
    checks.push(["update review → 200", upd.status === 200]);
    checks.push(["rating updated to 4", upd.json?.data?.rating === 4]);
    checks.push([
      "comment updated",
      upd.json?.data?.comment === "Updated my mind",
    ]);

    // ===== NON-OWNER CANNOT UPDATE =====
    const badUpd = await req(
      "PATCH",
      `/api/profile/${profileId}/reviews/${review1Id}`,
      { rating: 1 },
      c2Token,
    );
    checks.push(["non-owner update → 403", badUpd.status === 403]);

    // ===== AVERAGE NOW 4.0 =====
    const list3 = await req("GET", `/api/profile/${profileId}/reviews`);
    checks.push([
      "average now 4.0",
      list3.json?.data?.average === 4,
    ]);

    // ===== PROFILE DETAILS INCLUDE RATING =====
    const details = await req(
      "GET",
      `/api/profile/slug/${profileSlug}/details`,
    );
    checks.push(["details → 200", details.status === 200]);
    checks.push([
      "details ratingAverage = 4",
      details.json?.data?.ratingAverage === 4,
    ]);
    checks.push([
      "details ratingCount = 2",
      details.json?.data?.ratingCount === 2,
    ]);
    checks.push([
      "details has reviews array",
      Array.isArray(details.json?.data?.reviews) &&
        details.json.data.reviews.length === 2,
    ]);

    // ===== DIRECTORY INCLUDES RATING =====
    const dir = await req("GET", "/api/profile?take=100");
    const dirItem = (dir.json?.data?.items ?? []).find(
      (x: { id: string }) => x.id === profileId,
    );
    checks.push(["directory item found", !!dirItem]);
    checks.push([
      "directory item has ratingAverage = 4",
      dirItem?.ratingAverage === 4,
    ]);
    checks.push([
      "directory item has ratingCount = 2",
      dirItem?.ratingCount === 2,
    ]);

    // ===== DELETE REVIEW (owner of review) =====
    const del = await req(
      "DELETE",
      `/api/profile/${profileId}/reviews/${review1Id}`,
      undefined,
      c1Token,
    );
    checks.push(["delete review → 200", del.status === 200]);

    const list4 = await req("GET", `/api/profile/${profileId}/reviews`);
    checks.push(["list has 1 after delete", (list4.json?.data?.items ?? []).length === 1]);
    checks.push(["average now 4 (one 4-star left)", list4.json?.data?.average === 4]);

    // ===== ADMIN CAN DELETE ANY =====
    const rev2Id = rev2.json?.data?.id as string;
    const adminDel = await req(
      "DELETE",
      `/api/profile/${profileId}/reviews/${rev2Id}`,
      undefined,
      adminToken,
    );
    checks.push(["admin delete → 200", adminDel.status === 200]);

    const list5 = await req("GET", `/api/profile/${profileId}/reviews`);
    checks.push(["list empty after admin delete", (list5.json?.data?.items ?? []).length === 0]);

    // ===== NON-OWNER NON-ADMIN CANNOT DELETE =====
    const rev3 = await req(
      "POST",
      `/api/profile/${profileId}/reviews`,
      { rating: 3 },
      c1Token,
    );
    const rev3Id = rev3.json?.data?.id as string;
    const badDel = await req(
      "DELETE",
      `/api/profile/${profileId}/reviews/${rev3Id}`,
      undefined,
      c2Token,
    );
    checks.push(["non-owner delete → 403", badDel.status === 403]);

    // Cleanup
    await prisma.review.deleteMany({ where: { profileId } });
    if (profileId) await prisma.profile.deleteMany({ where: { id: profileId } });
    if (ownerId) await prisma.user.deleteMany({ where: { id: ownerId } });
    if (c1Id) await prisma.user.deleteMany({ where: { id: c1Id } });
    if (c2Id) await prisma.user.deleteMany({ where: { id: c2Id } });
    if (adminId) await prisma.user.deleteMany({ where: { id: adminId } });
  } finally {
    const testEmails = [ownerEmail, cust1Email, cust2Email, adminEmail];
    await prisma.user.deleteMany({ where: { email: { in: testEmails } } });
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
  try {
    await prisma.$disconnect();
  } catch {
    /* ignore */
  }
  process.exit(1);
});