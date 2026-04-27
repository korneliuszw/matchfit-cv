export interface GlobalProfile {
  readonly id: string
  readonly personal: PersonalInfo
  readonly experience: readonly ExperienceEntry[]
  readonly projects: readonly ProjectEntry[]
  readonly education: readonly EducationEntry[]
  readonly skills: Skills
  readonly languages: readonly LanguageEntry[]
  readonly preferences: Preferences
  readonly scrapedGithub?: GithubData
  readonly scrapedLinkedin?: LinkedinData
}

export interface PersonalInfo {
  readonly firstName: string
  readonly lastName: string
  readonly email: string
  readonly phone?: string
  readonly github?: string
  readonly linkedin?: string
  readonly location?: string
  readonly website?: string
  readonly summary?: string
  readonly profilePicture?: string
}

export interface ExperienceEntry {
  readonly id: string
  readonly title: string
  readonly company: string
  readonly location?: string
  readonly dateRange: string
  readonly bullets: readonly string[]
  readonly techStack?: readonly string[]
}

export interface ProjectEntry {
  readonly id: string
  readonly title: string
  readonly link?: string
  readonly description: string
  readonly bullets: readonly string[]
  readonly techStack?: readonly string[]
  readonly isPersonal: boolean
}

export interface EducationEntry {
  readonly id: string
  readonly institution: string
  readonly degree: string
  readonly location?: string
  readonly dateRange: string
  readonly bullets?: readonly string[]
}

export interface Skills {
  readonly categories: readonly SkillCategory[]
}

export interface SkillCategory {
  readonly name: string
  readonly items: readonly string[]
}

export interface LanguageEntry {
  readonly language: string
  readonly proficiency: string
}

export interface Preferences {
  readonly aspirations: string
  readonly preferredIndustries: readonly string[]
  readonly preferredRoles: readonly string[]
}

export interface GithubData {
  readonly username: string
  readonly repos: readonly GithubRepo[]
}

export interface GithubRepo {
  readonly name: string
  readonly description: string
  readonly url: string
  readonly stars: number
  readonly language: string
}

export interface LinkedinData {
  readonly headline?: string
  readonly summary?: string
  readonly experiences: readonly LinkedinExperience[]
}

export interface LinkedinExperience {
  readonly title: string
  readonly company: string
  readonly dateRange: string
  readonly description: string
}

export interface ExtensionSettings {
  readonly apiUrl: string
  readonly apiKey: string
  readonly model: string
  readonly selectedTemplateId: string
  readonly githubToken?: string
}

export interface SiteSelector {
  readonly id: string
  readonly name: string
  readonly urlPattern: string
  readonly selector: string
  readonly fallbackToBody: boolean
  readonly isEnabled: boolean
}

export type GenerationStatus =
  | 'idle'
  | 'analyzing'
  | 'waiting-for-answers'
  | 'generating'
  | 'compiling'
  | 'done'
  | 'error'

export interface GenerationState {
  readonly status: GenerationStatus
  readonly jobUrl: string
  readonly jobTitle?: string
  readonly jobDescription: string
  readonly tabId?: number
  readonly missingInfoQuestions?: readonly Question[]
  readonly answers?: Readonly<Record<string, string>>
  readonly generatedTypst?: string
  readonly error?: string
  readonly timestamp: number
}

export interface Question {
  readonly id: string
  readonly field: string
  readonly question: string
  readonly context: string
}

export type FontSource =
  | { readonly type: 'google'; readonly family: string }
  | { readonly type: 'bundled'; readonly path: string }

export interface Template {
  readonly id: string
  readonly name: string
  readonly skeleton: string
  readonly requiresPackages: readonly string[]
  readonly isBuiltin: boolean
  readonly fonts: readonly FontSource[]
}
