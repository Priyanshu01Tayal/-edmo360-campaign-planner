import {
  AdCopyContent,
  AssetContent,
  AssetEntity,
  ChannelName,
  LandingPageContent,
  RegistrationFormContent,
  ValidationIssue
} from '../types/domain';
import { CHANNEL_SPECS } from './channelConfig';

export interface ValidationResult {
  valid: boolean;
  errors: ValidationIssue[];
}

export interface ProhibitedPattern {
  code: string;
  label: string;
  regex: RegExp;
}

/**
 * Rule-based demo compliance checks for misleading university admissions/outcome promises.
 * NOTE: These heuristic checks do NOT constitute complete legal or regulatory compliance.
 */
export const PROHIBITED_CLAIM_PATTERNS: ProhibitedPattern[] = [
  {
    code: 'PROHIBITED_GUARANTEED_ADMISSION',
    label: 'Guaranteed admission claim',
    regex: /\b(guarantee[ds]?|100\s*%|assured|certain)\s+(?:\w+\s+){0,2}(admission|acceptance|admittance|enrollment)\b/i
  },
  {
    code: 'PROHIBITED_ADMISSION_ASSURED',
    label: 'Admission assured claim',
    regex: /\b(admission|acceptance|enrollment|admittance)\s+(?:\w+\s+){0,2}(guarantee[ds]?|assured|100\s*%|certain)\b/i
  },
  {
    code: 'PROHIBITED_GUARANTEED_JOB',
    label: 'Guaranteed job or employment claim',
    regex: /\b(guarantee[ds]?|100\s*%|assured)\s+(?:\w+\s+){0,2}(job|jobs|employment|hire|hiring|offer|offers)\b/i
  },
  {
    code: 'PROHIBITED_JOB_GUARANTEE',
    label: 'Job guarantee phrasing',
    regex: /\b(job|employment)\s+guarantee[ds]?\b/i
  },
  {
    code: 'PROHIBITED_GUARANTEED_PLACEMENT',
    label: 'Guaranteed placement claim',
    regex: /\b(guarantee[ds]?|100\s*%|assured)\s+(?:\w+\s+){0,2}placement(s)?\b|\bplacement\s+guarantee[ds]?\b/i
  },
  {
    code: 'PROHIBITED_GUARANTEED_SALARY',
    label: 'Guaranteed salary or pay claim',
    regex: /\b(guarantee[ds]?|100\s*%|assured)\s+(?:\w+\s+){0,2}(salary|salaries|income|pay|compensation|raise)\b|\bsalary\s+guarantee[ds]?\b/i
  },
  {
    code: 'PROHIBITED_GUARANTEED_SCHOLARSHIP',
    label: 'Guaranteed scholarship or aid claim',
    regex: /\b(guarantee[ds]?|100\s*%|assured)\s+(?:\w+\s+){0,2}(scholarship|scholarships|financial\s+aid|grant|tuition\s+waiver)\b/i
  },
  {
    code: 'PROHIBITED_GUARANTEED_CAREER_OUTCOME',
    label: 'Guaranteed career outcome claim',
    regex: /\b(guarantee[ds]?|100\s*%|assured)\s+(?:\w+\s+){0,2}(career\s+outcome(s)?|promotion(s)?|success)\b/i
  }
];

