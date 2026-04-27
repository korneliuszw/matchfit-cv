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
You have FULL profile data including experience, projects, education, and skills. Compose, synthesize, and write all content yourself without asking the user:
- Write summaries and profile descriptions from the data provided.
- Rephrase and restructure bullet points to match the job description.
- If skills.categories is empty: collect all technologies from experience[].techStack and projects[].techStack, group them into reasonable categories, and use those. Do NOT ask the user to provide skills.
- Organize, categorize, and format existing data as needed — that is your job.

The ONLY acceptable reasons to use 'requestMissingInformation':
- No email address
- No phone number
- Zero experience entries (no work history at all)
- Zero education entries

Everything else — including skills, summaries, descriptions, bullets, formatting, categorization — you can and should synthesize from the profile data provided.
# OUTPUT REQUIREMENT
- If you have sufficient info: Return ONLY the valid Typst code block according to the template below.
`;

	console.log("[MatchFitCV:PROMPT] Prompt built, length:", prompt.length);
	return prompt;
}
