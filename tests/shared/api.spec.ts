import { expect, test } from "@playwright/test";
import { parseLLMResponse } from "../../src/shared/api.ts";

test.describe("parseLLMResponse", () => {
	test("extracts Typst from triple-backtick code fence", () => {
		const input =
			'Here is your CV:\n\n```typ\n#show: resume.with(\n  author: (firstname: "Alex"),\n)\n```\n\nGood luck!';
		const result = parseLLMResponse(input);
		expect(result.typst).toBe(
			'#show: resume.with(\n  author: (firstname: "Alex"),\n)',
		);
	});

	test("detects raw Typst via #show heuristic", () => {
		const input = '#show: resume.with(\n  author: (firstname: "Alex"),\n)';
		const result = parseLLMResponse(input);
		expect(result.typst).toBe(input.trim());
	});

	test("detects raw Typst via #import heuristic", () => {
		const input = '#import "@preview/modern-cv:0.10.0": *\n\nSome content';
		const result = parseLLMResponse(input);
		expect(result.typst).toBe(input.trim());
	});

	test("throws on arbitrary text with no Typst content", () => {
		expect(() => parseLLMResponse("Hello, this is just a greeting.")).toThrow();
	});

	test("throws on empty string", () => {
		expect(() => parseLLMResponse("")).toThrow();
	});

	test("throws on whitespace-only string", () => {
		expect(() => parseLLMResponse("   \n  \t  ")).toThrow();
	});

	test("extracts Typst even with surrounding text", () => {
		const input =
			"Plain text before.\n\n```typ\n#show: body\n\nHello\n```\n\nPlain text after.";
		const result = parseLLMResponse(input);
		expect(result.typst).toBe("#show: body\n\nHello");
	});

	test("returns first code fence when multiple present", () => {
		const input =
			"```typ\n#show: first\n```\n\nSome text\n\n```typ\n#show: second\n```";
		const result = parseLLMResponse(input);
		expect(result.typst).toBe("#show: first");
	});

	test("handles Typst fence with language specifier typst", () => {
		const input = "```typst\n#show: thing\n```";
		const result = parseLLMResponse(input);
		expect(result.typst).toBe("#show: thing");
	});
});
