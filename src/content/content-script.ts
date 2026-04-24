import type { SiteSelector } from '../shared/types.ts'

const GENERATE_BUTTON_ID = 'matchfit-cv-generate-btn'
const IMPORT_BUTTON_ID = 'matchfit-cv-linkedin-import'
const SHADOW_HOST_ID = 'matchfit-cv-host'
const LINKEDIN_PROFILE_PATTERN = /linkedin\.com\/in\//

let lastUrl = ''
let debounceTimer: ReturnType<typeof setTimeout> | null = null

console.log('[MatchFitCV:CS] Content script loaded', { url: window.location.href })

function globToRegex(pattern: string): RegExp {
  const escaped = pattern
    .replace(/\./g, '\\.')
    .replace(/\*/g, '.*')
    .replace(/\?/g, '.')
  return new RegExp(escaped)
}

function urlMatchesPattern(url: string, pattern: string): boolean {
  const matches = globToRegex(pattern).test(url)
  console.log('[MatchFitCV:CS] URL pattern check:', { url, pattern, matches })
  return matches
}

function getOrCreateShadowHost(): ShadowRoot {
  const existing = document.getElementById(SHADOW_HOST_ID)
  if (existing?.shadowRoot) {
    console.log('[MatchFitCV:CS] Reusing existing shadow host')
    return existing.shadowRoot
  }

  if (existing) {
    existing.remove()
  }

  const host = document.createElement('div')
  host.id = SHADOW_HOST_ID
  document.body.appendChild(host)
  console.log('[MatchFitCV:CS] Created new shadow host')
  return host.attachShadow({ mode: 'open' })
}

function injectButton(params: {
  id: string
  text: string
  top?: string
  bottom?: string
  right: string
  backgroundColor: string
  onClick: () => void
}): void {
  const shadow = getOrCreateShadowHost()
  if (shadow.getElementById(params.id)) {
    console.log('[MatchFitCV:CS] Button already exists:', params.id)
    return
  }

  const button = document.createElement('button')
  button.id = params.id
  button.textContent = params.text

  const positionStyle = params.top
    ? `top: ${params.top};`
    : `bottom: ${params.bottom ?? '24px'};`

  button.style.cssText = `
    position: fixed;
    ${positionStyle}
    right: ${params.right};
    z-index: 999999;
    padding: ${params.top ? '8px 16px' : '12px 20px'};
    background-color: ${params.backgroundColor};
    color: white;
    border: none;
    border-radius: ${params.top ? '6px' : '8px'};
    font-family: system-ui, sans-serif;
    font-size: ${params.top ? '13px' : '14px'};
    font-weight: 600;
    cursor: pointer;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    transition: filter 0.2s;
  `
  button.onmouseenter = () => { button.style.filter = 'brightness(0.9)' }
  button.onmouseleave = () => { button.style.filter = 'brightness(1)' }
  button.onclick = params.onClick

  shadow.appendChild(button)
  console.log('[MatchFitCV:CS] Injected button:', params.id)
}

function removeButton(id: string): void {
  const shadow = document.getElementById(SHADOW_HOST_ID)?.shadowRoot
  const removed = shadow?.getElementById(id)?.remove()
  if (removed !== undefined) {
    console.log('[MatchFitCV:CS] Removed button:', id)
  }
}

function extractJobDescription(selector: string, fallbackToBody: boolean): string {
  console.log('[MatchFitCV:CS] extractJobDescription start, selector:', selector, 'fallback:', fallbackToBody)
  const element = document.querySelector(selector)
  if (element) {
    const text = (element as HTMLElement).innerText?.trim()
    if (text) {
      console.log('[MatchFitCV:CS] Found job description via selector, length:', text.length)
      return text
    }
  }

  if (fallbackToBody) {
    const bodyText = document.body.innerText.trim()
    console.log('[MatchFitCV:CS] Falling back to body text, length:', bodyText.length)
    return bodyText
  }

  console.warn('[MatchFitCV:CS] Could not extract job description')
  return ''
}

function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text
  console.log('[MatchFitCV:CS] Truncating text from', text.length, 'to', maxLength)
  return text.slice(0, maxLength) + '...'
}

function scrapeLinkedInProfile(): {
  headline?: string
  summary?: string
  experiences: Array<{
    title: string
    company: string
    dateRange: string
    description: string
  }>
} {
  console.log('[MatchFitCV:CS] scrapeLinkedInProfile start')
  const headline = document.querySelector('h1.text-heading-xlarge')?.textContent?.trim()
    ?? document.querySelector('h1')?.textContent?.trim()

  const summary = document.querySelector('.text-body-medium.break-words')?.textContent?.trim()

  const experienceItems = document.querySelectorAll(
    'section:has(#experience) li.artdeco-list__item, .experience-item, [data-section="experience"] li',
  )
  console.log('[MatchFitCV:CS] Found experience items:', experienceItems.length)

  const experiences = Array.from(experienceItems).map((item) => {
    const titleEl = item.querySelector('.t-bold, .mr1, [class*="title"]')
    const companyEl = item.querySelector('.t-14, .t-black--light, [class*="company"]')
    const dateEl = item.querySelector('.t-14.t-normal, [class*="date"]')
    const descEl = item.querySelector('.t-14.t-normal:not(:first-child), [class*="description"]')

    return {
      title: titleEl?.textContent?.trim() ?? '',
      company: companyEl?.textContent?.trim() ?? '',
      dateRange: dateEl?.textContent?.trim() ?? '',
      description: descEl?.textContent?.trim() ?? '',
    }
  }).filter((exp) => exp.title && exp.company)

  console.log('[MatchFitCV:CS] Scraped experiences:', experiences.length)
  return { headline, summary, experiences }
}

