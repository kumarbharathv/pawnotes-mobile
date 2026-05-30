import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { CheckCircle, ChevronRight, FileText, PawPrint, PlusCircle, TrendingUp, Users } from 'lucide-react-native'
import { Card, EmptyState, Screen, SectionLabel, Title } from '../components/ui'
import { useDashboard } from '../hooks/useData'
import { useAuthStore } from '../store/authStore'
import { colors, spacing } from '../theme'
import { formatShortDate, getTodayStr } from '../utils/dates'

const statusTone = {
  sent: { label: 'Sent', color: colors.green, bg: colors.greenLight },
  queued: { label: 'Sent', color: colors.green, bg: colors.greenLight },
  pending: { label: 'Draft', color: colors.amber, bg: colors.amberLight },
  failed: { label: 'Failed', color: colors.rose, bg: colors.roseLight },
}

function StatCard({ icon: Icon, value, label, color, bg, onPress }) {
  const IconComponent = Icon
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={styles.statPressable}>
      <Card style={styles.statCard}>
        <View style={[styles.statIcon, { backgroundColor: bg }]}>
          <IconComponent size={15} color={color} strokeWidth={2.4} />
        </View>
        <Text style={[styles.statValue, { color }]}>{value}</Text>
        <Text style={styles.statLabel}>{label}</Text>
      </Card>
    </Pressable>
  )
}

function VisitRow({ visit, icon: Icon = PawPrint, tone = 'green', onPress, showDate }) {
  const IconComponent = Icon
  const status = statusTone[visit.delivery_status] || statusTone.pending
  const iconColor = tone === 'amber' ? colors.amber : colors.green
  const iconBg = tone === 'amber' ? colors.amberLight : colors.greenLight

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.visitRow, pressed && styles.pressed]}>
      <View style={[styles.visitIcon, { backgroundColor: iconBg }]}>
        <IconComponent size={17} color={iconColor} strokeWidth={2.2} />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{visit.clients?.pet_name || 'Pet'}</Text>
        <Text style={styles.rowSub}>
          {visit.clients?.owner_name || 'Owner'}{showDate ? ` · ${formatShortDate(visit.visit_date)}` : ''}
        </Text>
      </View>
      <View style={[styles.statusBadge, { backgroundColor: status.bg }]}>
        <Text style={[styles.statusText, { color: status.color }]}>{status.label}</Text>
      </View>
    </Pressable>
  )
}

