import { z } from 'zod';
import {
  AdCopyContent,
  CHANNEL_NAMES,
  LandingPageContent,
  RegistrationFormContent
} from '../types/domain';
import { env } from '../config/env';
import { TemplateGenerator } from './TemplateGenerator';
import {
  AdCopyInput,
  LandingPageInput,
  RegistrationFormInput,
  TextGenerator
} from './types';

const adCopyResponseSchema = z.object({
  kind: z.literal('AD_COPY'),
  channel: z.enum(CHANNEL_NAMES),
  primaryText: z.string().optional(),
  introText: z.string().optional(),
  hook: z.string().optional(),
  headline: z.string().min(1),
  description: z.string().min(1),
  callToAction: z.string().min(1)
});

const landingPageResponseSchema = z.object({
  kind: z.literal('LANDING_PAGE'),
  universityName: z.string().min(1),
  headline: z.string().min(1),
  subheadline: z.string().min(1),
  eventDescription: z.string().min(1),
  dateTimeLabel: z.string().min(1),
  programSummary: z.string().min(1),
  highlights: z.array(z.string().min(1)).min(2),
  ctaText: z.string().min(1),
  disclaimer: z.string()
});

const registrationFormResponseSchema = z.object({
  kind: z.literal('REGISTRATION_FORM'),
  formTitle: z.string().min(1),
  submitButtonText: z.string().min(1),
  privacyNote: z.string(),
  fields: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1),
        type: z.enum(['text', 'email', 'tel', 'select', 'checkbox']),
        required: z.boolean(),
        placeholder: z.string().optional(),
        options: z.array(z.string()).optional(),
        defaultChecked: z.boolean().optional(),
        disclosure: z.string().optional(),
        purpose: z.enum(['full_name', 'email', 'phone', 'program', 'email_consent', 'custom']).optional()
      })
    )
    .min(3)
});

/**
 * Optional LLM-backed generator compatible with OpenAI-style chat completions APIs.
 * Reads all credentials exclusively from environment variables and validates structured JSON output.
 * Gracefully handles timeouts/errors and optionally falls back to TemplateGenerator.
 */
export class LLMGenerator implements TextGenerator {
  readonly providerName = 'LLM' as const;
  private readonly fallback = new TemplateGenerator();

  private async requestJson<T>(systemPrompt: string, userPrompt: string, schema: z.ZodSchema<T>): Promise<T> {
    if (!env.llm.apiKey) {
      throw new Error('LLM_API_KEY is not configured.');
    }

    const endpoint = `${env.llm.baseUrl.replace(/\/$/, '')}/chat/completions`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.llm.apiKey}`
      },
      signal: AbortSignal.timeout(env.llm.timeoutMs),
      body: JSON.stringify({
        model: env.llm.model,
        temperature: 0.5,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ]
      })
    });

    if (!response.ok) {
      throw new Error(`LLM request failed with HTTP ${response.status}.`);
    }

    const json = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawContent = json.choices?.[0]?.message?.content;
    if (!rawContent) {
      throw new Error('LLM response did not contain message content.');
    }

    const parsed = JSON.parse(rawContent) as unknown;
    return schema.parse(parsed);
  }

  async generateAdCopy(input: AdCopyInput): Promise<AdCopyContent> {
    try {
      const system =
        'You generate compliant university admissions ad copy for Connected University. Return strict JSON matching the requested schema. Never promise guaranteed admission, jobs, placement, salary, or scholarships.';
      const user = `Generate ${input.channel} ad copy (kind: "AD_COPY") for: ${JSON.stringify(input)}. For Google Search Ads, headline <= 30 chars and description <= 90 chars.`;
      return await this.requestJson(system, user, adCopyResponseSchema);
    } catch (err) {
      if (env.llm.fallbackToTemplate) {
        console.warn('[LLMGenerator] Falling back to TemplateGenerator for ad copy:', (err as Error).message);
        return this.fallback.generateAdCopy(input);
      }
      throw err;
    }
  }

  async generateLandingPage(input: LandingPageInput): Promise<LandingPageContent> {
    try {
      const system =
        'You generate compliant university event landing page copy for Connected University. Return strict JSON with kind "LANDING_PAGE". Never promise guaranteed admission, jobs, placement, salary, or scholarships.';
      const user = `Generate landing page content for: ${JSON.stringify(input)}`;
      return await this.requestJson(system, user, landingPageResponseSchema);
    } catch (err) {
      if (env.llm.fallbackToTemplate) {
        console.warn('[LLMGenerator] Falling back to TemplateGenerator for landing page:', (err as Error).message);
        return this.fallback.generateLandingPage(input);
      }
      throw err;
    }
  }

  async generateRegistrationForm(input: RegistrationFormInput): Promise<RegistrationFormContent> {
    try {
      const system =
        'You generate compliant university event registration form JSON with kind "REGISTRATION_FORM". Include fullName, email, phone (optional), programOfInterest, and an unchecked emailConsent checkbox with clear disclosure.';
      const user = `Generate registration form JSON for: ${JSON.stringify(input)}`;
      return await this.requestJson(system, user, registrationFormResponseSchema);
    } catch (err) {
      if (env.llm.fallbackToTemplate) {
        console.warn(
          '[LLMGenerator] Falling back to TemplateGenerator for registration form:',
          (err as Error).message
        );
        return this.fallback.generateRegistrationForm(input);
      }
      throw err;
    }
  }
}
