import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { Clock, Eye } from 'lucide-react-native'
import { EmptyState, Screen, SectionLabel, Title } from '../components/ui'
import { useVisits } from '../hooks/useData'
import { colors, spacing } from '../theme'
import { formatMonthYear, parseLocalDate } from '../utils/dates'

function statusLabel(visit) {
  if (['sent', 'queued'].includes(visit.delivery_status)) return 'Report sent'
  if (visit.delivery_status === 'pending') return 'Draft'
  if (visit.delivery_status === 'failed' && !visit.report_html) return 'Generation failed'
  if (visit.delivery_status === 'failed') return 'Delivery failed'
  return 'Draft'
}

export default function HistoryScreen({ navigation, route }) {
  const { visits, refreshing, refresh } = useVisits()
  const filterDrafts = route.params?.filter === 'drafts'
  const filteredVisits = filterDrafts ? visits.filter(visit => visit.delivery_status === 'pending') : visits
  const grouped = filteredVisits.reduce((acc, visit) => {
    const key = formatMonthYear(visit.visit_date)
    if (!acc[key]) acc[key] = []
    acc[key].push(visit)
    return acc
  }, {})

  return (
    <Screen scroll={false} padded={false}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.green} />}
      >
        <Title style={styles.title}>Visit History</Title>
        {filterDrafts && (
          <View style={styles.filterBanner}>
            <Text style={styles.filterText}>Showing unsent reports only</Text>
          </View>
        )}

        {filteredVisits.length === 0 ? (
          <EmptyState icon={Clock} title="No visits yet" body="Your visit history will appear here." />
        ) : (
          <View style={styles.groups}>
            {Object.entries(grouped).map(([month, monthVisits]) => (
              <View key={month}>
                <SectionLabel style={styles.month}>{month}</SectionLabel>
                <View style={styles.monthList}>
                  {monthVisits.map((visit, index) => {
                    const date = parseLocalDate(visit.visit_date)
                    const day = date.getDate()
                    const mon = date.toLocaleString('default', { month: 'short' }).toUpperCase()
                    const failed = visit.delivery_status === 'failed'
                    return (
                      <Pressable
                        key={`${visit.id}-${index}`}
                        onPress={() => navigation.navigate('ReportPreview', { visitId: visit.id })}
                        style={({ pressed }) => [styles.row, failed && styles.failedRow, pressed && styles.pressed]}
                      >
                        <View style={styles.dateBox}>
                          <Text style={[styles.day, failed && styles.failedText]}>{day}</Text>
                          <Text style={styles.mon}>{mon}</Text>
                        </View>
                        <View style={styles.divider} />
                        <View style={styles.rowText}>
                          <Text style={styles.pet}>{visit.clients?.pet_name || 'Pet'} · {visit.clients?.owner_name || 'Owner'}</Text>
                          <Text style={[styles.status, failed && styles.failedText]}>{statusLabel(visit)}</Text>
                        </View>
                        <View style={styles.eye}><Eye size={15} color={colors.ink60} /></View>
                      </Pressable>
                    )
                  })}
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.page,
    paddingBottom: spacing.tabHeight + 26,
  },
  title: {
    marginBottom: 18,
  },
  filterBanner: {
    backgroundColor: colors.amberLight,
    borderWidth: 1,
    borderColor: 'rgba(224,123,57,0.25)',
    borderRadius: 13,
    padding: 12,
    marginBottom: 16,
  },
  filterText: {
    color: colors.amber,
    fontWeight: '900',
    fontSize: 13,
  },
  groups: {
    gap: 22,
  },
  month: {
    marginBottom: 10,
  },
  monthList: {
    gap: 9,
  },
  row: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  failedRow: {
    borderColor: 'rgba(190,24,93,0.28)',
  },
  dateBox: {
    width: 40,
    alignItems: 'center',
  },
  day: {
    color: colors.green,
    fontSize: 22,
    lineHeight: 24,
    fontWeight: '900',
  },
  mon: {
    color: colors.ink30,
    fontSize: 9,
    fontWeight: '800',
  },
  divider: {
    width: 1,
    height: 40,
    backgroundColor: colors.border,
  },
  rowText: {
    flex: 1,
    minWidth: 0,
  },
  pet: {
    color: colors.ink,
    fontWeight: '900',
    fontSize: 13,
  },
  status: {
    color: colors.ink30,
    fontSize: 11,
    marginTop: 2,
  },
  failedText: {
    color: colors.rose,
  },
  eye: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.warm,
  },
  pressed: {
    opacity: 0.78,
  },
})
