import { useState, useEffect, useRef } from 'react'
import type { GenerationState } from '../shared/types.ts'
import { getGenerationState, clearGenerationState } from '../shared/storage.ts'
import type { GenerationsMap } from '../shared/storage.ts'

export function App() {
  const [state, setState] = useState<GenerationState | undefined>()
  const tabIdRef = useRef<number | undefined>(undefined)

  useEffect(() => {
    chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
      tabIdRef.current = tab?.id
      if (tab?.id) getGenerationState(tab.id).then((s) => setState(s))
    })

    function handleStorageChange(changes: Record<string, chrome.storage.StorageChange>): void {
      if (changes.matchfit_generations && tabIdRef.current) {
        const map = changes.matchfit_generations.newValue as GenerationsMap | undefined
        setState(map?.[tabIdRef.current])
      }
    }

    chrome.storage.onChanged.addListener(handleStorageChange)
    return () => chrome.storage.onChanged.removeListener(handleStorageChange)
  }, [])

  async function dismiss(): Promise<void> {
    if (tabIdRef.current) {
      await clearGenerationState(tabIdRef.current)
    }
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

  if (state.status === 'waiting-for-answers') {
    return (
      <div className="w-80 p-4">
        <div className="text-amber-600 font-medium">Questions pending</div>
        <p className="text-sm text-gray-600 mt-1">
          Check the job page for a question form.
        </p>
      </div>
    )
  }

  return (
    <div className="w-80 p-4">
      <p className="text-sm text-gray-600">Unknown state: {state.status}</p>
    </div>
  )
}
