import { useState } from 'react'
import type { PersonalInfo } from '../../shared/types.ts'

interface PersonalInfoFormProps {
  personal: PersonalInfo
  onChange: (personal: PersonalInfo) => void
}

export function PersonalInfoForm({ personal, onChange }: PersonalInfoFormProps) {
  const [previewUrl, setPreviewUrl] = useState(personal.profilePicture ?? '')

  function handleChange<K extends keyof PersonalInfo>(
    field: K,
    value: PersonalInfo[K],
  ): void {
    onChange({ ...personal, [field]: value })
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0]
    if (!file) return

    const maxSizeBytes = 500 * 1024
    if (file.size > maxSizeBytes) {
      alert('Profile picture must be under 500KB')
      return
    }

    const reader = new FileReader()
    reader.onloadend = () => {
      const dataUrl = reader.result as string
      setPreviewUrl(dataUrl)
      handleChange('profilePicture', dataUrl)
    }
    reader.readAsDataURL(file)
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold text-gray-900">Personal Information</h2>

      <div className="grid grid-cols-2 gap-4">
        <label className="block">
          <span className="text-sm font-medium text-gray-700">First Name</span>
          <input
            type="text"
            value={personal.firstName}
            onChange={(e) => handleChange('firstName', e.target.value)}
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="text-sm font-medium text-gray-700">Last Name</span>
          <input
            type="text"
            value={personal.lastName}
            onChange={(e) => handleChange('lastName', e.target.value)}
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </label>
      </div>

      <label className="block">
        <span className="text-sm font-medium text-gray-700">Email</span>
        <input
          type="email"
          value={personal.email}
          onChange={(e) => handleChange('email', e.target.value)}
          className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        />
      </label>

      <div className="grid grid-cols-2 gap-4">
        <label className="block">
          <span className="text-sm font-medium text-gray-700">Phone</span>
          <input
            type="tel"
            value={personal.phone ?? ''}
            onChange={(e) => handleChange('phone', e.target.value || undefined)}
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="text-sm font-medium text-gray-700">Location</span>
          <input
            type="text"
            value={personal.location ?? ''}
            onChange={(e) => handleChange('location', e.target.value || undefined)}
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </label>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <label className="block">
          <span className="text-sm font-medium text-gray-700">GitHub</span>
          <input
            type="text"
            value={personal.github ?? ''}
            onChange={(e) => handleChange('github', e.target.value || undefined)}
            placeholder="username"
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="text-sm font-medium text-gray-700">LinkedIn</span>
          <input
            type="text"
            value={personal.linkedin ?? ''}
            onChange={(e) => handleChange('linkedin', e.target.value || undefined)}
            placeholder="profile-id"
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </label>
      </div>

      <label className="block">
        <span className="text-sm font-medium text-gray-700">Website</span>
        <input
          type="url"
          value={personal.website ?? ''}
          onChange={(e) => handleChange('website', e.target.value || undefined)}
          className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        />
      </label>

      <label className="block">
        <span className="text-sm font-medium text-gray-700">Professional Summary</span>
        <textarea
          value={personal.summary ?? ''}
          onChange={(e) => handleChange('summary', e.target.value || undefined)}
          rows={4}
          className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        />
      </label>

      <div className="block">
        <span className="text-sm font-medium text-gray-700">Profile Picture</span>
        <div className="mt-2 flex items-center gap-4">
          {previewUrl && (
            <img
              src={previewUrl}
              alt="Profile preview"
              className="h-20 w-20 rounded-full object-cover"
            />
          )}
          <input
            type="file"
            accept="image/png,image/jpeg"
            onChange={handleFileChange}
            className="text-sm text-gray-600"
          />
        </div>
      </div>
    </div>
  )
}
