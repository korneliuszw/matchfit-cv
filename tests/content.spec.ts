import type { BrowserContext } from "@playwright/test";
import { expect, test } from "./fixtures/extension.ts";

const TEST_SELECTORS = [
	{
		id: "test-selector-1",
		name: "Test Jobs",
		urlPattern: "*://example.com/jobs/*",
		selector: "#job-description",
		fallbackToBody: false,
		isEnabled: true,
	},
];
const TEST_PROFILE = {
	id: "test-profile",
	personal: { firstName: "Test", lastName: "User", email: "test@example.com" },
	experience: [],
	projects: [],
	education: [],
	skills: { categories: [] },
	languages: [],
	preferences: { aspirations: "", preferredIndustries: [], preferredRoles: [] },
};
const TEST_SETTINGS = {
	apiUrl: "https://api.openai.com/v1",
	apiKey: "test-key",
	model: "gpt-4o",
	selectedTemplateId: "modern-cv",
};

async function setupStorage(context: BrowserContext): Promise<void> {
	const sw =
		context.serviceWorkers()[0] ||
		(await context.waitForEvent("serviceworker"));
	await sw.evaluate(
		({ selectors, profile, settings }) =>
			chrome.storage.local.set({
				matchfit_selectors: selectors,
				matchfit_profile: profile,
				matchfit_settings: settings,
			}),
		{
			selectors: TEST_SELECTORS,
			profile: TEST_PROFILE,
			settings: TEST_SETTINGS,
		},
	);
}

test.describe("Content Script", () => {
	test.beforeEach(async ({ context }) => {
		await setupStorage(context);
	});

	test("injects Generate CV button on matching URL patterns", async ({
		context,
	}) => {
		const page = await context.newPage();
		await page.route("https://example.com/jobs/123", async (route) => {
			await route.fulfill({
				contentType: "text/html",
				body: '<html><body><div id="job-description">Senior Engineer role</div></body></html>',
			});
		});
		await page.goto("https://example.com/jobs/123", { waitUntil: "commit" });
		await page.waitForTimeout(1500);
		const shadowHost = page.locator("#matchfit-cv-host");
		await expect(shadowHost).toBeAttached();
	});

	test("does NOT inject Generate CV button on non-matching URLs", async ({
		context,
	}) => {
		const page = await context.newPage();
		await page.route("https://example.com/about", async (route) => {
			await route.fulfill({
				contentType: "text/html",
				body: "<html><body>About page</body></html>",
			});
		});
		await page.goto("https://example.com/about", { waitUntil: "commit" });
		await page.waitForTimeout(1500);
		const shadowHost = page.locator("#matchfit-cv-host");
		await expect(shadowHost).not.toBeAttached();
	});

	test("injects Import to MatchFitCV button on LinkedIn profile pages", async ({
		context,
	}) => {
		const page = await context.newPage();
		await page.route("https://www.linkedin.com/in/testuser", async (route) => {
			await route.fulfill({
				contentType: "text/html",
				body: "<html><body><h1>Test User</h1></body></html>",
			});
		});
		await page.goto("https://www.linkedin.com/in/testuser", {
			waitUntil: "commit",
		});
		await page.waitForTimeout(1500);
		const shadowHost = page.locator("#matchfit-cv-host");
		await expect(shadowHost).toBeAttached();
	});
});
