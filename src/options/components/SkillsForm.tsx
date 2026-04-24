import type { Skills, SkillCategory } from '../../shared/types.ts'

interface SkillsFormProps {
  skills: Skills
  onChange: (skills: Skills) => void
}

export function SkillsForm({ skills, onChange }: SkillsFormProps) {
  function addCategory(): void {
    onChange({
      categories: [
        ...skills.categories,
        { name: '', items: [] },
      ],
    })
  }

  function updateCategory(index: number, updates: Partial<SkillCategory>): void {
    const updated = skills.categories.map((cat, i) =>
      i === index ? { ...cat, ...updates } : cat,
    )
    onChange({ categories: updated })
  }

  function removeCategory(index: number): void {
    onChange({
      categories: skills.categories.filter((_, i) => i !== index),
    })
  }

  function updateItems(index: number, raw: string): void {
    const items = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    updateCategory(index, { items })
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-gray-900">Skills</h2>
        <button
          type="button"
          onClick={addCategory}
          className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
        >
          Add Category
        </button>
      </div>

      {skills.categories.map((category, index) => (
        <div key={index} className="rounded-lg border border-gray-200 bg-white p-4 space-y-3">
          <label className="block">
            <span className="text-xs font-medium text-gray-600">Category Name</span>
            <input
              type="text"
              value={category.name}
              onChange={(e) => updateCategory(index, { name: e.target.value })}
              placeholder="e.g. Programming Languages"
              className="mt-1 block w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-gray-600">Skills (comma-separated)</span>
            <input
              type="text"
              value={category.items.join(', ')}
              onChange={(e) => updateItems(index, e.target.value)}
              placeholder="TypeScript, React, Node.js"
              className="mt-1 block w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
            />
          </label>

          <button
            type="button"
            onClick={() => removeCategory(index)}
            className="text-sm text-red-600 hover:text-red-700"
          >
            Remove Category
          </button>
        </div>
      ))}
    </div>
  )
}
