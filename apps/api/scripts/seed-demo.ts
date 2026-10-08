import { prisma } from "../src/config/prisma";
import { hashPassword } from "../src/utils/password";

const DEMO_PASSWORD = "DemoPass123";

interface DemoProfile {
  email: string;
  name: string;
  displayName: string;
  slug: string;
  bio: string;
  imageUrl: string;
  services: string[]; // slugs
  expertise: string[]; // slugs
  locations: string[]; // city names
  awards?: Array<{ title: string; description?: string }>;
  achievements?: Array<{ title: string; description?: string }>;
  projects?: Array<{ title: string; description?: string; link?: string }>;
  phone?: string;
  whatsapp?: string;
  contactEmail?: string;
}

const DEMO_PROFILES: DemoProfile[] = [
  {
    email: "priya.designer@artistplatform.test",
    name: "Priya Sharma",
    displayName: "Priya Sharma",
    slug: "priya-sharma",
    bio: "UI/UX designer with 8+ years of experience building digital products for startups and enterprises. I specialize in creating clean, accessible interfaces that users love. Former lead designer at two unicorn startups.",
    imageUrl: "https://i.pravatar.cc/400?img=47",
    services: ["logo-design", "website-design", "mobile-app-development"],
    expertise: ["uiux-design", "brand-identity", "illustration"],
    locations: ["Bengaluru", "Mumbai"],
    awards: [
      { title: "Design Excellence Award 2024", description: "National design award for innovative UI work" },
      { title: "Best Portfolio 2023", description: "Awwwards honourable mention" },
    ],
    achievements: [
      { title: "100+ products shipped", description: "Across fintech, healthtech and e-commerce" },
    ],
    projects: [
      { title: "Fintech Dashboard", description: "Re-designed a fintech dashboard serving 2M+ users", link: "https://example.com/fintech" },
    ],
    phone: "+91 98765 11111",
    whatsapp: "+91 98765 11111",
    contactEmail: "priya.designer@artistplatform.test",
  },
  {
    email: "arjun.dev@artistplatform.test",
    name: "Arjun Mehta",
    displayName: "Arjun Mehta",
    slug: "arjun-mehta",
    bio: "Full-stack developer specializing in React, Node.js and cloud architecture. I build scalable web applications and love working with ambitious teams to turn ideas into reality. AWS certified.",
    imageUrl: "https://i.pravatar.cc/400?img=12",
    services: ["web-development", "mobile-app-development"],
    expertise: ["react-development", "nodejs-development", "python-development"],
    locations: ["Hyderabad", "Pune"],
    awards: [
      { title: "Google Cloud Certified Engineer" },
    ],
    projects: [
      { title: "Open source CLI tool", description: "A CLI tool with 2k+ GitHub stars", link: "https://github.com" },
      { title: "E-commerce platform", description: "Built and scaled an e-commerce platform to 50k orders/month" },
    ],
    phone: "+91 98765 22222",
    whatsapp: "+91 98765 22222",
    contactEmail: "arjun.dev@artistplatform.test",
  },
  {
    email: "sneha.marketing@artistplatform.test",
    name: "Sneha Iyer",
    displayName: "Sneha Iyer",
    slug: "sneha-iyer",
    bio: "Digital marketing consultant helping D2C brands grow through content, SEO and performance marketing. Previously led growth at two funded startups. I've driven 10x revenue growth for multiple clients.",
    imageUrl: "https://i.pravatar.cc/400?img=45",
    services: ["seo-optimization", "social-media-marketing", "content-writing"],
    expertise: ["digital-marketing", "seo", "google-ads", "copywriting"],
    locations: ["Mumbai", "New Delhi"],
    achievements: [
      { title: "Managed ₹5Cr+ ad spend", description: "Across Meta and Google platforms" },
      { title: "Grew 3 brands to ₹1Cr MRR" },
    ],
    phone: "+91 98765 33333",
    whatsapp: "+91 98765 33333",
    contactEmail: "sneha.marketing@artistplatform.test",
  },
  {
    email: "rohan.photographer@artistplatform.test",
    name: "Rohan Kapoor",
    displayName: "Rohan Kapoor",
    slug: "rohan-kapoor",
    bio: "Wedding and portrait photographer based in Delhi. Capturing stories since 2015. I specialize in candid, emotion-driven photography. Available across India for destination shoots.",
    imageUrl: "https://i.pravatar.cc/400?img=15",
    services: ["photography", "videography", "video-editing"],
    expertise: ["photography"],
    locations: ["New Delhi", "Jaipur", "Agra"],
    awards: [
      { title: "Wedding Photographer of the Year 2023" },
    ],
    projects: [
      { title: "Royal Wedding in Udaipur", description: "3-day destination wedding coverage" },
    ],
    phone: "+91 98765 44444",
    whatsapp: "+91 98765 44444",
    contactEmail: "rohan.photographer@artistplatform.test",
  },
  {
    email: "ananya.writer@artistplatform.test",
    name: "Ananya Reddy",
    displayName: "Ananya Reddy",
    slug: "ananya-reddy",
    bio: "Content writer and copywriter with a focus on SaaS and fintech. I turn complex ideas into clear, compelling stories. 500+ articles published across leading publications.",
    imageUrl: "https://i.pravatar.cc/400?img=44",
    services: ["content-writing"],
    expertise: ["copywriting", "seo"],
    locations: ["Bengaluru", "Chennai"],
    achievements: [
      { title: "Featured in Forbes India", description: "Guest columnist on digital content" },
      { title: "500+ published articles" },
    ],
    phone: "+91 98765 55555",
    contactEmail: "ananya.writer@artistplatform.test",
  },
  {
    email: "vikram.fitness@artistplatform.test",
    name: "Vikram Singh",
    displayName: "Vikram Singh",
    slug: "vikram-singh",
    bio: "Certified personal trainer and nutrition coach. Helping busy professionals get fit and stay fit. 12+ years of experience, ex-national level athlete. Online and in-person coaching available.",
    imageUrl: "https://i.pravatar.cc/400?img=33",
    services: ["personal-training", "yoga-instruction"],
    expertise: ["career-coaching"],
    locations: ["Gurugram", "New Delhi"],
    projects: [
      { title: "Transformation Program", description: "12-week transformation with 200+ clients" },
    ],
    phone: "+91 98765 66666",
    whatsapp: "+91 98765 66666",
    contactEmail: "vikram.fitness@artistplatform.test",
  },
  {
    email: "meera.music@artistplatform.test",
    name: "Meera Krishnan",
    displayName: "Meera Krishnan",
    slug: "meera-krishnan",
    bio: "Carnatic vocalist, music producer and sound designer. 20+ years of classical training. I compose music for films, ad jingles and albums. Available for live performances and studio work.",
    imageUrl: "https://i.pravatar.cc/400?img=49",
    services: ["music-production", "voice-over"],
    expertise: ["sound-design", "motion-graphics"],
    locations: ["Chennai", "Bengaluru"],
    awards: [
      { title: "Best Female Vocalist 2022", description: "Chennai Music Academy" },
    ],
    phone: "+91 98765 77777",
    whatsapp: "+91 98765 77777",
    contactEmail: "meera.music@artistplatform.test",
  },
  {
    email: "karan.legal@artistplatform.test",
    name: "Karan Malhotra",
    displayName: "Karan Malhotra",
    slug: "karan-malhotra",
    bio: "Corporate lawyer and legal consultant specializing in startup law, contracts and IP. 10+ years of experience. I help founders navigate legal complexities so they can focus on building.",
    imageUrl: "https://i.pravatar.cc/400?img=13",
    services: ["legal-advice", "business-consulting", "tax-filing"],
    expertise: ["financial-planning"],
    locations: ["Mumbai", "Pune"],
    phone: "+91 98765 88888",
    contactEmail: "karan.legal@artistplatform.test",
  },
  {
    email: "divya.interior@artistplatform.test",
    name: "Divya Nair",
    displayName: "Divya Nair",
    slug: "divya-nair",
    bio: "Interior designer creating warm, functional spaces. From single rooms to full homes and offices. I believe good design should be accessible to everyone. Based in Bengaluru, working across India.",
    imageUrl: "https://i.pravatar.cc/400?img=48",
    services: ["interior-design", "event-planning"],
    expertise: ["uiux-design", "illustration"],
    locations: ["Bengaluru", "Mysuru"],
    projects: [
      { title: "Penthouse Redesign", description: "Full redesign of a 4000 sq ft penthouse", link: "https://example.com/penthouse" },
      { title: "Startup Office Design", description: "Office space for a 40-person startup" },
    ],
    phone: "+91 98765 99999",
    whatsapp: "+91 98765 99999",
    contactEmail: "divya.interior@artistplatform.test",
  },
  {
    email: "sameer.events@artistplatform.test",
    name: "Sameer Joshi",
    displayName: "Sameer Joshi",
    slug: "sameer-joshi",
    bio: "Event planner and experience designer. Corporate events, weddings, product launches — I bring ideas to life. 200+ successful events delivered. Let's create something memorable.",
    imageUrl: "https://i.pravatar.cc/400?img=68",
    services: ["event-planning", "photography"],
    expertise: ["public-speaking", "digital-marketing"],
    locations: ["Mumbai", "Goa"],
    achievements: [
      { title: "200+ events delivered" },
      { title: "Best Event Agency 2024", description: "West India awards" },
    ],
    phone: "+91 98765 10101",
    whatsapp: "+91 98765 10101",
    contactEmail: "sameer.events@artistplatform.test",
  },
];

