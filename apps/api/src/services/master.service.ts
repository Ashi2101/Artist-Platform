import { prisma } from "../config/prisma";

export async function listCategories() {
  return prisma.category.findMany({
    select: { id: true, name: true, slug: true, description: true },
    orderBy: { name: "asc" },
  });
}

export async function listServices() {
  return prisma.service.findMany({
    select: { id: true, name: true, slug: true, description: true },
    orderBy: { name: "asc" },
  });
}

export async function listExpertise() {
  return prisma.expertise.findMany({
    select: { id: true, name: true, slug: true, description: true },
    orderBy: { name: "asc" },
  });
}

export async function listLocations() {
  const items = await prisma.location.findMany({
    select: {
      id: true,
      country: true,
      state: true,
      city: true,
      locality: true,
    },
    orderBy: [{ state: "asc" }, { city: "asc" }],
  });
  return items;
}