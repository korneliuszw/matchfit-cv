import type { Page } from "@playwright/test";

export async function setStorage(
	page: Page,
	items: Record<string, unknown>,
): Promise<void> {
	await page.evaluate((data) => {
		return chrome.storage.local.set(data);
	}, items);
}

export async function clearStorage(page: Page): Promise<void> {
	await page.evaluate(() => chrome.storage.local.clear());
}

export async function getCurrentTabId(page: Page): Promise<number> {
	return page.evaluate(() =>
		chrome.tabs
			.query({ active: true, currentWindow: true })
			.then((tabs) => tabs[0].id!),
	);
}
