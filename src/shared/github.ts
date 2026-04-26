export const GITHUB_RATE_LIMIT_CODE = 'RATE_LIMITED'

export class GithubRateLimitError extends Error {
  constructor() {
    super('GitHub API rate limit exceeded')
    this.name = 'GithubRateLimitError'
  }
}

function authHeader(token?: string): Record<string, string> {
  if (!token) return {}
  return { Authorization: `Bearer ${token}` }
}

async function githubFetch(url: string, token?: string): Promise<Response> {
  const headers = authHeader(token)
  const response = await fetch(url, headers ? { headers } : undefined)

  if (response.status === 403) {
    const remaining = response.headers.get('X-RateLimit-Remaining')
    if (remaining === '0') {
      throw new GithubRateLimitError()
    }
  }

  return response
}

export async function fetchRepoReadme(owner: string, repo: string, token?: string): Promise<string | null> {
  const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/readme`
  const response = await githubFetch(url, token)
  if (!response.ok) return null
  const data = (await response.json()) as { content: string; encoding: string }
  if (data.encoding !== 'base64' || !data.content) return null
  return atob(data.content.replace(/\n/g, ''))
}

export async function fetchRepoAgentsMd(owner: string, repo: string, token?: string): Promise<string | null> {
  const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/AGENTS.md`
  const response = await githubFetch(url, token)
  if (!response.ok) return null
  const data = (await response.json()) as { content: string; encoding: string }
  if (data.encoding !== 'base64' || !data.content) return null
  return atob(data.content.replace(/\n/g, ''))
}

export async function fetchRepoLanguages(
  owner: string,
  repo: string,
  token?: string,
): Promise<Record<string, number>> {
  const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/languages`
  const response = await githubFetch(url, token)
  if (!response.ok) return {}
  return (await response.json()) as Record<string, number>
}
