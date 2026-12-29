import {
  ACADEMIC_PROGRAMS,
  AcademicProgram,
  EVENT_TYPES,
  EventBrief,
  EventType
} from '../types/domain';
import { eventBriefSchema } from '../validators/schemas';

export interface AssistantDraft {
  eventType?: EventType;
  program?: AcademicProgram;
  title?: string;
  date?: string;
  time?: string;
  timeZone?: string;
  targetAudience?: string;
  registrationGoal?: number;
  paidBudget?: number;
}

export interface AssistantResponse {
  reply: string;
  extractedBrief: AssistantDraft;
  missingFields: string[];
  readyToCreate: boolean;
  completeBrief?: EventBrief;
}

const MONTH_MAP: Record<string, number> = {
  january: 1,
  jan: 1,
  february: 2,
  feb: 2,
  march: 3,
  mar: 3,
  april: 4,
  apr: 4,
  may: 5,
  june: 6,
  jun: 6,
  july: 7,
  jul: 7,
  august: 8,
  aug: 8,
  september: 9,
  sep: 9,
  sept: 9,
  october: 10,
  oct: 10,
  november: 11,
  nov: 11,
  december: 12,
  dec: 12
};

function parseBudget(text: string): number | undefined {
  const dollarMatch = text.match(/\$\s*([\d,]+(?:\.\d{1,2})?)\s*(k)?/i);
  if (dollarMatch) {
    const base = Number(dollarMatch[1].replace(/,/g, ''));
    if (Number.isFinite(base)) return dollarMatch[2] ? base * 1000 : base;
  }
  const usdMatch = text.match(/([\d,]+)\s*(?:usd|dollars?)/i);
  if (usdMatch) {
    const base = Number(usdMatch[1].replace(/,/g, ''));
    if (Number.isFinite(base)) return base;
  }
  return undefined;
}

function parseGoal(text: string): number | undefined {
  const match = text.match(/(\d[\d,]*)\s*(?:registrations?|attendees?|sign[- ]?ups?|rsvps?|leads?)/i);
  if (match) {
    const n = Number(match[1].replace(/,/g, ''));
    if (Number.isInteger(n) && n > 0) return n;
  }
  return undefined;
}

function parseDate(text: string): string | undefined {
  const iso = text.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (iso) return iso[1];

  const monthDay = text.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(\d{4}))?\b/i
  );
  if (monthDay) {
    const month = MONTH_MAP[monthDay[1].toLowerCase()];
    const day = Number(monthDay[2]);
    if (month && day >= 1 && day <= 31) {
      const now = new Date();
      let year = monthDay[3] ? Number(monthDay[3]) : now.getUTCFullYear();
      const candidate = new Date(Date.UTC(year, month - 1, day));
      if (!monthDay[3] && candidate < new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))) {
        year += 1;
      }
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }
  return undefined;
}

function parseTime(text: string): string | undefined {
  const ampm = text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  if (ampm) {
    let h = Number(ampm[1]);
    const m = ampm[2] ? Number(ampm[2]) : 0;
    const isPm = ampm[3].toLowerCase() === 'pm';
    if (h >= 1 && h <= 12 && m >= 0 && m <= 59) {
      if (isPm && h < 12) h += 12;
      if (!isPm && h === 12) h = 0;
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }
  }
  const h24 = text.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (h24) return `${String(Number(h24[1])).padStart(2, '0')}:${h24[2]}`;
  return undefined;
}

function parseTimeZone(text: string): string | undefined {
  if (/\b(EST|EDT|ET|Eastern)\b/i.test(text)) return 'America/New_York (ET)';
  if (/\b(CST|CDT|CT|Central)\b/i.test(text)) return 'America/Chicago (CT)';
  if (/\b(MST|MDT|MT|Mountain)\b/i.test(text)) return 'America/Denver (MT)';
  if (/\b(PST|PDT|PT|Pacific)\b/i.test(text)) return 'America/Los_Angeles (PT)';
  return undefined;
}

function parseEventType(text: string): EventType | undefined {
  const lower = text.toLowerCase();
  if (lower.includes('virtual open house')) return 'Virtual Open House';
  if (lower.includes('campus open house')) return 'Campus Open House';
  if (lower.includes('open house')) return 'Virtual Open House';
  if (lower.includes('application workshop') || lower.includes('workshop')) return 'Application Workshop';
  if (lower.includes('information session') || lower.includes('info session')) return 'Information Session';
  if (lower.includes('webinar')) return 'Webinar';
  return undefined;
}

