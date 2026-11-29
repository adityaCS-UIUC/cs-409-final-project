import { profileComplete, type Profile } from '@bannerly/banner';
import type { User } from '../db';
import { env } from '../env';

export const profileOf = (u: User): Profile => ({ name: u.name, college: u.college, major: u.major, gradYear: u.gradYear });

export function publicUser(u: User) {
  const profile = profileOf(u);
  return { id: u.id, email: u.email, name: u.name, role: u.role, profile, profileComplete: profileComplete(profile), hasPassword: !!u.passwordHash, hasGoogle: !!u.googleId };
}
export type PublicUser = ReturnType<typeof publicUser>;

export const emailAllowed = (email: string) => email.toLowerCase().endsWith('@' + env.ALLOWED_EMAIL_DOMAIN.toLowerCase());
export const roleFor = (email: string) => (env.adminEmails.includes(email.toLowerCase()) ? 'ADMIN' : 'STUDENT') as 'ADMIN' | 'STUDENT';
