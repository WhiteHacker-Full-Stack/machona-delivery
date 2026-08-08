import { config } from 'dotenv';
import { z } from 'zod';

config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(16),
  CORS_ORIGIN: z.string().default('*'),
  ORDER_SIMULATION_MODE: z
    .enum(['accepted', 'rejected', 'mixed'])
    .default('accepted'),
});

export const env = envSchema.parse(process.env);
