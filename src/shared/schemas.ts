import { z } from 'zod';

export const accountCreateSchema = z.object({
  name: z.string().trim().min(2, '账号名称至少 2 个字符').max(32, '账号名称最多 32 个字符'),
  pollIntervalSec: z.number().int().min(15).max(30).default(20),
  autoStart: z.boolean().default(true)
});

export const accountIdSchema = z.object({
  accountId: z.string().uuid()
});

export const activeHoursSchema = z.object({
  days: z.array(z.number().int().min(0).max(6)).max(7),
  start: z.string().regex(/^\d{2}:\d{2}$/),
  end: z.string().regex(/^\d{2}:\d{2}$/)
});

export const ruleUpsertSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(40),
  enabled: z.boolean().default(true),
  accountScope: z.array(z.string().uuid()).default([]),
  priority: z.number().int().min(1).max(999).default(100),
  keywords: z.array(z.string().trim().min(1)).min(1),
  activeHours: activeHoursSchema.nullable().default(null),
  replyMode: z.enum(['preset', 'ai', 'manual_only']),
  templateText: z.string().default('')
});

export const llmConfigSchema = z.object({
  baseUrl: z.string().trim().url(),
  apiKey: z.string().trim().min(1),
  model: z.string().trim().min(1),
  systemPrompt: z.string().trim().min(1),
  temperature: z.number().min(0).max(2).default(0.7),
  maxTokens: z.number().int().min(16).max(4096).default(512),
  timeoutMs: z.number().int().min(5000).max(120000).default(20000),
  enabled: z.boolean().default(true)
});

export const taskGenerateSchema = z.object({
  taskId: z.string().uuid()
});

export const taskSendSchema = z.object({
  taskId: z.string().uuid()
});

export const paginationSchema = z.object({
  accountId: z.string().uuid().optional(),
  limit: z.number().int().min(1).max(500).default(100)
});
