import { useCallback, useEffect } from 'react'
import { apiRequest } from '../api/client'
import { DEFAULT_STATS, useAppStore } from '../store/appStore'
import { useAuthStore } from '../store/authStore'
import { getTodayStr, localDateQuery } from '../utils/dates'

function shouldFetch(isStale, key, dateChanged = false) {
  return dateChanged || isStale(key)
}

export function useClients() {
  const { token } = useAuthStore()
  const { clients, clientsLastFetch, setClients, isStale } = useAppStore()
  const loading = clients.length === 0 && isStale('clients')
  const refreshing = clients.length > 0 && isStale('clients')

  const refresh = useCallback(async () => {
    if (!token) return
    const data = await apiRequest('GET', '/api/clients', null, token)
    setClients(data?.clients || [])
  }, [token, setClients])

  useEffect(() => {
    if (!token || !shouldFetch(isStale, 'clients')) return
    let active = true
    apiRequest('GET', '/api/clients', null, token)
      .then(data => active && data && setClients(data.clients || []))
      .catch(console.error)
    return () => { active = false }
  }, [token, clientsLastFetch, isStale, setClients])

  return { clients, loading, refreshing, refresh }
}

export function useVisits() {
  const { token } = useAuthStore()
  const { visits, visitsLastFetch, setVisits, isStale } = useAppStore()
  const loading = visits.length === 0 && isStale('visits')
  const refreshing = visits.length > 0 && isStale('visits')

  const refresh = useCallback(async () => {
    if (!token) return
    const data = await apiRequest('GET', '/api/visits', null, token)
    setVisits(data?.visits || [])
  }, [token, setVisits])

  useEffect(() => {
    if (!token || !shouldFetch(isStale, 'visits')) return
    let active = true
    apiRequest('GET', '/api/visits', null, token)
      .then(data => active && data && setVisits(data.visits || []))
      .catch(console.error)
    return () => { active = false }
  }, [token, visitsLastFetch, isStale, setVisits])

  return { visits, loading, refreshing, refresh }
}

export function useDashboard(currentDate) {
  const { token } = useAuthStore()
  const {
    stats,
    drafts,
    dashboardTodayVisits,
    dashboardRecentVisits,
    dashboardDate,
    dashboardLastFetch,
    setDashboard,
    isStale,
  } = useAppStore()

  const dashboardQuery = localDateQuery(currentDate)
  const hasDashboardData = !!dashboardLastFetch && dashboardDate === currentDate
  const dashboardStale = isStale('dashboard') || dashboardDate !== currentDate
  const loading = !hasDashboardData && dashboardStale
  const refreshing = hasDashboardData && dashboardStale

  const refresh = useCallback(async () => {
    if (!token) return
    const data = await apiRequest('GET', `/api/dashboard/summary?${dashboardQuery}`, null, token)
    if (data) setDashboard(data)
  }, [token, dashboardQuery, setDashboard])

  useEffect(() => {
    if (!token) return
    const dateChanged = dashboardDate !== currentDate
    if (!shouldFetch(isStale, 'dashboard', dateChanged)) return
    let active = true
    apiRequest('GET', `/api/dashboard/summary?${dashboardQuery}`, null, token)
      .then(data => active && data && setDashboard(data))
      .catch(console.error)
    return () => { active = false }
  }, [token, currentDate, dashboardDate, dashboardLastFetch, dashboardQuery, isStale, setDashboard])

  return {
    stats: stats || DEFAULT_STATS,
    drafts,
    todayVisits: dashboardDate === currentDate ? dashboardTodayVisits : [],
    recentVisits: dashboardDate === currentDate ? dashboardRecentVisits : [],
    loading,
    refreshing,
    refresh,
  }
}

export function useUsage(currentDate = getTodayStr()) {
  const { token } = useAuthStore()
  const { usage, usageLastFetch, setUsage, isStale } = useAppStore()
  const loading = !usage && isStale('usage')
  const refreshing = !!usage && isStale('usage')

  const refresh = useCallback(async () => {
    if (!token) return
    const suffix = currentDate ? `?${localDateQuery(currentDate)}` : ''
    const data = await apiRequest('GET', `/api/settings/usage${suffix}`, null, token)
    if (data) setUsage(data)
  }, [token, currentDate, setUsage])

  useEffect(() => {
    if (!token || !shouldFetch(isStale, 'usage')) return
    let active = true
    const suffix = currentDate ? `?${localDateQuery(currentDate)}` : ''
    apiRequest('GET', `/api/settings/usage${suffix}`, null, token)
      .then(data => active && data && setUsage(data))
      .catch(console.error)
    return () => { active = false }
  }, [token, currentDate, usageLastFetch, isStale, setUsage])

  return { usage, loading, refreshing, refresh }
}
