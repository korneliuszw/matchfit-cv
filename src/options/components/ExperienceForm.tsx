import { useState } from 'react'
import type { ExperienceEntry } from '../../shared/types.ts'

interface ExperienceFormProps {
  entries: readonly ExperienceEntry[]
  onChange: (entries: readonly ExperienceEntry[]) => void
}

function createEmptyEntry(): ExperienceEntry {
  return {
    id: crypto.randomUUID(),
    title: '',
    company: '',
    location: '',
    dateRange: '',
    bullets: [],
    techStack: [],
  }
}

function formatTechStack(techStack: readonly string[] | undefined): string {
  return techStack?.join(', ') ?? ''
}

function parseTechStack(raw: string): readonly string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

export function ExperienceForm({ entries, onChange }: ExperienceFormProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [techStackRaw, setTechStackRaw] = useState<Record<string, string>>({})

  function addEntry(): void {
    const entry = createEmptyEntry()
    onChange([...entries, entry])
    setExpandedId(entry.id)
  }

  function updateEntry(id: string, updates: Partial<ExperienceEntry>): void {
    onChange(
      entries.map((entry) => (entry.id === id ? { ...entry, ...updates } : entry)),
    )
  }

  function removeEntry(id: string): void {
    onChange(entries.filter((entry) => entry.id !== id))
    setTechStackRaw((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
  }

  function updateBullets(id: string, raw: string): void {
    const bullets = raw
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
    updateEntry(id, { bullets })
  }

  function handleTechStackChange(id: string, raw: string): void {
    setTechStackRaw((prev) => ({ ...prev, [id]: raw }))
  }

  function handleTechStackBlur(id: string): void {
    const raw = techStackRaw[id] ?? formatTechStack(entries.find((e) => e.id === id)?.techStack)
    updateEntry(id, { techStack: parseTechStack(raw) })
    setTechStackRaw((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-gray-900">Experience</h2>
        <button
          type="button"
          onClick={addEntry}
          className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
        >
          Add Experience
        </button>
      </div>

      {entries.map((entry) => (
        <div key={entry.id} className="rounded-lg border border-gray-200 bg-white p-4">
          <button
            type="button"
            onClick={() => setExpandedId(expandedId === entry.id ? null : entry.id)}
            className="flex w-full items-center justify-between text-left"
          >
            <span className="font-medium text-gray-900">
              {entry.title || 'Untitled'} {entry.company && `at ${entry.company}`}
            </span>
            <span className="text-sm text-gray-500">{expandedId === entry.id ? '▲' : '▼'}</span>
          </button>

          {expandedId === entry.id && (
            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-gray-600">Title</span>
                  <input
                    type="text"
                    value={entry.title}
                    onChange={(e) => updateEntry(entry.id, { title: e.target.value })}
                    className="mt-1 block w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-gray-600">Company</span>
                  <input
                    type="text"
                    value={entry.company}
                    onChange={(e) => updateEntry(entry.id, { company: e.target.value })}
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
                    placeholder="e.g. 2020 - 2023"
                    className="mt-1 block w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-gray-600">Tech Stack (comma-separated)</span>
                <input
                  type="text"
                  value={techStackRaw[entry.id] ?? formatTechStack(entry.techStack)}
                  onChange={(e) => handleTechStackChange(entry.id, e.target.value)}
                  onBlur={() => handleTechStackBlur(entry.id)}
                  placeholder="React, TypeScript, Node.js"
                  className="mt-1 block w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-gray-600">Bullets (one per line)</span>
                <textarea
                  value={entry.bullets.join('\n')}
                  onChange={(e) => updateBullets(entry.id, e.target.value)}
                  rows={4}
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
          )}
        </div>
      ))}
    </div>
  )
}
