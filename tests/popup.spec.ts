import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures/extension.ts";

const POPUP_PATH = "/src/popup/index.html";

async function navigateToPopup(page: Page, extensionId: string) {
	await page.goto(`chrome-extension://${extensionId}${POPUP_PATH}`);
}

async function setGenerationState(page: Page, state: Record<string, unknown>) {
	const tabId = await page.evaluate(() =>
		chrome.tabs
			.query({ active: true, currentWindow: true })
			.then((tabs) => tabs[0].id!),
	);
	await page.evaluate(
		({ tabId, state }) =>
			chrome.storage.local.set({ matchfit_generations: { [tabId]: state } }),
		{ tabId, state },
	);
}

test.describe("Popup", () => {
	test("shows idle state when no generation is active", async ({
		page,
		extensionId,
	}) => {
		await navigateToPopup(page, extensionId);
		await expect(page.getByText("MatchFitCV")).toBeVisible();
		await expect(page.getByText(/Visit a job page/)).toBeVisible();
	});

	test("shows analyzing spinner", async ({ page, extensionId }) => {
		await navigateToPopup(page, extensionId);
		const state = {
			status: "analyzing",
			jobUrl: "https://example.com/job/1",
			jobDescription: "test",
			timestamp: Date.now(),
		};
		await setGenerationState(page, state);
		await page.reload();
		await expect(page.getByText("Analyzing job...")).toBeVisible();
	});

	test("shows generating spinner", async ({ page, extensionId }) => {
		await navigateToPopup(page, extensionId);
		const state = {
			status: "generating",
			jobUrl: "https://example.com/job/1",
			jobDescription: "test",
			timestamp: Date.now(),
		};
		await setGenerationState(page, state);
		await page.reload();
		await expect(page.getByText("Generating CV...")).toBeVisible();
	});

	test("shows compiling state with optional debug section", async ({
		page,
		extensionId,
	}) => {
		await navigateToPopup(page, extensionId);
		const state = {
			status: "compiling",
			jobUrl: "https://example.com/job/1",
			jobDescription: "test",
			generatedTypst: "#show: body",
			timestamp: Date.now(),
		};
		await setGenerationState(page, state);
		await page.reload();
		await expect(page.getByText("Compiling PDF...")).toBeVisible();
		await expect(page.getByText("Debug: Typst source")).toBeVisible();
	});

	test("shows compiling without debug when no generatedTypst", async ({
		page,
		extensionId,
	}) => {
		await navigateToPopup(page, extensionId);
		const state = {
			status: "compiling",
			jobUrl: "https://example.com/job/1",
			jobDescription: "test",
			timestamp: Date.now(),
		};
		await setGenerationState(page, state);
		await page.reload();
		await expect(page.getByText("Compiling PDF...")).toBeVisible();
		await expect(page.getByText("Debug: Typst source")).not.toBeVisible();
	});

	test("shows done success state with dismiss button", async ({
		page,
		extensionId,
	}) => {
		await navigateToPopup(page, extensionId);
		const state = {
			status: "done",
			jobUrl: "https://example.com/job/1",
			jobDescription: "test",
			timestamp: Date.now(),
		};
		await setGenerationState(page, state);
		await page.reload();
		await expect(page.getByText("Success!")).toBeVisible();
		await expect(page.getByText("Your CV has been downloaded.")).toBeVisible();
		const dismissBtn = page.getByText("Dismiss");
		await expect(dismissBtn).toBeVisible();
	});

	test("shows error state with error message and debug section", async ({
		page,
		extensionId,
	}) => {
		await navigateToPopup(page, extensionId);
		const state = {
			status: "error",
			jobUrl: "https://example.com/job/1",
			jobDescription: "test",
			error: "Something went wrong",
			generatedTypst: "#show: error",
			timestamp: Date.now(),
		};
		await setGenerationState(page, state);
		await page.reload();
		await expect(page.locator(".text-red-600")).toBeVisible();
		await expect(page.getByText("Something went wrong")).toBeVisible();
		await expect(page.getByText("Debug: Typst source")).toBeVisible();
	});

	test("shows waiting-for-answers state", async ({ page, extensionId }) => {
		await navigateToPopup(page, extensionId);
		const state = {
			status: "waiting-for-answers",
			jobUrl: "https://example.com/job/1",
			jobDescription: "test",
			missingInfoQuestions: [
				{
					id: "q1",
					field: "personal.phone",
					question: "Phone?",
					context: "Needed for contact",
				},
			],
			timestamp: Date.now(),
		};
		await setGenerationState(page, state);
		await page.reload();
		await expect(page.getByText("Questions pending")).toBeVisible();
		await expect(page.getByText(/Check the job page/)).toBeVisible();
	});

	test("dismiss button clears generation state", async ({
		page,
		extensionId,
	}) => {
		await navigateToPopup(page, extensionId);
		const state = {
			status: "done",
			jobUrl: "https://example.com/job/1",
			jobDescription: "test",
			timestamp: Date.now(),
		};
		await setGenerationState(page, state);
		await page.reload();
		await expect(page.getByText("Success!")).toBeVisible();
		await page.getByText("Dismiss").click();
		await page.waitForTimeout(200);
		await expect(page.getByText(/Visit a job page/)).toBeVisible();
	});
});
