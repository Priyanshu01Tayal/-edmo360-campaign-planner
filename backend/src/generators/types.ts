import {
  AdCopyContent,
  ChannelName,
  EventBrief,
  LandingPageContent,
  RegistrationFormContent
} from '../types/domain';

export interface AdCopyInput {
  brief: EventBrief;
  channel: ChannelName;
  audience: string;
  variant?: number;
}

export interface LandingPageInput {
  brief: EventBrief;
  selectedChannels: ChannelName[];
  variant?: number;
}

export interface RegistrationFormInput {
  brief: EventBrief;
  variant?: number;
}

export interface TextGenerator {
  readonly providerName: 'TEMPLATE' | 'LLM';
  generateAdCopy(input: AdCopyInput): Promise<AdCopyContent>;
  generateLandingPage(input: LandingPageInput): Promise<LandingPageContent>;
  generateRegistrationForm(input: RegistrationFormInput): Promise<RegistrationFormContent>;
}
