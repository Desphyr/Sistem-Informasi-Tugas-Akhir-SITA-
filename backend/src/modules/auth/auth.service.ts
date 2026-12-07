import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import type { UserRole } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { config } from "../../config/env.js";
import { auditService } from "../audit/audit.service.js";

export interface SafeUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  identifierNumber?: string | null;
  isActive?: boolean;
  createdAt: Date;
}

export interface AuthTokens {
  token: string;
  tokenType: string;
  expiresIn: string;
}

export interface LoginResult {
  user: SafeUser;
  tokens: AuthTokens;
}

export interface TokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}

// Dummy hash to defend against timing attacks when user is not found
const DUMMY_HASH = "$2a$10$abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ12";

export class AuthService {
  private readonly revokedTokens = new Map<string, number>();
  private readonly deactivatedUserIds = new Set<string>();

  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 10);
  }

  async comparePassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  revokeToken(token: string): void {
    const decoded = jwt.decode(token) as { exp?: number } | null;
    const expiresAtMs = decoded?.exp ? decoded.exp * 1000 : Date.now() + 24 * 60 * 60 * 1000;
    this.revokedTokens.set(token, expiresAtMs);
    this.pruneRevokedTokens();
  }

  isTokenRevoked(token: string): boolean {
    this.pruneRevokedTokens();
    return this.revokedTokens.has(token);
  }

  private pruneRevokedTokens(): void {
    const now = Date.now();
    for (const [storedToken, expMs] of this.revokedTokens.entries()) {
      if (expMs <= now) {
        this.revokedTokens.delete(storedToken);
      }
    }
  }

  markUserActiveState(userId: string, isActive: boolean): void {
    if (isActive) {
      this.deactivatedUserIds.delete(userId);
    } else {
      this.deactivatedUserIds.add(userId);
    }
  }

  isUserMarkedDeactivated(userId: string): boolean {
    return this.deactivatedUserIds.has(userId);
  }

  generateToken(user: SafeUser): AuthTokens {
    const payload: TokenPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const token = jwt.sign(payload, config.jwtSecret, {
      expiresIn: config.jwtExpiresIn,
    } as jwt.SignOptions);

    return {
      token,
      tokenType: "Bearer",
      expiresIn: config.jwtExpiresIn,
    };
  }

  verifyToken(token: string): TokenPayload {
    if (this.isTokenRevoked(token)) {
      const revokedError = new Error("Sesi login telah diakhiri. Silakan login kembali.");
      revokedError.name = "TokenRevokedError";
      throw revokedError;
    }
    return jwt.verify(token, config.jwtSecret) as TokenPayload;
  }

  async authenticateUser(identifierOrEmail: string, password: string): Promise<LoginResult> {
    const trimmed = identifierOrEmail.trim();
    const isEmail = trimmed.includes("@");

    const user = await prisma.user.findUnique({
      where: isEmail ? { email: trimmed.toLowerCase() } : { identifierNumber: trimmed },
    });

    if (!user || !user.passwordHash) {
      // Execute timing safe dummy compare
      await bcrypt.compare(password, DUMMY_HASH);
      throw new Error("Email atau kata sandi tidak valid.");
    }

    if (user.isActive === false) {
      throw new Error("Akun Anda telah dinonaktifkan. Silakan hubungi Administrator.");
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      throw new Error("Email atau kata sandi tidak valid.");
    }

    const safeUser: SafeUser = {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      identifierNumber: user.identifierNumber,
      isActive: user.isActive,
      createdAt: user.createdAt,
    };

    const tokens = this.generateToken(safeUser);

    // Catat event LOGIN ke audit log — tanpa password, token, atau hash
    await auditService.record({
      actorId: safeUser.id,
      entityType: "user",
      entityId: safeUser.id,
      action: "LOGIN",
      changes: {
        field: "session",
        oldValue: null,
        newValue: "AUTHENTICATED",
        description: "Pengguna berhasil login",
      },
    });

    return {
      user: safeUser,
      tokens,
    };
  }

  async getUserById(id: string): Promise<SafeUser | null> {
    const user = await prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      return null;
    }

    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      identifierNumber: user.identifierNumber,
      isActive: user.isActive,
      createdAt: user.createdAt,
    };
  }
}

export const authService = new AuthService();
