import app from "../src/app";
import { prisma } from "../src/config/prisma";

const TEST_PORT = 4316;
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
  const emails: string[] = [];

  try {
    const svcs = await req("GET", "/api/master/services");
    const services = svcs.json?.data?.items ?? [];
    const exp = await req("GET", "/api/master/expertise");
    const expertise = exp.json?.data?.items ?? [];

    const logoDesign = services.find((s: { slug: string }) => s.slug === "logo-design");
    const webDev = services.find((s: { slug: string }) => s.slug === "web-development");
    const ux = expertise.find((e: { slug: string }) => e.slug === "uiux-design");

    checks.push(["master services available", !!logoDesign && !!webDev && !!ux]);

    // Create 3 profiles with distinct data
    const setupOwner = async (suffix: string, displayName: string, bio: string) => {
      const email = `dir_${suffix}_${stamp}@test.local`;
      emails.push(email);
      const reg = await req("POST", "/api/auth/register", {
        email, password: "TestPass123", role: "PROFILE_OWNER",
      });
      const token = reg.json?.data?.token as string;
      const p = await req("POST", "/api/profile", { displayName, bio }, token);
      return { token, profileId: p.json?.data?.id as string, slug: p.json?.data?.slug as string };
    };

    const alpha = await setupOwner("alpha", `Alpha Designer ${stamp}`, "Expert in logos");
    const beta = await setupOwner("beta", `Beta Developer ${stamp}`, "Full stack developer");
    const gamma = await setupOwner("gamma", `Gamma UX ${stamp}`, "UI UX specialist");

    // Attach: alpha → logo-design; beta → web-development; gamma → logo-design + ux
    await req("POST", `/api/profile/${alpha.profileId}/services`,
      { serviceId: logoDesign.id }, alpha.token);
    await req("POST", `/api/profile/${beta.profileId}/services`,
      { serviceId: webDev.id }, beta.token);
    await req("POST", `/api/profile/${gamma.profileId}/services`,
      { serviceId: logoDesign.id }, gamma.token);
    await req("POST", `/api/profile/${gamma.profileId}/expertise`,
      { expertiseId: ux.id }, gamma.token);

    // ====== SEARCH TESTS ======

    // 1. Search "Alpha" → only alpha
    const r1 = await req("GET", `/api/profile?q=Alpha%20Designer%20${stamp}`);
    checks.push(["search by display name → 200", r1.status === 200]);
    checks.push([
      "search 'Alpha' finds exactly 1",
      (r1.json?.data?.items ?? []).length === 1 &&
        r1.json?.data?.items?.[0]?.id === alpha.profileId,
    ]);

    // 2. Search by bio word
    const r2 = await req("GET", `/api/profile?q=specialist`);
    checks.push([
      "search bio word 'specialist' finds gamma",
      (r2.json?.data?.items ?? []).some((p: { id: string }) => p.id === gamma.profileId),
    ]);

    // 3. Filter by service = logo-design → alpha + gamma (2)
    const r3 = await req("GET", `/api/profile?service=logo-design`);
    const r3ids = (r3.json?.data?.items ?? []).map((p: { id: string }) => p.id);
    checks.push([
      "filter service=logo-design finds both alpha & gamma",
      r3ids.includes(alpha.profileId) && r3ids.includes(gamma.profileId),
    ]);
    checks.push([
      "filter service=logo-design excludes beta",
      !r3ids.includes(beta.profileId),
    ]);

    // 4. Filter by service = web-development → beta only
    const r4 = await req("GET", `/api/profile?service=web-development`);
    const r4ids = (r4.json?.data?.items ?? []).map((p: { id: string }) => p.id);
    checks.push([
      "filter service=web-development finds beta",
      r4ids.includes(beta.profileId),
    ]);

    // 5. Filter by expertise = uiux-design → gamma only
    const r5 = await req("GET", `/api/profile?expertise=uiux-design`);
    const r5ids = (r5.json?.data?.items ?? []).map((p: { id: string }) => p.id);
    checks.push([
      "filter expertise=uiux-design finds gamma",
      r5ids.includes(gamma.profileId),
    ]);
    checks.push([
      "filter expertise=uiux-design excludes alpha & beta",
      !r5ids.includes(alpha.profileId) && !r5ids.includes(beta.profileId),
    ]);

    // 6. Combined: q + service
    const r6 = await req("GET", `/api/profile?q=Designer%20${stamp}&service=logo-design`);
    const r6ids = (r6.json?.data?.items ?? []).map((p: { id: string }) => p.id);
    checks.push([
      "combined q + service filter works",
      r6ids.includes(alpha.profileId) && !r6ids.includes(gamma.profileId),
    ]);

    // 7. No filter → shows all 3 (plus any other public profiles)
    const r7 = await req("GET", "/api/profile?take=100");
    const r7ids = (r7.json?.data?.items ?? []).map((p: { id: string }) => p.id);
    checks.push([
      "no filter returns all 3 test profiles",
      r7ids.includes(alpha.profileId) &&
        r7ids.includes(beta.profileId) &&
        r7ids.includes(gamma.profileId),
    ]);

    // 8. Items include services array
    const firstWithServices = (r7.json?.data?.items ?? []).find(
      (p: { id: string; services?: unknown[] }) => p.id === alpha.profileId,
    );
    checks.push([
      "listed profile includes services array",
      Array.isArray(firstWithServices?.services) &&
        firstWithServices.services.length === 1 &&
        firstWithServices.services[0].slug === "logo-design",
    ]);

    // 9. Search no results → empty
    const r9 = await req("GET", `/api/profile?q=zzzzznonexistent${stamp}`);
    checks.push([
      "search with no match returns empty array",
      (r9.json?.data?.items ?? []).length === 0,
    ]);

    // Cleanup
    await prisma.profile.deleteMany({
      where: { id: { in: [alpha.profileId, beta.profileId, gamma.profileId] } },
    });
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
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