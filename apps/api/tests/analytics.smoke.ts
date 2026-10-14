import app from "../src/app";
import { prisma } from "../src/config/prisma";

const TEST_PORT = 4333;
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
  const ownerEmail = `an_owner_${stamp}@test.local`;
  const customerEmail = `an_cust_${stamp}@test.local`;
  let ownerId: string | undefined;
  let customerId: string | undefined;
  let profileId: string | undefined;

  try {
    // Owner without profile → 404
    const preOwnerReg = await req("POST", "/api/auth/register", {
      email: ownerEmail,
      password: "TestPass123",
      role: "PROFILE_OWNER",
    });
    const ownerToken = preOwnerReg.json?.data?.token as string;
    ownerId = preOwnerReg.json?.data?.user?.id as string;

    const noProfile = await req(
      "GET",
      "/api/profile/me/analytics",
      undefined,
      ownerToken,
    );
    checks.push(["no profile → 404", noProfile.status === 404]);

    // Create profile
    const p = await req(
      "POST",
      "/api/profile",
      { displayName: `Analytics Test ${stamp}` },
      ownerToken,
    );
    profileId = p.json?.data?.id as string;
    checks.push(["profile created", p.status === 201]);

    // Customer
    const custReg = await req("POST", "/api/auth/register", {
      email: customerEmail,
      password: "TestPass123",
      role: "CUSTOMER",
    });
    const custToken = custReg.json?.data?.token as string;
    customerId = custReg.json?.data?.user?.id as string;

    // ==== INITIAL STATE ====
    const initial = await req(
      "GET",
      "/api/profile/me/analytics",
      undefined,
      ownerToken,
    );
    checks.push(["initial analytics → 200", initial.status === 200]);
    checks.push([
      "profile info present",
      initial.json?.data?.profile?.slug !== undefined,
    ]);
    checks.push([
      "views.total is 0",
      initial.json?.data?.views?.total === 0,
    ]);
    checks.push([
      "views.daily is 30 days",
      Array.isArray(initial.json?.data?.views?.daily) &&
        initial.json.data.views.daily.length === 30,
    ]);
    checks.push([
      "unlocks.total is 0",
      initial.json?.data?.unlocks?.total === 0,
    ]);
    checks.push([
      "reviews.total is 0",
      initial.json?.data?.reviews?.total === 0,
    ]);
    checks.push([
      "reviews.average is null",
      initial.json?.data?.reviews?.average === null,
    ]);

    // ==== ADD PROFILE VIEWS ====
    await req(
      "POST",
      `/api/profile/${profileId}/view`,
      { sessionId: "an-sess-1" },
    );
    await req(
      "POST",
      `/api/profile/${profileId}/view`,
      { sessionId: "an-sess-2" },
    );
    await req(
      "POST",
      `/api/profile/${profileId}/view`,
      {},
      custToken,
    );

    const withViews = await req(
      "GET",
      "/api/profile/me/analytics",
      undefined,
      ownerToken,
    );
    checks.push([
      "views.total = 3",
      withViews.json?.data?.views?.total === 3,
    ]);
    checks.push([
      "views.last7Days = 3",
      withViews.json?.data?.views?.last7Days === 3,
    ]);
    checks.push([
      "views.last30Days = 3",
      withViews.json?.data?.views?.last30Days === 3,
    ]);

    // Today's bucket should have 3
    const todayKey = new Date().toISOString().slice(0, 10);
    const todayBucket = withViews.json?.data?.views?.daily?.find(
      (d: { date: string }) => d.date === todayKey,
    );
    checks.push([
      "today's view count is 3",
      todayBucket?.count === 3,
    ]);

    // ==== ADD REVIEW ====
    await req(
      "POST",
      `/api/profile/${profileId}/reviews`,
      { rating: 5, comment: "Excellent" },
      custToken,
    );

    const withReview = await req(
      "GET",
      "/api/profile/me/analytics",
      undefined,
      ownerToken,
    );
    checks.push([
      "reviews.total = 1",
      withReview.json?.data?.reviews?.total === 1,
    ]);
    checks.push([
      "reviews.average = 5",
      withReview.json?.data?.reviews?.average === 5,
    ]);
    checks.push([
      "reviews.distribution[5] = 1",
      withReview.json?.data?.reviews?.distribution?.[5] === 1,
    ]);
    checks.push([
      "reviews.recent has 1",
      Array.isArray(withReview.json?.data?.reviews?.recent) &&
        withReview.json.data.reviews.recent.length === 1,
    ]);

    // ==== UNAUTHENTICATED ====
    const unauth = await req("GET", "/api/profile/me/analytics");
    checks.push(["unauthenticated → 401", unauth.status === 401]);

    // ==== CUSTOMER WITHOUT PROFILE ====
    const custAttempt = await req(
      "GET",
      "/api/profile/me/analytics",
      undefined,
      custToken,
    );
    checks.push([
      "customer without profile → 404",
      custAttempt.status === 404,
    ]);

    // Cleanup
    if (profileId) {
      await prisma.review.deleteMany({ where: { profileId } });
      await prisma.profileView.deleteMany({ where: { profileId } });
      await prisma.profile.deleteMany({ where: { id: profileId } });
    }
    if (customerId) await prisma.user.deleteMany({ where: { id: customerId } });
    if (ownerId) await prisma.user.deleteMany({ where: { id: ownerId } });
  } finally {
    const emails = [ownerEmail, customerEmail];
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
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