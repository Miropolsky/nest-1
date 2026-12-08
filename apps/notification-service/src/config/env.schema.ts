import { z } from 'zod';

const positiveInt = z.coerce.number().int().positive();

function withDefault(raw: unknown, fallback: string): unknown {
  if (raw === undefined || raw === null || raw === '') {
    return fallback;
  }
  return raw;
}

function isRedisUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'redis:' || url.protocol === 'rediss:';
  } catch {
    return false;
  }
}

const envSchema = z.object({
  NOTIFICATION_PORT: z.preprocess(
    (value) => withDefault(value, '3001'),
    positiveInt,
  ),
  JWT_SECRET: z.string().min(1),
  INTERNAL_API_KEY: z.string().min(16),
  KAFKA_BROKERS: z.preprocess(
    (value) => withDefault(value, 'localhost:9092'),
    z.string().min(1),
  ),
  REDIS_URL: z.preprocess(
    (value) => withDefault(value, 'redis://localhost:6379'),
    z
      .string()
      .min(1)
      .refine(isRedisUrl, 'REDIS_URL must be a redis:// or rediss:// URL'),
  ),
  MONGO_URI: z.preprocess(
    (value) =>
      withDefault(
        value,
        'mongodb://nestuser:nestpass@localhost:27017/notifications?authSource=admin',
      ),
    z.string().min(1),
  ),
  PROCESSED_EVENT_TTL_MS: z.preprocess(
    (value) => withDefault(value, '86400000'),
    positiveInt,
  ),
  PROCESSED_EVENT_LOCK_MS: z.preprocess(
    (value) => withDefault(value, '120000'),
    positiveInt,
  ),
});

export type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | undefined;

export function getEnv(
  env: NodeJS.ProcessEnv | Record<string, unknown> = process.env,
): Env {
  if (cachedEnv && env === process.env) {
    return cachedEnv;
  }

  const parsed = envSchema.parse(env);
  if (env === process.env) {
    cachedEnv = parsed;
  }
  return parsed;
}

export function validateEnv(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const parsed = envSchema.safeParse(config);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment variables: ${details}`);
  }

  cachedEnv = parsed.data;
  return config;
}

export function resetEnvCache(): void {
  cachedEnv = undefined;
}
