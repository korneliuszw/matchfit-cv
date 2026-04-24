import { useState, useEffect, useCallback } from 'react'
import type { ExtensionSettings } from '../../shared/types.ts'
import { getSettings, setSettings } from '../../shared/storage.ts'
import { DEFAULT_SETTINGS } from '../../shared/constants.ts'

interface UseSettingsResult {
  settings: ExtensionSettings
  isLoading: boolean
  saveSettings: (settings: ExtensionSettings) => Promise<void>
}

export function useSettings(): UseSettingsResult {
  const [settings, setSettingsState] = useState<ExtensionSettings>(DEFAULT_SETTINGS)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    getSettings().then((stored) => {
      if (cancelled) return
      setSettingsState(stored ?? DEFAULT_SETTINGS)
      setIsLoading(false)
    })

    return () => {
      cancelled = true
    }
  }, [])

  const saveSettings = useCallback(async (updated: ExtensionSettings): Promise<void> => {
    await setSettings(updated)
    setSettingsState(updated)
  }, [])

  return { settings, isLoading, saveSettings }
}
