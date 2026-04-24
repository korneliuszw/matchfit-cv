import { useState } from 'react'
import type { SiteSelector } from '../../shared/types.ts'

interface SiteSelectorsProps {
  selectors: readonly SiteSelector[]
  onChange: (selectors: readonly SiteSelector[]) => void
}

function createEmptySelector(): SiteSelector {
  return {
    id: crypto.randomUUID(),
    name: '',
    urlPattern: '',
    selector: '',
    fallbackToBody: true,
    isEnabled: true,
  }
}

export function SiteSelectors({ selectors, onChange }: SiteSelectorsProps) {
  const [editingId, setEditingId] = useState<string | null>(null)

  function addSelector(): void {
    const selector = createEmptySelector()
    onChange([...selectors, selector])
    setEditingId(selector.id)
  }

  function updateSelector(id: string, updates: Partial<SiteSelector>): void {
    onChange(
      selectors.map((sel) => (sel.id === id ? { ...sel, ...updates } : sel)),
    )
  }

  function removeSelector(id: string): void {
    onChange(selectors.filter((sel) => sel.id !== id))
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-gray-900">Site Selectors</h2>
        <button
          type="button"
          onClick={addSelector}
          className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
        >
          Add Selector
        </button>
      </div>

      <p className="text-sm text-gray-600">
        Configure CSS selectors to extract job descriptions from different job boards.
      </p>

      {selectors.map((selector) => (
        <div key={selector.id} className="rounded-lg border border-gray-200 bg-white p-4">
          {editingId === selector.id ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-gray-600">Name</span>
                  <input
                    type="text"
                    value={selector.name}
                    onChange={(e) => updateSelector(selector.id, { name: e.target.value })}
                    placeholder="LinkedIn Jobs"
                    className="mt-1 block w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-gray-600">URL Pattern</span>
                  <input
                    type="text"
                    value={selector.urlPattern}
                    onChange={(e) => updateSelector(selector.id, { urlPattern: e.target.value })}
                    placeholder="*linkedin.com/jobs/*"
                    className="mt-1 block w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-gray-600">CSS Selector</span>
                <input
                  type="text"
                  value={selector.selector}
                  onChange={(e) => updateSelector(selector.id, { selector: e.target.value })}
                  placeholder=".jobs-description__content"
                  className="mt-1 block w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
                />
              </label>

              <div className="flex gap-4">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selector.fallbackToBody}
                    onChange={(e) =>
                      updateSelector(selector.id, { fallbackToBody: e.target.checked })
                    }
                    className="rounded border-gray-300"
                  />
                  <span className="text-sm text-gray-700">Fallback to body text</span>
                </label>

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selector.isEnabled}
                    onChange={(e) =>
                      updateSelector(selector.id, { isEnabled: e.target.checked })
                    }
                    className="rounded border-gray-300"
                  />
                  <span className="text-sm text-gray-700">Enabled</span>
                </label>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  className="text-sm text-blue-600 hover:text-blue-700"
                >
                  Done
                </button>
                <button
                  type="button"
                  onClick={() => removeSelector(selector.id)}
                  className="text-sm text-red-600 hover:text-red-700"
                >
                  Delete
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <div>
                <span className="font-medium text-gray-900">{selector.name}</span>
                <span
                  className={`ml-2 text-xs ${selector.isEnabled ? 'text-green-600' : 'text-gray-400'}`}
                >
                  {selector.isEnabled ? 'Enabled' : 'Disabled'}
                </span>
                <div className="text-xs text-gray-500 mt-1">{selector.urlPattern}</div>
              </div>
              <button
                type="button"
                onClick={() => setEditingId(selector.id)}
                className="text-sm text-blue-600 hover:text-blue-700"
              >
                Edit
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
