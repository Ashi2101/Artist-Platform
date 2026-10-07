import app from "../src/app";
import { prisma } from "../src/config/prisma";

const TEST_PORT = 4326;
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
  const ownerEmail = `loc_owner_${stamp}@test.local`;
  const otherEmail = `loc_other_${stamp}@test.local`;
  let ownerId: string | undefined;
  let otherId: string | undefined;
  let profileId: string | undefined;

  try {
    // Master locations list
    const list = await req("GET", "/api/master/locations");
    checks.push(["GET /master/locations → 200", list.status === 200]);
    checks.push([
      "locations is array",
      Array.isArray(list.json?.data?.items),
    ]);
    checks.push([
      "locations has at least 30 items",
      (list.json?.data?.items ?? []).length >= 30,
    ]);
    const cities = list.json?.data?.items ?? [];
    const mumbai = cities.find((c: { city: string }) => c.city === "Mumbai");
    const pune = cities.find((c: { city: string }) => c.city === "Pune");
    const delhi = cities.find((c: { city: string }) => c.city === "New Delhi");
    checks.push(["Mumbai exists", !!mumbai]);
    checks.push(["Pune exists", !!pune]);
    checks.push(["New Delhi exists", !!delhi]);

    // Setup owner + other
    const ownerReg = await req("POST", "/api/auth/register", {
      email: ownerEmail,
      password: "TestPass123",
      role: "PROFILE_OWNER",
    });
    const ownerToken = ownerReg.json?.data?.token as string;
    ownerId = ownerReg.json?.data?.user?.id as string;

    const otherReg = await req("POST", "/api/auth/register", {
      email: otherEmail,
      password: "TestPass123",
      role: "PROFILE_OWNER",
    });
    const otherToken = otherReg.json?.data?.token as string;
    otherId = otherReg.json?.data?.user?.id as string;

    const p = await req(
      "POST",
      "/api/profile",
      { displayName: "Location Test Owner" },
      ownerToken,
    );
    profileId = p.json?.data?.id as string;

    // Empty initial
    const empty = await req(
      "GET",
      `/api/profile/${profileId}/locations`,
      undefined,
      ownerToken,
    );
    checks.push(["initial locations list → 200", empty.status === 200]);
    checks.push([
      "initial locations empty",
      (empty.json?.data?.items ?? []).length === 0,
    ]);

    // Attach Mumbai
    const attach1 = await req(
      "POST",
      `/api/profile/${profileId}/locations`,
      { locationId: mumbai.id },
      ownerToken,
    );
    checks.push(["attach Mumbai → 201", attach1.status === 201]);
    checks.push([
      "attach returns location",
      attach1.json?.data?.location?.city === "Mumbai",
    ]);

    // Duplicate attach → 409
    const dup = await req(
      "POST",
      `/api/profile/${profileId}/locations`,
      { locationId: mumbai.id },
      ownerToken,
    );
    checks.push(["duplicate attach → 409", dup.status === 409]);

    // Attach Pune
    const attach2 = await req(
      "POST",
      `/api/profile/${profileId}/locations`,
      { locationId: pune.id },
      ownerToken,
    );
    checks.push(["attach Pune → 201", attach2.status === 201]);

    // Invalid location
    const bad = await req(
      "POST",
      `/api/profile/${profileId}/locations`,
      { locationId: "nonexistent" },
      ownerToken,
    );
    checks.push(["attach invalid → 404", bad.status === 404]);

    // Missing locationId
    const missing = await req(
      "POST",
      `/api/profile/${profileId}/locations`,
      {},
      ownerToken,
    );
    checks.push(["missing locationId → 400", missing.status === 400]);

    // Non-owner attach → 403
    const forbidden = await req(
      "POST",
      `/api/profile/${profileId}/locations`,
      { locationId: delhi.id },
      otherToken,
    );
    checks.push(["non-owner attach → 403", forbidden.status === 403]);

    // Unauthenticated → 401
    const unauth = await req(
      "POST",
      `/api/profile/${profileId}/locations`,
      { locationId: delhi.id },
    );
    checks.push(["unauthenticated → 401", unauth.status === 401]);

    // List has 2
    const list2 = await req(
      "GET",
      `/api/profile/${profileId}/locations`,
      undefined,
      ownerToken,
    );
    checks.push([
      "list now has 2",
      (list2.json?.data?.items ?? []).length === 2,
    ]);

    // Profile details include locations
    const details = await req(
      "GET",
      `/api/profile/slug/${p.json?.data?.slug}/details`,
    );
    checks.push(["details → 200", details.status === 200]);
    checks.push([
      "details include locations",
      (details.json?.data?.locations ?? []).length === 2,
    ]);
    checks.push([
      "details location shape",
      (details.json?.data?.locations ?? []).every(
        (l: { id?: string; city?: string; state?: string; country?: string }) =>
          typeof l.id === "string" &&
          typeof l.city === "string" &&
          typeof l.state === "string",
      ),
    ]);

    // Directory filter by city=Mumbai
    const dirMum = await req("GET", "/api/profile?city=Mumbai&take=100");
    checks.push(["directory filter city=Mumbai → 200", dirMum.status === 200]);
    checks.push([
      "directory city=Mumbai includes our profile",
      (dirMum.json?.data?.items ?? []).some(
        (p: { id: string }) => p.id === profileId,
      ),
    ]);

    // Directory filter by city=New Delhi — should NOT include our profile
    const dirDelhi = await req("GET", "/api/profile?city=New Delhi&take=100");
    checks.push([
      "directory city=New Delhi excludes our profile",
      !(dirDelhi.json?.data?.items ?? []).some(
        (p: { id: string }) => p.id === profileId,
      ),
    ]);

    // Directory filter returns locations in items
    const dirItem = (dirMum.json?.data?.items ?? []).find(
      (p: { id: string }) => p.id === profileId,
    );
    checks.push([
      "directory items include locations array",
      Array.isArray(dirItem?.locations) && dirItem.locations.length === 2,
    ]);

    // Detach
    const del = await req(
      "DELETE",
      `/api/profile/${profileId}/locations/${mumbai.id}`,
      undefined,
      ownerToken,
    );
    checks.push(["detach → 200", del.status === 200]);

    // Detach again → 404
    const del2 = await req(
      "DELETE",
      `/api/profile/${profileId}/locations/${mumbai.id}`,
      undefined,
      ownerToken,
    );
    checks.push(["detach again → 404", del2.status === 404]);

    // Now Mumbai filter should exclude
    const dirMum2 = await req("GET", "/api/profile?city=Mumbai&take=100");
    checks.push([
      "after detach Mumbai filter excludes",
      !(dirMum2.json?.data?.items ?? []).some(
        (p: { id: string }) => p.id === profileId,
      ),
    ]);

    // Pune filter should still include
    const dirPune = await req("GET", "/api/profile?city=Pune&take=100");
    checks.push([
      "Pune filter still includes",
      (dirPune.json?.data?.items ?? []).some(
        (p: { id: string }) => p.id === profileId,
      ),
    ]);

    // Cleanup
    if (profileId) {
      await prisma.profileConnection.deleteMany({ where: { profileId } });
      await prisma.profile.deleteMany({ where: { id: profileId } });
    }
    if (otherId) await prisma.user.deleteMany({ where: { id: otherId } });
    if (ownerId) await prisma.user.deleteMany({ where: { id: ownerId } });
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