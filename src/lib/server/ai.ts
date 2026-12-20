import "server-only";

import { z } from "zod";

/**
 * OWNER: Person A. Gemini JSON-mode caller with <= 9000ms AbortController timeout,
 * markdown-fence stripping and zod validation. Never trusts raw JSON.parse().
 * Returns the deterministic fallback on ANY failure (missing key, timeout, bad JSON, schema mismatch).
 */

export const AI_TIMEOUT_MS = 9_000;
export const GEMINI_MODEL = "gemini-2.5-flash";

export interface AiResult<T> {
  data: T;
  source: "gemini" | "fallback";
  latencyMs: number;
  timedOut: boolean;
}

export function stripMarkdownFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
}

export function safeParseAiJson<T>(raw: string, schema: z.ZodType<T>): T | null {
  try {
    const parsed: unknown = JSON.parse(stripMarkdownFences(raw));
    const result = schema.safeParse(parsed);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

const geminiEnvelope = z.object({
  candidates: z
    .array(
      z.object({
        content: z.object({ parts: z.array(z.object({ text: z.string().optional() })) }).optional(),
      }),
    )
    .optional(),
});

/**
 * @param systemPrompt Trusted, static instructions. NEVER interpolate user strings here (Pillar 3.6).
 * @param untrustedInput User/attacker-controlled data, passed as a separate, clearly delimited user turn.
 */
export async function callGeminiJson<T>(options: {
  systemPrompt: string;
  untrustedInput: string;
  schema: z.ZodType<T>;
  fallback: T;
}): Promise<AiResult<T>> {
  const started = Date.now();
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const fallbackResult = (timedOut: boolean): AiResult<T> => ({
    data: options.fallback,
    source: "fallback",
    latencyMs: Date.now() - started,
    timedOut,
  });

  if (!apiKey) return fallbackResult(false);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: options.systemPrompt }] },
          contents: [
            {
              role: "user",
              parts: [{ text: `<untrusted_data>\n${options.untrustedInput.slice(0, 10_000)}\n</untrusted_data>` }],
            },
          ],
          generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
        }),
        signal: controller.signal,
        cache: "no-store",
      },
    );
    if (!res.ok) return fallbackResult(false);

    const envelope = geminiEnvelope.safeParse((await res.json()) as unknown);
    const text = envelope.success ? envelope.data.candidates?.[0]?.content?.parts?.[0]?.text ?? "" : "";
    const parsed = safeParseAiJson(text, options.schema);
    if (parsed === null) return fallbackResult(false);

    return { data: parsed, source: "gemini", latencyMs: Date.now() - started, timedOut: false };
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "AbortError";
    console.error("[GuardRO:ai]", timedOut ? "timeout" : "request failed");
    return fallbackResult(timedOut);
  } finally {
    clearTimeout(timer);
  }
}

