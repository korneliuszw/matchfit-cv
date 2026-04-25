import { $typst, loadFonts } from "@myriaddreamin/typst.ts";

function uint8ArrayToBase64(bytes: Uint8Array): string {
	let binary = "";
	for (let i = 0; i < bytes.byteLength; i++) {
		binary += String.fromCharCode(bytes[i]);
	}
	return btoa(binary);
}

console.log("[MatchFitCV:SANDBOX] Sandbox script loaded");

window.parent.postMessage({ type: "sandbox-ready" }, "*");

window.addEventListener("message", async (event) => {
	const data = event.data as {
		action: string;
		typstSource: string;
		fontBuffers: Uint8Array[];
	};
	if (data.action !== "compile") {
		return;
	}

	console.log(
		"[MatchFitCV:SANDBOX] Starting compilation, source length:",
		data.typstSource.length,
		"fonts:",
		data.fontBuffers?.length ?? 0,
	);

	try {
		$typst.setCompilerInitOptions({
			getModule: () => "/typst_ts_web_compiler_bg.wasm",
			beforeBuild: [loadFonts(data.fontBuffers ?? [])],
		});

		const pdfBuffer = await $typst.pdf({ mainContent: data.typstSource });
		if (!pdfBuffer) {
			throw new Error("Compilation failed: no result from $typst.pdf()");
		}

		const pdfBase64 = uint8ArrayToBase64(pdfBuffer);
		console.log(
			"[MatchFitCV:SANDBOX] Compilation successful, base64 length:",
			pdfBase64.length,
		);

		window.parent.postMessage(
			{ success: true, pdfBase64 },
			"*",
		);
	} catch (error) {
		console.error("[MatchFitCV:SANDBOX] Compilation error:", error);
		window.parent.postMessage(
			{ success: false, error: String(error) },
			"*",
		);
	}
});
