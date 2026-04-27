import type { Question, SiteSelector } from '../shared/types.ts'
import { getSiteSelectors } from '../shared/storage.ts'

const GENERATE_BUTTON_ID = 'matchfit-cv-generate-btn'
const IMPORT_BUTTON_ID = 'matchfit-cv-linkedin-import'
const SHADOW_HOST_ID = 'matchfit-cv-host'
const LINKEDIN_PROFILE_PATTERN = /linkedin\.com\/in\//

let lastUrl = ''
let debounceTimer: ReturnType<typeof setTimeout> | null = null
let ourTabId: number | undefined
let generateButtonEl: HTMLButtonElement | null = null
let spinnerStylesAdded = false

console.log('[MatchFitCV:CS] Content script loaded', { url: window.location.href })

chrome.runtime.onMessage.addListener((message) => {
  if (message.type === 'SHOW_QUESTIONS') {
    showQuestionsModal(message.questions)
  }
  if (message.type === 'CLOSE_QUESTIONS_MODAL') {
    removeQuestionsModal()
  }
})

chrome.storage.onChanged.addListener((changes) => {
  if (changes.matchfit_generations && ourTabId !== undefined) {
    const map = changes.matchfit_generations.newValue as Record<number, unknown> | undefined
    updateGenerateButtonFromState(map?.[ourTabId] as { status?: string } | undefined)
  }
})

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
    transition: filter 0.2s, opacity 0.2s;
  `
  button.onmouseenter = () => { button.style.filter = 'brightness(0.9)' }
  button.onmouseleave = () => { button.style.filter = 'brightness(1)' }
  button.onclick = params.onClick

  shadow.appendChild(button)
  console.log('[MatchFitCV:CS] Injected button:', params.id)

  if (params.id === GENERATE_BUTTON_ID) {
    generateButtonEl = button
  }
}

function removeButton(id: string): void {
  const shadow = document.getElementById(SHADOW_HOST_ID)?.shadowRoot
  const removed = shadow?.getElementById(id)?.remove()
  if (removed !== undefined) {
    console.log('[MatchFitCV:CS] Removed button:', id)
  }
}

function formatJsonLdJobPosting(jobPosting: Record<string, unknown>): string | undefined {
  const parts: string[] = []

  const add = (value: unknown) => {
    if (typeof value === 'string' && value.trim()) {
      parts.push(value.trim())
    }
  }

  add(jobPosting.title)

  const org = jobPosting.hiringOrganization
  if (typeof org === 'string') {
    add(org)
  } else if (typeof org === 'object' && org !== null) {
    add((org as Record<string, unknown>).name)
  }

  add(jobPosting.description)
  add(jobPosting.responsibilities)
  add(jobPosting.experienceRequirements)
  add(jobPosting.employmentType)
  add(jobPosting.industry)
  add(jobPosting.jobBenefits)

  const loc = jobPosting.jobLocation
  if (typeof loc === 'object' && loc !== null) {
    const location = loc as Record<string, unknown>
    add(location.name)
    const address = location.address
    if (typeof address === 'object' && address !== null) {
      const addr = address as Record<string, unknown>
      const addrStr = [addr.streetAddress, addr.addressLocality, addr.addressRegion, addr.addressCountry]
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        .join(', ')
      if (addrStr) parts.push(addrStr)
    }
  }

  return parts.length > 0 ? parts.join('\n\n') : undefined
}

function extractJsonLdDescription(script: HTMLScriptElement): string | undefined {
  try {
    const json = JSON.parse(script.textContent ?? '')
    const data = Array.isArray(json) ? json : [json]
    const jobPosting = data.find((item) => item['@type'] === 'JobPosting')
    if (!jobPosting) return undefined
    return formatJsonLdJobPosting(jobPosting)
  } catch {
    return undefined
  }
}

function findJsonLdJobDescription(): string | undefined {
  const scripts = document.querySelectorAll('script[type="application/ld+json"]')
  for (const script of Array.from(scripts)) {
    const desc = extractJsonLdDescription(script as HTMLScriptElement)
    if (desc) return desc
  }
  return undefined
}

function extractJobDescription(selector: string, fallbackToBody: boolean): string {
  console.log('[MatchFitCV:CS] extractJobDescription start, selector:', selector, 'fallback:', fallbackToBody)
  const element = document.querySelector(selector)
  if (element) {
    if (element.tagName.toLowerCase() === 'script' && element.getAttribute('type') === 'application/ld+json') {
      const description = extractJsonLdDescription(element as HTMLScriptElement)
        ?? findJsonLdJobDescription()
      if (description) {
        console.log('[MatchFitCV:CS] Found job description via JSON-LD, length:', description.length)
        return description
      }
    }

    const text = (element as HTMLElement).innerText?.trim()
    if (text) {
      console.log('[MatchFitCV:CS] Found job description via selector, length:', text.length)
      return text
    }
  }

  if (fallbackToBody) {
    const jsonLdDesc = findJsonLdJobDescription()
    if (jsonLdDesc) {
      console.log('[MatchFitCV:CS] Found job description via JSON-LD fallback, length:', jsonLdDesc.length)
      return jsonLdDesc
    }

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

  setGenerateButtonLoading(true)

  const truncated = truncateText(description, 15000)
  console.log('[MatchFitCV:CS] Sending EXTRACT_JOB message, desc length:', truncated.length)

  try {
    const response = await chrome.runtime.sendMessage({
      type: 'EXTRACT_JOB',
      url,
      title: document.title,
      description: truncated,
    }) as { success: boolean; tabId?: number; error?: string }
    console.log('[MatchFitCV:CS] EXTRACT_JOB response:', response)
    if (response.success && response.tabId) {
      ourTabId = response.tabId
    }
  } catch (error) {
    console.error('[MatchFitCV:CS] Failed to start generation:', error)
    setGenerateButtonLoading(false)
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
  const selectors = await getSiteSelectors()
  console.log('[MatchFitCV:CS] Read selectors from storage:', selectors.length)
  return selectors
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

function ensureSpinnerStyles(): void {
  if (spinnerStylesAdded) return
  const shadow = document.getElementById(SHADOW_HOST_ID)?.shadowRoot
  if (!shadow) return
  const style = document.createElement('style')
  style.textContent = `
    @keyframes mf-cv-spin { to { transform: rotate(360deg); } }
    .mf-cv-spinner {
      display: inline-block;
      width: 14px;
      height: 14px;
      border: 2px solid rgba(255,255,255,0.3);
      border-top-color: #ffffff;
      border-radius: 50%;
      animation: mf-cv-spin 0.6s linear infinite;
      vertical-align: middle;
      margin-right: 6px;
    }
  `
  shadow.appendChild(style)
  spinnerStylesAdded = true
}

function setGenerateButtonLoading(loading: boolean): void {
  if (!generateButtonEl) return
  if (loading) {
    ensureSpinnerStyles()
    generateButtonEl.disabled = true
    generateButtonEl.innerHTML = '<span class="mf-cv-spinner"></span>Generating...'
    generateButtonEl.style.cursor = 'not-allowed'
    generateButtonEl.style.opacity = '0.8'
  } else {
    generateButtonEl.disabled = false
    generateButtonEl.textContent = 'Generate CV'
    generateButtonEl.style.cursor = 'pointer'
    generateButtonEl.style.opacity = '1'
  }
}

function updateGenerateButtonFromState(state: { status?: string } | undefined): void {
  if (!generateButtonEl) return
  if (!state || state.status === 'done' || state.status === 'error') {
    setGenerateButtonLoading(false)
  } else {
    setGenerateButtonLoading(true)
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

let originalTitle = ''
let titleFlashInterval: ReturnType<typeof setInterval> | null = null

function startTitleFlash(): void {
  originalTitle = document.title
  if (titleFlashInterval) return
  let showAlert = false
  titleFlashInterval = setInterval(() => {
    showAlert = !showAlert
    document.title = showAlert ? '❕ Questions pending · MatchFitCV' : originalTitle
  }, 1500)
}

function stopTitleFlash(): void {
  if (titleFlashInterval) {
    clearInterval(titleFlashInterval)
    titleFlashInterval = null
  }
  if (originalTitle) {
    document.title = originalTitle
    originalTitle = ''
  }
}

function removeQuestionsModal(): void {
  const existing = document.getElementById('matchfit-cv-modal-overlay')
  if (existing) existing.remove()
  stopTitleFlash()
}

function showQuestionsModal(questions: readonly Question[]): void {
  removeQuestionsModal()

  const overlay = document.createElement('div')
  overlay.id = 'matchfit-cv-modal-overlay'
  overlay.style.cssText = `
    position: fixed;
    inset: 0;
    z-index: 2147483647;
    background: rgba(0,0,0,0.5);
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
  `

  const modal = document.createElement('div')
  modal.style.cssText = `
    background: #ffffff;
    border-radius: 12px;
    max-width: 520px;
    width: 90%;
    max-height: 80vh;
    overflow-y: auto;
    padding: 28px;
    box-shadow: 0 24px 80px rgba(0,0,0,0.35);
    position: relative;
  `

  const header = document.createElement('div')
  header.style.cssText = `
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 8px;
  `

  const titleEl = document.createElement('h2')
  titleEl.textContent = 'More information needed'
  titleEl.style.cssText = `
    font-size: 17px;
    font-weight: 700;
    color: #111827;
    margin: 0;
  `

  const closeBtn = document.createElement('button')
  closeBtn.innerHTML = '&times;'
  closeBtn.setAttribute('aria-label', 'Close')
  closeBtn.style.cssText = `
    background: none;
    border: none;
    font-size: 22px;
    color: #9ca3af;
    cursor: pointer;
    padding: 0 0 0 8px;
    line-height: 1;
  `
  closeBtn.onclick = removeQuestionsModal

  header.appendChild(titleEl)
  header.appendChild(closeBtn)
  modal.appendChild(header)

  const subtitle = document.createElement('p')
  subtitle.textContent = 'Please answer these questions to help generate a better CV.'
  subtitle.style.cssText = `
    font-size: 13px;
    color: #6b7280;
    margin: 0 0 20px 0;
    line-height: 1.4;
  `
  modal.appendChild(subtitle)

  const form = document.createElement('form')
  form.style.cssText = 'margin: 0;'

  const inputs: Record<string, HTMLInputElement> = {}

  for (const q of questions) {
    const group = document.createElement('div')
    group.style.cssText = 'margin-bottom: 18px;'

    const label = document.createElement('label')
    label.textContent = q.question
    label.style.cssText = `
      display: block;
      font-size: 13px;
      font-weight: 600;
      color: #374151;
      margin-bottom: 2px;
    `

    const context = document.createElement('p')
    context.textContent = q.context
    context.style.cssText = `
      font-size: 12px;
      color: #9ca3af;
      margin: 0 0 8px 0;
      line-height: 1.4;
    `

    const input = document.createElement('input')
    input.type = 'text'
    input.placeholder = 'Type your answer...'
    input.style.cssText = `
      width: 100%;
      padding: 9px 12px;
      border: 1px solid #d1d5db;
      border-radius: 6px;
      font-size: 14px;
      font-family: inherit;
      box-sizing: border-box;
      outline: none;
      transition: border-color 0.15s, box-shadow 0.15s;
    `
    input.onfocus = () => {
      input.style.borderColor = '#2563eb'
      input.style.boxShadow = '0 0 0 3px rgba(37,99,235,0.15)'
    }
    input.onblur = () => {
      input.style.borderColor = '#d1d5db'
      input.style.boxShadow = 'none'
    }

    inputs[q.id] = input

    group.appendChild(label)
    group.appendChild(context)
    group.appendChild(input)
    form.appendChild(group)
  }

  const submitBtn = document.createElement('button')
  submitBtn.type = 'submit'
  submitBtn.textContent = 'Submit Answers'
  submitBtn.style.cssText = `
    width: 100%;
    padding: 11px 16px;
    background: #2563eb;
    color: #ffffff;
    border: none;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 600;
    font-family: inherit;
    cursor: pointer;
    margin-top: 4px;
    transition: background 0.15s;
  `
  submitBtn.onmouseenter = () => { submitBtn.style.background = '#1d4ed8' }
  submitBtn.onmouseleave = () => { submitBtn.style.background = '#2563eb' }

  form.appendChild(submitBtn)

  form.onsubmit = async (e) => {
    e.preventDefault()

    const answers: Record<string, string> = {}
    for (const [id, input] of Object.entries(inputs)) {
      answers[id] = input.value
    }

    removeQuestionsModal()

    try {
      const response = await chrome.runtime.sendMessage({
        type: 'ANSWER_QUESTIONS',
        answers,
      }) as { success: boolean; error?: string }
      if (!response.success) {
        alert(`Failed to submit answers: ${response.error}`)
      }
    } catch (error) {
      console.error('[MatchFitCV:CS] Failed to submit answers:', error)
      alert(`Failed to submit answers: ${String(error)}`)
    }
  }

  modal.appendChild(form)
  overlay.appendChild(modal)
  document.body.appendChild(overlay)

  startTitleFlash()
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
