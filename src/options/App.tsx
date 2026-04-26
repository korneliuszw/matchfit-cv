import { useState } from 'react'
import { useProfile } from './hooks/useProfile.ts'
import { useSettings } from './hooks/useSettings.ts'
import { useSiteSelectors } from './hooks/useSiteSelectors.ts'
import { useCustomTemplates } from './hooks/useCustomTemplates.ts'
import { PersonalInfoForm } from './components/PersonalInfoForm.tsx'
import { ExperienceForm } from './components/ExperienceForm.tsx'
import { ProjectForm } from './components/ProjectForm.tsx'
import { EducationForm } from './components/EducationForm.tsx'
import { SkillsForm } from './components/SkillsForm.tsx'
import { PreferencesForm } from './components/PreferencesForm.tsx'
import { SettingsForm } from './components/SettingsForm.tsx'
import { SiteSelectors } from './components/SiteSelectors.tsx'
import { ImportExport } from './components/ImportExport.tsx'
import { GithubImport } from './components/GithubImport.tsx'
import type { GlobalProfile, ExtensionSettings, SiteSelector, ProjectEntry, Template } from '../shared/types.ts'
import { setCustomTemplates } from '../shared/storage.ts'

type TabId = 'profile' | 'experience' | 'projects' | 'education' | 'skills' | 'preferences' | 'settings' | 'selectors' | 'backup'

const TABS: readonly { id: TabId; label: string }[] = [
  { id: 'profile', label: 'Profile' },
  { id: 'experience', label: 'Experience' },
  { id: 'projects', label: 'Projects' },
  { id: 'education', label: 'Education' },
  { id: 'skills', label: 'Skills' },
  { id: 'preferences', label: 'Preferences' },
  { id: 'settings', label: 'Settings' },
  { id: 'selectors', label: 'Site Selectors' },
  { id: 'backup', label: 'Backup' },
]

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('profile')
  const { profile, isLoading: profileLoading, saveProfile } = useProfile()
  const { settings, isLoading: settingsLoading, saveSettings } = useSettings()
  const { selectors, isLoading: selectorsLoading, saveSelectors } = useSiteSelectors()
  const { templates: customTemplates, addTemplate, removeTemplate } = useCustomTemplates()
  const [draftProfile, setDraftProfile] = useState<GlobalProfile | null>(null)
  const [draftSettings, setDraftSettings] = useState<ExtensionSettings | null>(null)
  const [draftSelectors, setDraftSelectors] = useState<readonly SiteSelector[] | null>(null)

  const displayProfile = draftProfile ?? profile
  const displaySettings = draftSettings ?? settings
  const displaySelectors = draftSelectors ?? selectors

  function handleProfileChange(updates: Partial<GlobalProfile>): void {
    setDraftProfile({ ...displayProfile, ...updates })
  }

  function handleSettingsChange(updated: ExtensionSettings): void {
    setDraftSettings(updated)
  }

  function handleSelectorsChange(updated: readonly SiteSelector[]): void {
    setDraftSelectors(updated)
  }

  async function handleSave(): Promise<void> {
    if (draftProfile) {
      await saveProfile(draftProfile)
      setDraftProfile(null)
    }
    if (draftSettings) {
      await saveSettings(draftSettings)
      setDraftSettings(null)
    }
    if (draftSelectors) {
      await saveSelectors(draftSelectors)
      setDraftSelectors(null)
    }
  }

  function handleGithubImport(projects: readonly ProjectEntry[]): void {
    const updatedProjects = [...displayProfile.projects, ...projects]
    handleProfileChange({ projects: updatedProjects })
  }

  async function handleImport(data: {
    profile: GlobalProfile
    settings: ExtensionSettings
    selectors: readonly SiteSelector[]
    customTemplates?: readonly Template[]
  }): Promise<void> {
    await saveProfile(data.profile)
    await saveSettings(data.settings)
    await saveSelectors(data.selectors)
    if (data.customTemplates) {
      await setCustomTemplates([...data.customTemplates])
    }
    setDraftProfile(null)
    setDraftSettings(null)
    setDraftSelectors(null)
  }

  const hasChanges = draftProfile !== null || draftSettings !== null || draftSelectors !== null
  const isLoading = profileLoading || settingsLoading || selectorsLoading

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-gray-600">Loading...</div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen bg-gray-50">
      <aside className="w-48 bg-white border-r border-gray-200 p-4">
        <h1 className="text-lg font-bold text-gray-900 mb-6">MatchFitCV</h1>
        <nav className="space-y-1">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`w-full rounded-md px-3 py-2 text-left text-sm font-medium ${
                activeTab === tab.id
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </aside>

      <main className="flex-1 p-8 max-w-3xl">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-900">
            {TABS.find((t) => t.id === activeTab)?.label}
          </h2>
          {hasChanges && (
            <button
              onClick={handleSave}
              className="rounded-md bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700"
            >
              Save Changes
            </button>
          )}
        </div>

        {activeTab === 'profile' && (
          <PersonalInfoForm
            personal={displayProfile.personal}
            onChange={(personal) => handleProfileChange({ personal })}
          />
        )}

        {activeTab === 'experience' && (
          <ExperienceForm
            entries={displayProfile.experience}
            onChange={(experience) => handleProfileChange({ experience })}
          />
        )}

        {activeTab === 'projects' && (
          <div className="space-y-8">
            <GithubImport onImport={handleGithubImport} settings={displaySettings} />
            <ProjectForm
              entries={displayProfile.projects}
              onChange={(projects) => handleProfileChange({ projects })}
            />
          </div>
        )}

        {activeTab === 'education' && (
          <EducationForm
            entries={displayProfile.education}
            onChange={(education) => handleProfileChange({ education })}
          />
        )}

        {activeTab === 'skills' && (
          <SkillsForm
            skills={displayProfile.skills}
            onChange={(skills) => handleProfileChange({ skills })}
          />
        )}

        {activeTab === 'preferences' && (
          <PreferencesForm
            languages={displayProfile.languages}
            preferences={displayProfile.preferences}
            onLanguagesChange={(languages) => handleProfileChange({ languages })}
            onPreferencesChange={(preferences) => handleProfileChange({ preferences })}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsForm
            settings={displaySettings}
            customTemplates={customTemplates}
            onChange={handleSettingsChange}
            onAddTemplate={addTemplate}
            onRemoveTemplate={removeTemplate}
          />
        )}

        {activeTab === 'selectors' && (
          <SiteSelectors selectors={displaySelectors} onChange={handleSelectorsChange} />
        )}

        {activeTab === 'backup' && (
          <ImportExport
            profile={displayProfile}
            settings={displaySettings}
            selectors={displaySelectors}
            customTemplates={customTemplates}
            onImport={handleImport}
          />
        )}
      </main>
    </div>
  )
}
