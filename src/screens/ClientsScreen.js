import { Alert, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useMemo, useState } from 'react'
import { ChevronDown, ChevronUp, Mail, PawPrint, Phone, Plus, Search, Trash2, Users } from 'lucide-react-native'
import { apiRequest } from '../api/client'
import { Button, Card, ConfirmModal, EmptyState, Pill, Screen, TextField, Title } from '../components/ui'
import { useClients } from '../hooks/useData'
import { useAppStore } from '../store/appStore'
import { useAuthStore } from '../store/authStore'
import { colors, spacing } from '../theme'

const PET_TYPES = ['dog', 'cat', 'bird', 'other']
const emptyForm = {
  owner_name: '',
  owner_email: '',
  owner_phone: '',
  pet_name: '',
  pet_type: 'dog',
  pet_breed: '',
  pet_age: '',
  pet_notes: '',
}

export default function ClientsScreen() {
  const token = useAuthStore(state => state.token)
  const { clients, refreshing, refresh } = useClients()
  const [search, setSearch] = useState('')
  const [expanded, setExpanded] = useState(null)
  const [showModal, setShowModal] = useState(false)
  const [deleteDialog, setDeleteDialog] = useState(null)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState(emptyForm)

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase()
    if (!needle) return clients
    return clients.filter(client =>
      client.pet_name?.toLowerCase().includes(needle) ||
      client.owner_name?.toLowerCase().includes(needle)
    )
  }, [clients, search])

  function update(field, value) {
    setForm(prev => ({ ...prev, [field]: value }))
  }

  async function handleCreate() {
    if (!form.pet_name.trim() || !form.owner_name.trim() || !form.owner_email.trim()) {
      Alert.alert('Missing details', 'Pet name, owner name, and owner email are required.')
      return
    }

    setSaving(true)
    try {
      const payload = { ...form, pet_age: form.pet_age ? parseInt(form.pet_age, 10) : null }
      await apiRequest('POST', '/api/clients', payload, token)
      useAppStore.getState().invalidate(['clients', 'dashboard'])
      setForm(emptyForm)
      setShowModal(false)
      await refresh()
    } catch (error) {
      Alert.alert('Could not save client', error.message || 'Please try again.')
    } finally {
      setSaving(false)
    }
  }

  async function confirmDelete() {
    if (!deleteDialog) return
    try {
      await apiRequest('DELETE', `/api/clients/${deleteDialog}`, null, token)
      useAppStore.getState().invalidate(['clients', 'dashboard'])
      setDeleteDialog(null)
      await refresh()
    } catch {
      Alert.alert('Delete failed', 'Could not delete this client.')
    }
  }

  return (
    <Screen scroll={false} padded={false}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.green} />}
      >
        <View style={styles.header}>
          <Title>My Clients</Title>
          <Button icon={Plus} style={styles.addButton} onPress={() => setShowModal(true)}>Add</Button>
        </View>

        <View style={styles.searchWrap}>
          <Search size={17} color={colors.ink30} style={styles.searchIcon} />
          <TextField value={search} onChangeText={setSearch} placeholder="Search pets or owners..." />
        </View>

        {filtered.length === 0 ? (
          <EmptyState
            icon={Users}
            title={clients.length ? 'No matching clients' : 'No clients yet'}
            body={clients.length ? 'Try another search.' : 'Add your first client to start logging visits.'}
            action={!clients.length ? <Button style={styles.emptyAction} icon={Plus} onPress={() => setShowModal(true)}>Add Client</Button> : null}
          />
        ) : (
          <View style={styles.list}>
            {filtered.map(client => {
              const isExpanded = expanded === client.id
              return (
                <Card key={client.id} style={styles.clientCard}>
                  <Pressable onPress={() => setExpanded(isExpanded ? null : client.id)} style={styles.clientMain}>
                    <View style={styles.avatar}><PawPrint size={21} color={colors.green} /></View>
                    <View style={styles.clientText}>
                      <Text style={styles.petName}>{client.pet_name}</Text>
                      <Text style={styles.clientMeta}>
                        {client.owner_name} · {client.pet_breed || client.pet_type}{client.pet_age ? ` · ${client.pet_age}yr` : ''}
                      </Text>
                    </View>
                    <View style={styles.visitCount}>
                      <Text style={styles.visitNumber}>{client.visit_count || 0}</Text>
                      <Text style={styles.visitLabel}>visits</Text>
                    </View>
                    {isExpanded ? <ChevronUp size={17} color={colors.ink30} /> : <ChevronDown size={17} color={colors.ink30} />}
                  </Pressable>

                  {isExpanded && (
                    <View style={styles.details}>
                      <View style={styles.detailLine}><Mail size={13} color={colors.ink30} /><Text style={styles.detailText}>{client.owner_email}</Text></View>
                      {!!client.owner_phone && <View style={styles.detailLine}><Phone size={13} color={colors.ink30} /><Text style={styles.detailText}>{client.owner_phone}</Text></View>}
                      {!!client.pet_notes && <Text style={styles.notes}>{client.pet_notes}</Text>}
                      <Button variant="ghost" icon={Trash2} textStyle={styles.deleteText} onPress={() => setDeleteDialog(client.id)}>Delete Client</Button>
                    </View>
                  )}
                </Card>
              )
            })}
          </View>
        )}
      </ScrollView>

      <Modal visible={showModal} animationType="slide" onRequestClose={() => setShowModal(false)}>
        <Screen bottomInset={24}>
          <View style={styles.modalHeader}>
            <Title style={styles.modalTitle}>Add Client</Title>
            <Button variant="ghost" onPress={() => setShowModal(false)}>Close</Button>
          </View>

          <View style={styles.formStack}>
            <TextField label="Pet Name" value={form.pet_name} onChangeText={value => update('pet_name', value)} placeholder="Buddy" />
            <View>
              <Text style={styles.label}>Pet Type</Text>
              <View style={styles.petTypes}>
                {PET_TYPES.map(type => (
                  <Pill key={type} selected={form.pet_type === type} onPress={() => update('pet_type', type)}>
                    {type.charAt(0).toUpperCase() + type.slice(1)}
                  </Pill>
                ))}
              </View>
            </View>
            <View style={styles.twoCols}>
              <TextField style={styles.col} label="Breed" value={form.pet_breed} onChangeText={value => update('pet_breed', value)} placeholder="Golden Retriever" />
              <TextField style={styles.col} label="Age" value={form.pet_age} onChangeText={value => update('pet_age', value)} placeholder="3" keyboardType="number-pad" />
            </View>
            <TextField label="Owner Name" value={form.owner_name} onChangeText={value => update('owner_name', value)} placeholder="Johnson Family" />
            <TextField label="Owner Email" value={form.owner_email} onChangeText={value => update('owner_email', value)} placeholder="johnson@email.com" keyboardType="email-address" />
            <TextField label="Owner Phone" value={form.owner_phone} onChangeText={value => update('owner_phone', value)} placeholder="+1 (555) 000-0000" keyboardType="phone-pad" />
            <TextField label="Pet Notes" value={form.pet_notes} onChangeText={value => update('pet_notes', value)} placeholder="Allergies, special instructions..." multiline />
            <Button disabled={saving} onPress={handleCreate}>{saving ? 'Saving...' : 'Save Client'}</Button>
          </View>
        </Screen>
      </Modal>

      <ConfirmModal
        visible={!!deleteDialog}
        title="Delete client?"
        body="This will permanently delete this client and their visit history."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        danger
        onCancel={() => setDeleteDialog(null)}
        onConfirm={confirmDelete}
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
  addButton: {
    minHeight: 42,
    paddingHorizontal: 14,
  },
  searchWrap: {
    marginBottom: 15,
  },
  searchIcon: {
    position: 'absolute',
    zIndex: 2,
    left: 12,
    top: 14,
  },
  list: {
    gap: 11,
  },
  clientCard: {
    padding: 0,
    overflow: 'hidden',
  },
  clientMain: {
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: colors.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clientText: {
    flex: 1,
    minWidth: 0,
  },
  petName: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: '900',
  },
  clientMeta: {
    color: colors.ink30,
    fontSize: 11,
    marginTop: 3,
  },
  visitCount: {
    alignItems: 'flex-end',
  },
  visitNumber: {
    color: colors.green,
    fontWeight: '900',
    fontSize: 15,
  },
  visitLabel: {
    color: colors.ink30,
    fontSize: 10,
  },
  details: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    padding: 14,
    gap: 10,
  },
  detailLine: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  detailText: {
    color: colors.ink60,
    fontSize: 12,
  },
  notes: {
    color: colors.ink60,
    backgroundColor: colors.warm,
    borderRadius: 10,
    padding: 10,
    fontSize: 12,
    lineHeight: 18,
  },
  deleteText: {
    color: colors.rose,
  },
  emptyAction: {
    marginTop: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  modalTitle: {
    fontSize: 26,
  },
  formStack: {
    gap: 14,
  },
  label: {
    color: colors.ink60,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
  },
  petTypes: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  twoCols: {
    flexDirection: 'row',
    gap: 12,
  },
  col: {
    flex: 1,
  },
})
