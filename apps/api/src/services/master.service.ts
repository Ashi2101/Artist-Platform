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