interface DemoReview {
  reviewerEmail: string;
  profileSlug: string;
  rating: number;
  comment: string;
}

const DEMO_REVIEWS: DemoReview[] = [
  // Reviews for Priya Sharma
  { reviewerEmail: "customer1@artistplatform.test", profileSlug: "priya-sharma", rating: 5, comment: "Priya is an incredible designer. She understood our brand instantly and delivered a stunning redesign. Highly recommend!" },
  { reviewerEmail: "customer2@artistplatform.test", profileSlug: "priya-sharma", rating: 5, comment: "Working with Priya was a great experience. Very professional and detail-oriented." },
  { reviewerEmail: "customer3@artistplatform.test", profileSlug: "priya-sharma", rating: 4, comment: "Great work overall. Minor delays but the quality was excellent." },
  // Arjun Mehta
  { reviewerEmail: "customer1@artistplatform.test", profileSlug: "arjun-mehta", rating: 5, comment: "Arjun built our entire platform from scratch. Brilliant developer and excellent communication." },
  { reviewerEmail: "customer4@artistplatform.test", profileSlug: "arjun-mehta", rating: 5, comment: "Top-notch developer. Delivered ahead of schedule and the code quality is superb." },
  // Sneha Iyer
  { reviewerEmail: "customer2@artistplatform.test", profileSlug: "sneha-iyer", rating: 5, comment: "Sneha tripled our organic traffic in 4 months. Absolutely worth it." },
  { reviewerEmail: "customer5@artistplatform.test", profileSlug: "sneha-iyer", rating: 4, comment: "Solid marketing expertise. Results took a bit longer than expected but they came through." },
  // Rohan Kapoor
  { reviewerEmail: "customer3@artistplatform.test", profileSlug: "rohan-kapoor", rating: 5, comment: "Rohan shot our wedding and the photos are breathtaking. He captured every moment beautifully." },
  { reviewerEmail: "customer4@artistplatform.test", profileSlug: "rohan-kapoor", rating: 5, comment: "Amazing photographer. Very patient and creative." },
  // Ananya Reddy
  { reviewerEmail: "customer1@artistplatform.test", profileSlug: "ananya-reddy", rating: 5, comment: "Ananya's writing is exceptional. She transformed our blog and our engagement skyrocketed." },
  // Vikram Singh
  { reviewerEmail: "customer5@artistplatform.test", profileSlug: "vikram-singh", rating: 5, comment: "Trained with Vikram for 6 months. Lost 15 kgs and gained so much confidence. Best decision ever." },
  // Meera Krishnan
  { reviewerEmail: "customer2@artistplatform.test", profileSlug: "meera-krishnan", rating: 5, comment: "Meera composed an original track for our ad campaign. Absolutely magical. Will work with her again." },
  // Divya Nair
  { reviewerEmail: "customer3@artistplatform.test", profileSlug: "divya-nair", rating: 5, comment: "Divya redesigned our home and it's transformed. She really listens to what you need." },
  { reviewerEmail: "customer4@artistplatform.test", profileSlug: "divya-nair", rating: 4, comment: "Beautiful design work. Some budget overruns but the final result was worth it." },
  // Sameer Joshi
  { reviewerEmail: "customer1@artistplatform.test", profileSlug: "sameer-joshi", rating: 5, comment: "Sameer planned our product launch event — flawless execution. Every detail was perfect." },
];

