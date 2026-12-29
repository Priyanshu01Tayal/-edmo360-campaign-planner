import {
  ACADEMIC_PROGRAMS,
  AdCopyContent,
  ChannelName,
  LandingPageContent,
  RegistrationFormContent
} from '../types/domain';
import {
  AdCopyInput,
  LandingPageInput,
  RegistrationFormInput,
  TextGenerator
} from './types';

function truncateClean(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen).trim();
  const lastSpace = sliced.lastIndexOf(' ');
  return lastSpace > Math.floor(maxLen * 0.6) ? sliced.slice(0, lastSpace).trim() : sliced;
}

function shortProgramName(program: string): string {
  const map: Record<string, string> = {
    'Online MBA': 'Online MBA',
    'MS Computer Science': 'MSCS',
    'MS Data Science': 'MS Data Sci',
    'Bachelor of Business Administration': 'BBA',
    Other: 'Degree'
  };
  return map[program] || truncateClean(program, 12);
}

function shortEventType(eventType: string): string {
  const map: Record<string, string> = {
    Webinar: 'Webinar',
    'Virtual Open House': 'Open House',
    'Campus Open House': 'Campus Visit',
    'Information Session': 'Info Session',
    'Application Workshop': 'App Workshop'
  };
  return map[eventType] || 'Live Event';
}

function formatDateReadable(isoDate: string): string {
  const parsed = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC'
  });
}

