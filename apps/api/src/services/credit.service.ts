import { prisma } from "../config/prisma";
import { createNotification } from "./notification.service";

export class CreditError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = "CreditError";
  }
}

export const CreditErrorCodes = {
  INVALID_INPUT: "INVALID_INPUT",
  INSUFFICIENT_CREDITS: "INSUFFICIENT_CREDITS",
  NOT_FOUND: "NOT_FOUND",
  FORBIDDEN: "FORBIDDEN",
  ALREADY_UNLOCKED: "ALREADY_UNLOCKED",
} as const;

export const UNLOCK_COST = 1;

export async function getCreditBalance(userId: string): Promise<number> {
  const credits = await prisma.creditLedger.aggregate({
    where: {
      userId,
      type: { in: ["CREDIT", "REFUND", "ADJUSTMENT"] },
    },
    _sum: { amount: true },
  });
  const debits = await prisma.creditLedger.aggregate({
    where: { userId, type: "DEBIT" },
    _sum: { amount: true },
  });
  return (credits._sum.amount ?? 0) - (debits._sum.amount ?? 0);
}

export async function listCreditLedger(
  userId: string,
  options: { skip?: number; take?: number } = {},
) {
  const take = Math.min(Math.max(options.take ?? 50, 1), 200);
  const skip = Math.max(options.skip ?? 0, 0);

  const [items, total] = await Promise.all([
    prisma.creditLedger.findMany({
      where: { userId },
      select: {
        id: true,
        type: true,
        amount: true,
        reference: true,
        description: true,
        relatedProfileId: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take,
      skip,
    }),
    prisma.creditLedger.count({ where: { userId } }),
  ]);

  return { items, total, skip, take };
}

export async function grantCredits(
  userId: string,
  amount: number,
  reference: string,
  description: string,
) {
  if (amount <= 0) {
    throw new CreditError(
      CreditErrorCodes.INVALID_INPUT,
      "Credit amount must be positive",
    );
  }
  // Idempotent: skip if a CREDIT entry with this reference already exists
  const existing = await prisma.creditLedger.findFirst({
    where: { userId, type: "CREDIT", reference },
    select: { id: true },
  });
  if (existing) return existing;

  return prisma.creditLedger.create({
    data: { userId, type: "CREDIT", amount, reference, description },
    select: { id: true, amount: true, reference: true, createdAt: true },
  });
}

export interface UnlockResult {
  accessId: string;
  creditTransactionId: string;
  targetProfileId: string;
  contact: {
    phone: string | null;
    whatsapp: string | null;
    email: string | null;
  };
  remainingBalance: number;
}

export async function unlockProfileContact(
  viewerId: string,
  profileId: string,
): Promise<UnlockResult> {
  const profile = await prisma.profile.findUnique({
    where: { id: profileId },
    select: { id: true, userId: true, visibility: true, status: true, displayName: true },
  });
  if (!profile) {
    throw new CreditError(CreditErrorCodes.NOT_FOUND, "Profile not found");
  }
  if (profile.userId === viewerId) {
    throw new CreditError(
      CreditErrorCodes.FORBIDDEN,
      "You cannot unlock your own profile",
    );
  }
  if (profile.visibility !== "public" || profile.status !== "active") {
    throw new CreditError(
      CreditErrorCodes.FORBIDDEN,
      "Profile is not available for unlocking",
    );
  }

  // Check existing unlock
  const existing = await prisma.profileAccess.findFirst({
    where: {
      viewerId,
      targetProfileId: profileId,
      accessStatus: "unlocked",
    },
    select: { id: true, creditTransactionId: true },
  });
  if (existing) {
    throw new CreditError(
      CreditErrorCodes.ALREADY_UNLOCKED,
      "You have already unlocked this profile",
    );
  }

  // Contact must exist
  const contact = await prisma.protectedContact.findFirst({
    where: { profileId },
    select: { phone: true, whatsapp: true, email: true },
  });
  if (!contact) {
    throw new CreditError(
      CreditErrorCodes.NOT_FOUND,
      "This profile has no contact details to unlock",
    );
  }

  // Check balance
  const balance = await getCreditBalance(viewerId);
  if (balance < UNLOCK_COST) {
    throw new CreditError(
      CreditErrorCodes.INSUFFICIENT_CREDITS,
      `Insufficient credits. Need ${UNLOCK_COST}, have ${balance}.`,
    );
  }

  const reference = `unlock:${profileId}`;

  // Transactional: DEBIT + ProfileAccess
  const result = await prisma.$transaction(async (tx) => {
    const debit = await tx.creditLedger.create({
      data: {
        userId: viewerId,
        type: "DEBIT",
        amount: UNLOCK_COST,
        reference,
        relatedProfileId: profileId,
        description: `Unlocked contact for ${profile.displayName}`,
      },
      select: { id: true },
    });

    const access = await tx.profileAccess.create({
      data: {
        viewerId,
        targetProfileId: profileId,
        creditTransactionId: debit.id,
        accessStatus: "unlocked",
      },
      select: { id: true },
    });

    return { debitId: debit.id, accessId: access.id };
  });

  const remainingBalance = await getCreditBalance(viewerId);
    // Notify profile owner
  if (profile.userId) {
    void createNotification(profile.userId, {
      type: "unlock",
      title: "Someone unlocked your contact",
      message: `A customer just unlocked your contact details on Jay Watch.`,
      link: `/dashboard`,
    }).catch(() => {
      /* best-effort */
    });
  }
  return {
    accessId: result.accessId,
    creditTransactionId: result.debitId,
    targetProfileId: profileId,
    contact,
    remainingBalance,
  };
}

export async function listMyUnlockedContacts(viewerId: string) {
  const accesses = await prisma.profileAccess.findMany({
    where: { viewerId, accessStatus: "unlocked" },
    select: {
      id: true,
      accessedAt: true,
      accessStatus: true,
      targetProfile: {
        select: {
          id: true,
          displayName: true,
          slug: true,
          bio: true,
          protectedContacts: {
            select: { phone: true, whatsapp: true, email: true },
            take: 1,
          },
        },
      },
    },
    orderBy: { accessedAt: "desc" },
  });

  return accesses.map((a) => ({
    accessId: a.id,
    accessedAt: a.accessedAt,
    accessStatus: a.accessStatus,
    profile: {
      id: a.targetProfile.id,
      displayName: a.targetProfile.displayName,
      slug: a.targetProfile.slug,
      bio: a.targetProfile.bio,
    },
    contact: a.targetProfile.protectedContacts[0] ?? {
      phone: null,
      whatsapp: null,
      email: null,
    },
  }));
}