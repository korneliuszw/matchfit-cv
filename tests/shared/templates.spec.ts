import { expect, test } from "@playwright/test";
import {
	BUILTIN_TEMPLATES,
	findTemplateById,
} from "../../src/shared/templates.ts";
import type { Template } from "../../src/shared/types.ts";

test.describe("findTemplateById", () => {
	test('finds built-in "modern-cv" template', () => {
		const result = findTemplateById("modern-cv");
		expect(result).toBeDefined();
		expect(result!.id).toBe("modern-cv");
		expect(result!.name).toBe("Modern CV");
		expect(result!.isBuiltin).toBe(true);
	});

	test("returns undefined for unknown template id", () => {
		const result = findTemplateById("nonexistent-template");
		expect(result).toBeUndefined();
	});

	test("finds custom template when provided", () => {
		const custom: Template = {
			id: "my-custom",
			name: "My Custom",
			skeleton: "#show: body",
			requiresPackages: [],
			isBuiltin: false,
			fonts: [],
		};
		const result = findTemplateById("my-custom", [custom]);
		expect(result).toBeDefined();
		expect(result!.id).toBe("my-custom");
		expect(result!.name).toBe("My Custom");
	});

	test("built-in template takes precedence over custom with same id", () => {
		const custom: Template = {
			id: "modern-cv",
			name: "Overridden",
			skeleton: "#show: override",
			requiresPackages: [],
			isBuiltin: false,
			fonts: [],
		};
		const result = findTemplateById("modern-cv", [custom]);
		expect(result).toBeDefined();
		expect(result!.id).toBe("modern-cv");
		expect(result!.name).toBe("Modern CV");
	});

	test("returns undefined when custom templates array is empty", () => {
		const result = findTemplateById("my-custom", []);
		expect(result).toBeUndefined();
	});

	test("BUILTIN_TEMPLATES is readonly and contains modern-cv", () => {
		expect(BUILTIN_TEMPLATES.length).toBeGreaterThan(0);
		expect(BUILTIN_TEMPLATES[0].id).toBe("modern-cv");
	});
});
