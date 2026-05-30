import * as Print from 'expo-print'
import * as Sharing from 'expo-sharing'
import { useEffect, useState } from 'react'
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native'
import { CheckCircle, ChevronLeft, Edit3, FileText, Send, Share2, Sparkles, Trash2 } from 'lucide-react-native'
import { apiRequest } from '../api/client'
import { Button, Card, ConfirmModal, Screen, SectionLabel, TextField, Title } from '../components/ui'
import { useAppStore } from '../store/appStore'
import { useAuthStore } from '../store/authStore'
import { colors } from '../theme'
import { buildReportHtml, parseSections, reportFileName, reportSections, reportTitle } from '../utils/report'

const GENERATING_MESSAGES = [
  'Analyzing your photos...',
  'Processing your notes...',
  'Writing the report...',
  'Reviewing for quality...',
]

function LoadingReport({ navigation, title = 'Report Preview', generating = false }) {
  const [messageIndex, setMessageIndex] = useState(0)

  useEffect(() => {
    if (!generating) return
    const interval = setInterval(() => {
      setMessageIndex(index => (index + 1) % GENERATING_MESSAGES.length)
    }, 2500)
    return () => clearInterval(interval)
  }, [generating])

  return (
    <Screen>
      <View style={styles.header}>
        <Pressable onPress={navigation.goBack} style={styles.backButton}>
          <ChevronLeft size={20} color={colors.ink60} />
        </Pressable>
        <Title style={styles.headerTitle}>{title}</Title>
      </View>
      <Card style={styles.loadingCard}>
        <View style={styles.loadingIcon}>
          {generating ? <Sparkles size={24} color={colors.white} /> : <FileText size={24} color={colors.white} />}
        </View>
        <Text style={styles.loadingTitle}>{generating ? 'Writing your report...' : 'Opening report...'}</Text>
        <Text style={styles.loadingCopy}>
          {generating ? GENERATING_MESSAGES[messageIndex] : 'Pulling the latest saved version.'}
        </Text>
      </Card>
    </Screen>
  )
}

