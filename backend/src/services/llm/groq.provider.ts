
import { BaseMessage } from '@langchain/core/messages';
import { ChatGroq } from '@langchain/groq';
import { z } from 'zod';

import { env } from '../../config/env';
import { AppError } from '../../utils/appError';
import { LlmProviderInstance } from './provider.interface';

export function createGroqProvider(): LlmProviderInstance {
  const apiKey = env.GROQ_API_KEY.trim();

  if (!apiKey) {
    throw new AppError(
      'GROQ_API_KEY is not configured.',
      503,
      'AI_PROVIDER_NOT_CONFIGURED'
    );
  }

  const createModel = () =>
    new ChatGroq({
      apiKey,
      model: env.GROQ_MODEL,
      temperature: 0,
      maxTokens: 8192,
    });

  return {
    provider: 'groq',
    modelName: env.GROQ_MODEL,

    // Groq uses JSON mode instead of tool-based structured output.
    invokeStructured: async <TSchema extends z.ZodTypeAny>(
      schema: TSchema,
      messages: BaseMessage[]
    ): Promise<z.infer<TSchema>> => {
      const response = await createModel().invoke(messages);

      const content = response.content;

      const responseText =
        typeof content === 'string'
          ? content
          : Array.isArray(content)
            ? content
                .map((part) =>
                  typeof part === 'string'
                    ? part
                    : part &&
                        typeof part === 'object' &&
                        'text' in part
                      ? String(part.text)
                      : ''
                )
                .join('\n')
            : '';

      const parsed = JSON.parse(responseText);

      return schema.parse(parsed);
    },

    invokeRaw: async (messages: BaseMessage[]) => {
      return createModel().invoke(messages);
    },
  };
}
