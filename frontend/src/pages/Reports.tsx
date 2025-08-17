import { useState, useEffect } from 'react'
import { useAppStore } from '../store/useAppStore'
import { repositoryApi } from '../utils/api'
import { AnalysisResult, SharedAnalysis } from '../types/analysis'
import { FileText, Download, Share2, Eye, Calendar, Users, GitBranch, Clock } from 'lucide-react'

export default function Reports() {
  const { analysisHistory } = useAppStore()
  const [sharedAnalyses, setSharedAnalyses] = useState<SharedAnalysis[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedAnalysis, setSelectedAnalysis] = useState<AnalysisResult | null>(null)
  const [shareLoading, setShareLoading] = useState<string | null>(null)

  useEffect(() => {
    loadSharedAnalyses()
  }, [])

  const loadSharedAnalyses = async () => {
    try {
      setLoading(true)
      const response = await repositoryApi.getSharedAnalysis('') as any
      if (response.success) {
        setSharedAnalyses(response.data || [])
      }
    } catch (error) {
      console.error('Failed to load shared analyses:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleShare = async (analysisId: string) => {
    try {
      setShareLoading(analysisId)
      const response = await repositoryApi.shareAnalysis(analysisId) as any
      if (response.success) {
        // Refresh shared analyses
        await loadSharedAnalyses()
      }
    } catch (error) {
      console.error('Failed to share analysis:', error)
    } finally {
      setShareLoading(null)
    }
  }

  const handleDownload = async (analysisId: string, format: 'pdf' | 'csv' | 'json') => {
    try {
      const response = await repositoryApi.downloadReport(analysisId, format) as any
      if (response.success) {
        // Create download link
        const url = window.URL.createObjectURL(new Blob([response.data]))
        const link = document.createElement('a')
        link.href = url
        link.download = `analysis-${analysisId}.${format}`
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        window.URL.revokeObjectURL(url)
      }
    } catch (error) {
      console.error('Failed to download report:', error)
    }
  }

  const formatDuration = (start: string, end: string) => {
    const startDate = new Date(start)
    const endDate = new Date(end)
    const diffTime = Math.abs(endDate.getTime() - startDate.getTime())
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
    
    if (diffDays < 30) {
      return `${diffDays} days`
    } else if (diffDays < 365) {
      return `${Math.round(diffDays / 30)} months`
    } else {
      return `${Math.round(diffDays / 365)} years`
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">
          Reports & Analytics
        </h1>
        <p className="text-lg text-gray-600 dark:text-gray-400">
          Generate, share, and download detailed reports from your repository analyses
        </p>
      </div>

      {/* My Reports */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <FileText className="w-5 h-5" />
            My Reports
          </h2>
        </div>

        {analysisHistory.length === 0 ? (
          <div className="p-12 text-center">
            <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
              No reports available
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              Analyze some repositories first to generate reports
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200 dark:divide-gray-700">
            {analysisHistory.map((analysis: any) => (
              <div key={analysis.id} className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                      {analysis.repository.name}
                    </h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                      {analysis.repository.url}
                    </p>
                    
                    {/* Stats */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                      <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                        <GitBranch className="w-4 h-4" />
                        <span>{analysis.totalCommits.toLocaleString()} commits</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                        <Users className="w-4 h-4" />
                        <span>{analysis.contributors.length} contributors</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                        <Calendar className="w-4 h-4" />
                        <span>
                          {analysis.dateRange.start && analysis.dateRange.end
                            ? formatDuration(analysis.dateRange.start, analysis.dateRange.end)
                            : 'N/A'
                          }
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                        <Clock className="w-4 h-4" />
                        <span>{new Date(analysis.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>
                  
                  {/* Actions */}
                  <div className="flex items-center gap-2 ml-4">
                    <button
                      onClick={() => setSelectedAnalysis(analysis)}
                      className="p-2 text-gray-600 hover:text-blue-600 dark:text-gray-400 dark:hover:text-blue-400 transition-colors"
                      title="View Details"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    
                    <button
                      onClick={() => handleShare(analysis.id)}
                      disabled={shareLoading === analysis.id}
                      className="p-2 text-gray-600 hover:text-green-600 dark:text-gray-400 dark:hover:text-green-400 transition-colors disabled:opacity-50"
                      title="Share Analysis"
                    >
                      {shareLoading === analysis.id ? (
                        <div className="w-4 h-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                      ) : (
                        <Share2 className="w-4 h-4" />
                      )}
                    </button>
                    
                    {/* Download dropdown */}
                    <div className="relative group">
                      <button className="p-2 text-gray-600 hover:text-purple-600 dark:text-gray-400 dark:hover:text-purple-400 transition-colors">
                        <Download className="w-4 h-4" />
                      </button>
                      <div className="absolute right-0 top-full mt-1 w-32 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-10">
                        <button
                          onClick={() => handleDownload(analysis.id, 'pdf')}
                          className="w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 first:rounded-t-lg"
                        >
                          PDF Report
                        </button>
                        <button
                          onClick={() => handleDownload(analysis.id, 'csv')}
                          className="w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                        >
                          CSV Data
                        </button>
                        <button
                          onClick={() => handleDownload(analysis.id, 'json')}
                          className="w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 last:rounded-b-lg"
                        >
                          JSON Data
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Shared Reports */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <Share2 className="w-5 h-5" />
            Shared Reports
          </h2>
        </div>

        {sharedAnalyses.length === 0 ? (
          <div className="p-12 text-center">
            <Share2 className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
              No shared reports
            </h3>
            <p className="text-gray-600 dark:text-gray-400">
              Share your analyses to make them visible here
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200 dark:divide-gray-700">
            {sharedAnalyses.map((shared) => (
              <div key={shared.id} className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                      {shared.title}
                    </h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                      {shared.description}
                    </p>
                    <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
                      <span>Shared: {new Date(shared.sharedAt).toLocaleDateString()}</span>
                      <span>Views: {shared.viewCount}</span>
                      <span className={`px-2 py-1 rounded-full ${
                        shared.isPublic 
                          ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                          : 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200'
                      }`}>
                        {shared.isPublic ? 'Public' : 'Private'}
                      </span>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2 ml-4">
                    <button className="px-3 py-1 text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 font-medium">
                      View Report
                    </button>
                    <button className="p-2 text-gray-600 hover:text-purple-600 dark:text-gray-400 dark:hover:text-purple-400 transition-colors">
                      <Download className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Analysis Detail Modal */}
      {selectedAnalysis && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white">
                {selectedAnalysis.repository.name} - Analysis Details
              </h3>
              <button
                onClick={() => setSelectedAnalysis(null)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                ✕
              </button>
            </div>
            
            <div className="p-6 space-y-6">
              {/* Repository Info */}
              <div>
                <h4 className="font-semibold text-gray-900 dark:text-white mb-3">Repository Information</h4>
                <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-600 dark:text-gray-400">URL:</span>
                    <span className="font-medium text-gray-900 dark:text-white">{selectedAnalysis.repository.url}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600 dark:text-gray-400">Type:</span>
                    <span className="font-medium text-gray-900 dark:text-white">{selectedAnalysis.repository.type}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600 dark:text-gray-400">Total Commits:</span>
                    <span className="font-medium text-gray-900 dark:text-white">{selectedAnalysis.totalCommits.toLocaleString()}</span>
                  </div>
                </div>
              </div>

              {/* Contributors */}
              <div>
                <h4 className="font-semibold text-gray-900 dark:text-white mb-3">Contributors</h4>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {selectedAnalysis.contributors.map((contributor, _) => (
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
                          {Math.round((contributor.commitCount / selectedAnalysis.totalCommits) * 100)}%
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}