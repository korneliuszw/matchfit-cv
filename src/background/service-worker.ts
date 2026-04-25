import type { GenerationState, GlobalProfile, ExtensionSettings, Question, LinkedinData, FontSource } from '../shared/types.ts'
import { getProfile, getSettings, setGenerationState, setProfile, getCustomTemplates } from '../shared/storage.ts'
import { callLLM, parseLLMResponse } from '../shared/api.ts'
import { buildGenerationPrompt } from '../shared/prompts.ts'
import { findTemplateById } from '../shared/templates.ts'

console.log('[MatchFitCV:BG] Service worker started', { timestamp: Date.now() })

chrome.runtime.onInstalled.addListener((details) => {
  console.log('[MatchFitCV:BG] Extension installed/updated', { reason: details.reason, previousVersion: details.previousVersion })
})

interface ExtractJobMessage {
  type: 'EXTRACT_JOB'
  url: string
  title: string
  description: string
}

interface AnswerQuestionsMessage {
  type: 'ANSWER_QUESTIONS'
  answers: Record<string, string>
}

interface LinkedInImportMessage {
  type: 'LINKEDIN_IMPORT'
  data: {
    headline?: string
    summary?: string
    experiences: Array<{
      title: string
      company: string
      dateRange: string
      description: string
    }>
  }
}

type BackgroundMessage =
  | ExtractJobMessage
  | AnswerQuestionsMessage
  | LinkedInImportMessage

chrome.runtime.onMessage.addListener((message: BackgroundMessage, sender, sendResponse) => {
  console.log('[MatchFitCV:BG] Received message', { type: (message as unknown as Record<string, unknown>).type, sender: sender.id ?? 'unknown' })

  if (message.type === 'EXTRACT_JOB') {
    console.log('[MatchFitCV:BG] Handling EXTRACT_JOB', { url: message.url, title: message.title, descLength: message.description.length })
    handleExtractJob(message)
      .then(() => {
        console.log('[MatchFitCV:BG] EXTRACT_JOB handled successfully')
        sendResponse({ success: true })
      })
      .catch((error) => {
        console.error('[MatchFitCV:BG] EXTRACT_JOB failed', error)
        sendResponse({ success: false, error: String(error) })
      })
    return true
  }

  if (message.type === 'ANSWER_QUESTIONS') {
    console.log('[MatchFitCV:BG] Handling ANSWER_QUESTIONS', { answerCount: Object.keys(message.answers).length })
    handleAnswerQuestions(message.answers)
      .then(() => {
        console.log('[MatchFitCV:BG] ANSWER_QUESTIONS handled successfully')
        sendResponse({ success: true })
      })
      .catch((error) => {
        console.error('[MatchFitCV:BG] ANSWER_QUESTIONS failed', error)
        sendResponse({ success: false, error: String(error) })
      })
    return true
  }

  if (message.type === 'LINKEDIN_IMPORT') {
    console.log('[MatchFitCV:BG] Handling LINKEDIN_IMPORT', { headline: message.data.headline, experienceCount: message.data.experiences.length })
    handleLinkedInImport(message.data)
      .then(() => {
        console.log('[MatchFitCV:BG] LINKEDIN_IMPORT handled successfully')
        sendResponse({ success: true })
      })
      .catch((error) => {
        console.error('[MatchFitCV:BG] LINKEDIN_IMPORT failed', error)
        sendResponse({ success: false, error: String(error) })
      })
    return true
  }

  console.log('[MatchFitCV:BG] Unknown message type, ignoring')
  return false
})

async function handleExtractJob(message: ExtractJobMessage): Promise<void> {
  console.log('[MatchFitCV:BG] handleExtractJob start')

  const state: GenerationState = {
    status: 'analyzing',
    jobUrl: message.url,
    jobTitle: message.title,
    jobDescription: message.description,
    timestamp: Date.now(),
  }

  console.log('[MatchFitCV:BG] Setting generation state to analyzing')
  await setGenerationState(state)

  console.log('[MatchFitCV:BG] Loading profile and settings...')
  const profile = await getProfile()
  const settings = await getSettings()
  console.log('[MatchFitCV:BG] Loaded profile:', profile ? 'yes' : 'no', 'settings:', settings ? 'yes' : 'no')

  if (!profile) {
    console.error('[MatchFitCV:BG] No profile found')
    await setGenerationState({
      ...state,
      status: 'error',
      error: 'No profile found. Please set up your profile in the options page.',
    })
    return
  }

  if (!settings || !settings.apiKey) {
    console.error('[MatchFitCV:BG] No API settings found')
    await setGenerationState({
      ...state,
      status: 'error',
      error: 'No API settings found. Please configure your LLM API in the options page.',
    })
    return
  }

  try {
    console.log('[MatchFitCV:BG] Starting CV generation...')
    const result = await generateCV(profile, settings, message.description)
    console.log('[MatchFitCV:BG] generateCV result:', { hasTypst: !!result.typst, hasQuestions: !!result.questions, questionsCount: result.questions?.length, fontsCount: result.fonts?.length })

    if (result.questions) {
      console.log('[MatchFitCV:BG] LLM returned questions, setting waiting-for-answers state')
      await setGenerationState({
        ...state,
        status: 'waiting-for-answers',
        missingInfoQuestions: result.questions,
      })
      return
    }

    if (result.typst) {
      console.log('[MatchFitCV:BG] LLM returned typst, setting compiling state. Typst length:', result.typst.length)
      await setGenerationState({
        ...state,
        status: 'compiling',
        generatedTypst: result.typst,
      })

      console.log('[MatchFitCV:BG] Starting compileAndDownload...')
      await compileAndDownload(result.typst, result.fonts)
      console.log('[MatchFitCV:BG] compileAndDownload completed')
    } else {
      throw new Error('LLM returned neither typst nor questions')
    }
  } catch (error) {
    console.error('[MatchFitCV:BG] handleExtractJob error:', error)
    await setGenerationState({
      ...state,
      status: 'error',
      error: String(error),
    })
  }
}

