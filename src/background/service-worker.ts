import { callLLM, parseLLMResponse } from "../shared/api.ts";
import { buildGenerationPrompt } from "../shared/prompts.ts";
import {
	clearGenerationState,
	getCustomTemplates,
	getGenerationState,
	getProfile,
	getSettings,
	setGenerationState,
	setProfile,
} from "../shared/storage.ts";
import { findTemplateById } from "../shared/templates.ts";
import type {
	ExtensionSettings,
	FontSource,
	GenerationState,
	GlobalProfile,
	LinkedinData,
	Question,
} from "../shared/types.ts";

console.log("[MatchFitCV:BG] Service worker started", {
	timestamp: Date.now(),
});

chrome.runtime.onInstalled.addListener((details) => {
	console.log("[MatchFitCV:BG] Extension installed/updated", {
		reason: details.reason,
		previousVersion: details.previousVersion,
	});
});

chrome.tabs.onRemoved.addListener((tabId) => {
	console.log("[MatchFitCV:BG] Tab closed, cleaning up generation state:", tabId);
	clearGenerationState(tabId).catch(() => {});
});

interface ExtractJobMessage {
	type: "EXTRACT_JOB";
	url: string;
	title: string;
	description: string;
}

interface AnswerQuestionsMessage {
	type: "ANSWER_QUESTIONS";
	answers: Record<string, string>;
	tabId?: number;
}

interface LinkedInImportMessage {
	type: "LINKEDIN_IMPORT";
	data: {
		headline?: string;
		summary?: string;
		experiences: Array<{
			title: string;
			company: string;
			dateRange: string;
			description: string;
		}>;
	};
}

type BackgroundMessage =
	| ExtractJobMessage
	| AnswerQuestionsMessage
	| LinkedInImportMessage;

chrome.runtime.onMessage.addListener(
	(message: BackgroundMessage, sender, sendResponse) => {
		console.log("[MatchFitCV:BG] Received message", {
			type: (message as unknown as Record<string, unknown>).type,
			sender: sender.id ?? "unknown",
		});

		if (message.type === "EXTRACT_JOB") {
			console.log("[MatchFitCV:BG] Handling EXTRACT_JOB", {
				url: message.url,
				title: message.title,
				descLength: message.description.length,
				description: message.description,
			});
			handleExtractJob(message, sender)
				.then(() => {
					console.log("[MatchFitCV:BG] EXTRACT_JOB handled successfully");
					sendResponse({ success: true, tabId: sender.tab?.id });
				})
				.catch((error) => {
					console.error("[MatchFitCV:BG] EXTRACT_JOB failed", error);
					sendResponse({ success: false, error: String(error) });
				});
			return true;
		}

		if (message.type === "ANSWER_QUESTIONS") {
			const tabId = message.tabId ?? sender.tab?.id;
			console.log("[MatchFitCV:BG] Handling ANSWER_QUESTIONS", {
				answerCount: Object.keys(message.answers).length,
				tabId,
			});
			if (tabId === undefined) {
				console.error("[MatchFitCV:BG] ANSWER_QUESTIONS missing tabId");
				sendResponse({ success: false, error: "No tabId" });
				return false;
			}
			handleAnswerQuestions(message.answers, tabId)
				.then(() => {
					console.log("[MatchFitCV:BG] ANSWER_QUESTIONS handled successfully");
					sendResponse({ success: true });
				})
				.catch((error) => {
					console.error("[MatchFitCV:BG] ANSWER_QUESTIONS failed", error);
					sendResponse({ success: false, error: String(error) });
				});
			return true;
		}

		if (message.type === "LINKEDIN_IMPORT") {
			console.log("[MatchFitCV:BG] Handling LINKEDIN_IMPORT", {
				headline: message.data.headline,
				experienceCount: message.data.experiences.length,
			});
			handleLinkedInImport(message.data)
				.then(() => {
					console.log("[MatchFitCV:BG] LINKEDIN_IMPORT handled successfully");
					sendResponse({ success: true });
				})
				.catch((error) => {
					console.error("[MatchFitCV:BG] LINKEDIN_IMPORT failed", error);
					sendResponse({ success: false, error: String(error) });
				});
			return true;
		}

		console.log("[MatchFitCV:BG] Unknown message type, ignoring");
		return false;
	},
);

