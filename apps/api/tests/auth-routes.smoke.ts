import app from "../src/app";
import { prisma } from "../src/config/prisma";

const TEST_PORT = 4310;
const BASE = `http://127.0.0.1:${TEST_PORT}`;

async function post(path: string, body: unknown, token?: string) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

async function get(path: string, token?: string) {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, { headers });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

async function main() {
  const server = app.listen(TEST_PORT);
  await new Promise<void>((resolve) => server.once("listening", resolve));

  const checks: Array<[string, boolean]> = [];
  const stamp = Date.now();
  const email = `routes_${stamp}@test.local`;
  const password = "TestPass123";

  try {
    // Health
    const health = await get("/api/health");
    checks.push(["GET /api/health → 200", health.status === 200]);
    checks.push(["health returns success", health.json?.success === true]);

    // Register
    const reg = await post("/api/auth/register", {
      email,
      password,
      name: "Route User",
    });
    checks.push(["POST /register → 201", reg.status === 201]);
    checks.push([
      "register returns token",
      typeof reg.json?.data?.token === "string" &&
        reg.json.data.token.split(".").length === 3,
    ]);
    checks.push([
      "register user has NO password",
      reg.json?.data?.user && !("password" in reg.json.data.user),
    ]);
    const token = reg.json?.data?.token as string;

    // Duplicate
    const dup = await post("/api/auth/register", { email, password });
    checks.push(["duplicate register → 409", dup.status === 409]);
    checks.push([
      "duplicate error code EMAIL_TAKEN",
      dup.json?.error?.code === "EMAIL_TAKEN",
    ]);

    // Invalid email
    const badEmail = await post("/api/auth/register", {
      email: "not-an-email",
      password,
    });
    checks.push(["invalid email → 400", badEmail.status === 400]);

    // Short password
    const shortPw = await post("/api/auth/register", {
      email: `x_${stamp}@test.local`,
      password: "short",
    });
    checks.push(["short password → 400", shortPw.status === 400]);

    // Login
    const login = await post("/api/auth/login", { email, password });
    checks.push(["POST /login → 200", login.status === 200]);
    checks.push([
      "login returns token",
      typeof login.json?.data?.token === "string",
    ]);

    // Wrong password
    const badLogin = await post("/api/auth/login", {
      email,
      password: "WrongPassword123",
    });
    checks.push(["wrong password → 401", badLogin.status === 401]);
    checks.push([
      "wrong password error code",
      badLogin.json?.error?.code === "INVALID_CREDENTIALS",
    ]);

    // /me without token
    const noToken = await get("/api/auth/me");
    checks.push(["GET /me without token → 401", noToken.status === 401]);

    // /me with bad token
    const badToken = await get("/api/auth/me", "abc.def.ghi");
    checks.push(["GET /me with bad token → 401", badToken.status === 401]);

    // /me with valid token
    const me = await get("/api/auth/me", token);
    checks.push(["GET /me with token → 200", me.status === 200]);
    checks.push([
      "GET /me returns userId",
      typeof me.json?.data?.user?.userId === "string",
    ]);
    checks.push([
      "GET /me role matches",
      me.json?.data?.user?.role === "CUSTOMER",
    ]);

    // Unknown route
    const nope = await get("/api/does-not-exist");
    checks.push(["unknown route → 404", nope.status === 404]);
  } finally {
    await prisma.user.deleteMany({
      where: { email: { startsWith: "routes_" } },
    });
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