export default function ReportPreviewScreen({ navigation, route }) {
  const visitId = route.params?.visitId
  const initialReportHtml = route.params?.reportHtml
  const token = useAuthStore(state => state.token)
  const sitter = useAuthStore(state => state.sitter)
  const [visit, setVisit] = useState(null)
  const [loading, setLoading] = useState(true)
  const [polling, setPolling] = useState(false)
  const [editMode, setEditMode] = useState(false)
  const [sections, setSections] = useState(initialReportHtml ? parseSections(initialReportHtml) : parseSections(''))
  const [sending, setSending] = useState(false)
  const [preparingShare, setPreparingShare] = useState(false)
  const [discardDialog, setDiscardDialog] = useState(false)
  const [sendDialog, setSendDialog] = useState(false)
  const [editingEmail, setEditingEmail] = useState(false)
  const [newEmail, setNewEmail] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const data = await apiRequest('GET', `/api/visits/${visitId}`, null, token)
        if (!active) return
        const withInitialHtml = initialReportHtml && !data.report_html
          ? { ...data, report_html: initialReportHtml }
          : data
        setVisit(withInitialHtml)
        if (withInitialHtml.report_html) {
          setSections(parseSections(withInitialHtml.report_html))
          setPolling(false)
        } else if (withInitialHtml.delivery_status !== 'failed') {
          setPolling(true)
        }
      } catch (error) {
        Alert.alert('Could not load report', error.message || 'Please try again.')
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [visitId, token, initialReportHtml])

  useEffect(() => {
    if (!polling) return
    const interval = setInterval(async () => {
      try {
        const data = await apiRequest('GET', `/api/visits/${visitId}`, null, token)
        if (data.report_html) {
          setVisit(data)
          setSections(parseSections(data.report_html))
          setPolling(false)
        } else if (data.delivery_status === 'failed') {
          setVisit(data)
          setPolling(false)
        }
      } catch {
        setPolling(false)
      }
    }, 2200)

    return () => clearInterval(interval)
  }, [polling, visitId, token])

  async function saveEditedReport() {
    const html = buildReportHtml(sections, visit, sitter)
    await apiRequest('PUT', `/api/visits/${visitId}/report`, { report_html: html }, token)
    setVisit(current => ({ ...current, report_html: html }))
  }

  async function toggleEdit() {
    if (editMode) {
      try {
        await saveEditedReport()
        Alert.alert('Saved', 'Report changes were saved.')
      } catch {
        Alert.alert('Save failed', 'Could not save report changes.')
        return
      }
    }
    setEditMode(prev => !prev)
  }

  async function handleSend() {
    setSending(true)
    try {
      await apiRequest('POST', `/api/visits/${visitId}/send`, null, token)
      const updated = await apiRequest('GET', `/api/visits/${visitId}`, null, token)
      setVisit(updated)
      useAppStore.getState().invalidate(['dashboard', 'visits'])
      if (['sent', 'queued'].includes(updated.delivery_status)) {
        Alert.alert('Report sent', `Sent to ${updated.clients?.owner_email || 'the client'}.`)
      } else if (updated.delivery_status === 'failed') {
        Alert.alert('Delivery failed', updated.delivery_error || 'Check the owner email and try again.')
      }
    } catch (error) {
      Alert.alert('Could not send report', error.message || 'Please try again.')
    } finally {
      setSending(false)
    }
  }

  async function handleDiscard() {
    try {
      await apiRequest('DELETE', `/api/visits/${visitId}`, null, token)
      useAppStore.getState().invalidate(['dashboard', 'visits'])
      setDiscardDialog(false)
      navigation.reset('Dashboard')
    } catch {
      Alert.alert('Discard failed', 'Could not discard this draft.')
    }
  }

  async function handleShare() {
    const html = visit.report_html || buildReportHtml(sections, visit, sitter)
    setPreparingShare(true)
    try {
      const { uri } = await Print.printToFileAsync({ html, base64: false })
      const available = await Sharing.isAvailableAsync()
      if (!available) {
        Alert.alert('Sharing unavailable', 'This device cannot open the native share sheet.')
        return
      }
      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        UTI: 'com.adobe.pdf',
        dialogTitle: reportFileName(visit),
      })
    } catch {
      Alert.alert('Share failed', 'Could not prepare the PDF.')
    } finally {
      setPreparingShare(false)
    }
  }

  async function handleSaveEmail() {
    if (!newEmail.trim()) return
    try {
      await apiRequest('PUT', `/api/clients/${visit.client_id}`, { owner_email: newEmail.trim() }, token)
      setVisit(current => ({ ...current, clients: { ...current.clients, owner_email: newEmail.trim() } }))
      useAppStore.getState().invalidate(['clients'])
      setEditingEmail(false)
      Alert.alert('Email updated', 'Try sending the report again.')
    } catch {
      Alert.alert('Update failed', 'Could not update the owner email.')
    }
  }

  if (loading || !visit) return <LoadingReport navigation={navigation} />
  if (polling) return <LoadingReport navigation={navigation} title="Generating Report" generating />

  const sent = ['sent', 'queued'].includes(visit.delivery_status)
  const failed = visit.delivery_status === 'failed'
  const accent = visit.sitters?.accent_color || sitter?.accent_color || colors.green

  return (
    <Screen bottomInset={28}>
      <View style={styles.header}>
        <Pressable onPress={navigation.goBack} style={styles.backButton}>
          <ChevronLeft size={20} color={colors.ink60} />
        </Pressable>
        <Title style={styles.headerTitle}>Report Preview</Title>
        {!sent && !!visit.report_html && (
          <Button variant={editMode ? 'primary' : 'ghost'} icon={Edit3} style={styles.editButton} onPress={toggleEdit}>
            {editMode ? 'Done' : 'Edit'}
          </Button>
        )}
      </View>

      {sent && (
        <Card style={styles.sentCard}>
          <View style={styles.sentIcon}><CheckCircle size={18} color={colors.green} /></View>
          <View style={styles.rowText}>
            <Text style={styles.sentTitle}>Report sent to {visit.clients?.owner_name || 'client'}</Text>
            <Text style={styles.sentSub}>{visit.clients?.owner_email}</Text>
          </View>
        </Card>
      )}

      {failed && !visit.report_html ? (
        <Card style={styles.failedCard}>
          <Text style={styles.failedTitle}>Generation failed</Text>
          <Text style={styles.failedCopy}>This report could not be generated.</Text>
          <Button style={styles.tryAgain} onPress={() => navigation.navigate('NewVisit')}>Try Again</Button>
        </Card>
      ) : (
        <Card style={styles.reportCard}>
          <View style={[styles.reportHeader, { backgroundColor: accent }]}>
            <Text style={styles.reportTitle}>{reportTitle(visit)}</Text>
            <Text style={styles.reportDate}>{visit.visit_date}</Text>
            <Text style={styles.reportBusiness}>{visit.sitters?.business_name || sitter?.business_name || 'PawNotes'}</Text>
          </View>

          {editMode ? (
            <View style={styles.editSections}>
              {reportSections.map(section => (
                <View key={section.key}>
                  <SectionLabel style={{ color: accent }}>{section.label}</SectionLabel>
                  <TextField
                    value={sections[section.key] || ''}
                    onChangeText={value => setSections(prev => ({ ...prev, [section.key]: value }))}
                    multiline
                    style={styles.editField}
                  />
                </View>
              ))}
            </View>
          ) : (
            <View>
              {reportSections.map(section => (
                <View key={section.key} style={styles.reportSection}>
                  <SectionLabel style={{ color: accent }}>{section.label}</SectionLabel>
                  <Text style={styles.reportBody}>{sections[section.key] || 'No details added.'}</Text>
                </View>
              ))}
            </View>
          )}
        </Card>
      )}

      <Card style={styles.detailsCard}>
        <SectionLabel>Visit Details</SectionLabel>
        <View style={styles.detailRows}>
          <View style={styles.detailRow}><Text style={styles.detailLabel}>Pet</Text><Text style={styles.detailValue}>{visit.clients?.pet_name || 'Pet'}</Text></View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Owner email</Text>
            {editingEmail ? (
              <View style={styles.emailEdit}>
                <TextField value={newEmail} onChangeText={setNewEmail} placeholder="owner@email.com" />
                <Button onPress={handleSaveEmail}>Save</Button>
              </View>
            ) : (
              <Pressable
                onPress={() => {
                  if (!failed) return
                  setNewEmail(visit.clients?.owner_email || '')
                  setEditingEmail(true)
                }}
              >
                <Text style={[styles.detailValue, failed && styles.emailFailed]}>{visit.clients?.owner_email}</Text>
              </Pressable>
            )}
          </View>
          {failed && !!visit.report_html && (
            <View style={styles.deliveryError}>
              <Text style={styles.deliveryErrorText}>{visit.delivery_error || 'Delivery failed. Tap the email above to edit it.'}</Text>
            </View>
          )}
          <View style={styles.detailRow}><Text style={styles.detailLabel}>Date</Text><Text style={styles.detailValue}>{visit.visit_date}</Text></View>
          <View style={styles.detailRow}><Text style={styles.detailLabel}>Status</Text><Text style={[styles.detailValue, sent ? styles.statusSent : failed ? styles.statusFailed : styles.statusDraft]}>{sent ? 'Sent' : failed ? 'Failed' : 'Draft'}</Text></View>
        </View>
      </Card>

      <View style={styles.actions}>
        {sent ? (
          <>
            <Button variant="ghost" icon={Share2} disabled={preparingShare} style={styles.flex} onPress={handleShare}>
              {preparingShare ? 'Preparing...' : 'Share'}
            </Button>
            <Button variant="ghost" style={styles.flex} onPress={() => navigation.navigate('NewVisit')}>Log Another</Button>
            <Button style={styles.flex} onPress={() => navigation.reset('Dashboard')}>Dashboard</Button>
          </>
        ) : (
          <>
            <Button variant="danger" icon={Trash2} onPress={() => setDiscardDialog(true)}>Discard</Button>
            <Button variant="ghost" icon={Share2} disabled={!visit.report_html || preparingShare} onPress={handleShare}>
              {preparingShare ? '...' : 'Share'}
            </Button>
            <Button icon={Send} disabled={sending || !visit.report_html} style={styles.flex} onPress={() => setSendDialog(true)}>
              {sending ? 'Sending...' : 'Send'}
            </Button>
          </>
        )}
      </View>

      <ConfirmModal
        visible={discardDialog}
        title="Discard this draft?"
        body="The generated report will be permanently deleted."
        confirmLabel="Discard"
        cancelLabel="Keep draft"
        danger
        onCancel={() => setDiscardDialog(false)}
        onConfirm={handleDiscard}
      />

      <ConfirmModal
        visible={sendDialog}
        title="Send report?"
        confirmLabel={sending ? 'Sending...' : 'Send Now'}
        cancelLabel="Cancel"
        onCancel={() => setSendDialog(false)}
        onConfirm={() => {
          setSendDialog(false)
          handleSend()
        }}
      >
        <View style={styles.sendSummary}>
          <Text style={styles.sendSummaryText}>To: {visit.clients?.owner_email}</Text>
          <Text style={styles.sendSummaryText}>From: {sitter?.business_name || sitter?.full_name || 'PawNotes'}</Text>
          <Text style={styles.sendSummaryText}>Subject: {reportTitle(visit)}</Text>
        </View>
      </ConfirmModal>
    </Screen>
  )
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 18,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.warm,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    fontSize: 24,
  },
  editButton: {
    minHeight: 40,
    paddingHorizontal: 12,
  },
  loadingCard: {
    alignItems: 'center',
    paddingVertical: 36,
    shadowOpacity: 0,
  },
  loadingIcon: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: colors.amber,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  loadingTitle: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: '900',
  },
  loadingCopy: {
    color: colors.ink60,
    fontSize: 13,
    marginTop: 6,
  },
  sentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
    backgroundColor: colors.greenLight,
    borderColor: 'rgba(45,106,79,0.22)',
    shadowOpacity: 0,
  },
  sentIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
  },
  sentTitle: {
    color: colors.green,
    fontSize: 14,
    fontWeight: '900',
  },
  sentSub: {
    color: colors.ink60,
    fontSize: 12,
    marginTop: 2,
  },
  failedCard: {
    alignItems: 'center',
    backgroundColor: colors.roseLight,
    borderColor: 'rgba(190,24,93,0.25)',
    shadowOpacity: 0,
  },
  failedTitle: {
    color: colors.rose,
    fontSize: 16,
    fontWeight: '900',
  },
  failedCopy: {
    color: colors.ink60,
    fontSize: 13,
    marginTop: 6,
  },
  tryAgain: {
    marginTop: 14,
  },
  reportCard: {
    padding: 0,
    overflow: 'hidden',
    marginBottom: 14,
  },
  reportHeader: {
    padding: 20,
  },
  reportTitle: {
    color: colors.white,
    fontSize: 22,
    fontWeight: '900',
  },
  reportDate: {
    color: 'rgba(255,255,255,0.68)',
    fontSize: 12,
    marginTop: 5,
  },
  reportBusiness: {
    color: 'rgba(255,255,255,0.48)',
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
    marginTop: 7,
  },
  reportSection: {
    padding: 18,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  reportBody: {
    color: colors.ink,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
  },
  editSections: {
    padding: 16,
    gap: 16,
  },
  editField: {
    marginTop: 8,
  },
  detailsCard: {
    shadowOpacity: 0,
    marginBottom: 14,
  },
  detailRows: {
    marginTop: 12,
    gap: 12,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 14,
  },
  detailLabel: {
    color: colors.ink60,
    fontSize: 12,
  },
  detailValue: {
    color: colors.ink,
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'right',
    flexShrink: 1,
  },
  emailEdit: {
    flex: 1,
    gap: 8,
  },
  emailFailed: {
    color: colors.amber,
    textDecorationLine: 'underline',
  },
  deliveryError: {
    backgroundColor: colors.roseLight,
    borderRadius: 12,
    padding: 10,
  },
  deliveryErrorText: {
    color: colors.rose,
    fontSize: 12,
    lineHeight: 17,
  },
  statusSent: {
    color: colors.green,
  },
  statusFailed: {
    color: colors.rose,
  },
  statusDraft: {
    color: colors.amber,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  flex: {
    flex: 1,
  },
  sendSummary: {
    backgroundColor: colors.warm,
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  sendSummaryText: {
    color: colors.ink60,
    fontSize: 12,
  },
})