async function handleAnswerQuestions(answers: Record<string, string>): Promise<void> {
  console.log('[MatchFitCV:BG] handleAnswerQuestions start')

  const state = await getGenerationStateFromStorage()
  console.log('[MatchFitCV:BG] Current state from storage:', state?.status)

  if (!state || state.status !== 'waiting-for-answers') {
    throw new Error('No pending questions found')
  }

  const updatedState: GenerationState = {
    ...state,
    status: 'generating',
    answers,
  }

  console.log('[MatchFitCV:BG] Setting state to generating')
  await setGenerationState(updatedState)

  const profile = await getProfile()
  const settings = await getSettings()

  if (!profile || !settings) {
    throw new Error('Missing profile or settings')
  }

  console.log('[MatchFitCV:BG] Re-generating CV with answers...')
  const result = await generateCV(profile, settings, state.jobDescription, answers)
  console.log('[MatchFitCV:BG] Re-generation result:', { hasTypst: !!result.typst, hasQuestions: !!result.questions })

  if (result.questions) {
    await setGenerationState({
      ...updatedState,
      status: 'waiting-for-answers',
      missingInfoQuestions: result.questions,
    })
    return
  }

  if (result.typst) {
    await setGenerationState({
      ...updatedState,
      status: 'compiling',
      generatedTypst: result.typst,
    })

    await compileAndDownload(result.typst, result.fonts)
  }
}

async function getGenerationStateFromStorage(): Promise<GenerationState | undefined> {
  return new Promise((resolve) => {
    chrome.storage.local.get('matchfit_generation', (result) => {
      resolve(result.matchfit_generation as GenerationState | undefined)
    })
  })
}

async function generateCV(
  profile: GlobalProfile,
  settings: ExtensionSettings,
  jobDescription: string,
  previousAnswers?: Record<string, string>,
): Promise<{ typst?: string; questions?: readonly Question[]; fonts?: readonly FontSource[] }> {
  console.log('[MatchFitCV:BG] generateCV start', { model: settings.model, templateId: settings.selectedTemplateId, hasPreviousAnswers: !!previousAnswers })

  const customTemplates = await getCustomTemplates()
  console.log('[MatchFitCV:BG] Custom templates count:', customTemplates?.length ?? 0)

  const template = findTemplateById(settings.selectedTemplateId, customTemplates ?? [])
  console.log('[MatchFitCV:BG] Resolved template:', template?.id ?? 'NOT FOUND')

  if (!template) {
    throw new Error(`Template not found: ${settings.selectedTemplateId}`)
  }

  const prompt = buildGenerationPrompt({
    profile,
    jobDescription,
    template,
    previousAnswers,
  })
  console.log('[MatchFitCV:BG] Prompt built, length:', prompt.length)

  console.log('[MatchFitCV:BG] Calling LLM...')
  const response = await callLLM(
    {
      apiUrl: settings.apiUrl,
      apiKey: settings.apiKey,
      model: settings.model,
    },
    prompt,
  )
  console.log('[MatchFitCV:BG] LLM response received, length:', response.length)
  console.log('[MatchFitCV:BG] LLM response preview:', response.slice(0, 200))

  const parsed = parseLLMResponse(response)
  console.log('[MatchFitCV:BG] Parsed response:', { hasTypst: !!parsed.typst, hasQuestions: !!parsed.questions })
  return { ...parsed, fonts: template.fonts }
}

async function handleLinkedInImport(data: LinkedinData): Promise<void> {
  console.log('[MatchFitCV:BG] handleLinkedInImport start')
  const profile = await getProfile()
  if (!profile) {
    throw new Error('No profile found. Please create a profile first.')
  }

  const updatedProfile: GlobalProfile = {
    ...profile,
    scrapedLinkedin: data,
  }

  await setProfile(updatedProfile)
  console.log('[MatchFitCV:BG] LinkedIn data saved to profile')
}

