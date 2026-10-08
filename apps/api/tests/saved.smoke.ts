import app from "../src/app";
import { prisma } from "../src/config/prisma";

const TEST_PORT = 4329;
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
  const ownerEmail = `sv_owner_${stamp}@test.local`;
  const c1Email = `sv_c1_${stamp}@test.local`;
  const c2Email = `sv_c2_${stamp}@test.local`;

  let ownerId: string | undefined;
  let c1Id: string | undefined;
  let c2Id: string | undefined;
  let profileId: string | undefined;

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

    const c2Reg = await req("POST", "/api/auth/register", {
      email: c2Email,
      password: "TestPass123",
      role: "CUSTOMER",
    });
    const c2Token = c2Reg.json?.data?.token as string;
    c2Id = c2Reg.json?.data?.user?.id as string;

    const p = await req(
      "POST",
      "/api/profile",
      { displayName: "Saved Test Owner" },
      ownerToken,
    );
    profileId = p.json?.data?.id as string;

    // ===== INITIAL: NOT SAVED =====
    const initialCheck = await req(
      "GET",
      `/api/profile/${profileId}/save`,
      undefined,
      c1Token,
    );
    checks.push(["initial check → 200", initialCheck.status === 200]);
    checks.push(["initial not saved", initialCheck.json?.data?.saved === false]);

    // ===== EMPTY LIST =====
    const emptyList = await req("GET", "/api/saved/me", undefined, c1Token);
    checks.push(["empty list → 200", emptyList.status === 200]);
    checks.push([
      "empty list has 0 items",
      (emptyList.json?.data?.items ?? []).length === 0,
    ]);

    // ===== SAVE =====
    const save = await req(
      "POST",
      `/api/profile/${profileId}/save`,
      undefined,
      c1Token,
    );
    checks.push(["save → 201", save.status === 201]);
    checks.push(["save returns savedAt", typeof save.json?.data?.savedAt === "string"]);

    // ===== SAVE AGAIN: 409 =====
    const dupSave = await req(
      "POST",
      `/api/profile/${profileId}/save`,
      undefined,
      c1Token,
    );
    checks.push(["duplicate save → 409", dupSave.status === 409]);

    // ===== CHECK: SAVED =====
    const checkSaved = await req(
      "GET",
      `/api/profile/${profileId}/save`,
      undefined,
      c1Token,
    );
    checks.push(["check saved true", checkSaved.json?.data?.saved === true]);

    // ===== LIST HAS 1 =====
    const list1 = await req("GET", "/api/saved/me", undefined, c1Token);
    checks.push(["list has 1", (list1.json?.data?.items ?? []).length === 1]);
    checks.push([
      "list item has profile data",
      list1.json?.data?.items?.[0]?.profile?.id === profileId,
    ]);

    // ===== OWNER CANNOT SAVE SELF =====
    const selfSave = await req(
      "POST",
      `/api/profile/${profileId}/save`,
      undefined,
      ownerToken,
    );
    checks.push(["owner self-save → 403", selfSave.status === 403]);

    // ===== INVALID PROFILE =====
    const invalid = await req(
      "POST",
      "/api/profile/nonexistent/save",
      undefined,
      c1Token,
    );
    checks.push(["invalid profile → 404", invalid.status === 404]);

    // ===== UNAUTHENTICATED =====
    const unauth = await req("POST", `/api/profile/${profileId}/save`);
    checks.push(["unauthenticated → 401", unauth.status === 401]);

    // ===== BATCH CHECK =====
    const batch = await req(
      "POST",
      "/api/saved/me/batch-check",
      { profileIds: [profileId, "nonexistent-id"] },
      c1Token,
    );
    checks.push(["batch → 200", batch.status === 200]);
    checks.push([
      "batch returns 1 saved",
      (batch.json?.data?.items ?? []).length === 1,
    ]);
    checks.push([
      "batch item is our profile",
      batch.json?.data?.items?.[0]?.profileId === profileId,
    ]);

    const batchEmpty = await req(
      "POST",
      "/api/saved/me/batch-check",
      { profileIds: [] },
      c1Token,
    );
    checks.push([
      "batch empty array → empty items",
      (batchEmpty.json?.data?.items ?? []).length === 0,
    ]);

    const batchInvalid = await req(
      "POST",
      "/api/saved/me/batch-check",
      { profileIds: "not-an-array" },
      c1Token,
    );
    checks.push(["batch non-array → 400", batchInvalid.status === 400]);

    // ===== C2 CANNOT SEE C1 SAVES =====
    const c2List = await req("GET", "/api/saved/me", undefined, c2Token);
    checks.push(["c2 list empty", (c2List.json?.data?.items ?? []).length === 0]);

    const c2Check = await req(
      "GET",
      `/api/profile/${profileId}/save`,
      undefined,
      c2Token,
    );
    checks.push(["c2 sees not saved", c2Check.json?.data?.saved === false]);

    // ===== UNSAVE =====
    const unsave = await req(
      "DELETE",
      `/api/profile/${profileId}/save`,
      undefined,
      c1Token,
    );
    checks.push(["unsave → 200", unsave.status === 200]);

    const afterUnsave = await req(
      "GET",
      `/api/profile/${profileId}/save`,
      undefined,
      c1Token,
    );
    checks.push(["after unsave saved false", afterUnsave.json?.data?.saved === false]);

    const unsaveAgain = await req(
      "DELETE",
      `/api/profile/${profileId}/save`,
      undefined,
      c1Token,
    );
    checks.push(["unsave again → 404", unsaveAgain.status === 404]);

    const listAfterUnsave = await req("GET", "/api/saved/me", undefined, c1Token);
    checks.push([
      "list empty after unsave",
      (listAfterUnsave.json?.data?.items ?? []).length === 0,
    ]);

    // Cleanup
    await prisma.savedProfile.deleteMany({ where: { profileId } });
    if (profileId) await prisma.profile.deleteMany({ where: { id: profileId } });
    if (c1Id) await prisma.user.deleteMany({ where: { id: c1Id } });
    if (c2Id) await prisma.user.deleteMany({ where: { id: c2Id } });
    if (ownerId) await prisma.user.deleteMany({ where: { id: ownerId } });
  } finally {
    const emails = [ownerEmail, c1Email, c2Email];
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