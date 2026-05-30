import { Modal, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { colors, shadow, spacing } from '../theme'

export function Screen({ children, scroll = true, padded = true, bottomInset = spacing.tabHeight }) {
  const content = (
    <View style={[styles.screenContent, padded && styles.padded, { paddingBottom: bottomInset }]}>
      {children}
    </View>
  )

  return (
    <SafeAreaView style={styles.safe}>
      {scroll ? <ScrollView keyboardShouldPersistTaps="handled">{content}</ScrollView> : content}
    </SafeAreaView>
  )
}

export function Card({ children, style }) {
  return <View style={[styles.card, style]}>{children}</View>
}

export function Title({ children, style }) {
  return <Text style={[styles.title, style]}>{children}</Text>
}

export function SectionLabel({ children, style }) {
  return <Text style={[styles.sectionLabel, style]}>{children}</Text>
}

export function FieldLabel({ children }) {
  return <Text style={styles.fieldLabel}>{children}</Text>
}

export function TextField({ label, value, onChangeText, placeholder, secureTextEntry, keyboardType, multiline = false, style }) {
  return (
    <View style={style}>
      {!!label && <FieldLabel>{label}</FieldLabel>}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.ink30}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        multiline={multiline}
        style={[styles.input, multiline && styles.textArea]}
      />
    </View>
  )
}

export function Button({ children, onPress, variant = 'primary', disabled = false, style, textStyle, icon: Icon }) {
  const variantStyle = {
    primary: styles.primaryButton,
    amber: styles.amberButton,
    ghost: styles.ghostButton,
    danger: styles.dangerButton,
  }[variant]

  const variantText = {
    primary: styles.primaryText,
    amber: styles.primaryText,
    ghost: styles.ghostText,
    danger: styles.dangerText,
  }[variant]

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        variantStyle,
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
        style,
      ]}
    >
      {Icon ? <Icon size={17} color={variant === 'ghost' ? colors.ink60 : colors.white} strokeWidth={2.4} /> : null}
      <Text style={[styles.buttonText, variantText, textStyle]}>{children}</Text>
    </Pressable>
  )
}

export function Pill({ children, tone = 'green', selected = false, onPress }) {
  const toneColor = tone === 'amber' ? colors.amber : tone === 'rose' ? colors.rose : tone === 'teal' ? colors.teal : colors.green
  const bg = tone === 'amber' ? colors.amberLight : tone === 'rose' ? colors.roseLight : tone === 'teal' ? colors.tealLight : colors.greenLight
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={[styles.pill, { backgroundColor: selected ? bg : colors.warm, borderColor: selected ? toneColor : colors.border }]}
    >
      <Text style={[styles.pillText, { color: selected ? toneColor : colors.ink60 }]}>{children}</Text>
    </Pressable>
  )
}

export function EmptyState({ icon: Icon, title, body, action }) {
  return (
    <Card style={styles.empty}>
      {Icon ? <Icon size={30} color={colors.ink30} strokeWidth={1.7} /> : null}
      <Text style={styles.emptyTitle}>{title}</Text>
      {!!body && <Text style={styles.emptyBody}>{body}</Text>}
      {action}
    </Card>
  )
}

export function ConfirmModal({ visible, title, body, confirmLabel = 'Confirm', cancelLabel = 'Cancel', danger, onCancel, onConfirm, children }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modal}>
          <Text style={styles.modalTitle}>{title}</Text>
          {!!body && <Text style={styles.modalBody}>{body}</Text>}
          {children}
          <View style={styles.modalActions}>
            {!!cancelLabel && <Button variant="ghost" style={styles.modalButton} onPress={onCancel}>{cancelLabel}</Button>}
            {!!confirmLabel && (
              <Button variant={danger ? 'danger' : 'primary'} style={styles.modalButton} onPress={onConfirm}>
                {confirmLabel}
              </Button>
            )}
          </View>
        </View>
      </View>
    </Modal>
  )
}

export const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  screenContent: {
    minHeight: '100%',
  },
  padded: {
    padding: spacing.page,
  },
  card: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: spacing.radius,
    padding: 16,
    ...shadow,
  },
  title: {
    color: colors.ink,
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: 0,
  },
  sectionLabel: {
    color: colors.ink30,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  fieldLabel: {
    color: colors.ink60,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 7,
  },
  input: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.warm,
    paddingHorizontal: 13,
    color: colors.ink,
    fontSize: 14,
  },
  textArea: {
    minHeight: 94,
    paddingTop: 12,
    textAlignVertical: 'top',
  },
  button: {
    minHeight: 46,
    borderRadius: 12,
    paddingHorizontal: 15,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  primaryButton: {
    backgroundColor: colors.green,
  },
  amberButton: {
    backgroundColor: colors.amber,
  },
  ghostButton: {
    backgroundColor: colors.warm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dangerButton: {
    backgroundColor: colors.rose,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '800',
  },
  primaryText: {
    color: colors.white,
  },
  ghostText: {
    color: colors.ink60,
  },
  dangerText: {
    color: colors.white,
  },
  disabled: {
    opacity: 0.48,
  },
  pressed: {
    opacity: 0.78,
  },
  pill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  empty: {
    alignItems: 'center',
    paddingVertical: 28,
    shadowOpacity: 0,
  },
  emptyTitle: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '800',
    marginTop: 10,
  },
  emptyBody: {
    color: colors.ink30,
    fontSize: 12,
    marginTop: 4,
    textAlign: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.38)',
    padding: 20,
    justifyContent: 'center',
  },
  modal: {
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 20,
  },
  modalTitle: {
    color: colors.ink,
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 8,
  },
  modalBody: {
    color: colors.ink60,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 16,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  modalButton: {
    flex: 1,
  },
})
