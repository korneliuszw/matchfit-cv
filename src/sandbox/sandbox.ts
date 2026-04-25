import { $typst, loadFonts } from "@myriaddreamin/typst.ts";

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

		const result = await $typst.pdf({ mainContent: data.typstSource });
		if (!result) {
			throw new Error("Compilation failed: no result from $typst.pdf()");
		}

		const pdfBuffer = result;
		console.log(
			"[MatchFitCV:SANDBOX] Compilation successful, size:",
			pdfBuffer.length,
		);

		window.parent.postMessage(
			{ success: true, pdfBuffer },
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
