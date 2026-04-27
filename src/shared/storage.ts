import type {
	ExtensionSettings,
	GenerationState,
	GlobalProfile,
	SiteSelector,
	Template,
} from "./types.ts";
import { DEFAULT_SITE_SELECTORS } from "./constants.ts";

export type GenerationsMap = Record<number, GenerationState>;

const STORAGE_KEYS = {
	profile: "matchfit_profile",
	settings: "matchfit_settings",
	selectors: "matchfit_selectors",
	generations: "matchfit_generations",
	customTemplates: "matchfit_custom_templates",
} as const;

interface StorageData {
	[STORAGE_KEYS.profile]?: GlobalProfile;
	[STORAGE_KEYS.settings]?: ExtensionSettings;
	[STORAGE_KEYS.selectors]?: SiteSelector[];
	[STORAGE_KEYS.generations]?: GenerationsMap;
	[STORAGE_KEYS.customTemplates]?: Template[];
}

async function readStorage<K extends keyof StorageData>(
	key: K,
): Promise<StorageData[K]> {
	console.log("[MatchFitCV:STORAGE] readStorage:", key);
	const result = await chrome.storage.local.get(key);
	const value = result[key] as StorageData[K];
	console.log(
		"[MatchFitCV:STORAGE] readStorage result:",
		key,
		value ? "found" : "undefined",
	);
	return value;
}

async function writeStorage<K extends keyof StorageData>(
	key: K,
	value: StorageData[K],
): Promise<void> {
	console.log("[MatchFitCV:STORAGE] writeStorage:", key);
	await chrome.storage.local.set({ [key]: value });
	console.log("[MatchFitCV:STORAGE] writeStorage done:", key);
}

export async function getProfile(): Promise<GlobalProfile | undefined> {
	return readStorage(STORAGE_KEYS.profile);
}

export async function setProfile(profile: GlobalProfile): Promise<void> {
	return writeStorage(STORAGE_KEYS.profile, profile);
}

export async function getSettings(): Promise<ExtensionSettings | undefined> {
	return readStorage(STORAGE_KEYS.settings);
}

export async function setSettings(settings: ExtensionSettings): Promise<void> {
	return writeStorage(STORAGE_KEYS.settings, settings);
}

export async function getSiteSelectors(): Promise<SiteSelector[]> {
	const stored = await readStorage(STORAGE_KEYS.selectors);
	const base = stored ?? [];
	const storedNames = new Set(base.map((s) => s.name));
	const missing = DEFAULT_SITE_SELECTORS.filter(
		(d) => !storedNames.has(d.name),
	);
	if (missing.length > 0) {
		const merged = [...base, ...missing];
		await writeStorage(STORAGE_KEYS.selectors, merged);
		return merged;
	}
	return base;
}

export async function setSiteSelectors(
	selectors: SiteSelector[],
): Promise<void> {
	return writeStorage(STORAGE_KEYS.selectors, selectors);
}

export async function getGenerationState(
	tabId: number,
): Promise<GenerationState | undefined> {
	const map = await readStorage(STORAGE_KEYS.generations);
	return map?.[tabId];
}

export async function setGenerationState(
	tabId: number,
	state: GenerationState,
): Promise<void> {
	const map = (await readStorage(STORAGE_KEYS.generations)) ?? {};
	map[tabId] = state;
	return writeStorage(STORAGE_KEYS.generations, map);
}

export async function clearGenerationState(tabId: number): Promise<void> {
	console.log("[MatchFitCV:STORAGE] clearGenerationState:", tabId);
	const map = (await readStorage(STORAGE_KEYS.generations)) ?? {};
	delete map[tabId];
	await writeStorage(STORAGE_KEYS.generations, map);
	console.log("[MatchFitCV:STORAGE] clearGenerationState done:", tabId);
}

export async function clearAllGenerationStates(): Promise<void> {
	console.log("[MatchFitCV:STORAGE] clearAllGenerationStates");
	await writeStorage(STORAGE_KEYS.generations, {});
	console.log("[MatchFitCV:STORAGE] clearAllGenerationStates done");
}

export async function getCustomTemplates(): Promise<Template[] | undefined> {
	return readStorage(STORAGE_KEYS.customTemplates);
}

export async function setCustomTemplates(templates: Template[]): Promise<void> {
	return writeStorage(STORAGE_KEYS.customTemplates, templates);
}
