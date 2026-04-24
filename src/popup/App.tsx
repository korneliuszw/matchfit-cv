import { useState, useEffect } from 'react'
import type { GenerationState, Question } from '../shared/types.ts'
import { getGenerationState, clearGenerationState } from '../shared/storage.ts'

export function App() {
  const [state, setState] = useState<GenerationState | undefined>()
  const [answers, setAnswers] = useState<Record<string, string>>({})

  console.log('[MatchFitCV:POPUP] App render, current state:', state?.status ?? 'none')

  useEffect(() => {
    console.log('[MatchFitCV:POPUP] useEffect mount - fetching generation state')
    getGenerationState().then((s) => {
      console.log('[MatchFitCV:POPUP] Initial state loaded:', s?.status ?? 'none')
      setState(s)
    })

    function handleStorageChange(changes: Record<string, chrome.storage.StorageChange>): void {
      console.log('[MatchFitCV:POPUP] Storage change detected, keys:', Object.keys(changes))
      if (changes.matchfit_generation) {
        const newValue = changes.matchfit_generation.newValue as GenerationState | undefined
        console.log('[MatchFitCV:POPUP] Generation state changed:', newValue?.status ?? 'cleared')
        setState(newValue)
      }
    }

    chrome.storage.onChanged.addListener(handleStorageChange)
    return () => {
      console.log('[MatchFitCV:POPUP] useEffect cleanup')
      chrome.storage.onChanged.removeListener(handleStorageChange)
    }
  }, [])

  function handleAnswerSubmit(questionId: string, value: string): void {
    console.log('[MatchFitCV:POPUP] Answer updated for question:', questionId)
    setAnswers((prev) => ({ ...prev, [questionId]: value }))
  }

  async function submitAnswers(): Promise<void> {
    console.log('[MatchFitCV:POPUP] Submitting answers:', answers)
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'ANSWER_QUESTIONS',
        answers,
      })
      console.log('[MatchFitCV:POPUP] ANSWER_QUESTIONS response:', response)
      setAnswers({})
    } catch (error) {
      console.error('[MatchFitCV:POPUP] Failed to submit answers:', error)
      alert(`Failed to submit answers: ${String(error)}`)
    }
  }

  async function dismiss(): Promise<void> {
    console.log('[MatchFitCV:POPUP] Dismissing state')
    await clearGenerationState()
    setState(undefined)
  }

  if (!state) {
    return (
      <div className="w-80 p-4">
        <h1 className="text-lg font-bold text-gray-900">MatchFitCV</h1>
        <p className="text-sm text-gray-600 mt-2">
          Visit a job page and click the floating button to generate a tailored CV.
        </p>
      </div>
    )
  }

  if (state.status === 'analyzing' || state.status === 'generating') {
    return (
      <div className="w-80 p-4">
        <div className="flex items-center gap-3">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <span className="text-sm font-medium text-gray-900">
            {state.status === 'analyzing' ? 'Analyzing job...' : 'Generating CV...'}
          </span>
        </div>
      </div>
    )
  }

  if (state.status === 'compiling') {
    return (
      <div className="w-80 p-4">
        <div className="flex items-center gap-3">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <span className="text-sm font-medium text-gray-900">Compiling PDF...</span>
        </div>
        {state.generatedTypst && (
          <details className="mt-2">
            <summary className="text-xs text-gray-500 cursor-pointer">Debug: Typst source</summary>
            <pre className="mt-1 text-[10px] text-gray-400 max-h-32 overflow-auto whitespace-pre-wrap">{state.generatedTypst}</pre>
          </details>
        )}
      </div>
    )
  }

  if (state.status === 'done') {
    return (
      <div className="w-80 p-4">
        <div className="text-green-600 font-medium">Success!</div>
        <p className="text-sm text-gray-600 mt-1">Your CV has been downloaded.</p>
        <button
          onClick={dismiss}
          className="mt-3 text-sm text-blue-600 hover:text-blue-700"
        >
          Dismiss
        </button>
      </div>
    )
  }

  if (state.status === 'error') {
    return (
      <div className="w-80 p-4">
        <div className="text-red-600 font-medium">Error</div>
        <p className="text-sm text-gray-600 mt-1">{state.error}</p>
        {state.generatedTypst && (
          <details className="mt-2">
            <summary className="text-xs text-gray-500 cursor-pointer">Debug: Typst source</summary>
            <pre className="mt-1 text-[10px] text-gray-400 max-h-32 overflow-auto whitespace-pre-wrap">{state.generatedTypst}</pre>
          </details>
        )}
        <button
          onClick={dismiss}
          className="mt-3 text-sm text-blue-600 hover:text-blue-700"
        >
          Dismiss
        </button>
      </div>
    )
  }

  if (state.status === 'waiting-for-answers' && state.missingInfoQuestions) {
    return (
      <div className="w-96 p-4 max-h-96 overflow-y-auto">
        <h2 className="text-sm font-bold text-gray-900 mb-3">More information needed</h2>
        <p className="text-xs text-gray-600 mb-4">
          Please answer these questions to help generate a better CV.
        </p>

        {state.missingInfoQuestions.map((question: Question) => (
          <div key={question.id} className="mb-4">
            <label className="block text-xs font-medium text-gray-700 mb-1">
              {question.question}
            </label>
            <p className="text-xs text-gray-500 mb-1">{question.context}</p>
            <input
              type="text"
              value={answers[question.id] ?? ''}
              onChange={(e) => handleAnswerSubmit(question.id, e.target.value)}
              className="block w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
            />
          </div>
        ))}

        <button
          onClick={submitAnswers}
          className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Submit Answers
        </button>
      </div>
    )
  }

  return (
    <div className="w-80 p-4">
      <p className="text-sm text-gray-600">Unknown state: {state.status}</p>
    </div>
  )
}
