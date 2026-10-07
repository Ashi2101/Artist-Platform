import { prisma } from "../src/config/prisma";

const CATEGORIES = [
  { name: "Design", slug: "design" },
  { name: "Development", slug: "development" },
  { name: "Marketing", slug: "marketing" },
  { name: "Photography", slug: "photography" },
  { name: "Music", slug: "music" },
  { name: "Writing", slug: "writing" },
  { name: "Consulting", slug: "consulting" },
  { name: "Education", slug: "education" },
  { name: "Health", slug: "health" },
  { name: "Legal", slug: "legal" },
];

const SERVICES = [
  "Logo Design",
  "Website Design",
  "Mobile App Development",
  "Web Development",
  "SEO Optimization",
  "Content Writing",
  "Social Media Marketing",
  "Video Editing",
  "Photography",
  "Videography",
  "Voice Over",
  "Music Production",
  "Business Consulting",
  "Legal Advice",
  "Tax Filing",
  "Tutoring",
  "Yoga Instruction",
  "Personal Training",
  "Interior Design",
  "Event Planning",
];

const EXPERTISE = [
  "UI/UX Design",
  "Brand Identity",
  "React Development",
  "Node.js Development",
  "Python Development",
  "Mobile Development",
  "Digital Marketing",
  "SEO",
  "Google Ads",
  "Copywriting",
  "Illustration",
  "Motion Graphics",
  "Sound Design",
  "Photography",
  "Public Speaking",
  "Financial Planning",
  "Career Coaching",
];

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

async function seedCategories() {
  let created = 0;
  for (const cat of CATEGORIES) {
    const existing = await prisma.category.findUnique({
      where: { slug: cat.slug },
    });
    if (!existing) {
      await prisma.category.create({ data: cat });
      created++;
    }
  }
  return created;
}

async function seedServices() {
  let created = 0;
  for (const name of SERVICES) {
    const slug = slugify(name);
    const existing = await prisma.service.findUnique({ where: { slug } });
    if (!existing) {
      await prisma.service.create({ data: { name, slug } });
      created++;
    }
  }
  return created;
}

async function seedExpertise() {
  let created = 0;
  for (const name of EXPERTISE) {
    const slug = slugify(name);
    const existing = await prisma.expertise.findUnique({ where: { slug } });
    if (!existing) {
      await prisma.expertise.create({ data: { name, slug } });
      created++;
    }
  }
  return created;
}

async function main() {
  console.log("Seeding master data...");

  const cats = await seedCategories();
  console.log(`Categories created: ${cats} (skipped existing)`);

  const services = await seedServices();
  console.log(`Services created: ${services} (skipped existing)`);

  const expertise = await seedExpertise();
  console.log(`Expertise created: ${expertise} (skipped existing)`);

  const totalCats = await prisma.category.count();
  const totalServices = await prisma.service.count();
  const totalExpertise = await prisma.expertise.count();
  console.log(`\nTotals in DB:`);
  console.log(`  Categories: ${totalCats}`);
  console.log(`  Services:   ${totalServices}`);
  console.log(`  Expertise:  ${totalExpertise}`);

  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error("Seed failed:", err);
  await prisma.$disconnect();
  process.exit(1);
});