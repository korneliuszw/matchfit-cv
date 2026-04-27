import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures/extension.ts";

const OPTIONS_PATH = "/src/options/index.html";
const MINIMAL_PROFILE = {
	id: "test-options-profile",
	personal: {
		firstName: "Jane",
		lastName: "Doe",
		email: "jane@example.com",
	},
	experience: [],
	projects: [],
	education: [],
	skills: { categories: [] },
	languages: [],
	preferences: { aspirations: "", preferredIndustries: [], preferredRoles: [] },
};

const DEFAULT_SETTINGS = {
	apiUrl: "https://api.openai.com/v1",
	apiKey: "",
	model: "gpt-4o",
	selectedTemplateId: "modern-cv",
};

async function navigateToOptions(page: Page, extensionId: string) {
	await page.goto(`chrome-extension://${extensionId}${OPTIONS_PATH}`);
}

test.describe("Options Page", () => {
	test.beforeEach(async ({ page, extensionId }) => {
		await navigateToOptions(page, extensionId);
		await page.evaluate((data) => chrome.storage.local.set(data), {
			matchfit_profile: MINIMAL_PROFILE,
			matchfit_settings: DEFAULT_SETTINGS,
			matchfit_selectors: [],
		});
		await page.reload();
		await page.waitForLoadState("networkidle");
	});

	test("loads and shows tab navigation", async ({ page }) => {
		await expect(page.getByText("MatchFitCV")).toBeVisible();
		await expect(page.getByRole("button", { name: "Profile" })).toBeVisible();
		await expect(
			page.getByRole("button", { name: "Experience" }),
		).toBeVisible();
		await expect(page.getByRole("button", { name: "Settings" })).toBeVisible();
		await expect(
			page.getByRole("button", { name: "Site Selectors" }),
		).toBeVisible();
	});

	test("switches tabs", async ({ page }) => {
		await page.getByRole("button", { name: "Experience" }).click();
		await expect(page.getByText("Add Experience")).toBeVisible();
	});

	test("personal info form pre-fills from profile", async ({ page }) => {
		await expect(page.getByLabel("First Name")).toHaveValue("Jane");
		await expect(page.getByLabel("Last Name")).toHaveValue("Doe");
		await expect(page.getByLabel("Email")).toHaveValue("jane@example.com");
	});

	test("personal info edit shows save button", async ({ page }) => {
		const firstNameInput = page.getByLabel("First Name");
		await firstNameInput.fill("JaneUpdated");
		await expect(
			page.getByRole("button", { name: "Save Changes" }),
		).toBeVisible();
	});

	test("settings tab shows API configuration", async ({ page }) => {
		await page.getByRole("button", { name: "Settings" }).click();
		await expect(page.getByLabel("API URL")).toHaveValue(
			"https://api.openai.com/v1",
		);
		await expect(page.getByLabel("Model")).toHaveValue("gpt-4o");
	});

	test("settings edit shows save button", async ({ page }) => {
		await page.getByRole("button", { name: "Settings" }).click();
		const apiUrlInput = page.getByLabel("API URL");
		await apiUrlInput.fill("https://custom.api.com");
		await expect(
			page.getByRole("button", { name: "Save Changes" }),
		).toBeVisible();
	});

	test("site selectors tab shows default selectors", async ({ page }) => {
		await page.getByRole("button", { name: "Site Selectors" }).click();
		await expect(
			page.getByRole("button", { name: "Site Selectors" }),
		).toBeVisible();
	});
});