function parseProgram(text: string): AcademicProgram | undefined {
  const lower = text.toLowerCase();
  if (lower.includes('online mba') || lower.includes('mba')) return 'Online MBA';
  if (lower.includes('data science') || lower.includes('msds')) return 'MS Data Science';
  if (lower.includes('computer science') || lower.includes('mscs') || /\bcs\b/.test(lower)) return 'MS Computer Science';
  if (lower.includes('bachelor of business') || /\bbba\b/.test(lower)) {
    return 'Bachelor of Business Administration';
  }
  return undefined;
}

function parseAudience(text: string): string | undefined {
  const match = text.match(/(?:targeting|for\s+audience|audience[:\s]+)([^.,;\n]+)/i);
  if (match && match[1].trim().length >= 8) return match[1].trim();
  return undefined;
}

const DEFAULT_AUDIENCES: Record<AcademicProgram, string> = {
  'Online MBA': 'Working professionals with 3+ years experience seeking career advancement',
  'MS Computer Science': 'Software engineers and STEM graduates interested in graduate computing',
  'MS Data Science': 'Analysts, developers, and quantitative professionals exploring AI & analytics',
  'Bachelor of Business Administration': 'Incoming undergraduates and transfer students pursuing business degrees',
  Other: 'Prospective Connected University students exploring flexible degree options'
};

/**
 * Rule-based campaign planning assistant (stretch feature).
 * Parses event briefs from natural language without requiring an LLM API key,
 * asks for missing required details, and NEVER bypasses server approval gates.
 */
export function processAssistantMessage(
  message: string,
  previousDraft: AssistantDraft = {}
): AssistantResponse {
  const draft: AssistantDraft = { ...previousDraft };

  const eventType = parseEventType(message);
  if (eventType && EVENT_TYPES.includes(eventType)) draft.eventType = eventType;

  const program = parseProgram(message);
  if (program && ACADEMIC_PROGRAMS.includes(program)) draft.program = program;

  const date = parseDate(message);
  if (date) draft.date = date;

  const time = parseTime(message);
  if (time) draft.time = time;

  const timeZone = parseTimeZone(message);
  if (timeZone) draft.timeZone = timeZone;

  const budget = parseBudget(message);
  if (budget !== undefined) draft.paidBudget = budget;

  const goal = parseGoal(message);
  if (goal !== undefined) draft.registrationGoal = goal;

  const audience = parseAudience(message);
  if (audience) draft.targetAudience = audience;

  // Fill sensible defaults once core type/program exist
  if (!draft.title && draft.program && draft.eventType) {
    draft.title = `${draft.program} ${draft.eventType}`;
  }
  if (!draft.timeZone && (draft.date || draft.time)) {
    draft.timeZone = 'America/New_York (ET)';
  }
  if (!draft.targetAudience && draft.program) {
    draft.targetAudience = DEFAULT_AUDIENCES[draft.program];
  }

  const missingLabels: string[] = [];
  if (!draft.eventType) missingLabels.push('event type (Webinar, Virtual Open House, etc.)');
  if (!draft.program) missingLabels.push('academic program (Online MBA, MS Computer Science, etc.)');
  if (!draft.date) missingLabels.push('event date (e.g., 2027-01-14 or January 14)');
  if (!draft.time) missingLabels.push('event time (e.g., 6:00 PM)');
  if (!draft.paidBudget) missingLabels.push('paid advertising budget (e.g., $4,000)');
  if (!draft.registrationGoal) missingLabels.push('registration goal (e.g., 180 registrations)');

  if (missingLabels.length > 0) {
    return {
      reply: `I captured what you shared so far${draft.program ? ` for ${draft.program}` : ''}. To prepare your event brief and channel recommendations, please provide: ${missingLabels.join(', ')}.`,
      extractedBrief: draft,
      missingFields: missingLabels,
      readyToCreate: false
    };
  }

  const validation = eventBriefSchema.safeParse(draft);
  if (!validation.success) {
    const issueMsg = validation.error.issues.map((i) => i.message).join(' ');
    return {
      reply: `A few details need adjustment before I can create the campaign: ${issueMsg}`,
      extractedBrief: draft,
      missingFields: validation.error.issues.map((i) => i.path.join('.')),
      readyToCreate: false
    };
  }

  return {
    reply: `Your brief is complete for "${validation.data.title}" on ${validation.data.date} at ${validation.data.time} (${validation.data.timeZone}), targeting ${validation.data.registrationGoal} registrations with a $${validation.data.paidBudget.toLocaleString()} paid budget. Click "Create Draft & Generate Recommendations" below to run the planner. Plan approval and launch still require your explicit confirmation.`,
    extractedBrief: validation.data,
    missingFields: [],
    readyToCreate: true,
    completeBrief: validation.data
  };
}
