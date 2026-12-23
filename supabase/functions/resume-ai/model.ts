import type Anthropic from 'npm:@anthropic-ai/sdk'
import type { Question } from './handler.ts'

const SCHEMA = { type: 'object', properties: { suggestions: { type: 'array', items: { type: 'string' } } }, required: ['suggestions'], additionalProperties: false }

export async function suggest(claude: Anthropic, { system, prompt }: Question): Promise<string[] | null> {
  const res = await claude.beta.messages.create({
    model: 'claude-opus-5-6',
    max_tokens: 4000,
    system,
    // Short rewrites need little thought, and people are waiting.
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
    // If a safety check wrongly declines, another model answers in the same request.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    messages: [{ role: 'user', content: prompt }],
  })
  // Any other ending means the answer may be cut off or not match the schema.
  if (res.stop_reason !== 'end_turn') return null
  const text = res.content.map((b) => (b.type === 'text' ? b.text : '')).join('')
  const { suggestions } = JSON.parse(text) as { suggestions: unknown }
  return Array.isArray(suggestions) ? suggestions.filter((s): s is string => typeof s === 'string' && !!s.trim()) : null
}
