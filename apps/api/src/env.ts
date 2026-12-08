import 'dotenv/config';
import { BRAND } from '@bannerly/banner';
import { z } from 'zod';

const Env = z.object({
  NODE_ENV: z.string().default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  WEB_URL: z.url().default('http://localhost:5173'),
  API_URL: z.url().default('http://localhost:4000'),
  GOOGLE_CLIENT_ID: z.string().trim().optional(),
  GOOGLE_CLIENT_SECRET: z.string().trim().optional(),
  ALLOWED_EMAIL_DOMAIN: z.string().trim().transform((s) => s.replace(/^@+/, '').toLowerCase()).default(BRAND.emailDomain),
  ADMIN_EMAILS: z.string().default(''),
  RENDER_BASE_URL: z.union([z.url(), z.literal('')]).optional(),
});

const parsed = Env.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment:\n' + z.prettifyError(parsed.error));
  process.exit(1);
}
const e = parsed.data;
export const env = {
  ...e,
  isProd: e.NODE_ENV === 'production',
  adminEmails: e.ADMIN_EMAILS.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
  googleEnabled: !!(e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET),
  renderBaseUrl: e.RENDER_BASE_URL || e.WEB_URL,
};
