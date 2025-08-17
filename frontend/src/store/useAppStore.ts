import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AnalysisResult, Repository } from '../types/analysis'

interface AppState {
  // Analysis state
  currentAnalysis: AnalysisResult | null
  analysisHistory: AnalysisResult[]
  isAnalyzing: boolean
  
  // Repository state
  repositories: Repository[]
  
  // UI state
  theme: 'light' | 'dark' | 'system'
  sidebarOpen: boolean
  
  // Actions
  setCurrentAnalysis: (analysis: AnalysisResult | null) => void
  addToHistory: (analysis: AnalysisResult) => void
  setIsAnalyzing: (isAnalyzing: boolean) => void
  setRepositories: (repositories: Repository[]) => void
  addRepository: (repository: Repository) => void
  setTheme: (theme: 'light' | 'dark' | 'system') => void
  setSidebarOpen: (open: boolean) => void
  clearAnalysisData: () => void
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      // Initial state
      currentAnalysis: null,
      analysisHistory: [],
      isAnalyzing: false,
      repositories: [],
      theme: 'system',
      sidebarOpen: true,
      
      // Actions
      setCurrentAnalysis: (analysis) => {
        set({ currentAnalysis: analysis })
        if (analysis) {
          get().addToHistory(analysis)
        }
      },
      
      addToHistory: (analysis) => {
        set((state) => {
          const existingIndex = state.analysisHistory.findIndex(
            (item) => item.id === analysis.id
          )
          
          if (existingIndex >= 0) {
            // Update existing analysis
            const newHistory = [...state.analysisHistory]
            newHistory[existingIndex] = analysis
            return { analysisHistory: newHistory }
          } else {
            // Add new analysis (keep only last 10)
            const newHistory = [analysis, ...state.analysisHistory].slice(0, 10)
            return { analysisHistory: newHistory }
          }
        })
      },
      
      setIsAnalyzing: (isAnalyzing) => set({ isAnalyzing }),
      
      setRepositories: (repositories) => set({ repositories }),
      
      addRepository: (repository) => {
        set((state) => {
          const exists = state.repositories.some((repo) => repo.id === repository.id)
          if (!exists) {
            return { repositories: [repository, ...state.repositories] }
          }
          return state
        })
      },
      
      setTheme: (theme) => set({ theme }),
      
      setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
      
      clearAnalysisData: () => set({
        currentAnalysis: null,
        analysisHistory: [],
        isAnalyzing: false,
      }),
    }),
    {
      name: 'app-store',
      partialize: (state) => ({
        analysisHistory: state.analysisHistory,
        repositories: state.repositories,
        theme: state.theme,
        sidebarOpen: state.sidebarOpen,
      }),
    }
  )
)