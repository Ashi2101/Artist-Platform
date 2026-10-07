import app from "../src/app";
import { prisma } from "../src/config/prisma";

const TEST_PORT = 4312;
const BASE = `http://127.0.0.1:${TEST_PORT}`;

async function req(
  method: string,
  path: string,
  body?: unknown,
  token?: string,
) {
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
  const ownerEmail = `profile_owner_${stamp}@test.local`;
  const customerEmail = `profile_customer_${stamp}@test.local`;

  try {
    // 1. Register owner
    const ownerReg = await req("POST", "/api/auth/register", {
      email: ownerEmail,
      password: "TestPass123",
      name: "Owner",
      role: "PROFILE_OWNER",
    });
    const ownerToken = ownerReg.json?.data?.token as string;
    checks.push(["owner registered", ownerReg.status === 201]);
    checks.push(["owner role is PROFILE_OWNER", ownerReg.json?.data?.user?.role === "PROFILE_OWNER"]);

    // 2. Register customer
    const customerReg = await req("POST", "/api/auth/register", {
      email: customerEmail,
      password: "TestPass123",
      name: "Customer",
      role: "CUSTOMER",
    });
    const customerToken = customerReg.json?.data?.token as string;
    checks.push(["customer registered", customerReg.status === 201]);

    // 3. Owner creates profile
    const createRes = await req(
      "POST",
      "/api/profile",
      { displayName: "Nishant Koshta", bio: "Designer and developer" },
      ownerToken,
    );
    checks.push(["POST /profile → 201", createRes.status === 201]);
    checks.push(["profile slug generated", typeof createRes.json?.data?.slug === "string"]);
    checks.push([
      "profile slug is lowercase-dashed",
      /^[a-z0-9-]+$/.test(createRes.json?.data?.slug),
    ]);
    checks.push([
      "profile displayName preserved",
      createRes.json?.data?.displayName === "Nishant Koshta",
    ]);
    const profileId = createRes.json?.data?.id as string;

    // 4. Owner cannot create a second profile
    const dup = await req(
      "POST",
      "/api/profile",
      { displayName: "Second Profile" },
      ownerToken,
    );
    checks.push(["second profile → 409", dup.status === 409]);
    checks.push(["second profile error ALREADY_EXISTS", dup.json?.error?.code === "ALREADY_EXISTS"]);

    // 5. Customer cannot create a profile
    const custCreate = await req(
      "POST",
      "/api/profile",
      { displayName: "Should Fail" },
      customerToken,
    );
    checks.push(["customer cannot create profile → 403", custCreate.status === 403]);

    // 6. Unauthenticated cannot create
    const unauth = await req("POST", "/api/profile", { displayName: "Anon" });
    checks.push(["unauthenticated cannot create → 401", unauth.status === 401]);

    // 7. Owner gets own profile
    const mine = await req("GET", "/api/profile/me", undefined, ownerToken);
    checks.push(["GET /profile/me → 200", mine.status === 200]);
    checks.push(["GET /profile/me returns correct id", mine.json?.data?.id === profileId]);

    // 8. Get by slug (public)
    const bySlug = await req(
      "GET",
      `/api/profile/slug/${createRes.json?.data?.slug}`,
      undefined,
      undefined,
    );
    checks.push(["GET /profile/slug/:slug → 200", bySlug.status === 200]);
    checks.push(["slug lookup returns correct id", bySlug.json?.data?.id === profileId]);

    // 9. Get by id (public)
    const byId = await req("GET", `/api/profile/${profileId}`);
    checks.push(["GET /profile/:id → 200", byId.status === 200]);

    // 10. Update own profile
    const updateRes = await req(
      "PATCH",
      `/api/profile/${profileId}`,
      { bio: "Updated bio", visibility: "private" },
      ownerToken,
    );
    checks.push(["PATCH /profile/:id → 200", updateRes.status === 200]);
    checks.push(["bio updated", updateRes.json?.data?.bio === "Updated bio"]);
    checks.push(["visibility updated to private", updateRes.json?.data?.visibility === "private"]);

    // 11. Customer cannot update owner's profile
    const custUpdate = await req(
      "PATCH",
      `/api/profile/${profileId}`,
      { bio: "Hacked" },
      customerToken,
    );
    checks.push(["customer cannot update → 403", custUpdate.status === 403]);

    // 12. Private profile excluded from list
    const list = await req("GET", "/api/profile?take=100");
    checks.push(["GET /profile → 200", list.status === 200]);
    checks.push([
      "private profile not in public list",
      !(list.json?.data?.items ?? []).some(
        (p: { id: string }) => p.id === profileId,
      ),
    ]);

    // 13. Make public again and verify list
    await req(
      "PATCH",
      `/api/profile/${profileId}`,
      { visibility: "public" },
      ownerToken,
    );
    const list2 = await req("GET", "/api/profile?take=100");
    checks.push([
      "public profile appears in list",
      (list2.json?.data?.items ?? []).some(
        (p: { id: string }) => p.id === profileId,
      ),
    ]);

    // 14. Delete own profile
    const del = await req(
      "DELETE",
      `/api/profile/${profileId}`,
      undefined,
      ownerToken,
    );
    checks.push(["DELETE /profile/:id → 200", del.status === 200]);
    checks.push(["delete returns ok:true", del.json?.data?.ok === true]);

    // 15. After delete, 404
    const afterDel = await req("GET", `/api/profile/${profileId}`);
    checks.push(["deleted profile → 404", afterDel.status === 404]);

    // Cleanup
    await prisma.user.deleteMany({
      where: { email: { in: [ownerEmail, customerEmail] } },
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
  try {
    await prisma.$disconnect();
  } catch {
    /* ignore */
  }
  process.exit(1);
});