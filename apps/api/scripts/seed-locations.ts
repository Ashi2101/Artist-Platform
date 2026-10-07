import { prisma } from "../src/config/prisma";

const LOCATIONS = [
  { country: "India", state: "Maharashtra", city: "Mumbai" },
  { country: "India", state: "Maharashtra", city: "Pune" },
  { country: "India", state: "Maharashtra", city: "Nagpur" },
  { country: "India", state: "Maharashtra", city: "Nashik" },
  { country: "India", state: "Delhi", city: "New Delhi" },
  { country: "India", state: "Karnataka", city: "Bengaluru" },
  { country: "India", state: "Karnataka", city: "Mysuru" },
  { country: "India", state: "Tamil Nadu", city: "Chennai" },
  { country: "India", state: "Tamil Nadu", city: "Coimbatore" },
  { country: "India", state: "Tamil Nadu", city: "Madurai" },
  { country: "India", state: "West Bengal", city: "Kolkata" },
  { country: "India", state: "Telangana", city: "Hyderabad" },
  { country: "India", state: "Andhra Pradesh", city: "Vijayawada" },
  { country: "India", state: "Andhra Pradesh", city: "Visakhapatnam" },
  { country: "India", state: "Gujarat", city: "Ahmedabad" },
  { country: "India", state: "Gujarat", city: "Surat" },
  { country: "India", state: "Gujarat", city: "Vadodara" },
  { country: "India", state: "Rajasthan", city: "Jaipur" },
  { country: "India", state: "Rajasthan", city: "Jodhpur" },
  { country: "India", state: "Uttar Pradesh", city: "Lucknow" },
  { country: "India", state: "Uttar Pradesh", city: "Kanpur" },
  { country: "India", state: "Uttar Pradesh", city: "Agra" },
  { country: "India", state: "Uttar Pradesh", city: "Varanasi" },
  { country: "India", state: "Uttar Pradesh", city: "Noida" },
  { country: "India", state: "Madhya Pradesh", city: "Indore" },
  { country: "India", state: "Madhya Pradesh", city: "Bhopal" },
  { country: "India", state: "Punjab", city: "Ludhiana" },
  { country: "India", state: "Punjab", city: "Amritsar" },
  { country: "India", state: "Bihar", city: "Patna" },
  { country: "India", state: "Jharkhand", city: "Ranchi" },
];

async function main() {
  console.log("Seeding locations...");
  let created = 0;
  let skipped = 0;

  for (const loc of LOCATIONS) {
    const existing = await prisma.location.findFirst({
      where: {
        country: loc.country,
        state: loc.state,
        city: loc.city,
        locality: null,
      },
      select: { id: true },
    });

    if (existing) {
      skipped++;
      continue;
    }

    await prisma.location.create({
      data: {
        country: loc.country,
        state: loc.state,
        city: loc.city,
      },
    });
    created++;
  }

  console.log(`Created: ${created} (skipped existing: ${skipped})`);

  const total = await prisma.location.count();
  console.log(`Total locations in DB: ${total}`);

  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error("Seed failed:", err);
  await prisma.$disconnect();
  process.exit(1);
});