async function handleExtractJob(
	message: ExtractJobMessage,
	sender: chrome.runtime.MessageSender,
): Promise<void> {
	console.log("[MatchFitCV:BG] handleExtractJob start");

	const tabId = sender.tab?.id;
	const state: GenerationState = {
		status: "analyzing",
		jobUrl: message.url,
		jobTitle: message.title,
		jobDescription: message.description,
		tabId,
		timestamp: Date.now(),
	};

	if (!tabId) {
		console.warn("[MatchFitCV:BG] No tabId available, cannot track generation");
		return;
	}

	console.log("[MatchFitCV:BG] Setting generation state to analyzing");
	await setGenerationState(tabId, state);

	console.log("[MatchFitCV:BG] Loading profile and settings...");
	const profile = await getProfile();
	const settings = await getSettings();
	console.log(
		"[MatchFitCV:BG] Loaded profile:",
		profile ? "yes" : "no",
		"settings:",
		settings ? "yes" : "no",
	);

	if (!profile) {
		console.error("[MatchFitCV:BG] No profile found");
		await setGenerationState(tabId, {
			...state,
			status: "error",
			error:
				"No profile found. Please set up your profile in the options page.",
		});
		return;
	}

	if (!settings || !settings.apiKey) {
		console.error("[MatchFitCV:BG] No API settings found");
		await setGenerationState(tabId, {
			...state,
			status: "error",
			error:
				"No API settings found. Please configure your LLM API in the options page.",
		});
		return;
	}

	if (!settings || !settings.apiKey) {
		console.error("[MatchFitCV:BG] No API settings found");
		await setGenerationState(tabId, {
			...state,
			status: "error",
			error: "No API settings found. Please configure your LLM API in the options page.",
		});
		return;
	}

	try {
		console.log("[MatchFitCV:BG] Starting CV generation...");
		const result = await generateCV(profile, settings, message.description);

		if (result.questions) {
			console.log("[MatchFitCV:BG] LLM returned questions");
			await setGenerationState(tabId, {
				...state,
				status: "waiting-for-answers",
				missingInfoQuestions: result.questions,
			});
			await notifyContentScript(result.questions, tabId);
			return;
		}

		if (result.typst) {
			console.log("[MatchFitCV:BG] LLM returned typst");
			await setGenerationState(tabId, {
				...state,
				status: "compiling",
				generatedTypst: result.typst,
			});

			await compileAndDownload(result.typst, result.fonts, tabId);
		} else {
			throw new Error("LLM returned neither typst nor questions");
		}
	} catch (error) {
		console.error("[MatchFitCV:BG] handleExtractJob error:", error);
		await setGenerationState(tabId, {
			...state,
			status: "error",
			error: String(error),
		});
	}
}

async function handleAnswerQuestions(
	answers: Record<string, string>,
	tabId?: number,
): Promise<void> {
	console.log("[MatchFitCV:BG] handleAnswerQuestions start");

	if (!tabId) {
		throw new Error("No tabId available for answer questions");
	}

	const state = await getGenerationState(tabId);

	if (!state || state.status !== "waiting-for-answers") {
		throw new Error("No pending questions found");
	}

	const updatedState: GenerationState = {
		...state,
		status: "generating",
		answers,
	};

	console.log("[MatchFitCV:BG] Setting state to generating");
	await setGenerationState(tabId, updatedState);

	const profile = await getProfile();
	const settings = await getSettings();

	if (!profile || !settings) {
		throw new Error("Missing profile or settings");
	}

	console.log("[MatchFitCV:BG] Re-generating CV with answers...");
	const result = await generateCV(
		profile,
		settings,
		state.jobDescription,
		answers,
	);

	if (result.questions) {
		await setGenerationState(tabId, {
			...updatedState,
			status: "waiting-for-answers",
			missingInfoQuestions: result.questions,
		});
		await notifyContentScript(result.questions, tabId);
		return;
	}

	if (result.typst) {
		chrome.tabs
			.sendMessage(tabId, { type: "CLOSE_QUESTIONS_MODAL" })
			.catch(() => {});

		await setGenerationState(tabId, {
			...updatedState,
			status: "compiling",
			generatedTypst: result.typst,
		});

		await compileAndDownload(result.typst, result.fonts, tabId);
	}
}

async function notifyContentScript(
	questions: readonly Question[],
	tabId?: number,
): Promise<void> {
	if (!tabId) {
		console.warn(
			"[MatchFitCV:BG] No tabId to notify content script",
		);
		return;
	}
	try {
		await chrome.tabs.sendMessage(tabId, {
			type: "SHOW_QUESTIONS",
			questions,
		});
		console.log(
			"[MatchFitCV:BG] Notified content script of questions",
		);
	} catch (error) {
		console.warn(
			"[MatchFitCV:BG] Failed to notify content script (tab might have closed):",
			error,
		);
	}
}

