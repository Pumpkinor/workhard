export interface Repository {
  id: string
  name: string
  url: string
  description?: string
  language?: string
  type?: string
  stars?: number
  forks?: number
  created_at: string
  updated_at: string
}

export interface Commit {
  hash: string
  message: string
  author: string
  email: string
  date: string
  files_changed: number
  insertions: number
  deletions: number
}

export interface Contributor {
  name: string
  email: string
  commits: number
  commitCount: number
  insertions: number
  deletions: number
  first_commit: string
  last_commit: string
}

export interface WorkPattern {
  hour: number
  commits: number
  day_of_week: number
}

export interface AnalysisResult {
  id: string
  repository: Repository
  commits: Commit[]
  contributors: Contributor[]
  work_patterns: WorkPattern[]
  totalCommits: number
  summary: {
    total_commits: number
    total_contributors: number
    date_range: {
      start: string
      end: string
    }
    languages: Record<string, number>
    activity_score: number
  }
  created_at: string
  updated_at: string
}

export interface SharedAnalysis {
  id: string
  share_id: string
  analysis: AnalysisResult
  created_at: string
  expires_at?: string
  sharedAt: string
  viewCount: number
  isPublic: boolean
  title: string
  description: string
}

export interface AnalysisRequest {
  repoUrl: string
  accessToken?: string
}

export interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: string
  message?: string
}