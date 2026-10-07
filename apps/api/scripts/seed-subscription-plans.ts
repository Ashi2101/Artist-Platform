import { prisma } from "../src/config/prisma";

const PLANS = [
  {
    name: "Free",
    description: "Browse profiles and see public information",
    credits: 3,
    price: "0",
    duration: "lifetime",
    status: "active",
  },
  {
    name: "Basic",
    description: "Unlock up to 25 contact details",
    credits: 25,
    price: "499",
    duration: "1 month",
    status: "active",
  },
  {
    name: "Pro",
    description: "Unlock up to 100 contact details",
    credits: 100,
    price: "1499",
    duration: "3 months",
    status: "active",
  },
];

async function main() {
  console.log("Seeding subscription plans...");

  let created = 0;
  let skipped = 0;

  for (const plan of PLANS) {
    const existing = await prisma.subscriptionPlan.findFirst({
      where: { name: plan.name },
      select: { id: true },
    });
    if (existing) {
      skipped++;
      continue;
    }
    await prisma.subscriptionPlan.create({ data: plan });
    created++;
  }

  console.log(`Created: ${created} (skipped existing: ${skipped})`);

  const all = await prisma.subscriptionPlan.findMany({
    select: { id: true, name: true, credits: true, price: true, duration: true, status: true },
    orderBy: { credits: "asc" },
  });

  console.log("\nPlans in DB:");
  for (const p of all) {
    console.log(`  ${p.name.padEnd(8)} — ${p.credits} credits — ₹${p.price} — ${p.duration} — ${p.status}`);
  }

  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error("Seed failed:", err);
  await prisma.$disconnect();
  process.exit(1);
});