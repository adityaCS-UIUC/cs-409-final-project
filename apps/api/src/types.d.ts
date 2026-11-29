import type { User as DbUser } from './generated/prisma/client';

declare global {
  namespace Express {
    // Passport attaches the signed-in user here.
    interface User extends DbUser {}
  }
}
export {};
