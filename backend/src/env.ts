import path from 'node:path';
import dotenv from 'dotenv';
import {z}  from 'zod';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const schema = z.object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().default(5000),
    DATABASE_URL: z.string().min(1),
    JWT_SECRET: z.string().min(32),
    GEMINI_API_KEY: z.string().min(1),
    EMBEDDING_DIMENSIONS: z.coerce.number().default(768),
    EMBEDDING_MODEL: z.string().default('gemini-embedding-001'),
    RETRIEVAL_CONFIDENCE_THRESHOLD: z.coerce.number().default(0.35),
});

export const env = schema.parse(process.env);   