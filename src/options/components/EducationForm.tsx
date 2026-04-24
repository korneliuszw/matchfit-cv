import type { EducationEntry } from '../../shared/types.ts'

interface EducationFormProps {
  entries: readonly EducationEntry[]
  onChange: (entries: readonly EducationEntry[]) => void
}

function createEmptyEntry(): EducationEntry {
  return {
    id: crypto.randomUUID(),
    institution: '',
    degree: '',
    location: '',
    dateRange: '',
    bullets: [],
  }
}

export function EducationForm({ entries, onChange }: EducationFormProps) {
  function addEntry(): void {
    onChange([...entries, createEmptyEntry()])
  }

  function updateEntry(id: string, updates: Partial<EducationEntry>): void {
    onChange(
      entries.map((entry) => (entry.id === id ? { ...entry, ...updates } : entry)),
    )
  }

  function removeEntry(id: string): void {
    onChange(entries.filter((entry) => entry.id !== id))
  }

  function updateBullets(id: string, raw: string): void {
    const bullets = raw
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
    updateEntry(id, { bullets })
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-gray-900">Education</h2>
        <button
          type="button"
          onClick={addEntry}
          className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
        >
          Add Education
        </button>
      </div>

      {entries.map((entry) => (
        <div key={entry.id} className="rounded-lg border border-gray-200 bg-white p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-gray-600">Institution</span>
              <input
                type="text"
                value={entry.institution}
                onChange={(e) => updateEntry(entry.id, { institution: e.target.value })}
                className="mt-1 block w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-gray-600">Degree</span>
              <input
                type="text"
                value={entry.degree}
                onChange={(e) => updateEntry(entry.id, { degree: e.target.value })}
                className="mt-1 block w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-gray-600">Location</span>
              <input
                type="text"
                value={entry.location ?? ''}
                onChange={(e) => updateEntry(entry.id, { location: e.target.value })}
                className="mt-1 block w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-gray-600">Date Range</span>
              <input
                type="text"
                value={entry.dateRange}
                onChange={(e) => updateEntry(entry.id, { dateRange: e.target.value })}
                placeholder="e.g. 2018 - 2022"
                className="mt-1 block w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-gray-600">Details (one per line)</span>
            <textarea
              value={entry.bullets?.join('\n') ?? ''}
              onChange={(e) => updateBullets(entry.id, e.target.value)}
              rows={3}
              className="mt-1 block w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
            />
          </label>

          <button
            type="button"
            onClick={() => removeEntry(entry.id)}
            className="text-sm text-red-600 hover:text-red-700"
          >
            Remove
          </button>
        </div>
      ))}
    </div>
  )
}