async function compileAndDownload(typstSource: string, fonts?: readonly FontSource[]): Promise<void> {
  console.log('[MatchFitCV:BG] compileAndDownload start, typst length:', typstSource.length, 'fonts:', fonts?.length ?? 0)
  try {
    console.log('[MatchFitCV:BG] Calling compileTypstInOffscreen...')
    const pdfBlob = await compileTypstInOffscreen(typstSource, fonts)
    console.log('[MatchFitCV:BG] PDF compiled, blob size:', pdfBlob.size)

    console.log('[MatchFitCV:BG] Starting download...')
    await downloadPdf(pdfBlob)
    console.log('[MatchFitCV:BG] Download initiated')

    const state = await getGenerationStateFromStorage()
    if (state) {
      console.log('[MatchFitCV:BG] Setting state to done')
      await setGenerationState({
        ...state,
        status: 'done',
      })
    }
  } catch (error) {
    console.error('[MatchFitCV:BG] compileAndDownload error:', error)
    const state = await getGenerationStateFromStorage()
    if (state) {
      await setGenerationState({
        ...state,
        status: 'error',
        error: `PDF compilation failed: ${String(error)}`,
      })
    }
  }
}

let compilationInProgress = false

async function compileTypstInOffscreen(typstSource: string, fonts?: readonly FontSource[]): Promise<Blob> {
  console.log('[MatchFitCV:BG] compileTypstInOffscreen start, inProgress:', compilationInProgress, 'fonts:', fonts?.length ?? 0)
  if (compilationInProgress) {
    throw new Error('Another compilation is already in progress. Please wait.')
  }

  compilationInProgress = true

  try {
    const result = await runCompilation(typstSource, fonts)
    console.log('[MatchFitCV:BG] runCompilation returned successfully')
    return result
  } finally {
    compilationInProgress = false
    console.log('[MatchFitCV:BG] Closing offscreen document...')
    await closeOffscreenDocument()
    console.log('[MatchFitCV:BG] Offscreen document closed')
  }
}

async function runCompilation(typstSource: string, fonts?: readonly FontSource[]): Promise<Blob> {
  console.log('[MatchFitCV:BG] runCompilation start, fonts:', fonts?.length ?? 0)
  const offscreenUrl = chrome.runtime.getURL('src/offscreen/index.html')

  const existingContexts = await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
  })
  console.log('[MatchFitCV:BG] Existing offscreen contexts:', existingContexts.length)

  if (existingContexts.length === 0) {
    console.log('[MatchFitCV:BG] Creating offscreen document at:', offscreenUrl)
    await chrome.offscreen.createDocument({
      url: offscreenUrl,
      reasons: [chrome.offscreen.Reason.WORKERS],
      justification: 'Compile Typst to PDF using WASM',
    })
    console.log('[MatchFitCV:BG] Offscreen document created')
  } else {
    console.log('[MatchFitCV:BG] Reusing existing offscreen document')
  }

  console.log('[MatchFitCV:BG] Sending COMPILE message to offscreen...')
  const response = await chrome.runtime.sendMessage({
    target: 'offscreen',
    action: 'compile',
    typstSource,
    fonts: fonts ?? [],
  })
  console.log('[MatchFitCV:BG] Received response from offscreen:', response)

  const msg = response as { success: boolean; blobUrl?: string; error?: string }

  if (!msg.success) {
    throw new Error(msg.error ?? 'Unknown compilation error')
  }

  if (msg.blobUrl) {
    console.log('[MatchFitCV:BG] Fetching blob from URL...')
    const blob = await fetch(msg.blobUrl).then((res) => res.blob())
    URL.revokeObjectURL(msg.blobUrl)
    console.log('[MatchFitCV:BG] Blob fetched, size:', blob.size)
    return blob
  }

  throw new Error('No blobUrl in successful response')
}

async function closeOffscreenDocument(): Promise<void> {
  const existingContexts = await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
  })

  if (existingContexts.length > 0) {
    console.log('[MatchFitCV:BG] Closing offscreen document...')
    await chrome.offscreen.closeDocument()
    console.log('[MatchFitCV:BG] Offscreen document closed successfully')
  } else {
    console.log('[MatchFitCV:BG] No offscreen document to close')
  }
}

async function downloadPdf(blob: Blob): Promise<void> {
  const url = URL.createObjectURL(blob)

  await chrome.downloads.download({
    url,
    filename: `MatchFitCV_${new Date().toISOString().split('T')[0]}.pdf`,
    saveAs: true,
  })

  URL.revokeObjectURL(url)
  console.log('[MatchFitCV:BG] PDF download triggered')
}
