import { env } from '../config/env';
import { LLMGenerator } from './LLMGenerator';
import { TemplateGenerator } from './TemplateGenerator';
import { TextGenerator } from './types';

export function createTextGenerator(mode: 'template' | 'llm' = env.textGenerator): TextGenerator {
  if (mode === 'llm') {
    return new LLMGenerator();
  }
  return new TemplateGenerator();
}
