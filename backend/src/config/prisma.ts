import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient();

const PRISMA_DELEGATE_FN_SOURCE = prisma.user.findUnique.toString();

export function isUnmockedPrismaMethod(delegate: object, methodName: string): boolean {
  const record = delegate as Record<string, unknown>;
  const firstRead = record[methodName];
  const secondRead = record[methodName];
  if (firstRead !== secondRead) {
    return true;
  }
  if (typeof firstRead !== "function") {
    return false;
  }
  return (
    firstRead.name.startsWith("bound ") ||
    firstRead.toString() === PRISMA_DELEGATE_FN_SOURCE
  );
}
