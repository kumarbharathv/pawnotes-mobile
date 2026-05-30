import AsyncStorage from '@react-native-async-storage/async-storage'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

export const DEFAULT_STATS = { today: 0, this_week: 0, total_clients: 0, discarded_today: 0 }

const scopedDefaults = (sitterId = null) => ({
  sitterId,
  clients: [],
  visits: [],
  stats: DEFAULT_STATS,
  drafts: [],
  dashboardTodayVisits: [],
  dashboardRecentVisits: [],
  dashboardDate: null,
  usage: null,
  clientsLastFetch: null,
  visitsLastFetch: null,
  dashboardLastFetch: null,
  statsLastFetch: null,
  usageLastFetch: null,
  generatingVisitId: null,
  isGenerating: false,
})

export const useAppStore = create(
  persist(
    (set, get) => ({
      ...scopedDefaults(),

      scopeToSitter: (sitterId) => {
        if (!sitterId) return
        if (get().sitterId !== sitterId) set(scopedDefaults(sitterId))
      },

      setIsGenerating: (isGenerating) => set({ isGenerating }),
      setGeneratingVisitId: (generatingVisitId) => set({ generatingVisitId }),
      setClients: (clients) => set({ clients, clientsLastFetch: Date.now() }),
      setVisits: (visits) => set({ visits, visitsLastFetch: Date.now() }),
      setStats: (stats) => set({ stats, statsLastFetch: Date.now() }),
      setDrafts: (drafts) => set({ drafts }),
      setUsage: (usage) => set({ usage, usageLastFetch: Date.now() }),
      setDashboard: (data) => set({
        stats: data?.stats || DEFAULT_STATS,
        drafts: data?.drafts || [],
        dashboardTodayVisits: data?.today_visits || [],
        dashboardRecentVisits: data?.recent_visits || [],
        dashboardDate: data?.date || null,
        dashboardLastFetch: Date.now(),
        statsLastFetch: Date.now(),
      }),

      invalidate: (keys) => {
        const updates = {}
        if (keys.includes('stats')) updates.statsLastFetch = null
        if (keys.includes('dashboard')) updates.dashboardLastFetch = null
        if (keys.includes('clients')) updates.clientsLastFetch = null
        if (keys.includes('visits')) updates.visitsLastFetch = null
        if (keys.includes('usage')) updates.usageLastFetch = null
        set(updates)
      },

      reset: () => set(scopedDefaults()),

      isStale: (key) => {
        const ts = get()[`${key}LastFetch`]
        if (!ts) return true
        return Date.now() - ts > 60_000
      },
    }),
    {
      name: 'pawnotes-app',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        sitterId: state.sitterId,
        clients: state.clients,
        visits: state.visits,
        stats: state.stats,
        drafts: state.drafts,
        dashboardTodayVisits: state.dashboardTodayVisits,
        dashboardRecentVisits: state.dashboardRecentVisits,
        dashboardDate: state.dashboardDate,
        usage: state.usage,
        clientsLastFetch: state.clientsLastFetch,
        visitsLastFetch: state.visitsLastFetch,
        dashboardLastFetch: state.dashboardLastFetch,
        statsLastFetch: state.statsLastFetch,
        usageLastFetch: state.usageLastFetch,
      }),
    }
  )
)
