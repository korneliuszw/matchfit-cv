import { useState, useEffect, useCallback } from 'react'
import type { GlobalProfile } from '../../shared/types.ts'
import { getProfile, setProfile } from '../../shared/storage.ts'
import { EMPTY_PROFILE } from '../../shared/constants.ts'

interface UseProfileResult {
  profile: GlobalProfile
  isLoading: boolean
  saveProfile: (profile: GlobalProfile) => Promise<void>
}

export function useProfile(): UseProfileResult {
  const [profile, setProfileState] = useState<GlobalProfile>(EMPTY_PROFILE)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    getProfile().then((stored) => {
      if (cancelled) return
      setProfileState(stored ?? EMPTY_PROFILE)
      setIsLoading(false)
    })

    return () => {
      cancelled = true
    }
  }, [])

  const saveProfile = useCallback(async (updated: GlobalProfile): Promise<void> => {
    await setProfile(updated)
    setProfileState(updated)
  }, [])

  return { profile, isLoading, saveProfile }
}
