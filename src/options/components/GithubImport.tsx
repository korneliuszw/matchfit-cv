import { useState } from 'react'
import type { ProjectEntry } from '../../shared/types.ts'

interface GithubRepo {
  name: string
  description: string | null
  html_url: string
  stargazers_count: number
  language: string | null
}

interface GithubImportProps {
  onImport: (projects: readonly ProjectEntry[]) => void
}

export function GithubImport({ onImport }: GithubImportProps) {
  const [username, setUsername] = useState('')
  const [repos, setRepos] = useState<readonly GithubRepo[]>([])
  const [selectedRepos, setSelectedRepos] = useState<ReadonlySet<string>>(new Set())
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  async function fetchRepos(): Promise<void> {
    setError('')
    setRepos([])
    setSelectedRepos(new Set())

    if (!username.trim()) {
      setError('Please enter a GitHub username')
      return
    }

    setIsLoading(true)

    try {
      const response = await fetch(
        `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=30`,
      )

      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('User not found')
        }
        throw new Error(`GitHub API error: ${response.status}`)
      }

      const data = (await response.json()) as GithubRepo[]
      setRepos(data)
    } catch (err) {
      setError(String(err))
    } finally {
      setIsLoading(false)
    }
  }

  function toggleRepo(name: string): void {
    setSelectedRepos((prev) => {
      const next = new Set(prev)
      if (next.has(name)) {
        next.delete(name)
      } else {
        next.add(name)
      }
      return next
    })
  }

  function handleImport(): void {
    const projects: ProjectEntry[] = repos
      .filter((repo) => selectedRepos.has(repo.name))
      .map((repo) => ({
        id: crypto.randomUUID(),
        title: repo.name,
        description: repo.description ?? '',
        link: repo.html_url,
        bullets: [],
        techStack: repo.language ? [repo.language] : [],
        isPersonal: true,
      }))

    onImport(projects)
    setRepos([])
    setSelectedRepos(new Set())
    setUsername('')
  }

  return (
    <div className="space-y-4 rounded-lg border border-gray-200 bg-white p-4">
      <h3 className="font-medium text-gray-900">Import from GitHub</h3>

      <div className="flex gap-2">
        <input
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="GitHub username"
          className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          onKeyDown={(e) => {
            if (e.key === 'Enter') void fetchRepos()
          }}
        />
        <button
          type="button"
          onClick={() => void fetchRepos()}
          disabled={isLoading}
          className="rounded-md bg-gray-800 px-4 py-2 text-sm font-medium text-white hover:bg-gray-900 disabled:opacity-50"
        >
          {isLoading ? 'Loading...' : 'Fetch'}
        </button>
      </div>

      {error && (
        <div className="text-sm text-red-600">{error}</div>
      )}

      {repos.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs text-gray-500">
            Select repos to import as projects ({selectedRepos.size} selected)
          </p>

          <div className="max-h-64 overflow-y-auto space-y-2">
            {repos.map((repo) => (
              <label
                key={repo.name}
                className="flex items-start gap-3 rounded-md border border-gray-100 p-2 hover:bg-gray-50 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={selectedRepos.has(repo.name)}
                  onChange={() => toggleRepo(repo.name)}
                  className="mt-1 rounded border-gray-300"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm text-gray-900">{repo.name}</span>
                    {repo.language && (
                      <span className="text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">
                        {repo.language}
                      </span>
                    )}
                    <span className="text-xs text-gray-400">
                      {repo.stargazers_count}
                    </span>
                  </div>
                  {repo.description && (
                    <p className="text-xs text-gray-500 truncate">{repo.description}</p>
                  )}
                </div>
              </label>
            ))}
          </div>

          <button
            type="button"
            onClick={handleImport}
            disabled={selectedRepos.size === 0}
            className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            Import {selectedRepos.size} Project{selectedRepos.size !== 1 ? 's' : ''}
          </button>
        </div>
      )}
    </div>
  )
}
