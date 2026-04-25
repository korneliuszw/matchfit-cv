import { useState } from 'react'
import type { GlobalProfile, ExtensionSettings, SiteSelector, Template } from '../../shared/types.ts'

interface ImportExportProps {
  profile: GlobalProfile
  settings: ExtensionSettings
  selectors: readonly SiteSelector[]
  customTemplates: readonly Template[]
  onImport: (data: ExportData) => void
}

interface ExportData {
  profile: GlobalProfile
  settings: ExtensionSettings
  selectors: readonly SiteSelector[]
  customTemplates: readonly Template[]
  version: string
  exportedAt: string
}

export function ImportExport({ profile, settings, selectors, customTemplates, onImport }: ImportExportProps) {
  const [importText, setImportText] = useState('')

  function handleExport(): void {
    const data: ExportData = {
      profile,
      settings,
      selectors,
      customTemplates,
      version: '1.0',
      exportedAt: new Date().toISOString(),
    }

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)

    const link = document.createElement('a')
    link.href = url
    link.download = `matchfit-cv-backup-${new Date().toISOString().split('T')[0]}.json`
    link.click()

    URL.revokeObjectURL(url)
  }

  function handleImport(): void {
    try {
      const parsed = JSON.parse(importText) as ExportData

      if (!parsed.profile || !parsed.settings) {
        alert('Invalid backup file: missing profile or settings')
        return
      }

      onImport(parsed)
      setImportText('')
      alert('Import successful!')
    } catch {
      alert('Invalid JSON file')
    }
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold text-gray-900">Backup & Restore</h2>

      <div className="rounded-lg border border-gray-200 bg-white p-4 space-y-3">
        <h3 className="font-medium text-gray-900">Export</h3>
        <p className="text-sm text-gray-600">
          Download a JSON file containing your profile, settings, site selectors, and custom templates.
        </p>
        <button
          type="button"
          onClick={handleExport}
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Download Backup
        </button>
      </div>

      <div className="rounded-lg border border-gray-200 bg-white p-4 space-y-3">
        <h3 className="font-medium text-gray-900">Import</h3>
        <p className="text-sm text-gray-600">
          Paste a previously exported JSON backup to restore your data.
        </p>
        <textarea
          value={importText}
          onChange={(e) => setImportText(e.target.value)}
          rows={8}
          placeholder="Paste JSON here..."
          className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm font-mono focus:border-blue-500 focus:outline-none"
        />
        <button
          type="button"
          onClick={handleImport}
          disabled={!importText.trim()}
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          Import Backup
        </button>
      </div>
    </div>
  )
}
