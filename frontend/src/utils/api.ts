import { getApiUrl } from '../config/environment';

const API_BASE_URL = getApiUrl();

class ApiClient {
  private baseURL: string

  constructor(baseURL: string) {
    this.baseURL = baseURL
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseURL}${endpoint}`
    
    const config: RequestInit = {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    }

    // Add auth token if available
    const token = localStorage.getItem('auth-token')
    if (token) {
      config.headers = {
        ...config.headers,
        Authorization: `Bearer ${token}`,
      }
    }

    const response = await fetch(url, config)
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }
    
    return response.json()
  }

  async get<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'GET' })
  }

  async post<T>(endpoint: string, data?: any): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    })
  }

  async put<T>(endpoint: string, data?: any): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    })
  }

  async delete<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'DELETE' })
  }

  async uploadFile<T>(endpoint: string, file: File): Promise<T> {
    const formData = new FormData()
    formData.append('file', file)

    return this.request<T>(endpoint, {
      method: 'POST',
      body: formData,
      headers: {}, // Let browser set Content-Type for FormData
    })
  }
}

export const api = new ApiClient(API_BASE_URL)

// Repository API methods
export const repositoryApi = {
  analyze: (data: { repoUrl: string; accessToken?: string }) =>
    api.post('/api/repos/analyze', data),
  
  getAnalysis: (id: string) =>
    api.get(`/api/repos/analysis/${id}`),
  
  getUserRepositories: () =>
    api.get('/api/repos/user'),
  
  shareAnalysis: (analysisId: string) =>
    api.post(`/api/repos/share/${analysisId}`),
  
  getSharedAnalysis: (shareId: string) =>
    api.get(`/api/repos/shared/${shareId}`),
  
  downloadReport: (analysisId: string, format: string) =>
    api.get(`/api/repos/download/${analysisId}?format=${format}`),
}

// Auth API methods
export const authApi = {
  login: (email: string, password: string) =>
    api.post('/api/auth/login', { email, password }),
  
  register: (email: string, password: string) =>
    api.post('/api/auth/register', { email, password }),
  
  logout: () =>
    api.post('/api/auth/logout'),
  
  getProfile: () =>
    api.get('/api/auth/profile'),
  
  updateProfile: (data: any) =>
    api.put('/api/auth/profile', data),
  
  changePassword: (data: any) =>
    api.put('/api/auth/password', data),
  
  updatePreferences: (preferences: any) =>
    api.put('/api/auth/preferences', preferences),
}