const DEMO_CUSTOMERS = [
  { email: "customer1@artistplatform.test", name: "Rahul Verma" },
  { email: "customer2@artistplatform.test", name: "Neha Gupta" },
  { email: "customer3@artistplatform.test", name: "Aditya Bose" },
  { email: "customer4@artistplatform.test", name: "Pooja Singh" },
  { email: "customer5@artistplatform.test", name: "Rishi Patel" },
];

async function seedCustomers() {
  console.log("Seeding demo customers...");
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  let created = 0;

  for (const c of DEMO_CUSTOMERS) {
    const existing = await prisma.user.findUnique({
      where: { email: c.email },
      select: { id: true },
    });
    if (existing) continue;

    await prisma.user.create({
      data: {
        email: c.email,
        password: passwordHash,
        name: c.name,
        role: "CUSTOMER",
        status: "active",
      },
    });
    created++;
  }
  console.log(`  Customers created: ${created} (skipped: ${DEMO_CUSTOMERS.length - created})`);
}

async function seedProfile(demo: DemoProfile) {
  const existingUser = await prisma.user.findUnique({
    where: { email: demo.email },
    select: { id: true },
  });

  if (existingUser) {
    console.log(`  Skipping ${demo.displayName} (user exists)`);
    return null;
  }

  const passwordHash = await hashPassword(DEMO_PASSWORD);

  // Create user
  const user = await prisma.user.create({
    data: {
      email: demo.email,
      password: passwordHash,
      name: demo.name,
      role: "PROFILE_OWNER",
      status: "active",
    },
    select: { id: true },
  });

  // Create profile
  const profile = await prisma.profile.create({
    data: {
      displayName: demo.displayName,
      slug: demo.slug,
      bio: demo.bio,
      imageUrl: demo.imageUrl,
      visibility: "public",
      status: "active",
      userId: user.id,
    },
    select: { id: true },
  });

  // Attach services by slug
  for (const slug of demo.services) {
    const service = await prisma.service.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (service) {
      await prisma.serviceProfile.create({
        data: { profileId: profile.id, serviceId: service.id },
      });
    }
  }

  // Attach expertise
  for (const slug of demo.expertise) {
    const expertise = await prisma.expertise.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (expertise) {
      await prisma.expertiseProfile.create({
        data: { profileId: profile.id, expertiseId: expertise.id },
      });
    }
  }

  // Attach locations by city
  for (const city of demo.locations) {
    const location = await prisma.location.findFirst({
      where: { city },
      select: { id: true },
    });
    if (location) {
      await prisma.profileConnection.create({
        data: { profileId: profile.id, locationId: location.id },
      });
    }
  }

  // Add awards
  if (demo.awards) {
    for (const a of demo.awards) {
      await prisma.award.create({
        data: {
          profileId: profile.id,
          title: a.title,
          description: a.description ?? null,
        },
      });
    }
  }

  // Add achievements
  if (demo.achievements) {
    for (const a of demo.achievements) {
      await prisma.achievement.create({
        data: {
          profileId: profile.id,
          title: a.title,
          description: a.description ?? null,
        },
      });
    }
  }

  // Add projects
  if (demo.projects) {
    for (const p of demo.projects) {
      await prisma.project.create({
        data: {
          profileId: profile.id,
          title: p.title,
          description: p.description ?? null,
          link: p.link ?? null,
        },
      });
    }
  }

  // Protected contact
  if (demo.phone || demo.whatsapp || demo.contactEmail) {
    await prisma.protectedContact.create({
      data: {
        profileId: profile.id,
        phone: demo.phone ?? null,
        whatsapp: demo.whatsapp ?? null,
        email: demo.contactEmail ?? null,
      },
    });
  }

  console.log(`  ✓ ${demo.displayName} (@${demo.slug})`);
  return profile.id;
}

