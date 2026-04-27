import { type BrowserContext, test as base, chromium } from "@playwright/test";
import path from "path";

const pathToExtension = path.resolve(import.meta.dirname!, "../../dist");

export const test = base.extend<{
	context: BrowserContext;
	extensionId: string;
}>({
	// biome-ignore lint/correctness/noEmptyPattern: Playwright fixture API requires empty destructuring for no-dependency fixture
	context: async ({}, use) => {
		const ctx = await chromium.launchPersistentContext("", {
			channel: "chromium",
			args: [
				`--disable-extensions-except=${pathToExtension}`,
				`--load-extension=${pathToExtension}`,
			],
		});
		await use(ctx);
		await ctx.close();
	},
	extensionId: async ({ context }, use) => {
		let [serviceWorker] = context.serviceWorkers();
		if (!serviceWorker) {
			serviceWorker = await context.waitForEvent("serviceworker");
		}
		const extensionId = serviceWorker.url().split("/")[2];
		await use(extensionId);
	},
});

export const expect = test.expect;
