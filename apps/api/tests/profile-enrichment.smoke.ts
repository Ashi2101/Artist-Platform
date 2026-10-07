import app from "../src/app";
import { prisma } from "../src/config/prisma";

const TEST_PORT = 4314;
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

  try {
    // Setup: register owner + create profile
    const ownerReg = await req("POST", "/api/auth/register", {
      email: `enrich_owner_${stamp}@test.local`,
      password: "TestPass123",
      name: "Enrichment Owner",
      role: "PROFILE_OWNER",
    });
    const token = ownerReg.json?.data?.token as string;
    checks.push(["owner registered", ownerReg.status === 201]);

    const createRes = await req(
      "POST",
      "/api/profile",
      { displayName: "Enrich Test", bio: "test bio" },
      token,
    );
    const profileId = createRes.json?.data?.id as string;
    const slug = createRes.json?.data?.slug as string;
    checks.push(["profile created", createRes.status === 201]);

    // Get master data
    const svcs = await req("GET", "/api/master/services");
    const firstService = svcs.json?.data?.items?.[0];
    const secondService = svcs.json?.data?.items?.[1];
    checks.push(["got 2 services from master", !!firstService && !!secondService]);

    const exp = await req("GET", "/api/master/expertise");
    const firstExpertise = exp.json?.data?.items?.[0];
    checks.push(["got expertise from master", !!firstExpertise]);

    // 1. Attach service
    const attach1 = await req(
      "POST",
      `/api/profile/${profileId}/services`,
      { serviceId: firstService.id },
      token,
    );
    checks.push(["attach service → 201", attach1.status === 201]);
    checks.push(["attach returns ok:true", attach1.json?.data?.ok === true]);

    // 2. Attach same service again → 409
    const dupAttach = await req(
      "POST",
      `/api/profile/${profileId}/services`,
      { serviceId: firstService.id },
      token,
    );
    checks.push(["duplicate attach → 409", dupAttach.status === 409]);
    checks.push([
      "duplicate attach code ALREADY_EXISTS",
      dupAttach.json?.error?.code === "ALREADY_EXISTS",
    ]);

    // 3. Attach second service
    const attach2 = await req(
      "POST",
      `/api/profile/${profileId}/services`,
      { serviceId: secondService.id },
      token,
    );
    checks.push(["attach second service → 201", attach2.status === 201]);

    // 4. Attach non-existent service → 404
    const badSvc = await req(
      "POST",
      `/api/profile/${profileId}/services`,
      { serviceId: "does-not-exist" },
      token,
    );
    checks.push(["attach invalid service → 404", badSvc.status === 404]);

    // 5. Missing serviceId → 400
    const noBody = await req(
      "POST",
      `/api/profile/${profileId}/services`,
      {},
      token,
    );
    checks.push(["attach missing serviceId → 400", noBody.status === 400]);

    // 6. Attach expertise
    const attachExp = await req(
      "POST",
      `/api/profile/${profileId}/expertise`,
      { expertiseId: firstExpertise.id },
      token,
    );
    checks.push(["attach expertise → 201", attachExp.status === 201]);

    // 7. Duplicate expertise → 409
    const dupExp = await req(
      "POST",
      `/api/profile/${profileId}/expertise`,
      { expertiseId: firstExpertise.id },
      token,
    );
    checks.push(["duplicate expertise → 409", dupExp.status === 409]);

    // 8. Get detailed profile by slug
    const details = await req("GET", `/api/profile/slug/${slug}/details`);
    checks.push(["GET /slug/:slug/details → 200", details.status === 200]);
    checks.push([
      "details has services array length 2",
      (details.json?.data?.services ?? []).length === 2,
    ]);
    checks.push([
      "details has expertise array length 1",
      (details.json?.data?.expertise ?? []).length === 1,
    ]);
    checks.push([
      "details service shape has id/name/slug",
      (details.json?.data?.services ?? []).every(
        (s: { id?: string; name?: string; slug?: string }) =>
          typeof s.id === "string" &&
          typeof s.name === "string" &&
          typeof s.slug === "string",
      ),
    ]);

    // 9. Detach service
    const delSvc = await req(
      "DELETE",
      `/api/profile/${profileId}/services/${firstService.id}`,
      undefined,
      token,
    );
    checks.push(["detach service → 200", delSvc.status === 200]);
    checks.push(["detach returns ok:true", delSvc.json?.data?.ok === true]);

    // 10. Detach again → 404
    const delAgain = await req(
      "DELETE",
      `/api/profile/${profileId}/services/${firstService.id}`,
      undefined,
      token,
    );
    checks.push(["detach already-detached → 404", delAgain.status === 404]);

    // 11. Verify details has 1 service now
    const details2 = await req("GET", `/api/profile/slug/${slug}/details`);
    checks.push([
      "after detach: services array length 1",
      (details2.json?.data?.services ?? []).length === 1,
    ]);

    // 12. Detach expertise
    const delExp = await req(
      "DELETE",
      `/api/profile/${profileId}/expertise/${firstExpertise.id}`,
      undefined,
      token,
    );
    checks.push(["detach expertise → 200", delExp.status === 200]);

    // 13. Verify details has 0 expertise now
    const details3 = await req("GET", `/api/profile/slug/${slug}/details`);
    checks.push([
      "after detach: expertise array length 0",
      (details3.json?.data?.expertise ?? []).length === 0,
    ]);

    // Cleanup
    await prisma.profile.deleteMany({ where: { id: profileId } });
    await prisma.user.deleteMany({
      where: { email: `enrich_owner_${stamp}@test.local` },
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