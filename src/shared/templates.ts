import type { Template } from "./types.ts";

export const BUILTIN_TEMPLATES: readonly Template[] = [
	{
		id: "modern-cv",
		name: "Modern CV",
		skeleton: `#import "@preview/modern-cv:0.10.0": *

#show: resume.with(
  author: (
    firstname: "{{personal.firstName}}",
    lastname: "{{personal.lastName}}",
    email: "{{personal.email}}",
    phone: "{{personal.phone}}",
    github: "{{personal.github}}",
    linkedin: "{{personal.linkedin}}",
    positions: (
      "{{primaryRole}}",
    ),
  ),
  // profile-picture will be swapped by the extension after generation.
  // Leave __PROFILE_PICTURE__ exactly as-is; do not replace it.
  profile-picture: __PROFILE_PICTURE__,
  language: "en",
  colored-headers: true,
  show-footer: false,
)

// here write a "About Me" section based on the user profile and job description. Keep it concise (2-3 sentences) and impactful, write in 1st person as the candidate. Make it sound natural and not robotic, don't overdo it and exaggerate. Just raw text, no formatting needed.


= Experience

{{#each selectedExperience}}
#resume-entry(
  title: "{{title}}",
  location: "{{location}}",
  date: "{{dateRange}}",
  description: "{{company}}",
)
#resume-item[
  {{#each rephrasedBullets}}
  - {{this}}
  {{/each}}
]
{{/each}}

= Key Projects

{{#each selectedProjects}}
#resume-entry(
  title: "{{title}}",
  description: "{{description}}",
)
#resume-item[
  {{#each rephrasedBullets}}
  - {{this}}
  {{/each}}
]
{{/each}}

= Education

{{#each education}}
#resume-entry(
  title: "{{institution}}",
  location: "{{location}}",
  date: "{{dateRange}}",
  description: "{{degree}}",
)
{{/each}}

= Skills

{{#each skills.categories}}
#resume-skill-item(
  "{{name}}",
  (
    {{#each items}}
    "{{this}}",
    {{/each}}
  ),
)
{{/each}}

= Languages

#resume-skill-item(
  "Spoken Languages",
  (
    {{#each languages}}
    "{{language}} ({{proficiency}})",
    {{/each}}
  ),
)
`,
		requiresPackages: ["modern-cv@0.10.0"],
		isBuiltin: true,
		fonts: [
			{ type: "bundled", path: "fonts/Font Awesome 7 Free-Regular-400.otf" },
			{ type: "bundled", path: "fonts/Font Awesome 7 Free-Solid-900.otf" },
			{ type: "bundled", path: "fonts/Font Awesome 7 Brands-Regular-400.otf" },
			{ type: "google", family: "Source Sans 3" },
			{ type: "google", family: "Roboto" },
		],
	},
];

export function findTemplateById(
	id: string,
	customTemplates: readonly Template[] = [],
): Template | undefined {
	console.log(
		"[MatchFitCV:TEMPLATES] findTemplateById:",
		id,
		"custom count:",
		customTemplates.length,
	);
	const result =
		BUILTIN_TEMPLATES.find((t) => t.id === id) ??
		customTemplates.find((t) => t.id === id);
	console.log(
		"[MatchFitCV:TEMPLATES] findTemplateById result:",
		result?.id ?? "NOT FOUND",
	);
	return result;
}