export default function DashboardScreen({ navigation }) {
  const sitter = useAuthStore(state => state.sitter)
  const todayStr = getTodayStr()
  const { stats, drafts, todayVisits, recentVisits, refreshing, refresh } = useDashboard(todayStr)
  const firstName = sitter?.full_name?.split(' ')[0] || 'there'
  const sentToday = todayVisits.filter(v => ['sent', 'queued'].includes(v.delivery_status)).length
  const olderRecentVisits = recentVisits.filter(v => v.visit_date !== todayStr).slice(0, 3)

  const greeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Good morning'
    if (hour < 17) return 'Good afternoon'
    return 'Good evening'
  }

  return (
    <Screen scroll={false} padded={false}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.green} />}
      >
        <View style={styles.header}>
          <Text style={styles.greeting}>{greeting()}</Text>
          <Title>{firstName}</Title>
          {sentToday > 0 && (
            <View style={styles.sentLine}>
              <CheckCircle size={13} color={colors.green} />
              <Text style={styles.sentText}>{sentToday} report{sentToday > 1 ? 's' : ''} sent today</Text>
            </View>
          )}
        </View>

        <View style={styles.stats}>
          <StatCard icon={CheckCircle} value={stats.today} label="Today" color={colors.green} bg={colors.greenLight} />
          <StatCard icon={TrendingUp} value={stats.this_week} label="This week" color={colors.amber} bg={colors.amberLight} />
          <StatCard icon={Users} value={stats.total_clients} label="Clients" color={colors.teal} bg={colors.tealLight} onPress={() => navigation.navigate('Clients')} />
        </View>

        <Pressable onPress={() => navigation.navigate('NewVisit')} style={({ pressed }) => [styles.cta, pressed && styles.pressed]}>
          <View style={styles.ctaIcon}><PlusCircle size={22} color={colors.white} strokeWidth={2.2} /></View>
          <View style={styles.ctaCopy}>
            <Text style={styles.ctaTitle}>Log New Visit</Text>
            <Text style={styles.ctaSub}>Photos, voice note, and instant report</Text>
          </View>
          <ChevronRight size={20} color="rgba(255,255,255,0.55)" />
        </Pressable>

        {drafts.length > 0 && (
          <Pressable onPress={() => navigation.navigate('History', { filter: 'drafts' })} style={styles.draftBanner}>
            <FileText size={17} color={colors.amber} />
            <View style={styles.rowText}>
              <Text style={styles.draftTitle}>{drafts.length} unsent report{drafts.length > 1 ? 's' : ''}</Text>
              <Text style={styles.draftSub}>Review and send {drafts[0].clients?.pet_name || 'the latest'} report</Text>
            </View>
            <ChevronRight size={18} color={colors.amber} />
          </Pressable>
        )}

        <View style={styles.sectionHead}>
          <SectionLabel>Today's Visits</SectionLabel>
          {todayVisits.length > 0 && (
            <Pressable onPress={() => navigation.navigate('History')}>
              <Text style={styles.textLink}>View all</Text>
            </Pressable>
          )}
        </View>

        {todayVisits.length === 0 ? (
          <EmptyState icon={PawPrint} title="No visits logged today" body="Tap Log New Visit to get started" />
        ) : (
          <View style={styles.list}>
            {todayVisits.map(visit => (
              <VisitRow key={visit.id} visit={visit} onPress={() => navigation.navigate('ReportPreview', { visitId: visit.id })} />
            ))}
          </View>
        )}

        {olderRecentVisits.length > 0 && (
          <>
            <View style={styles.sectionHead}>
              <SectionLabel>Recent Reports</SectionLabel>
              <Pressable onPress={() => navigation.navigate('History')}>
                <Text style={styles.textLink}>History</Text>
              </Pressable>
            </View>
            <View style={styles.list}>
              {olderRecentVisits.map(visit => (
                <VisitRow
                  key={visit.id}
                  visit={visit}
                  icon={FileText}
                  tone="amber"
                  showDate
                  onPress={() => navigation.navigate('ReportPreview', { visitId: visit.id })}
                />
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.page,
    paddingBottom: spacing.tabHeight + 28,
  },
  header: {
    marginBottom: 20,
  },
  greeting: {
    color: colors.ink60,
    fontSize: 14,
    marginBottom: 2,
  },
  sentLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 6,
  },
  sentText: {
    color: colors.green,
    fontSize: 12,
    fontWeight: '700',
  },
  stats: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  statPressable: {
    flex: 1,
  },
  statCard: {
    flex: 1,
    padding: 12,
    minHeight: 126,
  },
  statIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  statValue: {
    fontSize: 25,
    fontWeight: '900',
  },
  statLabel: {
    color: colors.ink30,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
    marginTop: 4,
  },
  cta: {
    backgroundColor: colors.green,
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    marginBottom: 14,
  },
  ctaIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaCopy: {
    flex: 1,
  },
  ctaTitle: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '900',
  },
  ctaSub: {
    color: 'rgba(255,255,255,0.62)',
    fontSize: 12,
    marginTop: 2,
  },
  draftBanner: {
    backgroundColor: colors.amberLight,
    borderColor: 'rgba(224,123,57,0.25)',
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 20,
  },
  draftTitle: {
    color: colors.amber,
    fontSize: 13,
    fontWeight: '900',
  },
  draftSub: {
    color: colors.ink60,
    fontSize: 12,
    marginTop: 2,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    marginBottom: 10,
  },
  textLink: {
    color: colors.green,
    fontSize: 11,
    fontWeight: '900',
  },
  list: {
    gap: 9,
    marginBottom: 12,
  },
  visitRow: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  visitIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
    minWidth: 0,
  },
  rowTitle: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: '900',
  },
  rowSub: {
    color: colors.ink30,
    fontSize: 11,
    marginTop: 2,
  },
  statusBadge: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '900',
  },
  pressed: {
    opacity: 0.78,
  },
})
