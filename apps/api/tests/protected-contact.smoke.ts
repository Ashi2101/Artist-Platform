import app from "../src/app";
import { prisma } from "../src/config/prisma";

const TEST_PORT = 4317;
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
  const ownerEmail = `pc_owner_${stamp}@test.local`;
  const otherEmail = `pc_other_${stamp}@test.local`;

  try {
    const ownerReg = await req("POST", "/api/auth/register", {
      email: ownerEmail, password: "TestPass123", role: "PROFILE_OWNER",
    });
    const ownerToken = ownerReg.json?.data?.token as string;

    const otherReg = await req("POST", "/api/auth/register", {
      email: otherEmail, password: "TestPass123", role: "PROFILE_OWNER",
    });
    const otherToken = otherReg.json?.data?.token as string;

    const p = await req("POST", "/api/profile",
      { displayName: "PC Test Owner" }, ownerToken);
    const profileId = p.json?.data?.id as string;

    // 1. Initially no contact
    const initial = await req("GET", `/api/profile/${profileId}/contact`,
      undefined, ownerToken);
    checks.push(["GET contact initial → 200", initial.status === 200]);
    checks.push(["initial contact is null", initial.json?.data === null]);

    // 2. PUT contact with all fields
    const put = await req("PUT", `/api/profile/${profileId}/contact`,
      { phone: "+91 98765 43210", whatsapp: "+91 98765 43210", email: "owner@test.local" },
      ownerToken);
    checks.push(["PUT contact → 200", put.status === 200]);
    checks.push(["phone saved", put.json?.data?.phone === "+91 98765 43210"]);
    checks.push(["email saved", put.json?.data?.email === "owner@test.local"]);

    // 3. GET again returns contact
    const get2 = await req("GET", `/api/profile/${profileId}/contact`,
      undefined, ownerToken);
    checks.push(["GET contact after put returns data", get2.json?.data?.phone === "+91 98765 43210"]);

    // 4. PUT updates existing (upsert) — change phone only
    const put2 = await req("PUT", `/api/profile/${profileId}/contact`,
      { phone: "+91 11111 22222", whatsapp: "+91 98765 43210", email: "owner@test.local" },
      ownerToken);
    checks.push(["PUT update → 200", put2.status === 200]);
    checks.push(["phone updated", put2.json?.data?.phone === "+91 11111 22222"]);
    checks.push([
      "same row id (upsert, not duplicate)",
      put2.json?.data?.id === put.json?.data?.id,
    ]);

    // 5. PUT with no fields → 400
    const empty = await req("PUT", `/api/profile/${profileId}/contact`,
      {}, ownerToken);
    checks.push(["PUT empty → 400", empty.status === 400]);

    // 6. Other owner cannot access
    const otherP = await req("POST", "/api/profile",
      { displayName: "Other PC Owner" }, otherToken);
    const otherProfileId = otherP.json?.data?.id as string;

    const forbidden = await req("GET", `/api/profile/${profileId}/contact`,
      undefined, otherToken);
    checks.push(["other user accessing contact → 403", forbidden.status === 403]);

    // 7. Other user cannot PUT
    const forbiddenPut = await req("PUT", `/api/profile/${profileId}/contact`,
      { phone: "+91 99999 99999" }, otherToken);
    checks.push(["other user PUT → 403", forbiddenPut.status === 403]);

    // 8. Unauthenticated cannot GET
    const unauth = await req("GET", `/api/profile/${profileId}/contact`);
    checks.push(["unauthenticated GET → 401", unauth.status === 401]);

    // 9. DELETE
    const del = await req("DELETE", `/api/profile/${profileId}/contact`,
      undefined, ownerToken);
    checks.push(["DELETE contact → 200", del.status === 200]);

    // 10. DELETE again → 404
    const del2 = await req("DELETE", `/api/profile/${profileId}/contact`,
      undefined, ownerToken);
    checks.push(["DELETE already-deleted → 404", del2.status === 404]);

    // Cleanup
    await prisma.profile.deleteMany({
      where: { id: { in: [profileId, otherProfileId] } },
    });
    await prisma.user.deleteMany({
      where: { email: { in: [ownerEmail, otherEmail] } },
    });
  } finally {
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