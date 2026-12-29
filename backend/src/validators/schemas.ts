import { z } from 'zod';
import {
  ACADEMIC_PROGRAMS,
  CHANNEL_NAMES,
  EVENT_TYPES
} from '../types/domain';

export const loginSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address.'),
  password: z.string().min(1, 'Password is required.')
});

export function isValidFutureOrTodayDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  // Allow dates from today onwards in UTC (subtract 1 day buffer for timezone differences)
  const today = new Date();
  const minDate = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - 1));
  return parsed >= minDate;
}

export const eventBriefSchema = z.object({
  eventType: z.enum(EVENT_TYPES, {
    errorMap: () => ({ message: 'Select a valid event type.' })
  }),
  program: z.enum(ACADEMIC_PROGRAMS, {
    errorMap: () => ({ message: 'Select a valid academic program.' })
  }),
  title: z
    .string()
    .trim()
    .min(5, 'Event title must be at least 5 characters.')
    .max(120, 'Event title must be 120 characters or fewer.'),
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Event date must use YYYY-MM-DD format.')
    .refine(isValidFutureOrTodayDate, 'Event date must be today or in the future.'),
  time: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Event time must use 24-hour HH:mm format.'),
  timeZone: z
    .string()
    .trim()
    .min(2, 'Time zone is required.')
    .max(60, 'Time zone is too long.'),
  targetAudience: z
    .string()
    .trim()
    .min(8, 'Target audience description must be at least 8 characters.')
    .max(300, 'Target audience must be 300 characters or fewer.'),
  registrationGoal: z.coerce
    .number()
    .int('Registration goal must be a whole number.')
    .min(1, 'Registration goal must be greater than 0.')
    .max(50000, 'Registration goal must be 50,000 or fewer.'),
  paidBudget: z.coerce
    .number()
    .finite('Paid budget must be a valid number.')
    .min(100, 'Paid advertising budget must be at least $100.')
    .max(1000000, 'Paid advertising budget must be $1,000,000 or less.')
});

export const updatePlanSchema = z.object({
  selectedChannels: z
    .array(
      z.object({
        channel: z.enum(CHANNEL_NAMES),
        budget: z.coerce
          .number()
          .finite('Budget must be a valid number.')
          .nonnegative('Budget cannot be negative.'),
        audience: z.string().trim().max(300).optional(),
        reason: z.string().trim().max(400).optional()
      })
    )
    .max(CHANNEL_NAMES.length),
  expectedVersion: z.coerce.number().int().positive().optional()
});

export const approvePlanSchema = z.object({
  selectedChannels: z
    .array(
      z.object({
        channel: z.enum(CHANNEL_NAMES),
        budget: z.coerce
          .number()
          .finite('Budget must be a valid number.'),
        audience: z.string().trim().max(300).optional(),
        reason: z.string().trim().max(400).optional()
      })
    )
    .optional(),
  expectedVersion: z.coerce.number().int().positive().optional(),
  confirmed: z.boolean().optional()
});

const adCopyContentSchema = z.object({
  kind: z.literal('AD_COPY'),
  channel: z.enum(CHANNEL_NAMES),
  primaryText: z.string().optional(),
  introText: z.string().optional(),
  hook: z.string().optional(),
  headline: z.string(),
  description: z.string(),
  callToAction: z.string()
});

const landingPageContentSchema = z.object({
  kind: z.literal('LANDING_PAGE'),
  universityName: z.string(),
  headline: z.string(),
  subheadline: z.string(),
  eventDescription: z.string(),
  dateTimeLabel: z.string(),
  programSummary: z.string(),
  highlights: z.array(z.string()),
  ctaText: z.string(),
  disclaimer: z.string()
});

const registrationFormFieldSchema = z.object({
  id: z.string().min(1),
  label: z.string(),
  type: z.enum(['text', 'email', 'tel', 'select', 'checkbox']),
  required: z.boolean(),
  placeholder: z.string().optional(),
  options: z.array(z.string()).optional(),
  defaultChecked: z.boolean().optional(),
  disclosure: z.string().optional(),
  purpose: z.enum(['full_name', 'email', 'phone', 'program', 'email_consent', 'custom']).optional()
});

const registrationFormContentSchema = z.object({
  kind: z.literal('REGISTRATION_FORM'),
  formTitle: z.string(),
  submitButtonText: z.string(),
  privacyNote: z.string(),
  fields: z.array(registrationFormFieldSchema)
});

export const updateAssetSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  content: z.discriminatedUnion('kind', [
    adCopyContentSchema,
    landingPageContentSchema,
    registrationFormContentSchema
  ]),
  expectedRevision: z.coerce.number().int().positive().optional()
});

export const approveAssetSchema = z.object({
  expectedRevision: z.coerce.number().int().positive().optional()
});

export const rejectAssetSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, 'Please provide a brief reason for requesting changes.')
    .max(500, 'Reason must be 500 characters or fewer.'),
  expectedRevision: z.coerce.number().int().positive().optional()
});

export const launchCampaignSchema = z.object({
  confirmed: z.literal(true, {
    errorMap: () => ({ message: 'Explicit launch confirmation is required.' })
  }),
  expectedVersion: z.coerce.number().int().positive().optional()
});

export const assistantMessageSchema = z.object({
  message: z.string().trim().min(3, 'Please enter a message.').max(600),
  draftBrief: z.record(z.unknown()).optional(),
  createCampaign: z.boolean().optional()
});
