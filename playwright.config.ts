import { defineConfig } from "@playwright/test";

export default defineConfig({
	testDir: "./tests",
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 2 : 0,
	workers: process.env.CI ? 1 : undefined,
	reporter: "html",
	timeout: 30000,
	use: {
		trace: "on-first-retry",
	},
	projects: [
		{
			name: "unit",
			testMatch: "shared/*.spec.ts",
		},
		{
			name: "extension",
			testMatch: [
				"popup.spec.ts",
				"options.spec.ts",
				"content.spec.ts",
				"integration.spec.ts",
			],
			use: {
				headless: true,
			},
		},
	],
});
