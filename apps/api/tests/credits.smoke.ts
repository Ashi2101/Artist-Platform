import app from "../src/app";
import { prisma } from "../src/config/prisma";

const TEST_PORT = 4319;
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
  const ownerEmail = `cr_owner_${stamp}@test.local`;
  const customerEmail = `cr_cust_${stamp}@test.local`;
  const poorEmail = `cr_poor_${stamp}@test.local`;

  try {
    // Owner setup
    const ownerReg = await req("POST", "/api/auth/register", {
      email: ownerEmail, password: "TestPass123", role: "PROFILE_OWNER",
    });
    const ownerToken = ownerReg.json?.data?.token as string;
    const ownerUserId = ownerReg.json?.data?.user?.id as string;

    const p = await req("POST", "/api/profile",
      { displayName: "Credit Owner", bio: "has contact" }, ownerToken);
    const profileId = p.json?.data?.id as string;

    await req("PUT", `/api/profile/${profileId}/contact`, {
      phone: "+91 99999 11111",
      whatsapp: "+91 99999 11111",
      email: "owner@credit.test",
    }, ownerToken);

    // Customer setup
    const custReg = await req("POST", "/api/auth/register", {
      email: customerEmail, password: "TestPass123", role: "CUSTOMER",
    });
    const custToken = custReg.json?.data?.token as string;

    // Poor customer (no credits)
    const poorReg = await req("POST", "/api/auth/register", {
      email: poorEmail, password: "TestPass123", role: "CUSTOMER",
    });
    const poorToken = poorReg.json?.data?.token as string;

    // ==== INITIAL BALANCE ====
    const bal0 = await req("GET", "/api/credit/balance", undefined, custToken);
    checks.push(["initial balance → 200", bal0.status === 200]);
    checks.push(["initial balance is 0", bal0.json?.data?.balance === 0]);
    checks.push(["unlock cost is 1", bal0.json?.data?.unlockCost === 1]);

    // ==== SUBSCRIBE FREE → grant credits ====
    const plans = await req("GET", "/api/subscription/plans");
    const freePlan = (plans.json?.data?.items ?? []).find(
      (p: { name: string }) => p.name === "Free",
    );
    await req("POST", "/api/subscription/subscribe", { planId: freePlan.id }, custToken);

    const bal1 = await req("GET", "/api/credit/balance", undefined, custToken);
    checks.push([
      "after Free subscribe: balance = 3",
      bal1.json?.data?.balance === 3,
    ]);

    // ==== LEDGER ====
    const ledger = await req("GET", "/api/credit/ledger", undefined, custToken);
    checks.push(["ledger → 200", ledger.status === 200]);
    checks.push([
      "ledger has 1 CREDIT entry",
      (ledger.json?.data?.items ?? []).filter(
        (e: { type: string }) => e.type === "CREDIT",
      ).length === 1,
    ]);
    checks.push([
      "CREDIT entry amount is 3",
      (ledger.json?.data?.items ?? [])[0]?.amount === 3,
    ]);

    // ==== POOR CUSTOMER (no credits) ====
    const poorUnlock = await req("POST",
      `/api/credit/unlock/${profileId}`, undefined, poorToken);
    checks.push(["poor customer unlock → 402", poorUnlock.status === 402]);
    checks.push([
      "poor unlock code INSUFFICIENT_CREDITS",
      poorUnlock.json?.error?.code === "INSUFFICIENT_CREDITS",
    ]);

    // ==== OWN PROFILE UNLOCK (owner tries own) ====
    const ownUnlock = await req("POST",
      `/api/credit/unlock/${profileId}`, undefined, ownerToken);
    checks.push(["owner unlocking own → 403", ownUnlock.status === 403]);

    // ==== CUSTOMER UNLOCK ====
    const unlock = await req("POST",
      `/api/credit/unlock/${profileId}`, undefined, custToken);
    checks.push(["customer unlock → 201", unlock.status === 201]);
    checks.push([
      "unlock returns contact.phone",
      unlock.json?.data?.contact?.phone === "+91 99999 11111",
    ]);
    checks.push([
      "unlock returns remaining balance 2",
      unlock.json?.data?.remainingBalance === 2,
    ]);

    // ==== DUPLICATE UNLOCK ====
    const dupUnlock = await req("POST",
      `/api/credit/unlock/${profileId}`, undefined, custToken);
    checks.push(["duplicate unlock → 409", dupUnlock.status === 409]);
    checks.push([
      "duplicate unlock code ALREADY_UNLOCKED",
      dupUnlock.json?.error?.code === "ALREADY_UNLOCKED",
    ]);

    // ==== BALANCE NOW 2 ====
    const bal2 = await req("GET", "/api/credit/balance", undefined, custToken);
    checks.push(["balance after unlock = 2", bal2.json?.data?.balance === 2]);

    // ==== LEDGER NOW HAS 2 ENTRIES ====
    const ledger2 = await req("GET", "/api/credit/ledger", undefined, custToken);
    checks.push([
      "ledger has 2 entries (1 CREDIT + 1 DEBIT)",
      (ledger2.json?.data?.items ?? []).length === 2,
    ]);
    checks.push([
      "DEBIT amount is 1",
      (ledger2.json?.data?.items ?? []).find(
        (e: { type: string }) => e.type === "DEBIT",
      )?.amount === 1,
    ]);

    // ==== UNLOCKED LIST ====
    const unlocked = await req("GET", "/api/credit/unlocked", undefined, custToken);
    checks.push(["unlocked list → 200", unlocked.status === 200]);
    checks.push([
      "unlocked list has 1 profile",
      (unlocked.json?.data?.items ?? []).length === 1,
    ]);
    checks.push([
      "unlocked item has contact",
      unlocked.json?.data?.items?.[0]?.contact?.phone === "+91 99999 11111",
    ]);

    // ==== UNAUTHENTICATED ====
    const unauth = await req("GET", "/api/credit/balance");
    checks.push(["unauthenticated balance → 401", unauth.status === 401]);

    // Cleanup
    await prisma.creditLedger.deleteMany({
      where: { userId: { in: [custReg.json?.data?.user?.id, poorReg.json?.data?.user?.id] } },
    });
    await prisma.profileAccess.deleteMany({
      where: { viewerId: custReg.json?.data?.user?.id },
    });
    await prisma.userSubscription.deleteMany({
      where: { userId: { in: [custReg.json?.data?.user?.id, poorReg.json?.data?.user?.id] } },
    });
    await prisma.protectedContact.deleteMany({ where: { profileId } });
    await prisma.profile.deleteMany({ where: { id: profileId } });
    await prisma.user.deleteMany({
      where: { id: { in: [ownerUserId, custReg.json?.data?.user?.id, poorReg.json?.data?.user?.id] } },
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