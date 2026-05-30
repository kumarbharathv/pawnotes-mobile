import { Alert, KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native'
import { useState } from 'react'
import { Lock, LogIn, Mail, PawPrint } from 'lucide-react-native'
import { Button, Card, Screen, TextField } from '../components/ui'
import { useAppStore } from '../store/appStore'
import { useAuthStore } from '../store/authStore'
import { colors } from '../theme'

export default function LoginScreen({ onSignup }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const { login, isLoading } = useAuthStore()

  async function handleSubmit() {
    try {
      useAppStore.getState().reset()
      const data = await login(email.trim(), password)
      useAppStore.getState().scopeToSitter(data.sitter?.id)
    } catch (error) {
      Alert.alert('Sign in failed', error.message || 'Please check your email and password.')
    }
  }

  return (
    <KeyboardAvoidingView style={styles.authRoot} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen bottomInset={24}>
        <View style={styles.logoWrap}>
          <View style={styles.logoBox}>
            <PawPrint size={34} color={colors.white} strokeWidth={2.2} />
          </View>
          <Text style={styles.brand}>PawNotes</Text>
          <Text style={styles.tagline}>AI visit reports for pet sitters</Text>
        </View>

        <Card style={styles.authCard}>
          <Text style={styles.cardTitle}>Welcome back</Text>
          <View style={styles.stack}>
            <TextField
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="sarah@happypaws.com"
              keyboardType="email-address"
            />
            <TextField
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="Password"
              secureTextEntry
            />
            <Button
              variant="amber"
              icon={LogIn}
              disabled={isLoading || !email || !password}
              onPress={handleSubmit}
            >
              {isLoading ? 'Signing in...' : 'Sign In'}
            </Button>
          </View>

          <Button variant="ghost" style={styles.switchButton} onPress={onSignup} icon={Mail}>
            Create free account
          </Button>
        </Card>
      </Screen>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  authRoot: {
    flex: 1,
    backgroundColor: colors.green,
  },
  logoWrap: {
    alignItems: 'center',
    marginTop: 36,
    marginBottom: 28,
  },
  logoBox: {
    width: 70,
    height: 70,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  brand: {
    color: colors.white,
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: 0,
  },
  tagline: {
    color: 'rgba(255,255,255,0.68)',
    fontSize: 14,
    marginTop: 6,
  },
  authCard: {
    borderRadius: 24,
    padding: 22,
  },
  cardTitle: {
    color: colors.ink,
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 18,
  },
  stack: {
    gap: 14,
  },
  switchButton: {
    marginTop: 16,
  },
})
