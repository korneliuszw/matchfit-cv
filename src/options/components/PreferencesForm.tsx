import type { LanguageEntry, Preferences } from '../../shared/types.ts'

interface PreferencesFormProps {
  languages: readonly LanguageEntry[]
  preferences: Preferences
  onLanguagesChange: (languages: readonly LanguageEntry[]) => void
  onPreferencesChange: (preferences: Preferences) => void
}

export function PreferencesForm({
  languages,
  preferences,
  onLanguagesChange,
  onPreferencesChange,
}: PreferencesFormProps) {
  function addLanguage(): void {
    onLanguagesChange([...languages, { language: '', proficiency: '' }])
  }

  function updateLanguage(index: number, updates: Partial<LanguageEntry>): void {
    onLanguagesChange(
      languages.map((lang, i) => (i === index ? { ...lang, ...updates } : lang)),
    )
  }

  function removeLanguage(index: number): void {
    onLanguagesChange(languages.filter((_, i) => i !== index))
  }

  function updateIndustries(raw: string): void {
    const preferredIndustries = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    onPreferencesChange({ ...preferences, preferredIndustries })
  }

  function updateRoles(raw: string): void {
    const preferredRoles = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    onPreferencesChange({ ...preferences, preferredRoles })
  }

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <h2 className="text-xl font-semibold text-gray-900">Languages</h2>

        {languages.map((lang, index) => (
          <div key={index} className="flex gap-3 items-start">
            <label className="block flex-1">
              <span className="text-xs font-medium text-gray-600">Language</span>
              <input
                type="text"
                value={lang.language}
                onChange={(e) => updateLanguage(index, { language: e.target.value })}
                placeholder="e.g. English"
                className="mt-1 block w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
              />
            </label>
            <label className="block flex-1">
              <span className="text-xs font-medium text-gray-600">Proficiency</span>
              <input
                type="text"
                value={lang.proficiency}
                onChange={(e) => updateLanguage(index, { proficiency: e.target.value })}
                placeholder="e.g. C1, Native"
                className="mt-1 block w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
              />
            </label>
            <button
              type="button"
              onClick={() => removeLanguage(index)}
              className="mt-5 text-sm text-red-600 hover:text-red-700"
            >
              Remove
            </button>
          </div>
        ))}

        <button
          type="button"
          onClick={addLanguage}
          className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
        >
          Add Language
        </button>
      </div>

      <div className="space-y-4 border-t border-gray-200 pt-6">
        <h2 className="text-xl font-semibold text-gray-900">Preferences</h2>

        <label className="block">
          <span className="text-sm font-medium text-gray-700">Career Aspirations</span>
          <textarea
            value={preferences.aspirations}
            onChange={(e) => onPreferencesChange({ ...preferences, aspirations: e.target.value })}
            rows={4}
            placeholder="What do you want to achieve in your career?"
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="text-sm font-medium text-gray-700">Preferred Industries (comma-separated)</span>
          <input
            type="text"
            value={preferences.preferredIndustries.join(', ')}
            onChange={(e) => updateIndustries(e.target.value)}
            placeholder="Fintech, AI/ML, Healthcare"
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="text-sm font-medium text-gray-700">Preferred Roles (comma-separated)</span>
          <input
            type="text"
            value={preferences.preferredRoles.join(', ')}
            onChange={(e) => updateRoles(e.target.value)}
            placeholder="Senior Frontend, Full Stack"
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </label>
      </div>
    </div>
  )
}
