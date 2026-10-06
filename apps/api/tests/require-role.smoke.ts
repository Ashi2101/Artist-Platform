import express, { Request, Response } from "express";
import { authenticate, requireRole } from "../src/middleware/auth";
import { errorHandler } from "../src/middleware/errorHandler";
import { registerUser } from "../src/services/auth.service";
import { prisma } from "../src/config/prisma";

const TEST_PORT = 4311;
const BASE = `http://127.0.0.1:${TEST_PORT}`;

// Build a tiny test app with role-protected routes
function buildTestApp() {
  const app = express();
  app.use(express.json());

  app.get(
    "/protected/profile-owner",
    authenticate,
    requireRole("PROFILE_OWNER"),
    (_req: Request, res: Response) => {
      res.json({ success: true, data: { ok: true } });
    },
  );

  app.get(
    "/protected/admin",
    authenticate,
    requireRole("ADMIN"),
    (_req: Request, res: Response) => {
      res.json({ success: true, data: { ok: true } });
    },
  );

  app.get(
    "/protected/any-role",
    authenticate,
    requireRole("PROFILE_OWNER", "CUSTOMER", "ADMIN"),
    (_req: Request, res: Response) => {
      res.json({ success: true, data: { ok: true } });
    },
  );

  app.use(errorHandler);
  return app;
}

async function get(path: string, token?: string) {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, { headers });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

async function main() {
  const app = buildTestApp();
  const server = app.listen(TEST_PORT);
  await new Promise<void>((resolve) => server.once("listening", resolve));

  const checks: Array<[string, boolean]> = [];
  const stamp = Date.now();

  try {
    // Create two users with different roles
    const owner = await registerUser({
      email: `owner_${stamp}@test.local`,
      password: "TestPass123",
      role: "PROFILE_OWNER",
    });
    const customer = await registerUser({
      email: `customer_${stamp}@test.local`,
      password: "TestPass123",
      role: "CUSTOMER",
    });

    // No token → 401
    const noToken = await get("/protected/admin");
    checks.push(["no token → 401", noToken.status === 401]);

    // PROFILE_OWNER trying profile-owner route → 200
    const ownerOk = await get("/protected/profile-owner", owner.token);
    checks.push([
      "PROFILE_OWNER accesses PROFILE_OWNER route → 200",
      ownerOk.status === 200,
    ]);

    // PROFILE_OWNER trying admin route → 403
    const ownerAdmin = await get("/protected/admin", owner.token);
    checks.push([
      "PROFILE_OWNER accesses ADMIN route → 403",
      ownerAdmin.status === 403,
    ]);
    checks.push([
      "403 error code FORBIDDEN",
      ownerAdmin.json?.error?.code === "FORBIDDEN",
    ]);

    // CUSTOMER trying profile-owner route → 403
    const customerOwner = await get(
      "/protected/profile-owner",
      customer.token,
    );
    checks.push([
      "CUSTOMER accesses PROFILE_OWNER route → 403",
      customerOwner.status === 403,
    ]);

    // CUSTOMER accesses any-role route → 200
    const customerAny = await get("/protected/any-role", customer.token);
    checks.push([
      "CUSTOMER accesses multi-role route → 200",
      customerAny.status === 200,
    ]);

    // ADMIN check: create an ADMIN directly via prisma (register disallows ADMIN)
    const adminUser = await prisma.user.create({
      data: {
        email: `admin_${stamp}@test.local`,
        password: "$2b$12$abcdefghijklmnopqrstuv", // dummy hash, unused
        role: "ADMIN",
      },
    });
    const { signAuthToken } = await import("../src/utils/jwt");
    const adminToken = signAuthToken({
      userId: adminUser.id,
      role: "ADMIN",
    });

    const adminOk = await get("/protected/admin", adminToken);
    checks.push(["ADMIN accesses ADMIN route → 200", adminOk.status === 200]);

    // Cleanup
    await prisma.user.deleteMany({
      where: {
        email: {
          in: [
            `owner_${stamp}@test.local`,
            `customer_${stamp}@test.local`,
            `admin_${stamp}@test.local`,
          ],
        },
      },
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