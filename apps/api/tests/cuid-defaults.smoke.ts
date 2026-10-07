import { prisma } from "../src/config/prisma";

async function main() {
  const checks: Array<[string, boolean]> = [];

  // Category: id auto-generated?
  const c = await prisma.category.create({
    data: { name: "Smoke Test Category", slug: `smoke-${Date.now()}` },
  });
  checks.push(["Category.id auto-generated", typeof c.id === "string" && c.id.length > 0]);
  checks.push(["Category.id is cuid format", c.id.startsWith("c")]);
  await prisma.category.delete({ where: { id: c.id } });

  // Profile: id auto-generated without explicit id?
  // (We create a minimal profile with a temp userId — needs a User first)
  const stamp = Date.now();
  const user = await prisma.user.create({
    data: {
      email: `cuidtest_${stamp}@test.local`,
      password: "$2b$12$abcdefghijklmnopqrstuv",
      role: "PROFILE_OWNER",
    },
  });

  const p = await prisma.profile.create({
    data: {
      displayName: "Smoke Profile",
      slug: `smoke-profile-${stamp}`,
      userId: user.id,
    },
  });
  checks.push(["Profile.id auto-generated", typeof p.id === "string" && p.id.length > 0]);
  checks.push(["Profile.id is cuid format", p.id.startsWith("c")]);
  checks.push(["Profile.userId links correctly", p.userId === user.id]);

  // Cleanup
  await prisma.profile.delete({ where: { id: p.id } });
  await prisma.user.delete({ where: { id: user.id } });

  // Award: id auto-generated with profile
  const user2 = await prisma.user.create({
    data: {
      email: `cuidtest2_${stamp}@test.local`,
      password: "$2b$12$abcdefghijklmnopqrstuv",
      role: "PROFILE_OWNER",
    },
  });
  const p2 = await prisma.profile.create({
    data: {
      displayName: "Smoke Profile 2",
      slug: `smoke-profile2-${stamp}`,
      userId: user2.id,
    },
  });
  const a = await prisma.award.create({
    data: { title: "Smoke Award", profileId: p2.id },
  });
  checks.push(["Award.id auto-generated", typeof a.id === "string" && a.id.startsWith("c")]);

  await prisma.award.delete({ where: { id: a.id } });
  await prisma.profile.delete({ where: { id: p2.id } });
  await prisma.user.delete({ where: { id: user2.id } });

  await prisma.$disconnect();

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