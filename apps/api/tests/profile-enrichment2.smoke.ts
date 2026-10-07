import app from "../src/app";
import { prisma } from "../src/config/prisma";

const TEST_PORT = 4315;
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
    const reg = await req("POST", "/api/auth/register", {
      email: `enrich2_${stamp}@test.local`,
      password: "TestPass123",
      name: "Enrich2 Owner",
      role: "PROFILE_OWNER",
    });
    const token = reg.json?.data?.token as string;

    const createRes = await req("POST", "/api/profile",
      { displayName: "Enrich2 Test", bio: "test" }, token);
    const profileId = createRes.json?.data?.id as string;
    const slug = createRes.json?.data?.slug as string;

    // ============ AWARDS ============
    const award1 = await req("POST", `/api/profile/${profileId}/awards`,
      { title: "Best Designer 2024", description: "National award" }, token);
    checks.push(["add award → 201", award1.status === 201]);
    checks.push(["award title correct", award1.json?.data?.title === "Best Designer 2024"]);

    const dupAward = await req("POST", `/api/profile/${profileId}/awards`,
      { title: "Best Designer 2024" }, token);
    checks.push(["duplicate award → 409", dupAward.status === 409]);

    const noTitle = await req("POST", `/api/profile/${profileId}/awards`,
      { description: "no title" }, token);
    checks.push(["award without title → 400", noTitle.status === 400]);

    const award2 = await req("POST", `/api/profile/${profileId}/awards`,
      { title: "Top 10 Under 30" }, token);
    checks.push(["add 2nd award → 201", award2.status === 201]);

    // ============ ACHIEVEMENTS ============
    const ach1 = await req("POST", `/api/profile/${profileId}/achievements`,
      { title: "10k users milestone", description: "Reached 10k active users" }, token);
    checks.push(["add achievement → 201", ach1.status === 201]);

    const dupAch = await req("POST", `/api/profile/${profileId}/achievements`,
      { title: "10k users milestone" }, token);
    checks.push(["duplicate achievement → 409", dupAch.status === 409]);

    // ============ PROJECTS ============
    const proj1 = await req("POST", `/api/profile/${profileId}/projects`,
      { title: "Portfolio Website", description: "Personal portfolio", link: "https://example.com" }, token);
    checks.push(["add project → 201", proj1.status === 201]);
    checks.push(["project link saved", proj1.json?.data?.link === "https://example.com"]);

    const proj2 = await req("POST", `/api/profile/${profileId}/projects`,
      { title: "Open Source Library" }, token);
    checks.push(["project without link → 201", proj2.status === 201]);
    checks.push(["project link is null", proj2.json?.data?.link === null]);

    const dupProj = await req("POST", `/api/profile/${profileId}/projects`,
      { title: "Portfolio Website" }, token);
    checks.push(["duplicate project → 409", dupProj.status === 409]);

    // ============ DETAILS ============
    const details = await req("GET", `/api/profile/slug/${slug}/details`);
    checks.push(["GET details → 200", details.status === 200]);
    checks.push(["details has 2 awards", (details.json?.data?.awards ?? []).length === 2]);
    checks.push(["details has 1 achievement", (details.json?.data?.achievements ?? []).length === 1]);
    checks.push(["details has 2 projects", (details.json?.data?.projects ?? []).length === 2]);

    // ============ REMOVE ============
    const delAward = await req("DELETE", `/api/profile/${profileId}/awards/${award1.json?.data?.id}`,
      undefined, token);
    checks.push(["remove award → 200", delAward.status === 200]);

    const delAwardAgain = await req("DELETE", `/api/profile/${profileId}/awards/${award1.json?.data?.id}`,
      undefined, token);
    checks.push(["remove already-removed award → 404", delAwardAgain.status === 404]);

    const delProj = await req("DELETE", `/api/profile/${profileId}/projects/${proj1.json?.data?.id}`,
      undefined, token);
    checks.push(["remove project → 200", delProj.status === 200]);

    // ============ FINAL DETAILS ============
    const details2 = await req("GET", `/api/profile/slug/${slug}/details`);
    checks.push(["after removal: 1 award", (details2.json?.data?.awards ?? []).length === 1]);
    checks.push(["after removal: 1 project", (details2.json?.data?.projects ?? []).length === 1]);
    checks.push(["achievement unchanged", (details2.json?.data?.achievements ?? []).length === 1]);

    // Cleanup
    await prisma.profile.deleteMany({ where: { id: profileId } });
    await prisma.user.deleteMany({ where: { email: `enrich2_${stamp}@test.local` } });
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