async function seedReviews() {
  console.log("Seeding demo reviews...");
  let created = 0;
  let skipped = 0;

  for (const r of DEMO_REVIEWS) {
    const profile = await prisma.profile.findUnique({
      where: { slug: r.profileSlug },
      select: { id: true },
    });
    const reviewer = await prisma.user.findUnique({
      where: { email: r.reviewerEmail },
      select: { id: true },
    });

    if (!profile || !reviewer) {
      skipped++;
      continue;
    }

    const existing = await prisma.review.findUnique({
      where: {
        profileId_reviewerId: {
          profileId: profile.id,
          reviewerId: reviewer.id,
        },
      },
      select: { id: true },
    });

    if (existing) {
      skipped++;
      continue;
    }

    await prisma.review.create({
      data: {
        profileId: profile.id,
        reviewerId: reviewer.id,
        rating: r.rating,
        comment: r.comment,
      },
    });
    created++;
  }

  console.log(`  Reviews created: ${created} (skipped: ${skipped})`);
}

async function main() {
  console.log("🌱 Seeding demo data...\n");

  console.log("Step 1: Creating demo customers");
  await seedCustomers();

  console.log("\nStep 2: Creating demo profile owners");
  for (const demo of DEMO_PROFILES) {
    await seedProfile(demo);
  }

  console.log("\nStep 3: Adding demo reviews");
  await seedReviews();

  const stats = await Promise.all([
    prisma.user.count(),
    prisma.profile.count(),
    prisma.review.count(),
    prisma.serviceProfile.count(),
  ]);

  console.log("\n📊 Final counts:");
  console.log(`  Users:       ${stats[0]}`);
  console.log(`  Profiles:    ${stats[1]}`);
  console.log(`  Reviews:     ${stats[2]}`);
  console.log(`  Services:    ${stats[3]}`);

  console.log("\n🔑 Login with any demo account:");
  console.log(`  Password: ${DEMO_PASSWORD}`);
  console.log(`  Example:  priya.designer@artistplatform.test`);

  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error("Seed failed:", err);
  await prisma.$disconnect();
  process.exit(1);
});