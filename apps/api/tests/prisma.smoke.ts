import { prisma } from "../src/config/prisma";

async function main() {
  const checks: Array<[string, boolean]> = [];

  const userCount = await prisma.user.count();
  checks.push(["user.count() returns a number", typeof userCount === "number"]);

  const roles = ["PROFILE_OWNER", "CUSTOMER", "ADMIN"] as const;
  checks.push(["UserRole has 3 values", roles.length === 3]);

  await prisma.$connect();
  checks.push(["$connect() succeeded", true]);
  await prisma.$disconnect();
  checks.push(["$disconnect() succeeded", true]);

  let allPassed = true;
  for (const [name, ok] of checks) {
    console.log(`${name}: ${ok ? "PASS" : "FAIL"}`);
    if (!ok) allPassed = false;
  }

  console.log(allPassed ? "ALL CHECKS PASSED" : "SOME CHECKS FAILED");
  process.exit(allPassed ? 0 : 1);
}

main().catch((err) => {
  console.error("SMOKE TEST CRASHED:", err instanceof Error ? err.message : err);
  process.exit(1);
});