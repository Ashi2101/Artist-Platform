import app from "../src/app";
import { prisma } from "../src/config/prisma";
import { hashPassword } from "../src/utils/password";

const TEST_PORT = 4325;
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
  const adminEmail = `sa_admin_${stamp}@test.local`;
  const targetEmail = `sa_target_${stamp}@test.local`;
  const createdEmail = `sa_created_${stamp}@test.local`;

  let adminId: string | undefined;
  let targetId: string | undefined;
  let createdId: string | undefined;

  try {
    // Setup admin
    const adminPw = await hashPassword("AdminPass123");
    const admin = await prisma.user.create({
      data: {
        email: adminEmail,
        password: adminPw,
        name: "Super Admin",
        role: "ADMIN",
      },
      select: { id: true },
    });
    adminId = admin.id;

    const adminLogin = await req("POST", "/api/auth/login", {
      email: adminEmail,
      password: "AdminPass123",
    });
    const adminToken = adminLogin.json?.data?.token as string;
    checks.push(["admin login", adminLogin.status === 200]);

    // Setup target user
    const targetPw = await hashPassword("TargetPass123");
    const target = await prisma.user.create({
      data: {
        email: targetEmail,
        password: targetPw,
        name: "Target User",
        role: "CUSTOMER",
      },
      select: { id: true },
    });
    targetId = target.id;

    // ==== CREATE USER ====

    const createRes = await req(
      "POST",
      "/api/admin/users",
      {
        email: createdEmail,
        password: "CreatedPass123",
        name: "Created User",
        role: "PROFILE_OWNER",
        status: "active",
      },
      adminToken,
    );
    checks.push(["create user → 201", createRes.status === 201]);
    checks.push([
      "created user has correct role",
      createRes.json?.data?.role === "PROFILE_OWNER",
    ]);
    createdId = createRes.json?.data?.id as string;

    const dupeCreate = await req(
      "POST",
      "/api/admin/users",
      { email: createdEmail, password: "AnotherPass123" },
      adminToken,
    );
    checks.push(["duplicate email → 409", dupeCreate.status === 409]);

    const shortPw = await req(
      "POST",
      "/api/admin/users",
      { email: `x_${stamp}@t.local`, password: "short" },
      adminToken,
    );
    checks.push(["short password → 400", shortPw.status === 400]);

    const invalidRole = await req(
      "POST",
      "/api/admin/users",
      { email: `r_${stamp}@t.local`, password: "ValidPass123", role: "GOD" },
      adminToken,
    );
    checks.push(["invalid role → 400", invalidRole.status === 400]);

    // ==== USER DETAIL ====

    const detail = await req(
      "GET",
      `/api/admin/users/${targetId}`,
      undefined,
      adminToken,
    );
    checks.push(["get user detail → 200", detail.status === 200]);
    checks.push([
      "user detail has email",
      detail.json?.data?.email === targetEmail,
    ]);
    checks.push([
      "user detail has creditBalance",
      typeof detail.json?.data?.creditBalance === "number",
    ]);

    const notFound = await req(
      "GET",
      "/api/admin/users/nonexistent",
      undefined,
      adminToken,
    );
    checks.push(["nonexistent user → 404", notFound.status === 404]);

    // ==== UPDATE USER (only name and role, NOT status) ====

    const updateRes = await req(
      "PATCH",
      `/api/admin/users/${targetId}`,
      { name: "Renamed Target", role: "PROFILE_OWNER" },
      adminToken,
    );
    checks.push(["update user → 200", updateRes.status === 200]);
    checks.push([
      "update changed name",
      updateRes.json?.data?.name === "Renamed Target",
    ]);
    checks.push([
      "update changed role",
      updateRes.json?.data?.role === "PROFILE_OWNER",
    ]);
    checks.push([
      "status still active",
      updateRes.json?.data?.status === "active",
    ]);

    const invalidUpdateRole = await req(
      "PATCH",
      `/api/admin/users/${targetId}`,
      { role: "SUPERMAN" },
      adminToken,
    );
    checks.push(["invalid role update → 400", invalidUpdateRole.status === 400]);

    // ==== SUSPEND TEST (isolated) ====

    const suspendRes = await req(
      "PATCH",
      `/api/admin/users/${targetId}`,
      { status: "suspended" },
      adminToken,
    );
    checks.push(["suspend user → 200", suspendRes.status === 200]);
    checks.push([
      "status is suspended",
      suspendRes.json?.data?.status === "suspended",
    ]);

    // Suspended user cannot login
    const suspendedLogin = await req("POST", "/api/auth/login", {
      email: targetEmail,
      password: "TargetPass123",
    });
    checks.push([
      "suspended user cannot login → 403",
      suspendedLogin.status === 403,
    ]);

    // Reactivate
    const reactivateRes = await req(
      "PATCH",
      `/api/admin/users/${targetId}`,
      { status: "active" },
      adminToken,
    );
    checks.push(["reactivate user → 200", reactivateRes.status === 200]);
    checks.push([
      "status is active again",
      reactivateRes.json?.data?.status === "active",
    ]);

    // Login works again
    const loginAfterReactivate = await req("POST", "/api/auth/login", {
      email: targetEmail,
      password: "TargetPass123",
    });
    checks.push([
      "login works after reactivate",
      loginAfterReactivate.status === 200,
    ]);

    // ==== CREDITS ====

    const grant = await req(
      "POST",
      `/api/admin/users/${targetId}/credits`,
      { amount: 50, reason: "Welcome bonus" },
      adminToken,
    );
    checks.push(["grant credits → 200", grant.status === 200]);
    checks.push([
      "grant direction is grant",
      grant.json?.data?.direction === "grant",
    ]);
    checks.push([
      "grant entry type CREDIT",
      grant.json?.data?.entry?.type === "CREDIT",
    ]);

    const balance1 = await req(
      "GET",
      `/api/admin/users/${targetId}`,
      undefined,
      adminToken,
    );
    checks.push([
      "balance after grant is 50",
      balance1.json?.data?.creditBalance === 50,
    ]);

    const deduct = await req(
      "POST",
      `/api/admin/users/${targetId}/credits`,
      { amount: -20, reason: "Correction" },
      adminToken,
    );
    checks.push(["deduct credits → 200", deduct.status === 200]);
    checks.push([
      "deduct direction",
      deduct.json?.data?.direction === "deduction",
    ]);
    checks.push([
      "deduct entry type DEBIT",
      deduct.json?.data?.entry?.type === "DEBIT",
    ]);

    const balance2 = await req(
      "GET",
      `/api/admin/users/${targetId}`,
      undefined,
      adminToken,
    );
    checks.push([
      "balance after deduct is 30",
      balance2.json?.data?.creditBalance === 30,
    ]);

    const zeroCredit = await req(
      "POST",
      `/api/admin/users/${targetId}/credits`,
      { amount: 0 },
      adminToken,
    );
    checks.push(["zero credit → 400", zeroCredit.status === 400]);

    const hugeCredit = await req(
      "POST",
      `/api/admin/users/${targetId}/credits`,
      { amount: 999999 },
      adminToken,
    );
    checks.push(["huge credit → 400", hugeCredit.status === 400]);

    // ==== PASSWORD RESET ====

    const reset = await req(
      "POST",
      `/api/admin/users/${targetId}/reset-password`,
      { newPassword: "NewTargetPass123" },
      adminToken,
    );
    checks.push(["reset password → 200", reset.status === 200]);

    const loginWithNew = await req("POST", "/api/auth/login", {
      email: targetEmail,
      password: "NewTargetPass123",
    });
    checks.push([
      "login with new password works",
      loginWithNew.status === 200,
    ]);

    const loginWithOld = await req("POST", "/api/auth/login", {
      email: targetEmail,
      password: "TargetPass123",
    });
    checks.push([
      "login with old password fails",
      loginWithOld.status === 401,
    ]);

    // ==== PROFILE MANAGEMENT ====

    const p = await prisma.profile.create({
      data: {
        displayName: "Original Profile",
        slug: `sa-profile-${stamp}`,
        userId: targetId,
        visibility: "public",
      },
      select: { id: true },
    });

    const updateProfile = await req(
      "PATCH",
      `/api/admin/profiles/${p.id}`,
      {
        displayName: "Admin Renamed",
        visibility: "private",
        status: "inactive",
      },
      adminToken,
    );
    checks.push(["admin update profile → 200", updateProfile.status === 200]);
    checks.push([
      "profile displayName changed",
      updateProfile.json?.data?.displayName === "Admin Renamed",
    ]);
    checks.push([
      "profile visibility changed",
      updateProfile.json?.data?.visibility === "private",
    ]);
    checks.push([
      "profile status changed",
      updateProfile.json?.data?.status === "inactive",
    ]);

    // ==== DELETE PROFILE ====

    const delProfile = await req(
      "DELETE",
      `/api/admin/profiles/${p.id}`,
      undefined,
      adminToken,
    );
    checks.push(["delete profile → 200", delProfile.status === 200]);

    const profileAfter = await prisma.profile.findUnique({
      where: { id: p.id },
      select: { id: true },
    });
    checks.push(["profile gone from DB", profileAfter === null]);

    // ==== DELETE USER ====

    const delUser = await req(
      "DELETE",
      `/api/admin/users/${targetId}`,
      undefined,
      adminToken,
    );
    checks.push(["delete user → 200", delUser.status === 200]);

    const userAfter = await prisma.user.findUnique({
      where: { id: targetId },
      select: { id: true },
    });
    checks.push(["user gone from DB", userAfter === null]);

    // Admin cannot delete self
    const selfDel = await req(
      "DELETE",
      `/api/admin/users/${adminId}`,
      undefined,
      adminToken,
    );
    checks.push(["admin cannot delete self → 403", selfDel.status === 403]);

    // Non-admin cannot access
    const custPw = await hashPassword("CustPass123");
    const cust = await prisma.user.create({
      data: {
        email: `sa_cust_${stamp}@t.local`,
        password: custPw,
        role: "CUSTOMER",
      },
      select: { id: true, email: true },
    });
    const custLogin = await req("POST", "/api/auth/login", {
      email: cust.email,
      password: "CustPass123",
    });
    const custToken = custLogin.json?.data?.token as string;

    const forbidden = await req(
      "POST",
      "/api/admin/users",
      { email: "x@y.z", password: "Pass12345" },
      custToken,
    );
    checks.push(["non-admin create → 403", forbidden.status === 403]);

    // Cleanup
    if (createdId) {
      await prisma.user.deleteMany({ where: { id: createdId } });
    }
    if (cust.id) {
      await prisma.user.deleteMany({ where: { id: cust.id } });
    }
    if (adminId) {
      await prisma.user.deleteMany({ where: { id: adminId } });
    }
  } finally {
    // Ensure cleanup
    const testEmails = [adminEmail, targetEmail, createdEmail];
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
  console.error(
    "SMOKE TEST CRASHED:",
    err instanceof Error ? err.message : err,
  );
  try {
    await prisma.$disconnect();
  } catch {
    /* ignore */
  }
  process.exit(1);
});