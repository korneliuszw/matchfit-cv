import type { FontSource } from "../shared/types.ts";

interface GoogleFontEntry {
	family: string;
	variants: string[];
	files: Record<string, string>;
}

let googleFontsCache: GoogleFontEntry[] | null = null;

async function loadGoogleFontsJson(): Promise<GoogleFontEntry[]> {
	if (googleFontsCache) {
		return googleFontsCache;
	}

	const url = chrome.runtime.getURL("google-fonts.json");
	console.log("[MatchFitCV:FONTS] Loading google-fonts.json from", url);
	const response = await fetch(url);
	if (!response.ok) {
		throw new Error(`Failed to load google-fonts.json: ${response.status}`);
	}
	const data = (await response.json()) as GoogleFontEntry[];
	googleFontsCache = data;
	console.log(
		"[MatchFitCV:FONTS] Loaded",
		data.length,
		"Google Fonts families",
	);
	return data;
}

function findGoogleFont(
	data: GoogleFontEntry[],
	family: string,
): GoogleFontEntry | undefined {
	return data.find((item) => item.family === family);
}

async function fetchFontBuffer(url: string): Promise<Uint8Array> {
	console.log("[MatchFitCV:FONTS] Fetching font from", url);
	const response = await fetch(url);
	if (!response.ok) {
		throw new Error(`Failed to fetch font from ${url}: ${response.status}`);
	}
	const arrayBuffer = await response.arrayBuffer();
	console.log(
		"[MatchFitCV:FONTS] Fetched",
		arrayBuffer.byteLength,
		"bytes from",
		url,
	);
	return new Uint8Array(arrayBuffer);
}

async function resolveGoogleFont(family: string): Promise<Uint8Array[]> {
	const data = await loadGoogleFontsJson();
	const entry = findGoogleFont(data, family);

	if (!entry) {
		throw new Error(`Google Font family not found: ${family}`);
	}

	console.log(
		"[MatchFitCV:FONTS] Resolving Google Font:",
		family,
		"- variants:",
		entry.variants.join(", "),
	);

	const urls = Object.values(entry.files);
	const buffers = await Promise.all(urls.map((url) => fetchFontBuffer(url)));
	console.log(
		"[MatchFitCV:FONTS] Resolved",
		buffers.length,
		"font files for",
		family,
	);
	return buffers;
}

async function resolveBundledFont(path: string): Promise<Uint8Array> {
	const url = chrome.runtime.getURL(path);
	console.log("[MatchFitCV:FONTS] Resolving bundled font:", path);
	return fetchFontBuffer(url);
}

export async function resolveFonts(
	fontSources: readonly FontSource[],
): Promise<Uint8Array[]> {
	console.log(
		"[MatchFitCV:FONTS] Resolving",
		fontSources.length,
		"font sources",
	);
	const buffers: Uint8Array[] = [];

	for (const source of fontSources) {
		if (source.type === "google") {
			const fontBuffers = await resolveGoogleFont(source.family);
			buffers.push(...fontBuffers);
		} else if (source.type === "bundled") {
			const fontBuffer = await resolveBundledFont(source.path);
			buffers.push(fontBuffer);
		}
	}

	console.log("[MatchFitCV:FONTS] Total font buffers:", buffers.length);
	return buffers;
}
