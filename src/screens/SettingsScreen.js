import * as ImagePicker from 'expo-image-picker'
import { Alert, Image, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useEffect, useState } from 'react'
import { Building2, Camera, Check, Edit3, LogOut, Palette, PawPrint, Trash2, User } from 'lucide-react-native'
import { apiRequest } from '../api/client'
import { Button, Card, ConfirmModal, Screen, SectionLabel, TextField, Title } from '../components/ui'
import { useUsage } from '../hooks/useData'
import { useAppStore } from '../store/appStore'
import { useAuthStore } from '../store/authStore'
import { colors, spacing } from '../theme'
import { getTodayStr } from '../utils/dates'

const ACCENT_COLORS = [
  { name: 'Forest Green', value: '#2D6A4F' },
  { name: 'Warm Amber', value: '#E07B39' },
  { name: 'Ocean Teal', value: '#1B7A8C' },
  { name: 'Purple', value: '#7C3AED' },
  { name: 'Rose', value: '#BE185D' },
  { name: 'Navy', value: '#1E3A5F' },
]

function getPlanLimit(tier) {
  if (tier === 'pro') return 150
  if (tier === 'basic') return 75
  return 5
}

function usagePercent(usage) {
  const total = usage?.visit_limit_month || 5
  const used = usage?.visits_used_month || 0
  return Math.min((used / total) * 100, 100)
}

