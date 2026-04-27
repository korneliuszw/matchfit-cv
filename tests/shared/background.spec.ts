import { expect, test } from "@playwright/test";
import { injectProfilePicture } from "../../src/shared/profile-picture.ts";

const TYPST_WITH_PLACEHOLDER = `#import "@preview/modern-cv:0.10.0": *

#show: resume.with(
  author: (firstname: "Alex",),
  profile-picture: __PROFILE_PICTURE__,
)`;

const TYPST_MULTIPLE = `__PROFILE_PICTURE__ first
__PROFILE_PICTURE__ second`;

const TYPST_WITHOUT_PLACEHOLDER = `#show: resume.with(author: ())`;

test.describe("injectProfilePicture", () => {
	test('replaces placeholder with "none" when no picture provided', () => {
		const result = injectProfilePicture(TYPST_WITH_PLACEHOLDER);
		expect(result).toContain("profile-picture: none");
		expect(result).not.toContain("__PROFILE_PICTURE__");
	});

	test('replaces all placeholder occurrences with "none" when no picture', () => {
		const result = injectProfilePicture(TYPST_MULTIPLE);
		expect(result).not.toContain("__PROFILE_PICTURE__");
		expect(result).toBe("none first\nnone second");
	});

	test("injects base64 decode code for valid PNG data URL", () => {
		const result = injectProfilePicture(
			TYPST_WITH_PLACEHOLDER,
			"data:image/png;base64,iVBORw0KGgo=",
		);
		expect(result).toContain('#import "@preview/based:0.2.0": base64');
		expect(result).toContain('pfp-bytes = base64.decode("iVBORw0KGgo=")');
		expect(result).toContain('pfp-image = image(pfp-bytes, format: "png")');
		expect(result).toContain("profile-picture: pfp-image");
		expect(result).not.toContain("__PROFILE_PICTURE__");
	});

	test("handles svg+xml format conversion to svg", () => {
		const result = injectProfilePicture(
			TYPST_WITH_PLACEHOLDER,
			"data:image/svg+xml;base64,PHN2Zy8+",
		);
		expect(result).toContain('format: "svg"');
	});

	test("handles jpeg format conversion to jpg", () => {
		const result = injectProfilePicture(
			TYPST_WITH_PLACEHOLDER,
			"data:image/jpeg;base64,/9j/4AAQ==",
		);
		expect(result).toContain('format: "jpg"');
	});

	test('falls back to "none" for invalid data URL format', () => {
		const result = injectProfilePicture(
			TYPST_WITH_PLACEHOLDER,
			"not-a-data-url",
		);
		expect(result).toContain("profile-picture: none");
		expect(result).not.toContain("base64.decode");
	});

	test("returns input unchanged when no placeholder and no picture", () => {
		const result = injectProfilePicture(TYPST_WITHOUT_PLACEHOLDER);
		expect(result).toBe(TYPST_WITHOUT_PLACEHOLDER);
	});

	test("inserts base64 code after last #import line", () => {
		const input = `#import "one"\n\nContent\n\n#import "two"\n\n#show: body\n__PROFILE_PICTURE__`;
		const result = injectProfilePicture(input, "data:image/png;base64,abc");
		const lines = result.split("\n");
		const importTwoIndex = lines.indexOf('#import "two"');
		const base64ImportIndex = lines.indexOf(
			'#import "@preview/based:0.2.0": base64',
		);
		expect(base64ImportIndex).toBe(importTwoIndex + 2);
	});
});
