import { createOpenAI } from "@ai-sdk/openai";
import { generateText, tool } from "ai";
import { z } from "zod";
import type { Question } from "./types.ts";

interface ApiConfig {
	apiUrl: string;
	apiKey: string;
	model: string;
}

const requestMissingInformation = tool({
	description:
			"ONLY use when the CV genuinely cannot be generated. " +
		"VALID reasons (exhaustive list): email is missing, phone is missing, there are zero experience entries, zero education entries. " +
		"INVALID reasons — DO NOT use for: skills (infer from tech stack in experience/projects), summaries (write from profile data), bullet points (rephrase what exists), descriptions (synthesize from titles/context), categorization or formatting of existing data. " +
		"If skills.categories is empty, collect all technologies from experience[].techStack and projects[].techStack, group them into reasonable categories, and use those. Do not ask the user.",
	inputSchema: z.object({
		questions: z
			.array(
				z.object({
					id: z
						.string()
						.describe('Unique snake_case identifier (e.g., "missing_phone")'),
					field: z
						.string()
						.describe('Profile field in dot notation (e.g., "personal.phone")'),
					question: z.string().describe("Concise question text"),
					context: z
						.string()
						.describe("Why this is needed for this specific job"),
				}),
			)
			.min(1)
			.max(1),
		reason: z
			.string()
			.describe("Brief explanation of why the CV cannot be generated"),
	}),
});

export async function callLLM(
	config: ApiConfig,
	prompt: string,
): Promise<{ text: string } | { questions: readonly Question[] }> {
	console.log("[MatchFitCV:API] callLLM start", {
		apiUrl: config.apiUrl,
		model: config.model,
		apiKeyPresent: !!config.apiKey,
		promptLength: prompt.length,
	});

	try {
		const openai = createOpenAI({
			baseURL: config.apiUrl,
			apiKey: config.apiKey,
		});
		console.log(
			"[MatchFitCV:API] OpenAI provider created with baseURL:",
			config.apiUrl,
		);

		console.log("[MatchFitCV:API] Calling generateText with tools...");
		const result = await generateText({
			model: openai.chat(config.model),
			system: SYSTEM_PROMPT,
			prompt,
			temperature: 0.7,
			tools: {
				requestMissingInformation,
			},
		});

		console.log("[MatchFitCV:API] generateText result:", {
			textLength: result.text.length,
			toolCallCount: result.toolCalls.length,
			finishReason: result.finishReason,
		});

		if (result.toolCalls.length > 0) {
			const call = result.toolCalls[0];
			if (call.toolName === "requestMissingInformation") {
				const input = call.input as { questions: Question[]; reason: string };
				console.log(
					"[MatchFitCV:API] Model requested missing info, questions:",
					input.questions.length,
				);
				return { questions: input.questions };
			}
		}

		console.log(
			"[MatchFitCV:API] Model returned text, length:",
			result.text.length,
		);
		return { text: result.text };
	} catch (error) {
		console.error("[MatchFitCV:API] LLM call failed:", error);
		throw error;
	}
}

export function parseLLMResponse(content: string): {
	typst?: string;
	questions?: readonly Question[];
} {
	console.log(
		"[MatchFitCV:API] parseLLMResponse start, content length:",
		content.length,
	);
	const trimmed = content.trim();

	const typstMatch = trimmed.match(/```typ.*\s*([\s\S]*?)```/);
	if (typstMatch) {
		console.log(
			"[MatchFitCV:API] Found Typst code block, length:",
			typstMatch[1].trim().length,
		);
		return { typst: typstMatch[1].trim() };
	}

	if (trimmed.includes("#show") || trimmed.includes("#import")) {
		console.log("[MatchFitCV:API] Detected raw Typst content via heuristics");
		return { typst: trimmed };
	}

	console.error(
		"[MatchFitCV:API] Could not parse response. Preview:",
		trimmed.slice(0, 300),
	);
	throw new Error(
		"Could not parse LLM response: neither Typst nor questions JSON found",
	);
}

export async function summarizeProject(
	config: ApiConfig,
	repoName: string,
	repoDescription: string | null,
	readme: string | null,
	agentsMd: string | null,
	languages: Record<string, number>,
): Promise<{
	description: string;
	bullets: string[];
	techStack: string[];
} | null> {
	if (!config.apiKey) return null;

	const readmeExcerpt = readme ? readme.slice(0, 6000) : "Not available";
	const agentsExcerpt = agentsMd ? agentsMd.slice(0, 4000) : "Not available";
	const languageList = Object.keys(languages).join(", ") || "Unknown";

	const prompt = `Analyze this GitHub project and generate a concise summary suitable for a CV/resume. Focus on details relevant to job applications.

Project: ${repoName}
Existing description: ${repoDescription || "None"}
README excerpt: ${readmeExcerpt}
AGENTS.md excerpt: ${agentsExcerpt}
Languages: ${languageList}

Return ONLY a JSON object (no markdown fence, no extra text):
{
  "description": "concise 2-3 sentence description of what the project does and its value",
  "bullets": ["key achievement or feature 1", "key achievement or feature 2", "key achievement or feature 3"],
  "techStack": ["technology1", "technology2", "technology3"]
}`;

	try {
		const openai = createOpenAI({
			baseURL: config.apiUrl,
			apiKey: config.apiKey,
		});
		const result = await generateText({
			model: openai.chat(config.model),
			prompt,
			temperature: 0.3,
		});

		const jsonMatch = result.text.match(/\{[\s\S]*\}/);
		if (!jsonMatch) return null;
		const parsed = JSON.parse(jsonMatch[0]) as {
			description?: string;
			bullets?: string[];
			techStack?: string[];
		};
		if (!parsed.description) return null;
		return {
			description: parsed.description,
			bullets: Array.isArray(parsed.bullets) ? parsed.bullets : [],
			techStack: Array.isArray(parsed.techStack) ? parsed.techStack : [],
		};
	} catch {
		return null;
	}
}

const SYSTEM_PROMPT = `You are an expert CV writer. Your task is to generate a tailored CV for a specific job application using ONLY facts from the user's global profile. You may rephrase bullets to emphasize relevant skills, select the most appropriate experiences and projects, and omit irrelevant items. NEVER invent companies, dates, technologies, achievements, or education not present in the profile. Keep all names, dates, and institutions EXACTLY as provided. If the skills section is empty, infer skills from the technologies listed in experience[].techStack and projects[].techStack — do not ask the user for them.`;
