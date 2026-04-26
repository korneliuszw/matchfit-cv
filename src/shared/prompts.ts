import type { GlobalProfile, Template } from "./types.ts";

export function buildGenerationPrompt(params: {
	profile: GlobalProfile;
	jobDescription: string;
	template: Template;
	previousAnswers?: Record<string, string>;
}): string {
	const { profile, jobDescription, template, previousAnswers } = params;

	console.log("[MatchFitCV:PROMPT] Building generation prompt", {
		templateId: template.id,
		templateName: template.name,
		profileName: `${profile.personal.firstName} ${profile.personal.lastName}`,
		jobDescLength: jobDescription.length,
		hasPreviousAnswers: !!previousAnswers,
	});

	const fontNames = template.fonts.map((f) =>
		f.type === "google"
			? f.family
			: (f.path
					.split("/")
					.pop()
					?.replace(/\.(otf|ttf)$/i, "") ?? f.path),
	);

	// Remove the base64 image payload from the profile sent to the LLM.
	// The LLM must leave the __PROFILE_PICTURE__ placeholder alone;
	// we swap it with the real image or `none` after generation.
	const profileForPrompt = {
		...profile,
		personal: {
			...profile.personal,
			profilePicture: undefined,
		},
	};

	const prompt = `
  # ROLE
You are an expert Career Coach and Typst Specialist. Your task is to transform raw user data into a high-impact, ATS-optimized CV that aligns perfectly with a specific Job Description.

# INPUT DATA
- **TYPST TEMPLATE SKELETON:** ${template.skeleton}

- **USER PROFILE:** ${JSON.stringify(profileForPrompt, null, 2)}

- **JOB DESCRIPTION:** ${jobDescription}

- **USER'S ADDITIONAL ANSWERS:** ${JSON.stringify(previousAnswers || {}, null, 2)}

- **AVAILABLE FONTS:** ${fontNames.map((name) => `- ${name}`).join("\n")}

# STRATEGIC INSTRUCTIONS
1.  **Analyze & Align:** Identify the top 3-5 core competencies in the Job Description. Curate the User Profile to highlight these. Do not feel strictly limited to 3 items if 4 are highly relevant, but prioritize quality over quantity.
2.  **Impact-First Phrasing:** Rewrite bullet points using the "Action Verb + Task + Result" formula. Mirror the keywords found in the Job Description without being repetitive.
 3.  **Enriched Projects:** Project descriptions and bullets may have been generated from README/AGENTS.md analysis. They accurately reflect the project's purpose, technologies, and achievements. Use them confidently.
 4.  **Data Integrity:** Maintain 100% accuracy for dates, names, and titles. Do not hallucinate credentials.
5.  **Placeholders:** The template skeleton contains \`__PROFILE_PICTURE__\`. Do NOT modify, replace, or remove this placeholder — leave it exactly as-is. The extension will handle it.
6.  **Fonts:** You MUST use the fonts from the "AVAILABLE FONTS" list.
7.  **Formatting:** Ensure the Typst syntax is clean and escapes special characters where necessary.
8. **Technological Proficiency:** Highlight any technical skills, software, or tools mentioned in the profile that are relevant to the job description. Use the "Skills" section of the template to showcase these proficiencies.
9. **Rank & Prioritize:** If the user has multiple experiences or skills, rank them in order of relevance to the job description. The most relevant information should be the most prominent.

# TOOL USAGE GUIDELINE
You are expected to compose, synthesize, and write professional content from the profile — write summaries, rephrase bullets, and fill in descriptions yourself. Only use the 'requestMissingInformation' tool when a structural field is truly empty and prevents completion (e.g., no email address, no phone number, no experience entries at all, no education entries at all, a job title is blank). If you can write it from existing facts, write it.
# OUTPUT REQUIREMENT
- If you have sufficient info: Return ONLY the valid Typst code block according to the template below.
`;

	console.log("[MatchFitCV:PROMPT] Prompt built, length:", prompt.length);
	return prompt;
}
