import { AIMessage, BaseMessage } from '@langchain/core/messages';
import { z } from 'zod';

export type AiProviderName = 'gemini' | 'groq';

export interface LlmProviderInstance {
  provider: AiProviderName;
  modelName: string;
  invokeStructured: <TSchema extends z.ZodTypeAny>(
    schema: TSchema,
    messages: BaseMessage[]
  ) => Promise<z.infer<TSchema>>;
  invokeRaw: (messages: BaseMessage[]) => Promise<AIMessage>;
}
