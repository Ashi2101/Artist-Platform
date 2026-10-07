import app from "../src/app";
import { prisma } from "../src/config/prisma";

const TEST_PORT = 4313;
const BASE = `http://127.0.0.1:${TEST_PORT}`;

async function get(path: string) {
  const res = await fetch(`${BASE}${path}`);
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

async function main() {
  const server = app.listen(TEST_PORT);
  await new Promise<void>((resolve) => server.once("listening", resolve));

  const checks: Array<[string, boolean]> = [];

  try {
    // Categories
    const cats = await get("/api/master/categories");
    checks.push(["GET /master/categories → 200", cats.status === 200]);
    checks.push(["categories success:true", cats.json?.success === true]);
    checks.push([
      "categories returns array",
      Array.isArray(cats.json?.data?.items),
    ]);
    checks.push([
      "categories has at least 10 items",
      (cats.json?.data?.items ?? []).length >= 10,
    ]);
    checks.push([
      "category has id/name/slug",
      (cats.json?.data?.items ?? []).every(
        (c: { id?: string; name?: string; slug?: string }) =>
          typeof c.id === "string" &&
          typeof c.name === "string" &&
          typeof c.slug === "string",
      ),
    ]);

    // Services
    const svcs = await get("/api/master/services");
    checks.push(["GET /master/services → 200", svcs.status === 200]);
    checks.push([
      "services returns array with ≥20 items",
      (svcs.json?.data?.items ?? []).length >= 20,
    ]);

    // Expertise
    const exp = await get("/api/master/expertise");
    checks.push(["GET /master/expertise → 200", exp.status === 200]);
    checks.push([
      "expertise returns array with ≥15 items",
      (exp.json?.data?.items ?? []).length >= 15,
    ]);

    // Public — no auth needed
    // (all above succeeded without token, so public access is implicitly verified)

    // Nonexistent route
    const nope = await get("/api/master/unknown");
    checks.push(["unknown /master route → 404", nope.status === 404]);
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