async function generateCV(
	profile: GlobalProfile,
	settings: ExtensionSettings,
	jobDescription: string,
	previousAnswers?: Record<string, string>,
): Promise<{
	typst?: string;
	questions?: readonly Question[];
	fonts?: readonly FontSource[];
}> {
	console.log("[MatchFitCV:BG] generateCV start", {
		model: settings.model,
		templateId: settings.selectedTemplateId,
		hasPreviousAnswers: !!previousAnswers,
	});

	const customTemplates = await getCustomTemplates();
	console.log(
		"[MatchFitCV:BG] Custom templates count:",
		customTemplates?.length ?? 0,
	);

	const template = findTemplateById(
		settings.selectedTemplateId,
		customTemplates ?? [],
	);
	console.log(
		"[MatchFitCV:BG] Resolved template:",
		template?.id ?? "NOT FOUND",
	);

	if (!template) {
		throw new Error(`Template not found: ${settings.selectedTemplateId}`);
	}

	const prompt = buildGenerationPrompt({
		profile,
		jobDescription,
		template,
		previousAnswers,
	});
	console.log("[MatchFitCV:BG] Prompt built, length:", prompt.length);

	console.log("[MatchFitCV:BG] Calling LLM...");
	const response = await callLLM(
		{
			apiUrl: settings.apiUrl,
			apiKey: settings.apiKey,
			model: settings.model,
		},
		prompt,
	);

	if ("questions" in response) {
		console.log(
			"[MatchFitCV:BG] LLM requested missing info, questions:",
			response.questions.length,
		);
		return { questions: response.questions, fonts: template.fonts };
	}

	console.log(
		"[MatchFitCV:BG] LLM response received, length:",
		response.text.length,
	);
	console.log("[MatchFitCV:BG] LLM response preview:", response.text.slice(0, 200));

	const parsed = parseLLMResponse(response.text);
	console.log("[MatchFitCV:BG] Parsed response:", {
		hasTypst: !!parsed.typst,
		hasQuestions: !!parsed.questions,
	});

	let typst = parsed.typst;
	if (typst) {
		typst = injectProfilePicture(typst, profile.personal.profilePicture);
	}

	return { typst, questions: parsed.questions, fonts: template.fonts };
}

async function handleLinkedInImport(data: LinkedinData): Promise<void> {
	console.log("[MatchFitCV:BG] handleLinkedInImport start");
	const profile = await getProfile();
	if (!profile) {
		throw new Error("No profile found. Please create a profile first.");
	}

	const updatedProfile: GlobalProfile = {
		...profile,
		scrapedLinkedin: data,
	};

	await setProfile(updatedProfile);
	console.log("[MatchFitCV:BG] LinkedIn data saved to profile");
}

function injectProfilePicture(
	typstSource: string,
	profilePicture?: string,
): string {
	if (!profilePicture) {
		return typstSource.replace(/__PROFILE_PICTURE__/g, "none");
	}

	// Parse data URL: data:image/<format>;base64,<payload>
	const match = profilePicture.match(/^data:image\/([^;]+);base64,(.+)$/);
	if (!match) {
		console.warn(
			"[MatchFitCV:BG] Invalid profile picture data URL format, falling back to none",
		);
		return typstSource.replace(/__PROFILE_PICTURE__/g, "none");
	}

	let format = match[1];
	if (format === "svg+xml") {
		format = "svg";
	}
	if (format === "jpeg") {
		format = "jpg";
	}
	const base64Payload = match[2];

	// Insert the based import and variable definitions after the last #import line
	const lines = typstSource.split("\n");
	let insertIndex = 0;
	for (let i = 0; i < lines.length; i++) {
		if (lines[i].trim().startsWith("#import")) {
			insertIndex = i + 1;
		}
	}
	lines.splice(
		insertIndex,
		0,
		"",
		`#import "@preview/based:0.2.0": base64`,
		`#let pfp-bytes = base64.decode("${base64Payload}")`,
		`#let pfp-image = image(pfp-bytes, format: "${format}")`,
	);

	return lines.join("\n").replace(/__PROFILE_PICTURE__/g, "pfp-image");
}

