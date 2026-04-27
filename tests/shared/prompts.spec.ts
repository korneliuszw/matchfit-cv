import { expect, test } from "@playwright/test";
import { buildGenerationPrompt } from "../../src/shared/prompts.ts";
import { BUILTIN_TEMPLATES } from "../../src/shared/templates.ts";
import type { GlobalProfile } from "../../src/shared/types.ts";

const MINIMAL_PROFILE: GlobalProfile = {
	id: "test-profile-1",
	personal: {
		firstName: "Alex",
		lastName: "Chen",
		email: "alex@example.com",
		phone: "+1-555-1234",
		profilePicture:
			"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
	},
	experience: [
		{
			id: "exp-1",
			title: "Senior Engineer",
			company: "Acme Corp",
			location: "SF",
			dateRange: "2020-2023",
			bullets: ["Built scalable systems", "Led team of 5"],
			techStack: ["TypeScript", "React"],
		},
	],
	projects: [],
	education: [
		{
			id: "edu-1",
			institution: "MIT",
			degree: "BS Computer Science",
			location: "Cambridge, MA",
			dateRange: "2016-2020",
		},
	],
	skills: {
		categories: [{ name: "Frontend", items: ["React", "TypeScript"] }],
	},
	languages: [{ language: "English", proficiency: "Native" }],
	preferences: {
		aspirations: "Lead Engineer",
		preferredIndustries: [],
		preferredRoles: [],
	},
};

test.describe("buildGenerationPrompt", () => {
	test("includes template skeleton in prompt", () => {
		const result = buildGenerationPrompt({
			profile: MINIMAL_PROFILE,
			jobDescription: "We need a senior engineer...",
			template: BUILTIN_TEMPLATES[0],
		});
		expect(result).toContain(BUILTIN_TEMPLATES[0].skeleton);
	});

	test("includes job description in prompt", () => {
		const jobDesc = "Looking for a TypeScript expert with React experience.";
		const result = buildGenerationPrompt({
			profile: MINIMAL_PROFILE,
			jobDescription: jobDesc,
			template: BUILTIN_TEMPLATES[0],
		});
		expect(result).toContain(jobDesc);
	});

	test("strips profile picture from profile sent to LLM", () => {
		const result = buildGenerationPrompt({
			profile: MINIMAL_PROFILE,
			jobDescription: "Test job",
			template: BUILTIN_TEMPLATES[0],
		});
		expect(result).not.toContain("profilePicture");
		expect(result).not.toContain("iVBORw0KGgo");
	});

	test("includes previous answers when provided", () => {
		const answers = { missing_phone: "+1-555-9999" };
		const result = buildGenerationPrompt({
			profile: MINIMAL_PROFILE,
			jobDescription: "Test job",
			template: BUILTIN_TEMPLATES[0],
			previousAnswers: answers,
		});
		expect(result).toContain("+1-555-9999");
	});

	test("includes available font names", () => {
		const result = buildGenerationPrompt({
			profile: MINIMAL_PROFILE,
			jobDescription: "Test job",
			template: BUILTIN_TEMPLATES[0],
		});
		expect(result).toContain("Source Sans 3");
		expect(result).toContain("Roboto");
	});

	test("includes JSON stringified profile in prompt", () => {
		const result = buildGenerationPrompt({
			profile: MINIMAL_PROFILE,
			jobDescription: "Test job",
			template: BUILTIN_TEMPLATES[0],
		});
		expect(result).toContain("Alex");
		expect(result).toContain("Chen");
		expect(result).toContain("alex@example.com");
		expect(result).toContain("Acme Corp");
		expect(result).toContain("MIT");
	});

	test("does not include profilePicture field in JSON output", () => {
		const result = buildGenerationPrompt({
			profile: MINIMAL_PROFILE,
			jobDescription: "Test job description here.",
			template: BUILTIN_TEMPLATES[0],
		});
		expect(result).not.toContain('"profilePicture"');
	});
});
