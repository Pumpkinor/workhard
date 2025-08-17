import { useState } from 'react'
import { repositoryApi } from '../utils/api'
import { AnalysisRequest, AnalysisResult } from '../types/analysis'
import { useAppStore } from '../store/useAppStore'
import { GitBranch, Upload, Link as LinkIcon, Loader, CheckCircle, AlertCircle } from 'lucide-react'

export default function Analysis() {
  const [analysisType, setAnalysisType] = useState<'url' | 'upload'>('url')
  const [repoUrl, setRepoUrl] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<AnalysisResult | null>(null)
  const [error, setError] = useState('')
  const { addAnalysisResult } = useAppStore()

  const handleUrlAnalysis = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!repoUrl.trim()) return

    setLoading(true)
    setError('')
    setResult(null)

    try {
      const request: AnalysisRequest = {
        type: 'url',
        url: repoUrl.trim()
      }
      
      const response = await repositoryApi.analyzeRepository(request)
      
      if (response.success && response.data) {
        setResult(response.data)
        addAnalysisResult(response.data)
      } else {
        setError(response.message || 'Analysis failed')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to analyze repository')
    } finally {
      setLoading(false)
    }
  }

  const handleFileAnalysis = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedFile) return

    setLoading(true)
    setError('')
    setResult(null)

    try {
      const response = await repositoryApi.uploadRepository(selectedFile)
      
      if (response.success && response.data) {
        setResult(response.data)
        addAnalysisResult(response.data)
      } else {
        setError(response.message || 'Analysis failed')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to analyze repository')
    } finally {
      setLoading(false)
    }
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      if (file.size > 100 * 1024 * 1024) { // 100MB limit
        setError('File size must be less than 100MB')
        return
      }
      setSelectedFile(file)
      setError('')
    }
  }

  const resetForm = () => {
    setRepoUrl('')
    setSelectedFile(null)
    setResult(null)
    setError('')
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div className="text-center">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">
          Repository Analysis
        </h1>
        <p className="text-lg text-gray-600 dark:text-gray-400">
          Analyze Git repositories to get insights into development patterns and team productivity
        </p>
      </div>

      {/* Analysis Type Selector */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <div className="flex space-x-4 mb-6">
          <button
            onClick={() => setAnalysisType('url')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
              analysisType === 'url'
                ? 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-200'
                : 'text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700'
            }`}
          >
            <LinkIcon size={20} />
            Repository URL
          </button>
          <button
            onClick={() => setAnalysisType('upload')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
              analysisType === 'upload'
                ? 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-200'
                : 'text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700'
            }`}
          >
            <Upload size={20} />
            Upload Archive
          </button>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
            <span className="text-red-700 dark:text-red-400">{error}</span>
          </div>
        )}

        {/* URL Analysis Form */}
        {analysisType === 'url' && (
          <form onSubmit={handleUrlAnalysis} className="space-y-4">
            <div>
              <label htmlFor="repoUrl" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Repository URL
              </label>
              <input
                type="url"
                id="repoUrl"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                placeholder="https://github.com/username/repository"
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
                disabled={loading}
              />
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Enter a public Git repository URL (GitHub, GitLab, Bitbucket, etc.)
              </p>
            </div>
            <div className="flex gap-3">
              <button
                type="submit"
                disabled={loading || !repoUrl.trim()}
                className="flex items-center gap-2 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? (
                  <>
                    <Loader className="w-4 h-4 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <GitBranch className="w-4 h-4" />
                    Analyze Repository
                  </>
                )}
              </button>
              {(repoUrl || result) && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2 text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
                >
                  Reset
                </button>
              )}
            </div>
          </form>
        )}

        {/* File Upload Form */}
        {analysisType === 'upload' && (
          <form onSubmit={handleFileAnalysis} className="space-y-4">
            <div>
              <label htmlFor="fileUpload" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Repository Archive
              </label>
              <div className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-6 text-center">
                <input
                  type="file"
                  id="fileUpload"
                  accept=".zip,.tar,.tar.gz,.tgz"
                  onChange={handleFileSelect}
                  className="hidden"
                  disabled={loading}
                />
                <label
                  htmlFor="fileUpload"
                  className="cursor-pointer flex flex-col items-center gap-2"
                >
                  <Upload className="w-8 h-8 text-gray-400" />
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    {selectedFile ? selectedFile.name : 'Choose a file or drag it here'}
                  </span>
                  <span className="text-xs text-gray-500 dark:text-gray-400">
                    Supported formats: ZIP, TAR, TAR.GZ (max 100MB)
                  </span>
                </label>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                type="submit"
                disabled={loading || !selectedFile}
                className="flex items-center gap-2 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? (
                  <>
                    <Loader className="w-4 h-4 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" />
                    Analyze Archive
                  </>
                )}
              </button>
              {(selectedFile || result) && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2 text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
                >
                  Reset
                </button>
              )}
            </div>
          </form>
        )}
      </div>

      {/* Analysis Result */}
      {result && (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
          <div className="flex items-center gap-2 mb-6">
            <CheckCircle className="w-6 h-6 text-green-600 dark:text-green-400" />
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
              Analysis Complete
            </h2>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <div className="text-center p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
              <div className="text-2xl font-bold text-gray-900 dark:text-white">
                {result.totalCommits.toLocaleString()}
              </div>
              <div className="text-sm text-gray-600 dark:text-gray-400">Total Commits</div>
            </div>
            <div className="text-center p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
              <div className="text-2xl font-bold text-gray-900 dark:text-white">
                {result.contributors.length}
              </div>
              <div className="text-sm text-gray-600 dark:text-gray-400">Contributors</div>
            </div>
            <div className="text-center p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
              <div className="text-2xl font-bold text-gray-900 dark:text-white">
                {result.dateRange.start ? new Date(result.dateRange.start).toLocaleDateString() : 'N/A'}
              </div>
              <div className="text-sm text-gray-600 dark:text-gray-400">First Commit</div>
            </div>
            <div className="text-center p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
              <div className="text-2xl font-bold text-gray-900 dark:text-white">
                {result.dateRange.end ? new Date(result.dateRange.end).toLocaleDateString() : 'N/A'}
              </div>
              <div className="text-sm text-gray-600 dark:text-gray-400">Last Commit</div>
            </div>
          </div>

          <div className="space-y-6">
            {/* Top Contributors */}
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                Top Contributors
              </h3>
              <div className="space-y-2">
                {result.contributors.slice(0, 5).map((contributor, index) => (
                  <div key={contributor.email} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-white text-sm font-medium">
                        {contributor.name[0]?.toUpperCase() || contributor.email[0]?.toUpperCase()}
                      </div>
                      <div>
                        <div className="font-medium text-gray-900 dark:text-white">
                          {contributor.name || contributor.email}
                        </div>
                        <div className="text-sm text-gray-600 dark:text-gray-400">
                          {contributor.email}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-medium text-gray-900 dark:text-white">
                        {contributor.commitCount} commits
                      </div>
                      <div className="text-sm text-gray-600 dark:text-gray-400">
                        {Math.round((contributor.commitCount / result.totalCommits) * 100)}%
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Repository Info */}
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                Repository Information
              </h3>
              <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 space-y-2">
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Name:</span>
                  <span className="font-medium text-gray-900 dark:text-white">{result.repository.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">URL:</span>
                  <span className="font-medium text-gray-900 dark:text-white truncate ml-4">{result.repository.url}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Type:</span>
                  <span className={`px-2 py-1 text-xs rounded-full ${
                    result.repository.type === 'public' 
                      ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                      : 'bg-gray-100 text-gray-800 dark:bg-gray-600 dark:text-gray-200'
                  }`}>
                    {result.repository.type}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Analyzed:</span>
                  <span className="font-medium text-gray-900 dark:text-white">
                    {new Date(result.createdAt).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}