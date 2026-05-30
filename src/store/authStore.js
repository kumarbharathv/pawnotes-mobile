import AsyncStorage from '@react-native-async-storage/async-storage'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { API_URL } from '../config'

export const useAuthStore = create(
  persist(
    (set, get) => ({
      token: null,
      sitter: null,
      isLoading: false,

      login: async (email, password) => {
        set({ isLoading: true })
        try {
          const response = await fetch(
            `${API_URL}/api/auth/login?email=${encodeURIComponent(email)}&password=${encodeURIComponent(password)}`,
            { method: 'POST' }
          )
          if (!response.ok) throw new Error('Invalid email or password')
          const data = await response.json()
          set({ token: data.access_token, sitter: data.sitter, isLoading: false })
          return data
        } catch (error) {
          set({ isLoading: false })
          throw error
        }
      },

      signup: async (email, password, fullName, businessName) => {
        set({ isLoading: true })
        try {
          const response = await fetch(
            `${API_URL}/api/auth/signup?email=${encodeURIComponent(email)}&password=${encodeURIComponent(password)}&full_name=${encodeURIComponent(fullName)}&business_name=${encodeURIComponent(businessName)}`,
            { method: 'POST' }
          )
          const data = await response.json().catch(() => ({}))
          if (!response.ok) throw new Error(data.detail || 'Signup failed')
          set({ isLoading: false })
          return data
        } catch (error) {
          set({ isLoading: false })
          throw error
        }
      },

      logout: () => set({ token: null, sitter: null }),
      getToken: () => get().token,
      getSitter: () => get().sitter,
      setSitter: (sitter) => set({ sitter }),
      setAuth: (token, sitter) => set({ token, sitter }),
    }),
    {
      name: 'pawnotes-auth',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ token: state.token, sitter: state.sitter }),
    }
  )
)
