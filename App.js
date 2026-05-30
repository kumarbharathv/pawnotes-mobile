import { useEffect, useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Clock, Home, PlusCircle, Settings, Users } from 'lucide-react-native'
import { colors, spacing } from './src/theme'
import { useAppStore } from './src/store/appStore'
import { useAuthStore } from './src/store/authStore'
import LoginScreen from './src/screens/LoginScreen'
import SignupScreen from './src/screens/SignupScreen'
import DashboardScreen from './src/screens/DashboardScreen'
import ClientsScreen from './src/screens/ClientsScreen'
import NewVisitScreen from './src/screens/NewVisitScreen'
import HistoryScreen from './src/screens/HistoryScreen'
import ReportPreviewScreen from './src/screens/ReportPreviewScreen'
import SettingsScreen from './src/screens/SettingsScreen'

const tabs = [
  { name: 'Dashboard', label: 'Home', icon: Home },
  { name: 'NewVisit', label: 'Visit', icon: PlusCircle },
  { name: 'Clients', label: 'Clients', icon: Users },
  { name: 'History', label: 'History', icon: Clock },
  { name: 'Settings', label: 'Settings', icon: Settings },
]

function useStackNavigation(initialRoute = 'Dashboard') {
  const [stack, setStack] = useState([{ name: initialRoute, params: {} }])
  const route = stack[stack.length - 1]

  const navigation = useMemo(() => ({
    route,
    navigate: (name, params = {}) => setStack(prev => [...prev, { name, params }]),
    replace: (name, params = {}) => setStack(prev => [...prev.slice(0, -1), { name, params }]),
    reset: (name = initialRoute, params = {}) => setStack([{ name, params }]),
    goBack: () => setStack(prev => prev.length > 1 ? prev.slice(0, -1) : [{ name: initialRoute, params: {} }]),
  }), [route, initialRoute])

  return navigation
}

function MainApp() {
  const navigation = useStackNavigation()
  const { route, navigate, reset } = navigation
  const showTabs = route.name !== 'ReportPreview'

  const screenProps = { navigation, route }
  const screens = {
    Dashboard: <DashboardScreen {...screenProps} />,
    Clients: <ClientsScreen {...screenProps} />,
    NewVisit: <NewVisitScreen {...screenProps} />,
    History: <HistoryScreen {...screenProps} />,
    ReportPreview: <ReportPreviewScreen {...screenProps} />,
    Settings: <SettingsScreen {...screenProps} />,
  }

  return (
    <View style={styles.app}>
      <View style={styles.content}>{screens[route.name] || screens.Dashboard}</View>
      {showTabs && (
        <View style={styles.tabBar}>
          {tabs.map(tab => {
            const active = route.name === tab.name
            const Icon = tab.icon
            return (
              <Pressable
                key={tab.name}
                onPress={() => active ? reset(tab.name) : navigate(tab.name)}
                style={styles.tab}
              >
                <Icon size={21} color={active ? colors.green : colors.ink30} strokeWidth={active ? 2.6 : 1.8} />
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{tab.label}</Text>
              </Pressable>
            )
          })}
        </View>
      )}
    </View>
  )
}

export default function App() {
  const token = useAuthStore(state => state.token)
  const sitter = useAuthStore(state => state.sitter)
  const scopeToSitter = useAppStore(state => state.scopeToSitter)
  const [authScreen, setAuthScreen] = useState('login')

  useEffect(() => {
    if (token && sitter?.id) scopeToSitter(sitter.id)
  }, [token, sitter?.id, scopeToSitter])

  if (!token) {
    return authScreen === 'signup'
      ? <SignupScreen onLogin={() => setAuthScreen('login')} />
      : <LoginScreen onSignup={() => setAuthScreen('signup')} />
  }

  return <MainApp />
}

const styles = StyleSheet.create({
  app: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  content: {
    flex: 1,
  },
  tabBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: spacing.tabHeight,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    flexDirection: 'row',
    paddingBottom: 8,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  tabLabel: {
    color: colors.ink30,
    fontSize: 10,
    fontWeight: '800',
  },
  tabLabelActive: {
    color: colors.green,
  },
})
