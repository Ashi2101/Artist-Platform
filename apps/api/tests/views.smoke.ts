import app from "../src/app";
import { prisma } from "../src/config/prisma";

const TEST_PORT = 4328;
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
  const ownerEmail = `vw_owner_${stamp}@test.local`;
  const c1Email = `vw_c1_${stamp}@test.local`;

  let ownerId: string | undefined;
  let c1Id: string | undefined;
  let profileId: string | undefined;
  let profileSlug: string | undefined;

  try {
    const ownerReg = await req("POST", "/api/auth/register", {
      email: ownerEmail,
      password: "TestPass123",
      role: "PROFILE_OWNER",
    });
    const ownerToken = ownerReg.json?.data?.token as string;
    ownerId = ownerReg.json?.data?.user?.id as string;

    const c1Reg = await req("POST", "/api/auth/register", {
      email: c1Email,
      password: "TestPass123",
      role: "CUSTOMER",
    });
    const c1Token = c1Reg.json?.data?.token as string;
    c1Id = c1Reg.json?.data?.user?.id as string;

    const p = await req(
      "POST",
      "/api/profile",
      { displayName: "Views Test Owner" },
      ownerToken,
    );
    profileId = p.json?.data?.id as string;
    profileSlug = p.json?.data?.slug as string;

    // ===== INITIAL: NO VIEWS =====
    const initialDetails = await req(
      "GET",
      `/api/profile/slug/${profileSlug}/details`,
    );
    checks.push([
      "initial viewCount is 0",
      initialDetails.json?.data?.viewCount === 0,
    ]);

    // ===== ANONYMOUS VIEW =====
    const anon1 = await req(
      "POST",
      `/api/profile/${profileId}/view`,
      { sessionId: "anon-session-1" },
    );
    checks.push(["anon view → 200", anon1.status === 200]);
    checks.push(["anon view count is 1", anon1.json?.data?.viewCount === 1]);
    checks.push(["anon counted=true", anon1.json?.data?.counted === true]);

    // ===== ANON DEDUP =====
    const anon1Dup = await req(
      "POST",
      `/api/profile/${profileId}/view`,
      { sessionId: "anon-session-1" },
    );
    checks.push(["anon dedup → counted=false", anon1Dup.json?.data?.counted === false]);
    checks.push(["anon dedup count still 1", anon1Dup.json?.data?.viewCount === 1]);

    // ===== ANON NEW SESSION =====
    const anon2 = await req(
      "POST",
      `/api/profile/${profileId}/view`,
      { sessionId: "anon-session-2" },
    );
    checks.push(["new anon session counted", anon2.json?.data?.counted === true]);
    checks.push(["view count now 2", anon2.json?.data?.viewCount === 2]);

    // ===== LOGGED-IN VIEW =====
    const c1View = await req(
      "POST",
      `/api/profile/${profileId}/view`,
      { sessionId: "ignored-when-logged-in" },
      c1Token,
    );
    checks.push(["c1 view counted", c1View.json?.data?.counted === true]);
    checks.push(["view count now 3", c1View.json?.data?.viewCount === 3]);

    // ===== LOGGED-IN DEDUP =====
    const c1ViewDup = await req(
      "POST",
      `/api/profile/${profileId}/view`,
      {},
      c1Token,
    );
    checks.push(["c1 dedup → not counted", c1ViewDup.json?.data?.counted === false]);
    checks.push(["count still 3", c1ViewDup.json?.data?.viewCount === 3]);

    // ===== OWNER VIEW (should not count) =====
    const ownerView = await req(
      "POST",
      `/api/profile/${profileId}/view`,
      {},
      ownerToken,
    );
    checks.push(["owner view → 200", ownerView.status === 200]);
    checks.push(["owner view not counted", ownerView.json?.data?.counted === false]);
    checks.push(["owner view doesn't change count", ownerView.json?.data?.viewCount === 3]);

    // ===== NO VIEWER INFO =====
    const noInfo = await req("POST", `/api/profile/${profileId}/view`, {});
    checks.push(["no viewer info → 400", noInfo.status === 400]);

    // ===== INVALID PROFILE =====
    const invalid = await req(
      "POST",
      "/api/profile/nonexistent/view",
      { sessionId: "s" },
    );
    checks.push(["invalid profile → 404", invalid.status === 404]);

    // ===== DETAILS INCLUDE COUNT =====
    const details = await req(
      "GET",
      `/api/profile/slug/${profileSlug}/details`,
    );
    checks.push(["details viewCount = 3", details.json?.data?.viewCount === 3]);

    // ===== DIRECTORY INCLUDES VIEW COUNT =====
    const dir = await req("GET", "/api/profile?take=100");
    const dirItem = (dir.json?.data?.items ?? []).find(
      (x: { id: string }) => x.id === profileId,
    );
    checks.push(["directory item has viewCount = 3", dirItem?.viewCount === 3]);

    // ===== MY VIEW STATS =====
    const stats = await req(
      "GET",
      "/api/profile/me/views",
      undefined,
      ownerToken,
    );
    checks.push(["GET /me/views → 200", stats.status === 200]);
    checks.push(["stats total = 3", stats.json?.data?.total === 3]);
    checks.push(["stats last7Days = 3", stats.json?.data?.last7Days === 3]);
    checks.push(["stats last30Days = 3", stats.json?.data?.last30Days === 3]);
    checks.push([
      "stats has daily array of 30",
      Array.isArray(stats.json?.data?.daily) &&
        stats.json.data.daily.length === 30,
    ]);

    // ===== UNAUTHENTICATED STATS =====
    const unauthStats = await req("GET", "/api/profile/me/views");
    checks.push(["unauth stats → 401", unauthStats.status === 401]);

    // Cleanup
    await prisma.profileView.deleteMany({ where: { profileId } });
    if (profileId) await prisma.profile.deleteMany({ where: { id: profileId } });
    if (c1Id) await prisma.user.deleteMany({ where: { id: c1Id } });
    if (ownerId) await prisma.user.deleteMany({ where: { id: ownerId } });
  } finally {
    const emails = [ownerEmail, c1Email];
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