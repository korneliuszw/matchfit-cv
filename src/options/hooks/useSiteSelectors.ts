import { useState, useEffect, useCallback } from 'react'
import type { SiteSelector } from '../../shared/types.ts'
import { getSiteSelectors, setSiteSelectors } from '../../shared/storage.ts'
import { DEFAULT_SITE_SELECTORS } from '../../shared/constants.ts'

interface UseSiteSelectorsResult {
  selectors: readonly SiteSelector[]
  isLoading: boolean
  saveSelectors: (selectors: readonly SiteSelector[]) => Promise<void>
}

export function useSiteSelectors(): UseSiteSelectorsResult {
  const [selectors, setSelectorsState] = useState<readonly SiteSelector[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    getSiteSelectors().then((stored) => {
      if (cancelled) return
      setSelectorsState(stored ?? [...DEFAULT_SITE_SELECTORS])
      setIsLoading(false)
    })

    return () => {
      cancelled = true
    }
  }, [])

  const saveSelectors = useCallback(async (updated: readonly SiteSelector[]): Promise<void> => {
    await setSiteSelectors([...updated])
    setSelectorsState([...updated])
  }, [])

  return { selectors, isLoading, saveSelectors }
}
