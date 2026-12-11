import { BaseMessage } from '@langchain/core/messages';
import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import { z } from 'zod';
import { env } from '../../config/env';
import { AppError } from '../../utils/appError';
import { LlmProviderInstance } from './provider.interface';

export function createGeminiProvider(): LlmProviderInstance {
  const apiKey = env.GEMINI_API_KEY.trim();
  if (!apiKey) {
    throw new AppError(
      'AI provider is set to "gemini", but GEMINI_API_KEY is not configured in the backend environment.',
      503,
      'AI_PROVIDER_NOT_CONFIGURED'
    );
  }

  const createModel = () =>
    new ChatGoogleGenerativeAI({
      apiKey,
      model: env.GEMINI_MODEL,
      temperature: 0,
    });

  return {
    provider: 'gemini',
    modelName: env.GEMINI_MODEL,
    invokeStructured: async <TSchema extends z.ZodTypeAny>(
      schema: TSchema,
      messages: BaseMessage[]
    ): Promise<z.infer<TSchema>> => {
      const model = createModel();
      const structured = model.withStructuredOutput(schema);
      const output = await structured.invoke(messages);
      return schema.parse(output);
    },
    invokeRaw: async (messages: BaseMessage[]) => {
      const model = createModel();
      return model.invoke(messages);
    },
  };
}
