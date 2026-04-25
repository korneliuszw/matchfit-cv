import { resolveFonts } from "./fonts.ts";
import type { FontSource } from "../shared/types.ts";

console.log("[MatchFitCV:OFF] Offscreen document loaded", {
	timestamp: Date.now(),
});

const iframe = document.createElement("iframe");
iframe.src = chrome.runtime.getURL("src/sandbox/index.html");
iframe.style.display = "none";
document.body.appendChild(iframe);

interface CompilePayload {
	target: "offscreen";
	action: "compile";
	typstSource: string;
	fonts: readonly FontSource[];
}

interface PendingCompile {
	message: CompilePayload;
	sendResponse: (response: unknown) => void;
}

let pendingCompile: PendingCompile | null = null;
let sandboxReady = false;

iframe.onload = () => {
	console.log("[MatchFitCV:OFF] Sandbox iframe loaded");
};

window.addEventListener("message", (event) => {
	if (event.source !== iframe.contentWindow) {
		return;
	}

	const data = event.data as {
		type?: string;
		success?: boolean;
		pdfBuffer?: Uint8Array;
		error?: string;
	};

	if (data.type === "sandbox-ready") {
		console.log("[MatchFitCV:OFF] Sandbox reported ready");
		sandboxReady = true;
		if (pendingCompile) {
			forwardToSandbox(pendingCompile);
			pendingCompile = null;
		}
		return;
	}

	if (!pendingCompile) {
		console.warn("[MatchFitCV:OFF] No pending compile response callback");
		return;
	}

	const { sendResponse } = pendingCompile;
	pendingCompile = null;

	if (data.success && data.pdfBuffer) {
		const blob = new Blob([data.pdfBuffer.buffer as ArrayBuffer], {
			type: "application/pdf",
		});
		const blobUrl = URL.createObjectURL(blob);
		console.log("[MatchFitCV:OFF] Blob created, size:", blob.size);
		sendResponse({ success: true, blobUrl });
	} else {
		sendResponse({
			success: false,
			error: data.error ?? "Unknown sandbox error",
		});
	}
});

async function forwardToSandbox(pending: PendingCompile): Promise<void> {
	const { message } = pending;
	console.log("[MatchFitCV:OFF] Resolving fonts...");
	let fontBuffers: Uint8Array[];
	try {
		fontBuffers = await resolveFonts(message.fonts);
		console.log("[MatchFitCV:OFF] Resolved", fontBuffers.length, "font buffers");
	} catch (error) {
		console.error("[MatchFitCV:OFF] Font resolution failed:", error);
		pending.sendResponse({ success: false, error: `Font resolution failed: ${String(error)}` });
		return;
	}

	console.log("[MatchFitCV:OFF] Forwarding compile to sandbox iframe...");
	const payload = {
		action: message.action,
		typstSource: message.typstSource,
		fontBuffers,
	};
	const transferables = fontBuffers.map((b) => b.buffer);
	iframe.contentWindow!.postMessage(payload, "*", transferables);
}

chrome.runtime.onMessage.addListener(
	(message: CompilePayload, _sender, sendResponse) => {
		console.log("[MatchFitCV:OFF] Received message:", {
			target: message.target,
			action: message.action,
			fonts: message.fonts?.length ?? 0,
		});

		if (message.target !== "offscreen" || message.action !== "compile") {
			console.log("[MatchFitCV:OFF] Ignoring non-compile message");
			return false;
		}

		if (!sandboxReady) {
			console.log("[MatchFitCV:OFF] Sandbox not ready yet, queueing...");
			pendingCompile = { message, sendResponse };
		} else {
			pendingCompile = { message, sendResponse };
			void forwardToSandbox(pendingCompile);
		}

		return true;
	},
);

console.log("[MatchFitCV:OFF] Message listener registered");
