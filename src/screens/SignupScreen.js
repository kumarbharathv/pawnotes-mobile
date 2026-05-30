import { Alert, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { useState } from 'react'
import { Building2, Mail, PawPrint, User } from 'lucide-react-native'
import { Button, Card, Screen, TextField } from '../components/ui'
import { API_URL } from '../config'
import { useAppStore } from '../store/appStore'
import { useAuthStore } from '../store/authStore'
import { colors } from '../theme'

export default function SignupScreen({ onLogin }) {
  const [step, setStep] = useState(1)
  const [checking, setChecking] = useState(false)
  const [form, setForm] = useState({
    email: '',
    password: '',
    fullName: '',
    businessName: '',
  })
  const { signup, login, isLoading } = useAuthStore()

  function update(field, value) {
    setForm(prev => ({ ...prev, [field]: value }))
  }

  async function handleStep1() {
    if (!form.fullName.trim() || !form.email.trim() || form.password.length < 8) {
      Alert.alert('Check your details', 'Enter your name, email, and a password with at least 8 characters.')
      return
    }

    setChecking(true)
    try {
      const response = await fetch(`${API_URL}/api/auth/check-email?email=${encodeURIComponent(form.email.trim())}`)
      const data = await response.json().catch(() => ({}))
      if (data.exists) {
        Alert.alert('Account exists', 'An account with this email already exists. Please sign in.')
        return
      }
      setStep(2)
    } catch {
      setStep(2)
    } finally {
      setChecking(false)
    }
  }

  async function handleCreate() {
    if (!form.businessName.trim()) {
      Alert.alert('Business name required', 'This appears on reports you send to clients.')
      return
    }

    try {
      await signup(form.email.trim(), form.password, form.fullName.trim(), form.businessName.trim())
      try {
        useAppStore.getState().reset()
        const data = await login(form.email.trim(), form.password)
        useAppStore.getState().scopeToSitter(data.sitter?.id)
      } catch {
        Alert.alert('Check your email', 'We sent a verification link. After verifying, sign in to continue.')
        onLogin()
      }
    } catch (error) {
      Alert.alert('Signup failed', error.message || 'Please try again.')
    }
  }

  return (
    <KeyboardAvoidingView style={styles.authRoot} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen bottomInset={24}>
        <View style={styles.logoWrap}>
          <View style={styles.logoBox}>
            <PawPrint size={32} color={colors.white} strokeWidth={2.2} />
          </View>
          <Text style={styles.brand}>PawNotes</Text>
          <Text style={styles.tagline}>AI visit reports for pet sitters</Text>
        </View>

        <Card style={styles.authCard}>
          <View style={styles.dots}>
            {[1, 2].map(item => <View key={item} style={[styles.dot, step === item && styles.dotActive]} />)}
          </View>
          <Text style={styles.cardTitle}>{step === 1 ? 'Create your account' : 'Your business profile'}</Text>
          <Text style={styles.cardCopy}>
            {step === 1 ? 'Start sending polished visit reports from your phone.' : 'This appears on every report you send.'}
          </Text>

          {step === 1 ? (
            <View style={styles.stack}>
              <TextField label="Full Name" value={form.fullName} onChangeText={value => update('fullName', value)} placeholder="Sarah Johnson" />
              <TextField label="Email" value={form.email} onChangeText={value => update('email', value)} placeholder="sarah@happypaws.com" keyboardType="email-address" />
              <TextField label="Password" value={form.password} onChangeText={value => update('password', value)} placeholder="Minimum 8 characters" secureTextEntry />
              <Button variant="amber" disabled={checking || isLoading} icon={User} onPress={handleStep1}>
                {checking ? 'Checking...' : 'Continue'}
              </Button>
            </View>
          ) : (
            <View style={styles.stack}>
              <TextField label="Business Name" value={form.businessName} onChangeText={value => update('businessName', value)} placeholder="Happy Paws Pet Sitting" />
              <TextField label="Your Name" value={form.fullName} onChangeText={value => update('fullName', value)} placeholder="Sarah Johnson" />
              <Button variant="amber" disabled={isLoading} icon={Building2} onPress={handleCreate}>
                {isLoading ? 'Creating...' : 'Get Started'}
              </Button>
              <Button variant="ghost" onPress={() => setStep(1)}>Back</Button>
            </View>
          )}

          <Pressable onPress={onLogin} style={styles.footerLink}>
            <Mail size={14} color={colors.green} />
            <Text style={styles.footerLinkText}>Already have an account? Sign in</Text>
          </Pressable>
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
    marginTop: 28,
    marginBottom: 22,
  },
  logoBox: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  brand: {
    color: colors.white,
    fontSize: 32,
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
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 18,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 999,
    backgroundColor: colors.border,
  },
  dotActive: {
    width: 24,
    backgroundColor: colors.amber,
  },
  cardTitle: {
    color: colors.ink,
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 6,
  },
  cardCopy: {
    color: colors.ink60,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 18,
  },
  stack: {
    gap: 14,
  },
  footerLink: {
    marginTop: 18,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  footerLinkText: {
    color: colors.green,
    fontSize: 12,
    fontWeight: '800',
  },
})
