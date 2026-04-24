import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import wasm from "vite-plugin-wasm";
import webExtension from "vite-plugin-web-extension";

export default defineConfig({
	plugins: [
		react(),
		wasm(),
		tailwindcss(),
		webExtension({
			manifest: "manifest.json",
			additionalInputs: [
				"src/popup/index.html",
				"src/options/index.html",
				"src/offscreen/index.html",
				"src/sandbox/index.html",
			],
		}),
	],
	// worker: {
	// 	plugins: [wasm()],
	// },
	build: {
		modulePreload: false,
	},
	optimizeDeps: {
		exclude: ["@myriaddreamin/typst-ts-web-compiler"],
	},
});
