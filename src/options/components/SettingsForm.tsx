import { useState, useRef } from 'react'
import type { ExtensionSettings, Template, FontSource } from '../../shared/types.ts'
import { BUILTIN_TEMPLATES } from '../../shared/templates.ts'

interface SettingsFormProps {
  settings: ExtensionSettings
  customTemplates: readonly Template[]
  onChange: (settings: ExtensionSettings) => void
  onAddTemplate: (template: Template) => void
  onRemoveTemplate: (id: string) => void
}

export function SettingsForm({
  settings,
  customTemplates,
  onChange,
  onAddTemplate,
  onRemoveTemplate,
}: SettingsFormProps) {
  const [uploadError, setUploadError] = useState('')
  const [fontFamilies, setFontFamilies] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  function handleChange<K extends keyof ExtensionSettings>(
    field: K,
    value: ExtensionSettings[K],
  ): void {
    onChange({ ...settings, [field]: value })
  }

  function parseFontFamilies(input: string): FontSource[] {
    if (!input.trim()) return []
    return input
      .split(',')
      .map((f) => f.trim())
      .filter((f) => f.length > 0)
      .map((family) => ({ type: 'google', family }))
  }

  function handleFileUpload(event: React.ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0]
    if (!file) return

    if (!file.name.endsWith('.typ')) {
      setUploadError('Only .typ files are supported')
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      const content = reader.result as string
      const fonts = parseFontFamilies(fontFamilies)
      const template: Template = {
        id: `custom-${Date.now()}`,
        name: file.name.replace('.typ', ''),
        skeleton: content,
        requiresPackages: [],
        isBuiltin: false,
        fonts,
      }
      onAddTemplate(template)
      setUploadError('')
      setFontFamilies('')
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
    reader.onerror = () => {
      setUploadError('Failed to read file')
    }
    reader.readAsText(file)
  }

  const allTemplates = [...BUILTIN_TEMPLATES, ...customTemplates]

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <h2 className="text-xl font-semibold text-gray-900">API Settings</h2>

        <label className="block">
          <span className="text-sm font-medium text-gray-700">API URL</span>
          <input
            type="url"
            value={settings.apiUrl}
            onChange={(e) => handleChange('apiUrl', e.target.value)}
            placeholder="https://api.openai.com/v1"
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
          <span className="mt-1 text-xs text-gray-500">
            Must be OpenAI-compatible (v1/chat/completions endpoint)
          </span>
        </label>

        <label className="block">
          <span className="text-sm font-medium text-gray-700">API Key</span>
          <input
            type="password"
            value={settings.apiKey}
            onChange={(e) => handleChange('apiKey', e.target.value)}
            placeholder="sk-..."
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="text-sm font-medium text-gray-700">Model</span>
          <input
            type="text"
            value={settings.model}
            onChange={(e) => handleChange('model', e.target.value)}
            placeholder="gpt-4o"
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </label>
      </div>

      <div className="space-y-4 border-t border-gray-200 pt-6">
        <h2 className="text-xl font-semibold text-gray-900">GitHub Integration</h2>

        <label className="block">
          <span className="text-sm font-medium text-gray-700">Personal Access Token</span>
          <input
            type="password"
            value={settings.githubToken ?? ''}
            onChange={(e) => handleChange('githubToken', e.target.value || undefined)}
            placeholder="ghp_..."
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
          <span className="mt-1 text-xs text-gray-500">
            Optional. Increases API rate limit from 60 to 5,000 req/hr. Create at{' '}
            github.com/settings/tokens — only needs <code>public_repo</code> scope.
          </span>
        </label>
      </div>

      <div className="space-y-4 border-t border-gray-200 pt-6">
        <h2 className="text-xl font-semibold text-gray-900">CV Template</h2>

        <label className="block">
          <span className="text-sm font-medium text-gray-700">Active Template</span>
          <select
            value={settings.selectedTemplateId}
            onChange={(e) => handleChange('selectedTemplateId', e.target.value)}
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          >
            {allTemplates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.name} {template.isBuiltin ? '(Built-in)' : '(Custom)'}
              </option>
            ))}
          </select>
        </label>

        <div className="space-y-2">
          <h3 className="text-sm font-medium text-gray-700">Custom Templates</h3>
          <p className="text-xs text-gray-500">
            Upload your own Typst templates. The AI will use the template structure as a reference.
          </p>

          <label className="block">
            <span className="text-xs font-medium text-gray-600">Google Fonts families (comma-separated)</span>
            <input
              type="text"
              value={fontFamilies}
              onChange={(e) => setFontFamilies(e.target.value)}
              placeholder="e.g. Inter, Roboto Mono"
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </label>

          <input
            ref={fileInputRef}
            type="file"
            accept=".typ"
            onChange={handleFileUpload}
            className="block text-sm text-gray-600"
          />

          {uploadError && (
            <p className="text-sm text-red-600">{uploadError}</p>
          )}

          {customTemplates.length > 0 && (
            <div className="space-y-1">
              {customTemplates.map((template) => (
                <div
                  key={template.id}
                  className="flex items-center justify-between rounded-md border border-gray-200 px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <span className="text-sm text-gray-900">{template.name}</span>
                    {template.fonts.length > 0 && (
                      <span className="ml-2 text-xs text-gray-500">
                        ({template.fonts.map((f) => f.type === 'google' ? f.family : 'bundled').join(', ')})
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveTemplate(template.id)}
                    className="text-xs text-red-600 hover:text-red-700"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
