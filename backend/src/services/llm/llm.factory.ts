import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { z } from "zod";
import { env } from "../../config/env";
import { AppError } from "../../utils/appError";
import { createGeminiProvider } from "./gemini.provider";
import { createGroqProvider } from "./groq.provider";
import { AiProviderName, LlmProviderInstance } from "./provider.interface";

export function getActiveAiProviderInfo(): {
  provider: AiProviderName;
  modelName: string;
  configured: boolean;
} {
  if (env.AI_PROVIDER === "groq") {
    return {
      provider: "groq",
      modelName: env.GROQ_MODEL,
      configured: env.GROQ_API_KEY.trim().length > 0,
    };
  }
  return {
    provider: "gemini",
    modelName: env.GEMINI_MODEL,
    configured: env.GEMINI_API_KEY.trim().length > 0,
  };
}

export function getLlmProvider(): LlmProviderInstance {
  if (env.AI_PROVIDER === "groq") {
    return createGroqProvider();
  }
  return createGeminiProvider();
}

function isProviderFatalError(error: unknown): AppError | null {
  const rawMessage = error instanceof Error ? error.message : String(error);
  const lower = rawMessage.toLowerCase();

  if (
    lower.includes("api key") ||
    lower.includes("api_key") ||
    lower.includes("unauthorized") ||
    lower.includes("invalid authentication") ||
    lower.includes("permission denied") ||
    lower.includes("401") ||
    lower.includes("403")
  ) {
    return new AppError(
      `AI provider authentication failed for "${env.AI_PROVIDER}". Please verify your API key configuration.`,
      502,
      "AI_PROVIDER_AUTH_ERROR",
    );
  }

  if (
    lower.includes("rate limit") ||
    lower.includes("quota") ||
    lower.includes("resource exhausted") ||
    lower.includes("too many requests") ||
    lower.includes("429")
  ) {
    return new AppError(
      `AI provider "${env.AI_PROVIDER}" rate limit or quota exceeded. Please wait a moment and try again.`,
      429,
      "AI_PROVIDER_RATE_LIMIT",
    );
  }

  if (
    lower.includes("timeout") ||
    lower.includes("timed out") ||
    lower.includes("econnreset")
  ) {
    return new AppError(
      `AI provider "${env.AI_PROVIDER}" request timed out. Try analyzing fewer or smaller documents.`,
      504,
      "AI_PROVIDER_TIMEOUT",
    );
  }

  return null;
}

function extractJsonText(content: unknown): string {
  if (typeof content === "string") {
    return content;
  }
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (
          part &&
          typeof part === "object" &&
          "text" in part &&
          typeof part.text === "string"
        ) {
          return part.text;
        }
        return "";
      })
      .join("\n");
  }
  return String(content ?? "");
}

function parseJsonFromLlmText(rawText: string): unknown {
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch?.[1]?.trim() ?? trimmed;

  try {
    return JSON.parse(candidate);
  } catch {
    const firstBrace = candidate.indexOf("{");
    const lastBrace = candidate.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
    }
    throw new Error("LLM response did not contain valid JSON.");
  }
}

/**
 * Invokes a LangChain chat model and strictly validates the output with Zod.
 * Attempts native structured output first, then falls back to JSON-mode parsing
 * if the model rejects tool-calling schema constraints.
 */
export async function invokeStructuredWithSchema<
  TSchema extends z.ZodTypeAny
>(
  providerInstance: LlmProviderInstance,
  schema: TSchema,
  systemPrompt: string,
  userPrompt: string,
  jsonContractHint: string
): Promise<z.infer<TSchema>> {
  const fallbackMessages = [
    new SystemMessage(
      `${systemPrompt}

STRICT JSON OUTPUT RULES:
1. Return exactly one valid JSON object.
2. Do not use markdown code fences.
3. Do not include explanations outside JSON.
4. Include every required property.
5. Use null for unavailable nullable values.
6. Use [] for empty arrays.
7. Never invent missing document information.

Required JSON structure:
${jsonContractHint}`
    ),
    new HumanMessage(userPrompt),
  ];

  // Groq: JSON mode directly, avoiding tool calling.
  if (providerInstance.provider === 'groq') {
    try {
      const response = await providerInstance.invokeRaw(
        fallbackMessages
      );

      const responseText = extractJsonText(response.content);

      console.log('[AI] Groq JSON response:', {
        model: providerInstance.modelName,
        length: responseText.length,
        finishReason: response.response_metadata?.finish_reason,
      });

      const parsed = parseJsonFromLlmText(responseText);

      return schema.parse(parsed);
    } catch (error) {
      console.error('[AI] Groq JSON processing failed:', {
        model: providerInstance.modelName,
        error: error instanceof Error ? error.message : String(error),
      });

      if (error instanceof z.ZodError) {
        throw new AppError(
          'Groq returned JSON that failed schema validation.',
          502,
          'AI_SCHEMA_VALIDATION_ERROR',
          error.issues.map(
            (issue) =>
              `${issue.path.join('.')}: ${issue.message}`
          )
        );
      }

      const fatal = isProviderFatalError(error);
      if (fatal) throw fatal;

      throw new AppError(
        'Groq failed to generate valid JSON. Check backend logs.',
        502,
        'AI_PROVIDER_FAILURE'
      );
    }
  }

  // Gemini: retain native structured output + JSON fallback.
  try {
    return await providerInstance.invokeStructured(
      schema,
      [
        new SystemMessage(systemPrompt),
        new HumanMessage(userPrompt),
      ]
    );
  } catch (primaryError) {
    const fatal = isProviderFatalError(primaryError);
    if (fatal) throw fatal;

    try {
      const response = await providerInstance.invokeRaw(
        fallbackMessages
      );

      const parsed = parseJsonFromLlmText(
        extractJsonText(response.content)
      );

      return schema.parse(parsed);
    } catch (fallbackError) {
      const fatalFallback = isProviderFatalError(fallbackError);
      if (fatalFallback) throw fatalFallback;

      if (fallbackError instanceof z.ZodError) {
        throw new AppError(
          'AI provider returned invalid structured data.',
          502,
          'AI_SCHEMA_VALIDATION_ERROR',
          fallbackError.issues.map(
            (issue) =>
              `${issue.path.join('.')}: ${issue.message}`
          )
        );
      }

      throw new AppError(
        'AI provider failed to produce valid structured analysis.',
        502,
        'AI_PROVIDER_FAILURE'
      );
    }
  }
}