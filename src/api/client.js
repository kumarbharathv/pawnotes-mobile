import { API_URL } from '../config'
import { useAppStore } from '../store/appStore'
import { useAuthStore } from '../store/authStore'

function isFormData(body) {
  return typeof FormData !== 'undefined' && body instanceof FormData
}

export async function apiRequest(method, path, body = null, token = null) {
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body && !isFormData(body)) headers['Content-Type'] = 'application/json'

  const options = { method, headers }
  if (body) options.body = isFormData(body) ? body : JSON.stringify(body)

  const response = await fetch(`${API_URL}${path}`, options)

  if (response.status === 401) {
    useAppStore.getState().reset()
    useAuthStore.getState().logout()
    const error = new Error('Your session expired. Please sign in again.')
    error.status = 401
    throw error
  }

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}))
    throw new Error(errorBody.detail || `Request failed: ${response.status}`)
  }

  if (response.status === 204) return null
  return response.json()
}

export async function uploadPhoto(asset, token) {
  const formData = new FormData()
  formData.append('photo', {
    uri: asset.uri,
    name: asset.fileName || `visit-photo-${Date.now()}.jpg`,
    type: asset.mimeType || 'image/jpeg',
  })

  return apiRequest('POST', '/api/upload/photo', formData, token)
}

export async function uploadAudio(uri, token) {
  const formData = new FormData()
  formData.append('audio', {
    uri,
    name: `recording-${Date.now()}.m4a`,
    type: 'audio/m4a',
  })

  return apiRequest('POST', '/api/transcribe', formData, token)
}
