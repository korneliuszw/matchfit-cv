import type { GlobalProfile, SiteSelector, ExtensionSettings } from './types.ts'

export const EMPTY_PROFILE: GlobalProfile = {
  id: crypto.randomUUID(),
  personal: {
    firstName: '',
    lastName: '',
    email: '',
  },
  experience: [],
  projects: [],
  education: [],
  skills: { categories: [] },
  languages: [],
  preferences: {
    aspirations: '',
    preferredIndustries: [],
    preferredRoles: [],
  },
}

export const DEFAULT_SETTINGS: ExtensionSettings = {
  apiUrl: 'https://api.openai.com/v1',
  apiKey: '',
  model: 'gpt-4o',
  selectedTemplateId: 'modern-cv',
  githubToken: '',
}

export const DEFAULT_SITE_SELECTORS: readonly SiteSelector[] = [
  {
    id: crypto.randomUUID(),
    name: 'LinkedIn Jobs',
    urlPattern: '*://*.linkedin.com/jobs/*',
    selector: '.jobs-description__content',
    fallbackToBody: true,
    isEnabled: true,
  },
  {
    id: crypto.randomUUID(),
    name: 'Indeed',
    urlPattern: '*://*.indeed.com/*',
    selector: '#jobDescriptionText',
    fallbackToBody: true,
    isEnabled: true,
  },
  {
    id: crypto.randomUUID(),
    name: 'Greenhouse',
    urlPattern: '*://*.greenhouse.io/*',
    selector: '.content',
    fallbackToBody: true,
    isEnabled: true,
  },
  {
    id: crypto.randomUUID(),
    name: 'Lever',
    urlPattern: '*://*.lever.co/*',
    selector: '.section.page-centered',
    fallbackToBody: true,
    isEnabled: true,
  },
  {
    id: crypto.randomUUID(),
    name: 'Wellfound',
    urlPattern: '*://*.wellfound.com/*',
    selector: '[class*="description"]',
    fallbackToBody: true,
    isEnabled: true,
  },
  {
    id: crypto.randomUUID(),
    name: 'JustJoinIT',
    urlPattern: '*://*.justjoin.it/*',
    selector: 'script[type="application/ld+json"]',
    fallbackToBody: true,
    isEnabled: true,
  },
  {
    id: crypto.randomUUID(),
    name: 'Pracuj.pl',
    urlPattern: '*://*.pracuj.pl/praca*',
    selector: 'script[type="application/ld+json"]',
    fallbackToBody: true,
    isEnabled: true,
  },
  {
    id: crypto.randomUUID(),
    name: 'eRecruiter (SKK)',
    urlPattern: '*://skk.erecruiter.pl/Offer.aspx*',
    selector: '#offCont',
    fallbackToBody: true,
    isEnabled: true,
  },
]

export const MAX_JOB_DESCRIPTION_LENGTH = 15000
export const MAX_PROFILE_PICTURE_SIZE_BYTES = 500 * 1024
