console.log("[MatchFitCV:OFF] Offscreen document loaded", {
	timestamp: Date.now(),
});

const iframe = document.createElement("iframe");
iframe.src = chrome.runtime.getURL("src/sandbox/index.html");
iframe.style.display = "none";
document.body.appendChild(iframe);

let pendingMessage: CompileMessage | null = null;
let pendingSendResponse: ((response: unknown) => void) | null = null;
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
		if (pendingMessage && pendingSendResponse) {
			forwardToSandbox(pendingMessage);
			pendingMessage = null;
			pendingSendResponse = null;
		}
		return;
	}

	if (!pendingSendResponse) {
		console.warn("[MatchFitCV:OFF] No pending response callback");
		return;
	}

	if (data.success && data.pdfBuffer) {
		const blob = new Blob([data.pdfBuffer.buffer as ArrayBuffer], {
			type: "application/pdf",
		});
		const blobUrl = URL.createObjectURL(blob);
		console.log("[MatchFitCV:OFF] Blob created, size:", blob.size);
		pendingSendResponse({ success: true, blobUrl });
	} else {
		pendingSendResponse({
			success: false,
			error: data.error ?? "Unknown sandbox error",
		});
	}

	pendingSendResponse = null;
});

interface CompileMessage {
	target: "offscreen";
	action: "compile";
	typstSource: string;
}

function forwardToSandbox(message: CompileMessage) {
	console.log("[MatchFitCV:OFF] Forwarding compile to sandbox iframe...");
	iframe.contentWindow!.postMessage(
		{ action: message.action, typstSource: message.typstSource },
		"*",
	);
}

chrome.runtime.onMessage.addListener(
	(message: CompileMessage, _sender, sendResponse) => {
		console.log("[MatchFitCV:OFF] Received message:", {
			target: message.target,
			action: message.action,
		});

		if (message.target !== "offscreen" || message.action !== "compile") {
			console.log("[MatchFitCV:OFF] Ignoring non-compile message");
			return false;
		}

		if (!sandboxReady) {
			console.log("[MatchFitCV:OFF] Sandbox not ready yet, queueing...");
			pendingMessage = message;
			pendingSendResponse = sendResponse;
		} else {
			pendingSendResponse = sendResponse;
			forwardToSandbox(message);
		}

		return true;
	},
);

console.log("[MatchFitCV:OFF] Message listener registered");