function normalizeText(value: string): string {
  return value
    .normalize('NFKC')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

export function findProhibitedClaims(field: string, value: string | undefined): ValidationIssue[] {
  if (!value || typeof value !== 'string') return [];
  const normalized = normalizeText(value);
  const issues: ValidationIssue[] = [];
  const seenCodes = new Set<string>();

  for (const pattern of PROHIBITED_CLAIM_PATTERNS) {
    if (pattern.regex.test(normalized) && !seenCodes.has(pattern.code)) {
      seenCodes.add(pattern.code);
      const match = normalized.match(pattern.regex)?.[0] || '';
      issues.push({
        field,
        code: pattern.code,
        message: `Prohibited claim detected ("${match}"): ${pattern.label} is not allowed in admissions marketing copy.`
      });
    }
  }
  return issues;
}

function checkCharLimit(
  field: string,
  label: string,
  value: string | undefined,
  maxLength: number,
  required = true
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const text = (value ?? '').trim();

  if (required && text.length === 0) {
    issues.push({
      field,
      code: 'FIELD_REQUIRED',
      message: `${label} is required.`
    });
    return issues;
  }

  if (text.length > maxLength) {
    issues.push({
      field,
      code: 'CHAR_LIMIT_EXCEEDED',
      message: `${label} must be ${maxLength} characters or fewer (currently ${text.length}).`
    });
  }
  return issues;
}

export function validateAdCopy(content: AdCopyContent, channel: ChannelName): ValidationIssue[] {
  const spec = CHANNEL_SPECS[channel];
  const errors: ValidationIssue[] = [];

  errors.push(...checkCharLimit('headline', `${channel} headline`, content.headline, spec.limits.headline, true));
  errors.push(
    ...checkCharLimit('description', `${channel} description`, content.description, spec.limits.description, true)
  );
  errors.push(
    ...checkCharLimit('callToAction', `${channel} call to action`, content.callToAction, spec.limits.callToAction, true)
  );

  if (spec.leadField && spec.limits[spec.leadField]) {
    const val = content[spec.leadField];
    const maxLen = spec.limits[spec.leadField] as number;
    errors.push(...checkCharLimit(spec.leadField, `${channel} ${spec.leadFieldLabel}`, val, maxLen, true));
    errors.push(...findProhibitedClaims(spec.leadField, val));
  }

  errors.push(...findProhibitedClaims('headline', content.headline));
  errors.push(...findProhibitedClaims('description', content.description));
  errors.push(...findProhibitedClaims('callToAction', content.callToAction));

  return errors;
}

export function validateLandingPage(content: LandingPageContent): ValidationIssue[] {
  const errors: ValidationIssue[] = [];

  errors.push(...checkCharLimit('universityName', 'University name', content.universityName, 120, true));
  errors.push(...checkCharLimit('headline', 'Landing page headline', content.headline, 120, true));
  errors.push(...checkCharLimit('subheadline', 'Landing page subheadline', content.subheadline, 220, true));
  errors.push(...checkCharLimit('eventDescription', 'Event description', content.eventDescription, 1200, true));
  errors.push(...checkCharLimit('dateTimeLabel', 'Date and time label', content.dateTimeLabel, 120, true));
  errors.push(...checkCharLimit('programSummary', 'Program summary', content.programSummary, 600, true));
  errors.push(...checkCharLimit('ctaText', 'CTA button text', content.ctaText, 50, true));

  if (!Array.isArray(content.highlights) || content.highlights.filter((h) => h.trim().length > 0).length < 2) {
    errors.push({
      field: 'highlights',
      code: 'HIGHLIGHTS_REQUIRED',
      message: 'Landing page must include at least 2 non-empty event highlights.'
    });
  }

  errors.push(...findProhibitedClaims('headline', content.headline));
  errors.push(...findProhibitedClaims('subheadline', content.subheadline));
  errors.push(...findProhibitedClaims('eventDescription', content.eventDescription));
  errors.push(...findProhibitedClaims('programSummary', content.programSummary));
  errors.push(...findProhibitedClaims('ctaText', content.ctaText));
  errors.push(...findProhibitedClaims('disclaimer', content.disclaimer));

  if (Array.isArray(content.highlights)) {
    content.highlights.forEach((h, idx) => {
      errors.push(...findProhibitedClaims(`highlights[${idx}]`, h));
    });
  }

  return errors;
}

export function validateRegistrationForm(content: RegistrationFormContent): ValidationIssue[] {
  const errors: ValidationIssue[] = [];

  errors.push(...checkCharLimit('formTitle', 'Form title', content.formTitle, 120, true));
  errors.push(...checkCharLimit('submitButtonText', 'Submit button text', content.submitButtonText, 50, true));
  errors.push(...findProhibitedClaims('formTitle', content.formTitle));
  errors.push(...findProhibitedClaims('privacyNote', content.privacyNote));

  const fields = Array.isArray(content.fields) ? content.fields : [];

  const hasName = fields.some((f) => f.purpose === 'full_name' || f.id === 'fullName');
  const hasEmail = fields.some((f) => f.purpose === 'email' || f.id === 'email');
  if (!hasName) {
    errors.push({
      field: 'fields',
      code: 'MISSING_NAME_FIELD',
      message: 'Registration form must include a Full Name field.'
    });
  }
  if (!hasEmail) {
    errors.push({
      field: 'fields',
      code: 'MISSING_EMAIL_FIELD',
      message: 'Registration form must include an Email Address field.'
    });
  }

  const consentField = fields.find(
    (f) => f.purpose === 'email_consent' || f.id === 'emailConsent' || /consent/i.test(f.id)
  );

  if (!consentField) {
    errors.push({
      field: 'fields.emailConsent',
      code: 'MISSING_EMAIL_CONSENT',
      message: 'Registration form must include an email communication consent field.'
    });
  } else {
    if (consentField.type !== 'checkbox') {
      errors.push({
        field: 'fields.emailConsent.type',
        code: 'CONSENT_NOT_CHECKBOX',
        message: 'Email communication consent field must be a checkbox.'
      });
    }
    const disclosure = (consentField.disclosure ?? '').trim();
    if (disclosure.length < 15) {
      errors.push({
        field: 'fields.emailConsent.disclosure',
        code: 'CONSENT_DISCLOSURE_MISSING',
        message: 'Email communication consent checkbox must include a clear disclosure statement (min 15 characters).'
      });
    }
    if (consentField.defaultChecked === true) {
      errors.push({
        field: 'fields.emailConsent.defaultChecked',
        code: 'CONSENT_PRESELECTED',
        message: 'Email communication consent checkbox must NOT be preselected by default.'
      });
    }
    errors.push(...findProhibitedClaims('fields.emailConsent.label', consentField.label));
    errors.push(...findProhibitedClaims('fields.emailConsent.disclosure', consentField.disclosure));
  }

  for (const field of fields) {
    if (field.purpose !== 'email_consent') {
      errors.push(...findProhibitedClaims(`fields.${field.id}.label`, field.label));
    }
  }

  return errors;
}

export function validateAssetContent(
  content: AssetContent,
  channel: ChannelName | null
): ValidationResult {
  let errors: ValidationIssue[] = [];

  if (content.kind === 'AD_COPY') {
    if (!channel) {
      errors.push({
        field: 'channel',
        code: 'MISSING_CHANNEL',
        message: 'Ad copy asset must specify a valid channel.'
      });
    } else {
      errors = validateAdCopy(content, channel);
    }
  } else if (content.kind === 'LANDING_PAGE') {
    errors = validateLandingPage(content);
  } else if (content.kind === 'REGISTRATION_FORM') {
    errors = validateRegistrationForm(content);
  } else {
    errors.push({
      field: 'content',
      code: 'UNKNOWN_ASSET_KIND',
      message: 'Unsupported asset content type.'
    });
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

export function validateAssetEntity(asset: AssetEntity): ValidationResult {
  return validateAssetContent(asset.content, asset.channel);
}
