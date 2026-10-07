import app from "../src/app";
import { prisma } from "../src/config/prisma";
import { hashPassword } from "../src/utils/password";

const TEST_PORT = 4321;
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
  const adminEmail = `admin_test_${stamp}@test.local`;
  const customerEmail = `customer_test_${stamp}@test.local`;
  let adminId: string | undefined;
  let customerId: string | undefined;

  try {
    // Create admin directly via prisma (register disallows ADMIN)
    const adminPw = await hashPassword("AdminPass123");
    const admin = await prisma.user.create({
      data: {
        email: adminEmail,
        password: adminPw,
        name: "Test Admin",
        role: "ADMIN",
      },
      select: { id: true },
    });
    adminId = admin.id;

    // Login as admin
    const adminLogin = await req("POST", "/api/auth/login", {
      email: adminEmail, password: "AdminPass123",
    });
    const adminToken = adminLogin.json?.data?.token as string;
    checks.push(["admin login → 200", adminLogin.status === 200]);

    // Create customer + payment submission
    const custReg = await req("POST", "/api/auth/register", {
      email: customerEmail, password: "TestPass123", role: "CUSTOMER",
    });
    const custToken = custReg.json?.data?.token as string;
    customerId = custReg.json?.data?.user?.id as string;

    const plans = await req("GET", "/api/subscription/plans");
    const basic = (plans.json?.data?.items ?? []).find(
      (p: { name: string }) => p.name === "Basic",
    );

    const submitRes = await req("POST", "/api/payment/submit", {
      planId: basic.id,
      paymentReference: "ADMIN_TEST_REF",
    }, custToken);
    checks.push(["customer payment submitted", submitRes.status === 201]);
    const paymentId = submitRes.json?.data?.submission?.id as string;

    // ============ ADMIN ENDPOINTS ============

    // 1. Stats
    const stats = await req("GET", "/api/admin/stats", undefined, adminToken);
    checks.push(["GET /admin/stats → 200", stats.status === 200]);
    checks.push([
      "stats.pendingPayments >= 1",
      (stats.json?.data?.pendingPayments ?? 0) >= 1,
    ]);
    checks.push([
      "stats.totalUsers >= 2",
      (stats.json?.data?.totalUsers ?? 0) >= 2,
    ]);

    // 2. List payments (pending)
    const pendingList = await req(
      "GET", "/api/admin/payments?status=pending",
      undefined, adminToken,
    );
    checks.push(["GET /admin/payments → 200", pendingList.status === 200]);
    checks.push([
      "pending list contains our payment",
      (pendingList.json?.data?.items ?? []).some(
        (p: { id: string }) => p.id === paymentId,
      ),
    ]);

    // 3. Non-admin cannot access
    const custAccess = await req("GET", "/api/admin/payments", undefined, custToken);
    checks.push(["non-admin → 403", custAccess.status === 403]);

    // 4. Unauthenticated → 401
    const unauth = await req("GET", "/api/admin/payments");
    checks.push(["unauthenticated → 401", unauth.status === 401]);

    // 5. Verify the payment
    const verify = await req(
      "POST", `/api/admin/payments/${paymentId}/verify`,
      undefined, adminToken,
    );
    checks.push(["verify payment → 200", verify.status === 200]);
    checks.push([
      "payment status is verified",
      verify.json?.data?.payment?.status === "verified",
    ]);
    checks.push([
      "subscription status is active",
      verify.json?.data?.subscription?.status === "active",
    ]);

    // 6. Credits granted to customer
    const balance = await req("GET", "/api/credit/balance", undefined, custToken);
    checks.push([
      "customer balance is 25 (Basic credits)",
      balance.json?.data?.balance === 25,
    ]);

    // 7. Subscription shows active
    const mySubs = await req("GET", "/api/subscription/me", undefined, custToken);
    const basicSub = (mySubs.json?.data?.items ?? []).find(
      (s: { plan: { name: string } }) => s.plan.name === "Basic",
    );
    checks.push(["Basic subscription is active", basicSub?.status === "active"]);

    // 8. Cannot verify again → 409
    const verifyAgain = await req(
      "POST", `/api/admin/payments/${paymentId}/verify`,
      undefined, adminToken,
    );
    checks.push(["verify again → 409", verifyAgain.status === 409]);
    checks.push([
      "already verified code INVALID_STATE",
      verifyAgain.json?.error?.code === "INVALID_STATE",
    ]);

    // 9. Reject flow — create new payment for Pro plan
    const pro = (plans.json?.data?.items ?? []).find(
      (p: { name: string }) => p.name === "Pro",
    );
    const submit2 = await req("POST", "/api/payment/submit", {
      planId: pro.id,
      paymentReference: "REJECT_TEST_REF",
    }, custToken);
    const payment2Id = submit2.json?.data?.submission?.id as string;
    checks.push(["second payment submitted", submit2.status === 201]);

    const reject = await req(
      "POST", `/api/admin/payments/${payment2Id}/reject`,
      { reason: "Invalid reference" }, adminToken,
    );
    checks.push(["reject payment → 200", reject.status === 200]);
    checks.push([
      "payment2 status is rejected",
      reject.json?.data?.status === "rejected",
    ]);

    // 10. Reject non-pending → 409
    const rejectAgain = await req(
      "POST", `/api/admin/payments/${payment2Id}/reject`,
      undefined, adminToken,
    );
    checks.push(["reject again → 409", rejectAgain.status === 409]);

    // 11. Unknown payment id → 404
    const verify404 = await req(
      "POST", "/api/admin/payments/nonexistent/verify",
      undefined, adminToken,
    );
    checks.push(["verify unknown → 404", verify404.status === 404]);
  } finally {
    if (customerId) {
      await prisma.paymentSubmission.deleteMany({ where: { userId: customerId } });
      await prisma.creditLedger.deleteMany({ where: { userId: customerId } });
      await prisma.userSubscription.deleteMany({ where: { userId: customerId } });
      await prisma.user.deleteMany({ where: { id: customerId } });
    }
    if (adminId) {
      await prisma.user.deleteMany({ where: { id: adminId } });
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