function formatTimeReadable(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

/**
 * Deterministic, offline-ready generator producing Connected University admissions
 * marketing assets that respect channel character limits and avoid prohibited promises.
 */
export class TemplateGenerator implements TextGenerator {
  readonly providerName = 'TEMPLATE' as const;

  async generateAdCopy(input: AdCopyInput): Promise<AdCopyContent> {
    const { brief, channel } = input;
    const variant = Math.abs(input.variant ?? 0);
    const shortProg = shortProgramName(brief.program);
    const shortEvt = shortEventType(brief.eventType);
    const dateShort = brief.date;

    const programFocus: Record<string, string> = {
      'Online MBA': 'strategic leadership, finance, and flexible coursework built for working professionals',
      'MS Computer Science': 'systems design, AI foundations, and applied engineering mentorship',
      'MS Data Science': 'machine learning, analytics, and real-world capstone projects',
      'Bachelor of Business Administration': 'foundational management, entrepreneurship, and experiential learning',
      Other: 'interdisciplinary academics, advisor support, and flexible scheduling'
    };
    const focus = programFocus[brief.program] || programFocus.Other;

    switch (channel as ChannelName) {
      case 'Google Search Ads': {
        const headlines = [
          `${shortProg} ${shortEvt}`,
          `Join ${shortProg} ${shortEvt}`,
          `Connected U ${shortProg}`
        ];
        const descriptions = [
          `Explore Connected University's ${shortProg}. Join our ${shortEvt.toLowerCase()} & ask faculty.`,
          `Connect with ${shortProg} advisors on ${dateShort}. Review curriculum & admissions steps.`,
          `Learn how the ${shortProg} fits your schedule. Attend our live ${shortEvt.toLowerCase()}.`
        ];
        const ctas = ['Register Now', 'Save Your Seat', 'RSVP Today'];
        return {
          kind: 'AD_COPY',
          channel,
          headline: truncateClean(headlines[variant % headlines.length], 30),
          description: truncateClean(descriptions[variant % descriptions.length], 90),
          callToAction: truncateClean(ctas[variant % ctas.length], 25)
        };
      }

      case 'Meta Ads': {
        const primaryTexts = [
          `Ready to explore Connected University's ${brief.program}? Join our upcoming ${brief.eventType} on ${formatDateReadable(brief.date)} to meet faculty, review ${focus}, and get your admissions questions answered live.`,
          `Thinking about your next academic step? Our ${brief.program} ${brief.eventType} covers curriculum highlights, flexible study options, and application tips with Connected University advisors.`,
          `Get an inside look at Connected University's ${brief.program}. Reserve a spot at our ${brief.eventType} to hear directly from program faculty and current student ambassadors.`
        ];
        const headlines = [
          `${shortProg} Live ${shortEvt}`,
          `Explore Our ${shortProg}`,
          `Meet ${shortProg} Faculty`
        ];
        const descriptions = [
          `Live Q&A, curriculum overview, and admissions timeline guidance.`,
          `Interactive session designed for prospective ${shortProg} applicants.`,
          `Learn about coursework, support resources, and upcoming deadlines.`
        ];
        const ctas = ['Register Now', 'Reserve Your Spot', 'Learn More'];
        return {
          kind: 'AD_COPY',
          channel,
          primaryText: truncateClean(primaryTexts[variant % primaryTexts.length], 280),
          headline: truncateClean(headlines[variant % headlines.length], 40),
          description: truncateClean(descriptions[variant % descriptions.length], 90),
          callToAction: truncateClean(ctas[variant % ctas.length], 30)
        };
      }

      case 'LinkedIn Ads': {
        const introTexts = [
          `Advance your education with Connected University's ${brief.program}. Join our ${brief.eventType} on ${formatDateReadable(brief.date)} to explore ${focus} and connect directly with faculty and admissions advisors.`,
          `Built for ambitious professionals: attend Connected University's ${brief.program} ${brief.eventType} for a concise briefing on curriculum design, cohort flexibility, and application requirements.`,
          `Considering graduate or business study? Our upcoming ${brief.eventType} offers transparent insights into the ${brief.program} experience, advisor support, and upcoming cohort dates.`
        ];
        const headlines = [
          `Connected University ${brief.program} — ${brief.eventType}`,
          `Inside the ${brief.program}: Live Faculty & Admissions Session`,
          `Explore ${brief.program} Curriculum & Flexible Study Options`
        ];
        const descriptions = [
          `Speak with faculty and admissions advisors during our live Q&A on ${dateShort}.`,
          `Review program milestones, tuition details, and application readiness steps.`,
          `Discover how Connected University supports busy learners from inquiry to graduation.`
        ];
        const ctas = ['Register for Event', 'Save Your Seat', 'Attend Session'];
        return {
          kind: 'AD_COPY',
          channel,
          introText: truncateClean(introTexts[variant % introTexts.length], 300),
          headline: truncateClean(headlines[variant % headlines.length], 70),
          description: truncateClean(descriptions[variant % descriptions.length], 100),
          callToAction: truncateClean(ctas[variant % ctas.length], 30)
        };
      }

      case 'Retargeting': {
        const primaryTexts = [
          `Still exploring Connected University's ${brief.program}? Don't miss our ${brief.eventType} on ${formatDateReadable(brief.date)}. Get clear answers on curriculum, flexibility, and admissions next steps.`,
          `You recently checked out our ${brief.program}. Join the live ${brief.eventType} to meet advisors, review key deadlines, and decide if Connected University is the right fit.`,
          `Take the next step in your research: attend our ${brief.program} ${brief.eventType} for a live walkthrough and open Q&A with admissions staff.`
        ];
        const headlines = [
          `Reminder: ${shortProg} ${shortEvt}`,
          `Spots Open: ${shortProg}`,
          `Join Our ${shortProg} Q&A`
        ];
        const descriptions = [
          `Save your spot for the upcoming live session and admissions Q&A.`,
          `Quick overview of coursework, schedules, and application checklist.`,
          `Hear directly from Connected University faculty on ${dateShort}.`
        ];
        const ctas = ['Complete Registration', 'Reserve My Seat', 'Sign Up Now'];
        return {
          kind: 'AD_COPY',
          channel,
          primaryText: truncateClean(primaryTexts[variant % primaryTexts.length], 240),
          headline: truncateClean(headlines[variant % headlines.length], 40),
          description: truncateClean(descriptions[variant % descriptions.length], 90),
          callToAction: truncateClean(ctas[variant % ctas.length], 30)
        };
      }

      case 'YouTube Ads': {
        const hooks = [
          `Curious how Connected University's ${brief.program} fits around your schedule? Join our live ${brief.eventType} on ${formatDateReadable(brief.date)}.`,
          `Meet the faculty behind our ${brief.program} and ask your toughest admissions questions during this interactive ${brief.eventType}.`,
          `From coursework to student support, see what makes Connected University's ${brief.program} unique at our upcoming ${brief.eventType}.`
        ];
        const headlines = [
          `${shortProg} ${shortEvt}`,
          `Discover ${shortProg} Live`,
          `Meet ${shortProg} Advisors`
        ];
        const descriptions = [
          `Watch faculty insights and join the live Q&A on ${dateShort}.`,
          `Flexible coursework, dedicated advising, and clear admissions guidance.`,
          `Reserve your seat for Connected University's upcoming event.`
        ];
        const ctas = ['RSVP Now', 'Register Free', 'Save Your Seat'];
        return {
          kind: 'AD_COPY',
          channel,
          hook: truncateClean(hooks[variant % hooks.length], 160),
          headline: truncateClean(headlines[variant % headlines.length], 40),
          description: truncateClean(descriptions[variant % descriptions.length], 90),
          callToAction: truncateClean(ctas[variant % ctas.length], 30)
        };
      }
    }
  }

  async generateLandingPage(input: LandingPageInput): Promise<LandingPageContent> {
    const { brief } = input;
    const variant = Math.abs(input.variant ?? 0);
    const dateTimeLabel = `${formatDateReadable(brief.date)} • ${formatTimeReadable(brief.time)} (${brief.timeZone})`;

    const subheadlines = [
      `Join Connected University faculty and admissions advisors to explore the ${brief.program} and plan your application with confidence.`,
      `An interactive ${brief.eventType.toLowerCase()} designed for ${brief.targetAudience} considering the ${brief.program}.`
    ];

    const eventDescriptions = [
      `Connected University invites you to "${brief.title}," a live ${brief.eventType.toLowerCase()} spotlighting our ${brief.program}. During this session, program leadership will walk through curriculum design, flexible pacing options, student support services, and key admissions milestones. Attendees can participate in an open Q&A with faculty and admissions advisors to evaluate whether Connected University aligns with their academic goals.`,
      `Explore what studying in Connected University's ${brief.program} looks like day to day. This ${brief.eventType.toLowerCase()} covers core coursework, collaborative learning opportunities, tuition transparency, and how to assemble a thoughtful application before the next term deadline.`
    ];

    const highlightsByProgram: Record<string, string[]> = {
      'Online MBA': [
        'Live overview of core finance, strategy, and leadership courses',
        'Flexible online pacing designed alongside full-time work schedules',
        'Dedicated advising roadmap from inquiry through graduation',
        'Open Q&A with Connected University faculty and admissions team'
      ],
      'MS Computer Science': [
        'Deep dive into systems, algorithms, and applied AI coursework',
        'Faculty-led walkthrough of capstone and research options',
        'Admissions checklist, prerequisite guidance, and term calendar',
        'Live Q&A with program directors and academic advisors'
      ],
      'MS Data Science': [
        'Curriculum breakdown across machine learning, statistics, and data engineering',
        'Overview of portfolio projects and collaborative labs',
        'Guidance on technical background expectations and application materials',
        'Live Q&A with Connected University faculty and advisors'
      ],
      'Bachelor of Business Administration': [
        'Overview of management, marketing, and business analytics tracks',
        'Experiential learning opportunities, student clubs, and advising support',
        'Transfer credit review process and key enrollment dates',
        'Interactive Q&A with admissions counselors'
      ],
      Other: [
        'Detailed walkthrough of academic structure and learning formats',
        'Insights into faculty mentorship and student support services',
        'Step-by-step admissions timeline and application tips',
        'Live Q&A session with Connected University advisors'
      ]
    };

    const programSummaries: Record<string, string> = {
      'Online MBA':
        'Connected University’s Online MBA combines rigorous business fundamentals with applied leadership projects in a collaborative digital learning environment.',
      'MS Computer Science':
        'Connected University’s MS Computer Science equips learners with strong theoretical foundations and practical software engineering skills across modern computing domains.',
      'MS Data Science':
        'Connected University’s MS Data Science blends statistical theory, scalable computing, and responsible analytics to solve complex real-world problems.',
      'Bachelor of Business Administration':
        'Connected University’s BBA builds core business acumen through hands-on team projects, faculty mentorship, and flexible coursework options.',
      Other:
        'Connected University delivers learner-centered degree programs supported by dedicated faculty advisors and modern digital learning tools.'
    };

    return {
      kind: 'LANDING_PAGE',
      universityName: 'Connected University',
      headline: brief.title,
      subheadline: subheadlines[variant % subheadlines.length],
      eventDescription: eventDescriptions[variant % eventDescriptions.length],
      dateTimeLabel,
      programSummary: programSummaries[brief.program] || programSummaries.Other,
      highlights: highlightsByProgram[brief.program] || highlightsByProgram.Other,
      ctaText: variant % 2 === 0 ? 'Reserve Your Seat' : 'Register for This Event',
      disclaimer:
        'Connected University is a fictional institution created for the EDMO 360 demo. Attendance does not influence admissions decisions; all applicants are evaluated holistically.'
    };
  }

  async generateRegistrationForm(input: RegistrationFormInput): Promise<RegistrationFormContent> {
    const { brief } = input;
    return {
      kind: 'REGISTRATION_FORM',
      formTitle: `Register for ${brief.title}`,
      submitButtonText: 'Complete Registration',
      privacyNote:
        'Your details are used solely to coordinate this event and share requested program information. You may unsubscribe from emails at any time.',
      fields: [
        {
          id: 'fullName',
          label: 'Full Name',
          type: 'text',
          required: true,
          placeholder: 'e.g., Jordan Taylor',
          purpose: 'full_name'
        },
        {
          id: 'email',
          label: 'Email Address',
          type: 'email',
          required: true,
          placeholder: 'you@example.edu',
          purpose: 'email'
        },
        {
          id: 'phone',
          label: 'Phone Number (Optional)',
          type: 'tel',
          required: false,
          placeholder: '+1 (555) 234-5678',
          purpose: 'phone'
        },
        {
          id: 'programOfInterest',
          label: 'Program of Interest',
          type: 'select',
          required: true,
          options: [...ACADEMIC_PROGRAMS],
          purpose: 'program'
        },
        {
          id: 'emailConsent',
          label: 'I agree to receive event reminders and admissions emails from Connected University.',
          type: 'checkbox',
          required: true,
          defaultChecked: false,
          disclosure:
            'By checking this box, I consent to receive email communications from Connected University regarding this event and related academic programs. I can opt out at any time via the unsubscribe link.',
          purpose: 'email_consent'
        }
      ]
    };
  }
}
