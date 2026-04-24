import { createOpenAI } from '@ai-sdk/openai'
import { generateText } from 'ai'
import type { Question } from './types.ts'

interface ApiConfig {
  apiUrl: string
  apiKey: string
  model: string
}

export async function callLLM(config: ApiConfig, prompt: string): Promise<string> {
  console.log('[MatchFitCV:API] callLLM start', {
    apiUrl: config.apiUrl,
    model: config.model,
    apiKeyPresent: !!config.apiKey,
    promptLength: prompt.length,
  })

  try {
    const openai = createOpenAI({
      baseURL: config.apiUrl,
      apiKey: config.apiKey,
    })
    console.log('[MatchFitCV:API] OpenAI provider created with baseURL:', config.apiUrl)

    console.log('[MatchFitCV:API] Calling generateText...')
    const result = await generateText({
      model: openai.chat(config.model),
      system: SYSTEM_PROMPT,
      prompt,
      temperature: 0.3,
    })

    console.log('[MatchFitCV:API] generateText succeeded, response length:', result.text.length)
    console.log('[MatchFitCV:API] Response preview (first 200 chars):', result.text.slice(0, 200))
    return result.text
  } catch (error) {
    console.error('[MatchFitCV:API] LLM call failed:', error)
    throw error
  }
}

export function parseLLMResponse(content: string): {
  typst?: string
  questions?: readonly Question[]
} {
  console.log('[MatchFitCV:API] parseLLMResponse start, content length:', content.length)
  const trimmed = content.trim()

  const typstMatch = trimmed.match(/```typ\s*([\s\S]*?)```/)
  if (typstMatch) {
    console.log('[MatchFitCV:API] Found Typst code block, length:', typstMatch[1].trim().length)
    return { typst: typstMatch[1].trim() }
  }

  try {
    const json = JSON.parse(trimmed)
    if (Array.isArray(json.questions)) {
      console.log('[MatchFitCV:API] Found JSON questions array, count:', json.questions.length)
      return { questions: json.questions as Question[] }
    }
  } catch {
    console.log('[MatchFitCV:API] Content is not valid JSON')
  }

  if (trimmed.includes('#show') || trimmed.includes('#import')) {
    console.log('[MatchFitCV:API] Detected raw Typst content via heuristics')
    return { typst: trimmed }
  }

  console.error('[MatchFitCV:API] Could not parse response. Preview:', trimmed.slice(0, 300))
  throw new Error('Could not parse LLM response: neither Typst nor questions JSON found')
}

const SYSTEM_PROMPT = `You are an expert CV writer. Your task is to generate a tailored CV for a specific job application using ONLY facts from the user's global profile. You may rephrase bullets to emphasize relevant skills, select the most appropriate experiences and projects, and omit irrelevant items. NEVER invent companies, dates, technologies, achievements, or education not present in the profile. Keep all names, dates, and institutions EXACTLY as provided.`
