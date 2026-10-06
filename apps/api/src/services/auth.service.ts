import { prisma } from "../config/prisma";
import { hashPassword, verifyPassword } from "../utils/password";
import { signAuthToken } from "../utils/jwt";
import { UserRole } from "../generated/prisma/client";

export class AuthError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = "AuthError";
  }
}

export const AuthErrorCodes = {
  INVALID_INPUT: "INVALID_INPUT",
  INVALID_ROLE: "INVALID_ROLE",
  EMAIL_TAKEN: "EMAIL_TAKEN",
  INVALID_CREDENTIALS: "INVALID_CREDENTIALS",
  ACCOUNT_INACTIVE: "ACCOUNT_INACTIVE",
} as const;

export interface PublicUser {
  id: string;
  email: string;
  name: string | null;
  role: UserRole;
  status: string;
  createdAt: Date;
}

export interface AuthResult {
  user: PublicUser;
  token: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  name?: string;
  role?: "PROFILE_OWNER" | "CUSTOMER";
}

export interface LoginInput {
  email: string;
  password: string;
}

const PUBLIC_USER_SELECT = {
  id: true,
  email: true,
  name: true,
  role: true,
  status: true,
  createdAt: true,
} as const;

const ALLOWED_REGISTER_ROLES = ["PROFILE_OWNER", "CUSTOMER"] as const;
type AllowedRegisterRole = (typeof ALLOWED_REGISTER_ROLES)[number];

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidRegisterRole(value: unknown): value is AllowedRegisterRole {
  return (
    typeof value === "string" &&
    (ALLOWED_REGISTER_ROLES as readonly string[]).includes(value)
  );
}

function isUniqueConstraintError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code: unknown }).code === "P2002"
  );
}

export async function registerUser(input: RegisterInput): Promise<AuthResult> {
  const email = normalizeEmail(input.email ?? "");
  const password = input.password ?? "";
  const name = input.name?.trim() || null;
  const requestedRole = input.role ?? "CUSTOMER";

  if (!isValidEmail(email)) {
    throw new AuthError(AuthErrorCodes.INVALID_INPUT, "Invalid email address");
  }
  if (password.length < 8) {
    throw new AuthError(
      AuthErrorCodes.INVALID_INPUT,
      "Password must be at least 8 characters",
    );
  }
  if (!isValidRegisterRole(requestedRole)) {
    throw new AuthError(
      AuthErrorCodes.INVALID_ROLE,
      "Role must be PROFILE_OWNER or CUSTOMER",
    );
  }

  const passwordHash = await hashPassword(password);

  let created;
  try {
    created = await prisma.user.create({
      data: {
        email,
        password: passwordHash,
        name,
        role: requestedRole,
      },
      select: PUBLIC_USER_SELECT,
    });
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      throw new AuthError(
        AuthErrorCodes.EMAIL_TAKEN,
        "An account with this email already exists",
      );
    }
    throw err;
  }

  const token = signAuthToken({ userId: created.id, role: created.role });

  return { user: created, token };
}

export async function loginUser(input: LoginInput): Promise<AuthResult> {
  const email = normalizeEmail(input.email ?? "");
  const password = input.password ?? "";

  if (!isValidEmail(email) || password.length === 0) {
    throw new AuthError(
      AuthErrorCodes.INVALID_CREDENTIALS,
      "Invalid email or password",
    );
  }

  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    throw new AuthError(
      AuthErrorCodes.INVALID_CREDENTIALS,
      "Invalid email or password",
    );
  }

  if (user.status !== "active") {
    throw new AuthError(
      AuthErrorCodes.ACCOUNT_INACTIVE,
      "Account is not active",
    );
  }

  const ok = await verifyPassword(password, user.password);
  if (!ok) {
    throw new AuthError(
      AuthErrorCodes.INVALID_CREDENTIALS,
      "Invalid email or password",
    );
  }

  const token = signAuthToken({ userId: user.id, role: user.role });

  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt,
    },
    token,
  };
}