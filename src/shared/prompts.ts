import type { GlobalProfile, Template } from './types.ts'

export function buildGenerationPrompt(params: {
  profile: GlobalProfile
  jobDescription: string
  template: Template
  previousAnswers?: Record<string, string>
}): string {
  const { profile, jobDescription, template, previousAnswers } = params

  console.log('[MatchFitCV:PROMPT] Building generation prompt', {
    templateId: template.id,
    templateName: template.name,
    profileName: `${profile.personal.firstName} ${profile.personal.lastName}`,
    jobDescLength: jobDescription.length,
    hasPreviousAnswers: !!previousAnswers,
  })

  let prompt = `TEMPLATE:
${template.skeleton}

USER PROFILE:
${JSON.stringify(profile, null, 2)}

JOB DESCRIPTION:
${jobDescription}
`

  if (previousAnswers && Object.keys(previousAnswers).length > 0) {
    prompt += `
ADDITIONAL INFORMATION PROVIDED BY USER:
${JSON.stringify(previousAnswers, null, 2)}
`
  }

  const fontNames = template.fonts.map((f) =>
    f.type === 'google' ? f.family : f.path.split('/').pop()?.replace(/\.(otf|ttf)$/i, '') ?? f.path
  )

  prompt += `
AVAILABLE FONTS:
${fontNames.map((name) => `- ${name}`).join('\n')}

INSTRUCTIONS:
1. Select only the most relevant experiences (up to 3) and projects (up to 3) for this job.
2. Rephrase bullets to emphasize skills matching the job requirements.
3. Ensure all dates, company names, project names, and institutions are EXACTLY as in the profile.
4. For the profile picture: if the profile has one, use image.decode("data-url-here"). If not, omit the profile-picture parameter entirely.
5. Fill the Typst template completely and validly.
6. Use only the AVAILABLE FONTS listed above in your Typst code.
7. If you absolutely cannot create a good CV because critical information is genuinely missing (not just suboptimal), output a JSON object with a "questions" array instead of Typst code.

OUTPUT FORMAT:
- If you can generate the CV: Return ONLY valid Typst code inside \`\`\`typ ... \`\`\`
- If you need more info: Return ONLY JSON like {"questions": [{"id": "...", "field": "...", "question": "...", "context": "..."}]}
`

  console.log('[MatchFitCV:PROMPT] Prompt built, length:', prompt.length)
  return prompt
}
