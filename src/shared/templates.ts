import type { Template } from './types.ts'

export const BUILTIN_TEMPLATES: readonly Template[] = [
  {
    id: 'modern-cv',
    name: 'Modern CV',
    skeleton: `#import "@preview/modern-cv:0.9.0": *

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
  // Only include profile-picture if user has uploaded one:
  // profile-picture: image.decode("data:image/png;base64,..."),
  language: "en",
  colored-headers: true,
  show-footer: false,
)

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
    requiresPackages: ['modern-cv@0.9.0'],
    isBuiltin: true,
  },
]

export function findTemplateById(
  id: string,
  customTemplates: readonly Template[] = [],
): Template | undefined {
  console.log('[MatchFitCV:TEMPLATES] findTemplateById:', id, 'custom count:', customTemplates.length)
  const result = BUILTIN_TEMPLATES.find((t) => t.id === id)
    ?? customTemplates.find((t) => t.id === id)
  console.log('[MatchFitCV:TEMPLATES] findTemplateById result:', result?.id ?? 'NOT FOUND')
  return result
}
