import type { BrowserContext, Worker } from "@playwright/test";
import { expect, test } from "./fixtures/extension.ts";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

const MOCK_TYPST = String.raw`#import "@preview/modern-cv:0.10.0": *

#show: resume.with(
  author: (
    firstname: "Test",
    lastname: "User",
    email: "test@example.com",
    phone: "+1-555-1234",
    github: "",
    linkedin: "",
    positions: ("Senior Engineer",),
  ),
  profile-picture: __PROFILE_PICTURE__,
  language: "en",
  colored-headers: true,
  show-footer: false,
)

= Experience

#resume-entry(
  title: "Senior Engineer",
  location: "SF",
  date: "2020 - 2023",
  description: "Acme",
)
#resume-item[
  - Built scalable systems
]

= Education

#resume-entry(
  title: "MIT",
  location: "Cambridge",
  date: "2016 - 2020",
  description: "BS CS",
)

= Skills

#resume-skill-item(
  "Frontend",
  (
    "React",
  ),
)

= Languages

#resume-skill-item(
  "Spoken Languages",
  (
    "English (Native)",
  ),
)`;

const MOCK_LLM_RESPONSE = {
	id: "mock-cmpl-01",
	object: "chat.completion",
	created: 1714233600,
	model: "gpt-4o",
	choices: [
		{
			index: 0,
			message: {
				role: "assistant",
				content: "```typ\n" + MOCK_TYPST + "\n```",
			},
			finish_reason: "stop",
		},
	],
	usage: { prompt_tokens: 100, completion_tokens: 10, total_tokens: 110 },
};

const TEST_PROFILE = {
	id: "integration-test-profile",
	personal: {
		firstName: "Test",
		lastName: "User",
		email: "test@example.com",
		phone: "+1-555-1234",
	},
	experience: [
		{
			id: "exp-int-1",
			title: "Senior Engineer",
			company: "Acme",
			location: "SF",
			dateRange: "2020-2023",
			bullets: ["Built scalable systems"],
			techStack: ["TypeScript"],
		},
	],
	projects: [],
	education: [
		{
			id: "edu-int-1",
			institution: "MIT",
			degree: "BS CS",
			location: "Cambridge",
			dateRange: "2016-2020",
		},
	],
	skills: { categories: [{ name: "Frontend", items: ["React"] }] },
	languages: [{ language: "English", proficiency: "Native" }],
	preferences: {
		aspirations: "Lead",
		preferredIndustries: [],
		preferredRoles: [],
	},
};

const TEST_SELECTORS = [
	{
		id: "sel-int-1",
		name: "Test Jobs",
		urlPattern: "*://example.com/jobs/*",
		selector: "#job-description",
		fallbackToBody: false,
		isEnabled: true,
	},
];

const TEST_SETTINGS = {
	apiUrl: "https://mock-llm.example.com/v1",
	apiKey: "mock-key",
	model: "gpt-4o",
	selectedTemplateId: "modern-cv",
};

async function setupStorage(sw: Worker): Promise<void> {
	await sw.evaluate(
		({ profile, settings, selectors }: Record<string, unknown>) =>
			chrome.storage.local.set({
				matchfit_profile: profile,
				matchfit_settings: settings,
				matchfit_selectors: selectors,
			}),
		{
			profile: TEST_PROFILE,
			settings: TEST_SETTINGS,
			selectors: TEST_SELECTORS,
		},
	);
}

async function mockLlmApi(context: BrowserContext): Promise<void> {
	await context.route(
		"https://mock-llm.example.com/v1/chat/completions",
		async (route) => {
			const body = JSON.stringify(MOCK_LLM_RESPONSE);
			await route.fulfill({
				status: 200,
				contentType: "application/json",
				body,
			});
		},
	);
}