async function compileAndDownload(
	typstSource: string,
	fonts: readonly FontSource[] | undefined,
	tabId: number,
): Promise<void> {
	try {
		const pdfBase64 = await compileTypstInOffscreen(typstSource, fonts);
		await downloadPdf(pdfBase64, tabId);

		const state = await getGenerationState(tabId);
		if (state) {
			await setGenerationState(tabId, { ...state, status: "done" });
		}
	} catch (error) {
		console.error("[MatchFitCV:BG] compileAndDownload error:", error);
		const state = await getGenerationState(tabId);
		if (state) {
			await setGenerationState(tabId, {
				...state,
				status: "error",
				error: `PDF compilation failed: ${String(error)}`,
			});
		}
	}
}

let compilationPromise: Promise<string> | null = null;

async function compileTypstInOffscreen(
	typstSource: string,
	fonts?: readonly FontSource[],
): Promise<string> {
	if (compilationPromise) {
		await compilationPromise;
	}

	compilationPromise = (async () => {
		try {
			const result = await runCompilation(typstSource, fonts);
			console.log("[MatchFitCV:BG] runCompilation returned successfully");
			return result;
		} finally {
			console.log("[MatchFitCV:BG] Closing offscreen document...");
			await closeOffscreenDocument();
			console.log("[MatchFitCV:BG] Offscreen document closed");
			compilationPromise = null;
		}
	})();

	return compilationPromise;
}

async function runCompilation(
	typstSource: string,
	fonts?: readonly FontSource[],
): Promise<string> {
	console.log(
		"[MatchFitCV:BG] runCompilation start, fonts:",
		fonts?.length ?? 0,
	);
	const offscreenUrl = chrome.runtime.getURL("src/offscreen/index.html");

	const existingContexts = await chrome.runtime.getContexts({
		contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
	});
	console.log(
		"[MatchFitCV:BG] Existing offscreen contexts:",
		existingContexts.length,
	);

	if (existingContexts.length === 0) {
		console.log(
			"[MatchFitCV:BG] Creating offscreen document at:",
			offscreenUrl,
		);
		await chrome.offscreen.createDocument({
			url: offscreenUrl,
			reasons: [chrome.offscreen.Reason.WORKERS],
			justification: "Compile Typst to PDF using WASM",
		});
		console.log("[MatchFitCV:BG] Offscreen document created");
	} else {
		console.log("[MatchFitCV:BG] Reusing existing offscreen document");
	}

	console.log("[MatchFitCV:BG] Sending COMPILE message to offscreen...");
	const response = await chrome.runtime.sendMessage({
		target: "offscreen",
		action: "compile",
		typstSource,
		fonts: fonts ?? [],
	});
	console.log("[MatchFitCV:BG] Received response from offscreen:", response);

	const msg = response as {
		success: boolean;
		pdfBase64?: string;
		error?: string;
	};

	if (!msg.success) {
		throw new Error(msg.error ?? "Unknown compilation error");
	}

	if (msg.pdfBase64) {
		console.log(
			"[MatchFitCV:BG] PDF base64 received, length:",
			msg.pdfBase64.length,
		);
		return msg.pdfBase64;
	}

	throw new Error("No pdfBase64 in successful response");
}

async function closeOffscreenDocument(): Promise<void> {
	const existingContexts = await chrome.runtime.getContexts({
		contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
	});

	if (existingContexts.length > 0) {
		console.log("[MatchFitCV:BG] Closing offscreen document...");
		await chrome.offscreen.closeDocument();
		console.log("[MatchFitCV:BG] Offscreen document closed successfully");
	} else {
		console.log("[MatchFitCV:BG] No offscreen document to close");
	}
}

async function downloadPdf(pdfBase64: string, tabId: number): Promise<void> {
	const url = `data:application/pdf;base64,${pdfBase64}`;

	const state = await getGenerationState(tabId);
	const jobTitle = state?.jobTitle ?? "CV";
	const safeTitle = jobTitle
		.replace(/[^a-zA-Z0-9\s_-]/g, "")
		.trim()
		.replace(/\s+/g, "_")
		.slice(0, 60)
		.replace(/_+$/, "");
	const date = new Date().toISOString().split("T")[0];
	const filename = `${safeTitle}_MatchFitCV_${date}.pdf`;

	await chrome.downloads.download({
		url,
		filename,
		saveAs: true,
	});

	console.log("[MatchFitCV:BG] PDF download triggered:", filename);
}
