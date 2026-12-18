import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface LlmTurnMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

@Injectable()
export class AiProviderService {
  private readonly logger = new Logger(AiProviderService.name);

  constructor(private readonly configService: ConfigService) {}

  getActiveProviderMode(): 'openai' | 'gemini' | 'demo' {
    const configured = this.configService.get<string>('AI_PROVIDER', 'demo').toLowerCase();
    if (configured === 'openai' && this.configService.get<string>('OPENAI_API_KEY')) {
      return 'openai';
    }
    if (configured === 'gemini' && this.configService.get<string>('GEMINI_API_KEY')) {
      return 'gemini';
    }
    return 'demo';
  }

  async completeWithProvider(
    messages: LlmTurnMessage[],
    options?: { maxTokens?: number; temperature?: number },
  ): Promise<{
    content: string;
    isDemoFallback: boolean;
  } | null> {
    const mode = this.getActiveProviderMode();
    if (mode === 'demo') return null;

    const maxTokens = options?.maxTokens ?? 450;
    const temperature = options?.temperature ?? 0.3;

    if (mode === 'openai') {
      const apiKey = this.configService.get<string>('OPENAI_API_KEY', '');
      const model = this.configService.get<string>('OPENAI_MODEL', 'gpt-4o-mini');
      try {
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            messages,
            temperature,
            max_tokens: maxTokens,
          }),
        });
        if (!res.ok) {
          this.logger.warn(`OpenAI request returned HTTP ${res.status}, using deterministic fallback`);
          return null;
        }
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = data.choices?.[0]?.message?.content?.trim();
        return content ? { content, isDemoFallback: false } : null;
      } catch (err) {
        this.logger.warn(`OpenAI call failed: ${(err as Error).message}`);
        return null;
      }
    }

    if (mode === 'gemini') {
      const apiKey = this.configService.get<string>('GEMINI_API_KEY', '');
      const model = this.configService.get<string>('GEMINI_MODEL', 'gemini-2.5-flash');
      try {
        const systemMsg = messages.find((m) => m.role === 'system')?.content ?? '';
        const chatContents = messages
          .filter((m) => m.role !== 'system')
          .map((m) => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: m.content }],
          }));

        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemMsg }] },
              contents: chatContents,
              generationConfig: { temperature, maxOutputTokens: maxTokens },
            }),
          },
        );
        if (!res.ok) {
          this.logger.warn(`Gemini request returned HTTP ${res.status}, using deterministic fallback`);
          return null;
        }
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const content = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        return content ? { content, isDemoFallback: false } : null;
      } catch (err) {
        this.logger.warn(`Gemini call failed: ${(err as Error).message}`);
        return null;
      }
    }

    return null;
  }
}