async function handleGenerateClick(selectors: readonly SiteSelector[]): Promise<void> {
  console.log('[MatchFitCV:CS] Generate button clicked')
  const url = window.location.href
  const matchingSelector = selectors.find(
    (sel) => sel.isEnabled && urlMatchesPattern(url, sel.urlPattern),
  )

  if (!matchingSelector) {
    console.warn('[MatchFitCV:CS] No matching selector for URL:', url)
    alert('This page is not configured for job extraction.')
    return
  }

  console.log('[MatchFitCV:CS] Using selector:', matchingSelector.name)
  const description = extractJobDescription(
    matchingSelector.selector,
    matchingSelector.fallbackToBody,
  )

  if (!description) {
    alert('Could not extract job description from this page.')
    return
  }

  const truncated = truncateText(description, 15000)
  console.log('[MatchFitCV:CS] Sending EXTRACT_JOB message, desc length:', truncated.length)

  try {
    const response = await chrome.runtime.sendMessage({
      type: 'EXTRACT_JOB',
      url,
      title: document.title,
      description: truncated,
    })
    console.log('[MatchFitCV:CS] EXTRACT_JOB response:', response)
  } catch (error) {
    console.error('[MatchFitCV:CS] Failed to start generation:', error)
    alert(`Failed to start generation: ${String(error)}`)
  }
}

async function handleLinkedInImport(): Promise<void> {
  console.log('[MatchFitCV:CS] LinkedIn import button clicked')
  const data = scrapeLinkedInProfile()

  try {
    const response = await chrome.runtime.sendMessage({
      type: 'LINKEDIN_IMPORT',
      data,
    })
    console.log('[MatchFitCV:CS] LINKEDIN_IMPORT response:', response)
    alert('Profile data extracted! Open MatchFitCV options to review and save.')
  } catch (error) {
    console.error('[MatchFitCV:CS] Failed to send profile data:', error)
    alert(`Failed to send profile data: ${String(error)}`)
  }
}

async function readSelectorsFromStorage(): Promise<readonly SiteSelector[]> {
  return new Promise((resolve) => {
    chrome.storage.local.get('matchfit_selectors', (result) => {
      const stored = result.matchfit_selectors as SiteSelector[] | undefined
      console.log('[MatchFitCV:CS] Read selectors from storage:', stored?.length ?? 0)
      resolve(stored ?? [])
    })
  })
}

async function updatePage(): Promise<void> {
  const url = window.location.href
  console.log('[MatchFitCV:CS] updatePage, url:', url)

  if (url === lastUrl) {
    console.log('[MatchFitCV:CS] URL unchanged, skipping')
    return
  }
  lastUrl = url

  const selectors = await readSelectorsFromStorage()

  const isLinkedInProfile = LINKEDIN_PROFILE_PATTERN.test(url)
  console.log('[MatchFitCV:CS] Is LinkedIn profile:', isLinkedInProfile)

  if (isLinkedInProfile) {
    injectButton({
      id: IMPORT_BUTTON_ID,
      text: 'Import to MatchFitCV',
      top: '80px',
      right: '24px',
      backgroundColor: '#0a66c2',
      onClick: () => { void handleLinkedInImport() },
    })
  } else {
    removeButton(IMPORT_BUTTON_ID)
  }

  const hasJobSelector = selectors.some(
    (sel) => sel.isEnabled && urlMatchesPattern(url, sel.urlPattern),
  )
  console.log('[MatchFitCV:CS] Has job selector match:', hasJobSelector)

  if (hasJobSelector) {
    injectButton({
      id: GENERATE_BUTTON_ID,
      text: 'Generate CV',
      bottom: '24px',
      right: '24px',
      backgroundColor: '#2563eb',
      onClick: () => { void handleGenerateClick(selectors) },
    })
  } else {
    removeButton(GENERATE_BUTTON_ID)
  }
}

function scheduleUpdate(): void {
  if (debounceTimer) {
    clearTimeout(debounceTimer)
  }
  debounceTimer = setTimeout(() => {
    void updatePage()
  }, 500)
}

function initContentScript(): void {
  console.log('[MatchFitCV:CS] initContentScript')
  void updatePage()

  const observer = new MutationObserver(() => {
    scheduleUpdate()
  })

  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true })
    console.log('[MatchFitCV:CS] MutationObserver started')
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initContentScript)
} else {
  initContentScript()
}
