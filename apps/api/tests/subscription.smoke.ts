import app from "../src/app";
import { prisma } from "../src/config/prisma";

const TEST_PORT = 4318;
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
  const email = `sub_${stamp}@test.local`;
  let userId: string | undefined;

  try {
    // Register customer
    const reg = await req("POST", "/api/auth/register", {
      email, password: "TestPass123", role: "CUSTOMER",
    });
    const token = reg.json?.data?.token as string;
    userId = reg.json?.data?.user?.id as string;

    // 1. List plans
    const plans = await req("GET", "/api/subscription/plans");
    checks.push(["GET /plans → 200", plans.status === 200]);
    checks.push([
      "plans has 3 items (Free, Basic, Pro)",
      (plans.json?.data?.items ?? []).length === 3,
    ]);
    const items = plans.json?.data?.items ?? [];
    const free = items.find((p: { name: string }) => p.name === "Free");
    const basic = items.find((p: { name: string }) => p.name === "Basic");
    checks.push(["Free plan exists", !!free]);
    checks.push(["Basic plan exists", !!basic]);
    checks.push(["Free plan has 3 credits", free?.credits === 3]);
    checks.push(["Basic plan has 25 credits", basic?.credits === 25]);

    // 2. No subscription initially
    const initial = await req("GET", "/api/subscription/me", undefined, token);
    checks.push(["GET /me initial → 200", initial.status === 200]);
    checks.push([
      "initially no subscriptions",
      (initial.json?.data?.items ?? []).length === 0,
    ]);

    // 3. Subscribe to Free (auto-active)
    const freeSub = await req("POST", "/api/subscription/subscribe",
      { planId: free.id }, token);
    checks.push(["subscribe Free → 201", freeSub.status === 201]);
    checks.push(["Free sub is active", freeSub.json?.data?.status === "active"]);
    checks.push(["Free sub has verifiedAt", !!freeSub.json?.data?.verifiedAt]);

    // 4. Subscribe to same Free again → 409
    const dupFree = await req("POST", "/api/subscription/subscribe",
      { planId: free.id }, token);
    checks.push(["duplicate Free → 409", dupFree.status === 409]);
    checks.push([
      "duplicate Free code ALREADY_ACTIVE",
      dupFree.json?.error?.code === "ALREADY_ACTIVE",
    ]);

    // 5. Subscribe to Basic → pending (paid plan)
    const basicSub = await req("POST", "/api/subscription/subscribe",
      { planId: basic.id }, token);
    checks.push(["subscribe Basic → 201", basicSub.status === 201]);
    checks.push(["Basic sub is pending", basicSub.json?.data?.status === "pending"]);

    // 6. List subscriptions now shows 2
    const after = await req("GET", "/api/subscription/me", undefined, token);
    checks.push([
      "after subscribing: 2 subscriptions",
      (after.json?.data?.items ?? []).length === 2,
    ]);

    // 7. Invalid plan → 404
    const badPlan = await req("POST", "/api/subscription/subscribe",
      { planId: "nonexistent" }, token);
    checks.push(["invalid plan → 404", badPlan.status === 404]);

    // 8. Missing planId → 400
    const noPlan = await req("POST", "/api/subscription/subscribe", {}, token);
    checks.push(["missing planId → 400", noPlan.status === 400]);

    // 9. Unauthenticated subscribe → 401
    const unauth = await req("POST", "/api/subscription/subscribe",
      { planId: free.id });
    checks.push(["unauthenticated subscribe → 401", unauth.status === 401]);

    // 10. Cancel Free subscription (active)
    const cancel = await req("POST",
      `/api/subscription/${freeSub.json?.data?.id}/cancel`,
      undefined, token);
    checks.push(["cancel active sub → 200", cancel.status === 200]);
    checks.push(["cancelled status", cancel.json?.data?.status === "cancelled"]);

    // 11. Cancel Basic subscription (pending) → 400
    const cancelPending = await req("POST",
      `/api/subscription/${basicSub.json?.data?.id}/cancel`,
      undefined, token);
    checks.push(["cancel pending → 400", cancelPending.status === 400]);
  } finally {
    // Cleanup in correct order (children first, parents last)
    if (userId) {
      await prisma.creditLedger.deleteMany({ where: { userId } });
      await prisma.userSubscription.deleteMany({ where: { userId } });
      await prisma.user.deleteMany({ where: { id: userId } });
    }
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