async function createTestPage(context: BrowserContext) {
	const page = await context.newPage();
	await page.route("https://example.com/jobs/test-123", async (route) => {
		await route.fulfill({
			status: 200,
			contentType: "text/html",
			body: '<html><body><div id="job-description">Senior Software Engineer with TypeScript and React experience needed for our growing team.</div></body></html>',
		});
	});
	await page.goto("https://example.com/jobs/test-123", { waitUntil: "commit" });
	return page;
}

async function waitForGenerationDone(
	sw: Worker,
	tabId: number,
	timeout = 120000,
): Promise<Record<string, unknown>> {
	const start = Date.now();
	while (Date.now() - start < timeout) {
		const state: Record<string, unknown> | null = await sw.evaluate(
			(tid: number) =>
				chrome.storage.local.get("matchfit_generations").then((data) => {
					const map = (data.matchfit_generations ?? {}) as Record<
						number,
						unknown
					>;
					return (map[tid] ?? null) as Record<string, unknown> | null;
				}),
			tabId,
		);
		if (state) {
			if (state.status === "done") return state;
			if (state.status === "error")
				throw new Error(`Generation failed: ${String(state.error)}`);
		}
		await new Promise((r) => setTimeout(r, 500));
	}
	throw new Error("Timeout waiting for generation to complete");
}

async function extractPdfText(pdfBase64: string): Promise<string> {
	const bytes = new Uint8Array(Buffer.from(pdfBase64, "base64"));
	const pdf = await getDocument({ data: bytes }).promise;
	const parts: string[] = [];
	for (let i = 1; i <= pdf.numPages; i++) {
		const page = await pdf.getPage(i);
		const content = await page.getTextContent();
		parts.push(
			content.items.map((item: { str: string }) => item.str).join(" "),
		);
	}
	await pdf.destroy();
	return parts.join("\n");
}

test.describe("Full CV Generation", () => {
	test("generates CV with modern-cv template including package and font fetching", async ({
		context,
	}) => {
		const sw =
			context.serviceWorkers()[0] ??
			(await context.waitForEvent("serviceworker"));

		await setupStorage(sw);
		await mockLlmApi(context);

		const page = await createTestPage(context);

		const tabId = await sw.evaluate(() =>
			chrome.tabs
				.query({ url: "https://example.com/jobs/test-123" })
				.then((t) => t[0]!.id!),
		);

		await page.waitForTimeout(2000);

		const btn = page.locator("#matchfit-cv-generate-btn");
		await expect(btn).toBeAttached({ timeout: 5000 });

		await btn.click();

		const finalState = await waitForGenerationDone(sw, tabId);

		expect(finalState.status).toBe("done");
		expect(typeof finalState.generatedTypst).toBe("string");
		expect((finalState.generatedTypst as string).length).toBeGreaterThan(0);
		expect(finalState.generatedTypst).not.toContain("__PROFILE_PICTURE__");

		const pdfInfo = await sw.evaluate(
			() =>
				new Promise<Array<{ url: string; filename: string }>>((resolve) => {
					chrome.downloads.search({ limit: 1 }, (results) => {
						resolve(
							results.map((r) => ({
								url: r.url ?? "",
								filename: r.filename ?? "",
							})),
						);
					});
				}),
		);

		expect(pdfInfo.length).toBeGreaterThan(0);
		const pdfUrl = pdfInfo[0].url;
		expect(pdfUrl).toMatch(/^data:application\/pdf;base64,/);

		const base64Data = pdfUrl.replace(/^data:application\/pdf;base64,/, "");
		const pdfStart = Buffer.from(base64Data.slice(0, 20), "base64").toString(
			"ascii",
		);
		expect(pdfStart).toMatch(/^%PDF-/);

		const pdfText = await extractPdfText(base64Data);

		expect(pdfText).toContain("Test");
		expect(pdfText).toContain("User");
		expect(pdfText).toContain("Senior Engineer");
		expect(pdfText).toContain("Acme");
		expect(pdfText).toContain("MIT");
		expect(pdfText).toContain("Frontend");
		expect(pdfText).toContain("React");
		expect(pdfText).toContain("English");
	});
});
