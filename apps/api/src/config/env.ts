import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

// Load the repository-root .env for local development. Variables that are already set
// (from Docker, CI, or NODE_ENV=test set by Vitest) always win: loadEnvFile never
// overrides an existing value.
const here = path.dirname(fileURLToPath(import.meta.url));
const rootEnvFile = path.resolve(here, '../../../../.env');
if (fs.existsSync(rootEnvFile)) process.loadEnvFile(rootEnvFile);

const PLACEHOLDER_SECRET = 'replace-with-at-least-32-random-characters';

/** Free delivery from this subtotal (₹999 by default, as in .env.example); empty = never. */
const freeDeliveryThreshold = z
  .string()
  .default('99900')
  .transform((value) => (value.trim() === '' ? null : Number(value)))
  .pipe(z.number().int().min(0).nullable());

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),

    API_HOST: z.string().min(1).default('127.0.0.1'),
    API_PORT: z.coerce.number().int().min(1).max(65_535).default(4000),
    WEB_ORIGIN: z
      .string()
      .default('http://localhost:5173')
      .transform((value) =>
        value
          .split(',')
          .map((origin) => origin.trim().replace(/\/$/, ''))
          .filter(Boolean),
      )
      .pipe(z.array(z.url()).min(1)),
    TRUST_PROXY: z.string().default('1'),

    SESSION_SECRET: z.string().min(32, 'SESSION_SECRET must be at least 32 characters long'),
    SESSION_COOKIE_NAME: z
      .string()
      .regex(/^[\w.-]+$/)
      .default('eo.sid'),
    SESSION_TTL_MINUTES: z.coerce
      .number()
      .int()
      .min(5)
      .max(60 * 24 * 30)
      .default(60 * 24 * 7),
    COOKIE_SECURE: z.stringbool().optional(),

    DB_HOST: z.string().min(1).default('127.0.0.1'),
    DB_PORT: z.coerce.number().int().min(1).max(65_535).default(3307),
    DB_USER: z.string().min(1),
    DB_PASSWORD: z.string(),
    DB_NAME: z.string().regex(/^\w+$/).default('ember_olive'),
    DB_TEST_NAME: z.string().regex(/^\w+$/).default('ember_olive_test'),
    DB_CONNECTION_LIMIT: z.coerce.number().int().min(1).max(100).default(10),

    CURRENCY: z.string().length(3).default('INR'),
    LOCALE: z.string().min(2).default('en-IN'),
    TAX_RATE_BPS: z.coerce.number().int().min(0).max(5_000).default(500),
    DELIVERY_FEE_MINOR: z.coerce.number().int().min(0).default(4_900),
    FREE_DELIVERY_THRESHOLD_MINOR: freeDeliveryThreshold,
    MIN_ORDER_SUBTOTAL_MINOR: z.coerce.number().int().min(0).default(29_900),
    ESTIMATED_DELIVERY_MINUTES: z.coerce.number().int().min(5).max(240).default(35),
    /** The restaurant's UTC offset, used for "today" and daily dashboard buckets (IST = 330). */
    RESTAURANT_UTC_OFFSET_MINUTES: z.coerce.number().int().min(-720).max(840).default(330),

    RATE_LIMIT_AUTH_MAX: z.coerce.number().int().min(1).default(20),
    RATE_LIMIT_API_MAX: z.coerce.number().int().min(10).default(600),
  })
  .superRefine((value, ctx) => {
    if (value.NODE_ENV === 'production' && value.SESSION_SECRET === PLACEHOLDER_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['SESSION_SECRET'],
        message: 'Set a real random SESSION_SECRET before running in production',
      });
    }
  });

export type Env = z.output<typeof envSchema>;

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const problems = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    console.error(
      `\nInvalid environment configuration:\n${problems}\n\nSee .env.example for every option.\n`,
    );
    process.exit(1);
  }
  return parsed.data;
}

export const env = loadEnv();

const isTest = env.NODE_ENV === 'test';

export const config = {
  isProduction: env.NODE_ENV === 'production',
  isTest,
  host: env.API_HOST,
  port: env.API_PORT,
  webOrigins: env.WEB_ORIGIN,
  trustProxy: /^\d+$/.test(env.TRUST_PROXY) ? Number(env.TRUST_PROXY) : env.TRUST_PROXY,
  logLevel: isTest ? 'silent' : env.LOG_LEVEL,
  session: {
    secret: env.SESSION_SECRET,
    cookieName: env.SESSION_COOKIE_NAME,
    ttlMs: env.SESSION_TTL_MINUTES * 60_000,
    secureCookie: env.COOKIE_SECURE ?? env.NODE_ENV === 'production',
  },
  db: {
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    // Tests always run against the dedicated, disposable test database.
    database: isTest ? env.DB_TEST_NAME : env.DB_NAME,
    connectionLimit: env.DB_CONNECTION_LIMIT,
  },
  pricing: {
    currency: env.CURRENCY,
    locale: env.LOCALE,
    taxRateBps: env.TAX_RATE_BPS,
    deliveryFeeMinor: env.DELIVERY_FEE_MINOR,
    freeDeliveryThresholdMinor: env.FREE_DELIVERY_THRESHOLD_MINOR,
    minOrderSubtotalMinor: env.MIN_ORDER_SUBTOTAL_MINOR,
    estimatedDeliveryMinutes: env.ESTIMATED_DELIVERY_MINUTES,
  },
  restaurantUtcOffsetMinutes: env.RESTAURANT_UTC_OFFSET_MINUTES,
  rateLimit: {
    authMax: isTest ? 1_000 : env.RATE_LIMIT_AUTH_MAX,
    apiMax: isTest ? 100_000 : env.RATE_LIMIT_API_MAX,
  },
} as const;

export type AppConfig = typeof config;