export default function SettingsScreen() {
  const { token, sitter, logout } = useAuthStore()
  const setSitter = useAuthStore(state => state.setSitter)
  const todayStr = getTodayStr()
  const { usage, refreshing, refresh } = useUsage(todayStr)
  const usageData = usage || {
    visits_used_month: 0,
    visit_limit_month: getPlanLimit(sitter?.subscription_tier),
    plan_tier: sitter?.subscription_tier || 'free',
    current_period_end: null,
    cancel_at_period_end: false,
    pending_plan_tier: null,
    next_charge_amount: null,
  }

  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [deleteDialog, setDeleteDialog] = useState(false)
  const [logoutDialog, setLogoutDialog] = useState(false)
  const [upgrading, setUpgrading] = useState(null)
  const [form, setForm] = useState({
    full_name: '',
    business_name: '',
    accent_color: '#2D6A4F',
  })
  const [original, setOriginal] = useState(form)

  useEffect(() => {
    if (!sitter) return
    const next = {
      full_name: sitter.full_name || '',
      business_name: sitter.business_name || '',
      accent_color: sitter.accent_color || '#2D6A4F',
    }
    const timer = setTimeout(() => {
      setForm(next)
      setOriginal(next)
    }, 0)
    return () => clearTimeout(timer)
  }, [sitter])

  function update(field, value) {
    setForm(prev => ({ ...prev, [field]: value }))
  }

  function handleCancel() {
    setForm(original)
    setEditing(false)
  }

  async function handleSave() {
    setSaving(true)
    try {
      const updated = await apiRequest('PUT', '/api/settings/profile', form, token)
      setSitter(updated)
      setOriginal(form)
      setEditing(false)
      Alert.alert('Settings saved', 'Your profile was updated.')
    } catch (error) {
      Alert.alert('Save failed', error.message || 'Please try again.')
    } finally {
      setSaving(false)
    }
  }

  async function handleLogoUpload() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!permission.granted) {
      Alert.alert('Photos permission needed', 'Allow photo access to upload a business logo.')
      return
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.85,
      allowsEditing: true,
      aspect: [1, 1],
    })
    if (result.canceled) return
    const asset = result.assets[0]

    setUploadingLogo(true)
    try {
      const formData = new FormData()
      formData.append('logo', {
        uri: asset.uri,
        name: asset.fileName || `logo-${Date.now()}.jpg`,
        type: asset.mimeType || 'image/jpeg',
      })
      const data = await apiRequest('POST', '/api/settings/logo', formData, token)
      setSitter({ ...sitter, logo_url: data.logo_url })
      Alert.alert('Logo uploaded', 'Your report branding was updated.')
    } catch {
      Alert.alert('Upload failed', 'Could not upload the logo.')
    } finally {
      setUploadingLogo(false)
    }
  }

  async function handleUpgrade(plan) {
    setUpgrading(plan)
    try {
      const data = await apiRequest('POST', `/api/stripe/create-checkout?plan=${plan}`, null, token)
      await Linking.openURL(data.checkout_url)
    } catch {
      Alert.alert('Checkout failed', 'Could not start checkout.')
      setUpgrading(null)
    }
  }

  async function handleManageSubscription() {
    setUpgrading('portal')
    try {
      const data = await apiRequest('POST', '/api/stripe/portal', null, token)
      await Linking.openURL(data.portal_url)
    } catch {
      Alert.alert('Portal failed', 'Could not open subscription management.')
      setUpgrading(null)
    }
  }

  async function handleDeleteAccount() {
    try {
      await apiRequest('DELETE', '/api/auth/account', null, token)
    } catch {
      // The account may already be deleted server-side.
    } finally {
      useAppStore.getState().reset()
      logout()
    }
  }

  function handleLogout() {
    useAppStore.getState().reset()
    logout()
  }

  const used = usageData?.visits_used_month || 0
  const limit = usageData?.visit_limit_month || 5
  const plan = usageData?.plan_tier || sitter?.subscription_tier || 'free'

  return (
    <Screen scroll={false} padded={false}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.green} />}
      >
        <View style={styles.header}>
          <Title>Settings</Title>
          {editing ? (
            <View style={styles.editActions}>
              <Button variant="ghost" style={styles.smallButton} onPress={handleCancel}>Cancel</Button>
              <Button style={styles.smallButton} disabled={saving} onPress={handleSave}>{saving ? 'Saving' : 'Save'}</Button>
            </View>
          ) : (
            <Button variant="ghost" icon={Edit3} style={styles.smallButton} onPress={() => setEditing(true)}>Edit</Button>
          )}
        </View>

        <Card style={styles.card}>
          <View style={styles.cardHead}>
            <User size={17} color={colors.ink60} />
            <SectionLabel>Profile</SectionLabel>
          </View>
          {editing ? (
            <View style={styles.stack}>
              <TextField label="Your Name" value={form.full_name} onChangeText={value => update('full_name', value)} placeholder="Sarah Johnson" />
              <TextField label="Business Name" value={form.business_name} onChangeText={value => update('business_name', value)} placeholder="Happy Paws Pet Sitting" />
            </View>
          ) : (
            <View style={styles.profileRows}>
              <View><Text style={styles.label}>Your Name</Text><Text style={styles.value}>{form.full_name || 'Not set'}</Text></View>
              <View><Text style={styles.label}>Business Name</Text><Text style={styles.value}>{form.business_name || 'Not set'}</Text></View>
            </View>
          )}

          <View style={styles.logoRow}>
            <View style={styles.logoBox}>
              {sitter?.logo_url ? (
                <Image source={{ uri: sitter.logo_url }} style={styles.logoImage} />
              ) : (
                <View style={styles.logoFallback}><PawPrint size={18} color={colors.white} /></View>
              )}
            </View>
            {editing && (
              <Button variant="ghost" icon={Camera} disabled={uploadingLogo} onPress={handleLogoUpload}>
                {uploadingLogo ? 'Uploading...' : 'Upload Logo'}
              </Button>
            )}
          </View>
        </Card>

        <Card style={styles.card}>
          <View style={styles.cardHead}>
            <Palette size={17} color={colors.ink60} />
            <SectionLabel>Report Branding</SectionLabel>
          </View>
          <Text style={styles.label}>Accent Color</Text>
          <View style={styles.swatches}>
            {ACCENT_COLORS.map(color => (
              <Pressable
                key={color.value}
                disabled={!editing}
                accessibilityLabel={color.name}
                onPress={() => update('accent_color', color.value)}
                style={[styles.swatch, { backgroundColor: color.value }, form.accent_color === color.value && styles.swatchActive]}
              >
                {form.accent_color === color.value && <Check size={20} color={colors.white} strokeWidth={3} />}
              </Pressable>
            ))}
          </View>
          <View style={styles.reportPreview}>
            <View style={[styles.reportPreviewHeader, { backgroundColor: form.accent_color }]}>
              <Text style={styles.reportPreviewTitle}>Buddy's Visit Report</Text>
            </View>
            <View style={styles.reportPreviewBody}>
              <Text style={[styles.reportPreviewLabel, { color: form.accent_color }]}>VISIT SUMMARY</Text>
              <Text style={styles.reportPreviewCopy}>Buddy was wonderful today and enjoyed a long walk.</Text>
            </View>
          </View>
        </Card>

        <Card style={styles.card}>
          <View style={styles.cardHead}>
            <Building2 size={17} color={colors.ink60} />
            <SectionLabel>Account</SectionLabel>
          </View>
          <View style={styles.accountRows}>
            <View style={styles.accountRow}><Text style={styles.label}>Email</Text><Text style={styles.accountValue}>{sitter?.email}</Text></View>
            <View style={styles.accountRow}>
              <Text style={styles.label}>Plan</Text>
              <View style={[styles.planBadge, plan === 'free' ? styles.freeBadge : plan === 'basic' ? styles.basicBadge : styles.proBadge]}>
                <Text style={[styles.planText, plan === 'free' ? styles.freeText : plan === 'basic' ? styles.basicText : styles.proText]}>{plan}</Text>
              </View>
            </View>
            <View style={styles.usageBlock}>
              <View style={styles.accountRow}>
                <Text style={styles.label}>Reports this month</Text>
                <Text style={styles.accountValue}>{used} / {limit}</Text>
              </View>
              <View style={styles.meter}>
                <View
                  style={[
                    styles.meterFill,
                    used >= limit ? styles.meterRose : used >= limit * 0.8 ? styles.meterAmber : styles.meterGreen,
                    { width: `${usagePercent(usageData)}%` },
                  ]}
                />
              </View>
            </View>
          </View>

          {plan === 'free' && (
            <View style={styles.upgradeBox}>
              <Text style={styles.upgradeTitle}>Upgrade your plan</Text>
              <Text style={styles.upgradeCopy}>More reports, more photos, and priority support.</Text>
              <View style={styles.stack}>
                <Button variant="amber" disabled={!!upgrading} onPress={() => handleUpgrade('basic')}>
                  {upgrading === 'basic' ? 'Opening...' : 'Basic - $19/month'}
                </Button>
                <Button disabled={!!upgrading} onPress={() => handleUpgrade('pro')}>
                  {upgrading === 'pro' ? 'Opening...' : 'Pro - $29/month'}
                </Button>
              </View>
            </View>
          )}

          {plan === 'basic' && (
            <View style={styles.upgradeBoxGreen}>
              <Text style={styles.upgradeTitleGreen}>Upgrade to Pro</Text>
              <Text style={styles.upgradeCopy}>150 reports/month and 10 photos per visit.</Text>
              <Button disabled={!!upgrading} onPress={() => handleUpgrade('pro')}>
                {upgrading === 'pro' ? 'Opening...' : 'Upgrade to Pro'}
              </Button>
            </View>
          )}

          {plan !== 'free' && (
            <Button variant="ghost" disabled={!!upgrading} onPress={handleManageSubscription}>
              {upgrading === 'portal' ? 'Opening...' : 'Manage Subscription'}
            </Button>
          )}

          <View style={styles.accountActions}>
            <Button variant="ghost" icon={LogOut} onPress={() => setLogoutDialog(true)}>Sign Out</Button>
            <Button variant="ghost" icon={Trash2} textStyle={styles.deleteText} onPress={() => setDeleteDialog(true)}>Delete Account</Button>
          </View>
        </Card>
      </ScrollView>

      <ConfirmModal
        visible={logoutDialog}
        title="Sign out?"
        body="You will need to sign in again to access your account."
        confirmLabel="Sign out"
        cancelLabel="Stay"
        danger
        onCancel={() => setLogoutDialog(false)}
        onConfirm={handleLogout}
      />
      <ConfirmModal
        visible={deleteDialog}
        title="Delete your account?"
        body="This permanently deletes clients, visits, reports, and account data."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        danger
        onCancel={() => setDeleteDialog(false)}
        onConfirm={handleDeleteAccount}
      />
    </Screen>
  )
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.page,
    paddingBottom: spacing.tabHeight + 26,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  editActions: {
    flexDirection: 'row',
    gap: 8,
  },
  smallButton: {
    minHeight: 40,
    paddingHorizontal: 12,
  },
  card: {
    shadowOpacity: 0,
    marginBottom: 14,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  stack: {
    gap: 12,
  },
  profileRows: {
    gap: 14,
  },
  label: {
    color: colors.ink60,
    fontSize: 12,
    fontWeight: '700',
  },
  value: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '800',
    marginTop: 6,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 16,
  },
  logoBox: {
    width: 58,
    height: 58,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.warm,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  logoFallback: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatches: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 12,
  },
  swatch: {
    width: 42,
    height: 42,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchActive: {
    borderWidth: 3,
    borderColor: colors.ink,
  },
  reportPreview: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    overflow: 'hidden',
    marginTop: 16,
  },
  reportPreviewHeader: {
    padding: 12,
  },
  reportPreviewTitle: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '900',
  },
  reportPreviewBody: {
    backgroundColor: colors.white,
    padding: 12,
  },
  reportPreviewLabel: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  reportPreviewCopy: {
    color: colors.ink60,
    fontSize: 12,
    marginTop: 5,
  },
  accountRows: {
    gap: 13,
    marginBottom: 14,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
  },
  accountValue: {
    color: colors.ink,
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'right',
    flexShrink: 1,
  },
  planBadge: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  freeBadge: {
    backgroundColor: colors.warm,
  },
  basicBadge: {
    backgroundColor: colors.tealLight,
  },
  proBadge: {
    backgroundColor: colors.greenLight,
  },
  planText: {
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  freeText: {
    color: colors.ink60,
  },
  basicText: {
    color: colors.teal,
  },
  proText: {
    color: colors.green,
  },
  usageBlock: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 13,
  },
  meter: {
    height: 8,
    borderRadius: 999,
    backgroundColor: colors.warm,
    overflow: 'hidden',
    marginTop: 10,
  },
  meterFill: {
    height: '100%',
    borderRadius: 999,
  },
  meterGreen: {
    backgroundColor: colors.green,
  },
  meterAmber: {
    backgroundColor: colors.amber,
  },
  meterRose: {
    backgroundColor: colors.rose,
  },
  upgradeBox: {
    backgroundColor: colors.amberLight,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(224,123,57,0.25)',
    padding: 14,
    gap: 12,
    marginBottom: 13,
  },
  upgradeBoxGreen: {
    backgroundColor: colors.greenLight,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(45,106,79,0.22)',
    padding: 14,
    gap: 12,
    marginBottom: 13,
  },
  upgradeTitle: {
    color: colors.amber,
    fontSize: 14,
    fontWeight: '900',
  },
  upgradeTitleGreen: {
    color: colors.green,
    fontSize: 14,
    fontWeight: '900',
  },
  upgradeCopy: {
    color: colors.ink60,
    fontSize: 12,
  },
  accountActions: {
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 14,
    marginTop: 14,
  },
  deleteText: {
    color: colors.rose,
  },
})
