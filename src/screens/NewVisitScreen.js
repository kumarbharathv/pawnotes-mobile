import { Audio } from 'expo-av'
import * as ImagePicker from 'expo-image-picker'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native'
import { Camera, Loader2, Mic, Sparkles, Trash2, Users } from 'lucide-react-native'
import { apiRequest, uploadAudio, uploadPhoto } from '../api/client'
import { Button, Card, EmptyState, Pill, Screen, SectionLabel, TextField, Title } from '../components/ui'
import { useClients, useUsage } from '../hooks/useData'
import { useAppStore } from '../store/appStore'
import { useAuthStore } from '../store/authStore'
import { colors, spacing } from '../theme'
import { getLocalTimeZone, getTodayStr } from '../utils/dates'

const MOOD_TAGS = [
  'Happy',
  'Playful',
  'Sleepy',
  'Anxious',
  'Ate Well',
  'Ate Little',
  'Used Litter',
  'No Issues',
]

const GENERATING_MESSAGES = [
  'Analyzing your photos...',
  'Processing your notes...',
  'Writing the report...',
  'Reviewing for quality...',
]

function formatRecordingTime(seconds) {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

export default function NewVisitScreen({ navigation }) {
  const token = useAuthStore(state => state.token)
  const todayStr = getTodayStr()
  const { clients } = useClients()
  const { usage } = useUsage(todayStr)
  const [selectedClient, setSelectedClient] = useState('')
  const [photos, setPhotos] = useState([])
  const [transcript, setTranscript] = useState('')
  const [typedNote, setTypedNote] = useState('')
  const [additionalNotes, setAdditionalNotes] = useState('')
  const [moodTags, setMoodTags] = useState([])
  const [uploadingPhotos, setUploadingPhotos] = useState(false)
  const [recording, setRecording] = useState(null)
  const [recordingTime, setRecordingTime] = useState(0)
  const [transcribing, setTranscribing] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [generatingMessage, setGeneratingMessage] = useState(GENERATING_MESSAGES[0])
  const timerRef = useRef(null)

  const limitReached = !!usage && usage?.plan_tier === 'free' && usage?.visits_used_month >= 5
  const photoLimit = usage
    ? (usage?.plan_tier === 'free' ? 2 : usage?.plan_tier === 'basic' ? 5 : 10)
    : 5

  const stopRecording = useCallback(async () => {
    if (!recording) return
    clearInterval(timerRef.current)
    const current = recording
    setRecording(null)
    setTranscribing(true)
    try {
      await current.stopAndUnloadAsync()
      const uri = current.getURI()
      if (!uri) throw new Error('No recording found')
      const data = await uploadAudio(uri, token)
      setTranscript(data.transcript || '')
    } catch {
      Alert.alert('Transcription failed', 'You can type the note instead.')
    } finally {
      setTranscribing(false)
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false })
    }
  }, [recording, token])

  useEffect(() => {
    if (!recording) return
    timerRef.current = setInterval(() => {
      setRecordingTime(prev => {
        if (prev >= 60) {
          stopRecording()
          return prev
        }
        return prev + 1
      })
    }, 1000)

    return () => clearInterval(timerRef.current)
  }, [recording, stopRecording])

  useEffect(() => {
    if (!generating) return
    let i = 0
    const interval = setInterval(() => {
      i = (i + 1) % GENERATING_MESSAGES.length
      setGeneratingMessage(GENERATING_MESSAGES[i])
    }, 2500)
    return () => clearInterval(interval)
  }, [generating])

  async function pickPhotos() {
    const remaining = photoLimit - photos.length
    if (remaining <= 0) {
      Alert.alert('Photo limit reached', `You can upload a maximum of ${photoLimit} photos per visit.`)
      return
    }

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!permission.granted) {
      Alert.alert('Photos permission needed', 'Allow photo access to attach visit photos.')
      return
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.82,
      allowsMultipleSelection: true,
      selectionLimit: remaining,
    })

    if (result.canceled) return
    const assets = result.assets.slice(0, remaining)
    if (result.assets.length > remaining) {
      Alert.alert('Too many photos selected', `Only ${remaining} more ${remaining === 1 ? 'photo is' : 'photos are'} allowed.`)
    }

    setUploadingPhotos(true)
    try {
      for (const asset of assets) {
        const uploaded = await uploadPhoto(asset, token)
        setPhotos(prev => [...prev, { url: uploaded.url, s3_key: uploaded.s3_key, preview: asset.uri }])
      }
    } catch (error) {
      Alert.alert('Upload failed', error.message || 'Could not upload one of the photos.')
    } finally {
      setUploadingPhotos(false)
    }
  }

  function removePhoto(index) {
    setPhotos(prev => prev.filter((_, itemIndex) => itemIndex !== index))
  }

  async function startRecording() {
    try {
      const permission = await Audio.requestPermissionsAsync()
      if (!permission.granted) {
        Alert.alert('Microphone permission needed', 'Allow microphone access to record a voice note.')
        return
      }

      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true })
      const created = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY)
      setTranscript('')
      setTypedNote('')
      setRecordingTime(0)
      setRecording(created.recording)
    } catch {
      Alert.alert('Recording unavailable', 'Could not start recording on this device.')
    }
  }

  function toggleMoodTag(tag) {
    setMoodTags(prev => prev.includes(tag) ? prev.filter(item => item !== tag) : [...prev, tag])
  }

  async function handleGenerate() {
    if (!selectedClient) {
      Alert.alert('Select a client', 'Choose which pet this visit is for.')
      return
    }
    const note = transcript.trim() || typedNote.trim()
    if (!note && photos.length === 0) {
      Alert.alert('Add visit details', 'Add a voice note, typed note, or photos.')
      return
    }

    setGenerating(true)
    setGeneratingMessage(GENERATING_MESSAGES[0])
    useAppStore.getState().setIsGenerating(true)
    useAppStore.getState().setGeneratingVisitId(null)

    try {
      const data = await apiRequest('POST', '/api/visits/generate', {
        client_id: selectedClient,
        photo_urls: photos.map(photo => photo.url),
        transcript: note || null,
        additional_notes: additionalNotes || null,
        mood_tags: moodTags,
        visit_date: todayStr,
        timezone: getLocalTimeZone(),
      }, token)

      useAppStore.getState().setGeneratingVisitId(data.visit_id)
      useAppStore.getState().setIsGenerating(false)
      useAppStore.getState().invalidate(['dashboard', 'visits', 'usage'])
      navigation.navigate('ReportPreview', { visitId: data.visit_id, reportHtml: data.report_html })
    } catch (error) {
      if (error.message?.includes('Free tier limit')) {
        Alert.alert('Free tier limit reached', 'Upgrade in Settings to keep generating reports.')
      } else {
        Alert.alert('Could not generate report', error.message || 'Please try again.')
      }
      useAppStore.getState().setIsGenerating(false)
    } finally {
      setGenerating(false)
    }
  }

  const canGenerate = selectedClient && (transcript || typedNote || photos.length > 0) && !generating && !limitReached

  if (generating) {
    return (
      <Screen scroll={false}>
        <View style={styles.generating}>
          <View style={styles.sparkleWrap}>
            <Sparkles size={30} color={colors.white} />
          </View>
          <Text style={styles.generatingTitle}>Writing your report...</Text>
          <Text style={styles.generatingCopy}>This usually takes 10 to 15 seconds.</Text>
          <View style={styles.generatingLine}>
            <Loader2 size={15} color={colors.amber} />
            <Text style={styles.generatingStep}>{generatingMessage}</Text>
          </View>
        </View>
      </Screen>
    )
  }

  return (
    <Screen>
      <Title style={styles.title}>Log Visit</Title>

      {usage?.plan_tier === 'free' && usage?.visits_used_month >= 4 && (
        <Card style={[styles.limitCard, limitReached && styles.limitReached]}>
          <Text style={[styles.limitTitle, limitReached && styles.limitTitleReached]}>
            {limitReached ? 'Monthly limit reached' : `${5 - usage.visits_used_month} report${5 - usage.visits_used_month === 1 ? '' : 's'} remaining`}
          </Text>
          <Text style={styles.limitCopy}>Free plan includes 5 reports per month.</Text>
        </Card>
      )}

      <Card style={limitReached && styles.disabledCard}>
        <SectionLabel>Client</SectionLabel>
        {clients.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Add a client first"
            body="Clients are needed before logging a visit."
            action={<Button style={styles.emptyAction} onPress={() => navigation.navigate('Clients')}>Add Client</Button>}
          />
        ) : (
          <View style={styles.clientChoices}>
            {clients.map(client => (
              <Pressable
                key={client.id}
                onPress={() => setSelectedClient(client.id)}
                style={[styles.clientChoice, selectedClient === client.id && styles.clientChoiceSelected]}
              >
                <Text style={[styles.clientChoiceTitle, selectedClient === client.id && styles.selectedText]}>{client.pet_name}</Text>
                <Text style={[styles.clientChoiceSub, selectedClient === client.id && styles.selectedSub]}>{client.owner_name}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </Card>

      <Card style={[styles.sectionCard, limitReached && styles.disabledCard]}>
        <View style={styles.sectionHeader}>
          <SectionLabel>Photos ({photos.length}/{photoLimit})</SectionLabel>
          {usage?.plan_tier === 'free' && <Text style={styles.smallHint}>Free plan: 2 photos</Text>}
        </View>
        <View style={styles.photos}>
          {photos.map((photo, index) => (
            <View key={`${photo.url}-${index}`} style={styles.photoWrap}>
              <Image source={{ uri: photo.preview }} style={styles.photo} />
              <Pressable onPress={() => removePhoto(index)} style={styles.removePhoto}>
                <Trash2 size={15} color={colors.white} />
              </Pressable>
            </View>
          ))}
          {photos.length < photoLimit && (
            <Pressable onPress={pickPhotos} disabled={uploadingPhotos} style={styles.addPhoto}>
              {uploadingPhotos ? <Loader2 size={20} color={colors.ink30} /> : <Camera size={22} color={colors.ink30} />}
              <Text style={styles.addPhotoText}>{uploadingPhotos ? 'Uploading' : 'Add Photo'}</Text>
            </Pressable>
          )}
        </View>
      </Card>

      <Card style={[styles.sectionCard, limitReached && styles.disabledCard]}>
        <SectionLabel>Voice Note</SectionLabel>
        {!transcript && !typedNote && (
          <View style={styles.recordWrap}>
            <Pressable
              onPress={recording ? stopRecording : startRecording}
              style={[styles.recordButton, recording && styles.recordingButton]}
            >
              <Mic size={30} color={colors.white} strokeWidth={2.4} />
            </Pressable>
            <Text style={[styles.recordText, recording && styles.recordingText]}>
              {recording ? formatRecordingTime(recordingTime) : 'Tap to record'}
            </Text>
          </View>
        )}
        {transcribing && <Text style={styles.processing}>Transcribing...</Text>}
        {!!transcript && (
          <View style={styles.voiceResult}>
            <TextField value={transcript} onChangeText={setTranscript} multiline />
            <Button variant="ghost" onPress={() => { setTranscript(''); setRecordingTime(0) }}>Record Again</Button>
          </View>
        )}
        {!transcript && !recording && !transcribing && (
          <TextField
            style={styles.typedNote}
            value={typedNote}
            onChangeText={setTypedNote}
            placeholder="Or type your visit notes here..."
            multiline
          />
        )}
      </Card>

      <Card style={[styles.sectionCard, limitReached && styles.disabledCard]}>
        <TextField
          label="Additional Notes"
          value={additionalNotes}
          onChangeText={setAdditionalNotes}
          placeholder="Anything else the client should know..."
          multiline
        />
        <Text style={styles.count}>{additionalNotes.length}/500</Text>
      </Card>

      <Card style={[styles.sectionCard, limitReached && styles.disabledCard]}>
        <SectionLabel>Mood Today</SectionLabel>
        <View style={styles.moods}>
          {MOOD_TAGS.map(tag => (
            <Pill key={tag} selected={moodTags.includes(tag)} onPress={() => toggleMoodTag(tag)}>{tag}</Pill>
          ))}
        </View>
      </Card>

      <Button
        variant="amber"
        icon={Sparkles}
        disabled={!canGenerate}
        onPress={handleGenerate}
        style={styles.generate}
      >
        Generate Report
      </Button>
    </Screen>
  )
}

const styles = StyleSheet.create({
  title: {
    fontSize: 27,
    marginBottom: 18,
  },
  limitCard: {
    marginBottom: 14,
    backgroundColor: colors.amberLight,
    borderColor: 'rgba(224,123,57,0.26)',
    shadowOpacity: 0,
  },
  limitReached: {
    backgroundColor: colors.roseLight,
    borderColor: 'rgba(190,24,93,0.25)',
  },
  limitTitle: {
    color: colors.amber,
    fontWeight: '900',
    fontSize: 14,
  },
  limitTitleReached: {
    color: colors.rose,
  },
  limitCopy: {
    color: colors.ink60,
    fontSize: 12,
    marginTop: 3,
  },
  disabledCard: {
    opacity: 0.45,
  },
  sectionCard: {
    marginTop: 14,
    shadowOpacity: 0,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  smallHint: {
    color: colors.amber,
    fontSize: 11,
    fontWeight: '800',
  },
  clientChoices: {
    gap: 9,
    marginTop: 12,
  },
  clientChoice: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.warm,
    borderRadius: 12,
    padding: 12,
  },
  clientChoiceSelected: {
    backgroundColor: colors.green,
    borderColor: colors.green,
  },
  clientChoiceTitle: {
    color: colors.ink,
    fontWeight: '900',
    fontSize: 14,
  },
  clientChoiceSub: {
    color: colors.ink60,
    fontSize: 11,
    marginTop: 2,
  },
  selectedText: {
    color: colors.white,
  },
  selectedSub: {
    color: 'rgba(255,255,255,0.65)',
  },
  photos: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
    marginTop: 13,
  },
  photoWrap: {
    width: '30.6%',
    aspectRatio: 1,
    borderRadius: 13,
    overflow: 'hidden',
    backgroundColor: colors.warm,
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  removePhoto: {
    position: 'absolute',
    right: 6,
    top: 6,
    width: 28,
    height: 28,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPhoto: {
    width: '30.6%',
    aspectRatio: 1,
    borderRadius: 13,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.border,
    backgroundColor: colors.warm,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addPhotoText: {
    color: colors.ink30,
    fontSize: 10,
    fontWeight: '800',
  },
  recordWrap: {
    alignItems: 'center',
    paddingVertical: 18,
  },
  recordButton: {
    width: 82,
    height: 82,
    borderRadius: 999,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordingButton: {
    backgroundColor: colors.rose,
  },
  recordText: {
    color: colors.ink30,
    fontSize: 12,
    marginTop: 10,
    fontWeight: '700',
  },
  recordingText: {
    color: colors.rose,
    fontSize: 15,
    fontWeight: '900',
  },
  processing: {
    color: colors.ink60,
    textAlign: 'center',
    marginTop: 14,
  },
  voiceResult: {
    gap: 10,
    marginTop: 12,
  },
  typedNote: {
    marginTop: 12,
  },
  count: {
    color: colors.ink30,
    fontSize: 10,
    alignSelf: 'flex-end',
    marginTop: 5,
  },
  moods: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  generate: {
    marginTop: 18,
    marginBottom: spacing.tabHeight,
  },
  emptyAction: {
    marginTop: 12,
  },
  generating: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sparkleWrap: {
    width: 70,
    height: 70,
    borderRadius: 999,
    backgroundColor: colors.amber,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  generatingTitle: {
    color: colors.ink,
    fontSize: 22,
    fontWeight: '900',
  },
  generatingCopy: {
    color: colors.ink60,
    fontSize: 13,
    marginTop: 6,
  },
  generatingLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
  },
  generatingStep: {
    color: colors.ink60,
    fontSize: 13,
  },
})
