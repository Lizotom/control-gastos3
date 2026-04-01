import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { palette, radius, shadow, shell, spacing, typography } from '../theme/tokens';

export function Screen({ children, scroll = false, contentContainerStyle, style }) {
  return (
    <SafeAreaView edges={['top']} style={[styles.screen, style]}>
      {scroll ? (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.screenContent, contentContainerStyle]}>
          <View style={styles.centerWrap}>{children}</View>
        </ScrollView>
      ) : (
        <View style={styles.centerWrap}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function PageHeader({ title, subtitle, right, compact = false }) {
  return (
    <View style={[styles.pageHeader, compact && { marginBottom: spacing.md }]}> 
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={styles.pageTitle}>{title}</Text>
        {subtitle ? <Text style={styles.pageSubtitle}>{subtitle}</Text> : null}
      </View>
      {right ? <View>{right}</View> : null}
    </View>
  );
}

export function Card({ children, style }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function StatCard({ label, value, hint, tone = 'default', style }) {
  const toneStyle = styles[`tone_${tone}`] || styles.tone_default;
  return (
    <View style={[styles.statCard, toneStyle, style]}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
      {hint ? <Text style={styles.statHint}>{hint}</Text> : null}
    </View>
  );
}

export function PrimaryButton({ label, icon, onPress, disabled = false, style, textStyle }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.primaryButton, disabled && styles.buttonDisabled, pressed && !disabled && styles.buttonPressed, style]}
    >
      {icon ? <Feather name={icon} size={16} color={palette.white} /> : null}
      <Text style={[styles.primaryButtonText, textStyle]}>{label}</Text>
    </Pressable>
  );
}

export function SecondaryButton({ label, icon, onPress, style, danger = false }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.secondaryButton, danger && styles.secondaryButtonDanger, pressed && styles.buttonPressed, style]}>
      {icon ? <Feather name={icon} size={16} color={danger ? palette.danger : palette.text} /> : null}
      <Text style={[styles.secondaryButtonText, danger && { color: palette.danger }]}>{label}</Text>
    </Pressable>
  );
}

export function TextField({ label, helper, style, inputStyle, ...props }) {
  return (
    <View style={style}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={palette.textMuted}
        style={[styles.input, inputStyle]}
        {...props}
      />
      {helper ? <Text style={styles.fieldHelper}>{helper}</Text> : null}
    </View>
  );
}

export function Chip({ label, active = false, onPress, tone = 'default' }) {
  const toneActive = tone === 'success' ? styles.chipActiveSuccess : tone === 'warning' ? styles.chipActiveWarning : styles.chipActive;
  const textTone = tone === 'success' ? styles.chipActiveTextSuccess : tone === 'warning' ? styles.chipActiveTextWarning : styles.chipActiveText;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.chip, active && toneActive, pressed && styles.buttonPressed]}>
      <Text style={[styles.chipText, active && textTone]}>{label}</Text>
    </Pressable>
  );
}

export function EmptyState({ icon = 'inbox', title, description, actionLabel, onAction }) {
  return (
    <Card style={styles.emptyCard}>
      <View style={styles.emptyIcon}>
        <Feather name={icon} size={18} color={palette.primary} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyDescription}>{description}</Text>
      {actionLabel && onAction ? <PrimaryButton label={actionLabel} onPress={onAction} style={{ marginTop: spacing.md }} /> : null}
    </Card>
  );
}

export function ProgressBar({ value = 0, tone = 'primary' }) {
  const fillStyle = tone === 'danger' ? styles.progressDanger : tone === 'warning' ? styles.progressWarning : tone === 'success' ? styles.progressSuccess : styles.progressPrimary;
  return (
    <View style={styles.progressTrack}>
      <View style={[styles.progressFill, fillStyle, { width: `${Math.max(0, Math.min(100, value))}%` }]} />
    </View>
  );
}

export function ListRow({ title, subtitle, right, onPress, children }) {
  const content = (
    <View style={styles.listRow}>
      <View style={{ flex: 1, gap: 4 }}>
        <Text numberOfLines={1} style={styles.listTitle}>{title}</Text>
        {subtitle ? <Text style={styles.listSubtitle}>{subtitle}</Text> : null}
        {children}
      </View>
      {right ? <View style={{ alignItems: 'flex-end', gap: 8 }}>{right}</View> : null}
    </View>
  );

  if (!onPress) return <Card style={{ padding: 0 }}>{content}</Card>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, { padding: 0 }, pressed && styles.buttonPressed]}>
      {content}
    </Pressable>
  );
}

export function ModalSheet({ visible, title, subtitle, onClose, children, footer }) {
  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalShell}>
          <View style={styles.modalHeader}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.modalTitle}>{title}</Text>
              {subtitle ? <Text style={styles.modalSubtitle}>{subtitle}</Text> : null}
            </View>
            <Pressable onPress={onClose} style={({ pressed }) => [styles.iconButton, pressed && styles.buttonPressed]}>
              <Feather name="x" size={18} color={palette.text} />
            </Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false}>{children}</ScrollView>
          {footer ? <View style={styles.modalFooter}>{footer}</View> : null}
        </View>
      </View>
    </Modal>
  );
}

export function StatusBadge({ label, tone = 'info' }) {
  const toneStyles = {
    info: { bg: palette.infoSoft, text: palette.info },
    success: { bg: palette.successSoft, text: palette.success },
    warning: { bg: palette.warningSoft, text: palette.warning },
    danger: { bg: palette.dangerSoft, text: palette.danger },
    neutral: { bg: '#eef2f7', text: palette.textSoft },
  };
  const style = toneStyles[tone] || toneStyles.info;
  return (
    <View style={[styles.badge, { backgroundColor: style.bg }]}> 
      <Text style={[styles.badgeText, { color: style.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.background,
  },
  screenContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  centerWrap: {
    width: '100%',
    maxWidth: shell.contentMaxWidth,
    alignSelf: 'center',
    gap: spacing.lg,
  },
  pageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  pageTitle: {
    color: palette.text,
    fontSize: typography.h1,
    fontWeight: '900',
  },
  pageSubtitle: {
    color: palette.textSoft,
    fontSize: typography.body,
    fontWeight: '600',
    lineHeight: 20,
  },
  card: {
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    padding: spacing.lg,
    gap: spacing.md,
    ...shadow,
  },
  statCard: {
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    gap: 6,
    minWidth: 145,
    flex: 1,
  },
  tone_default: {
    backgroundColor: palette.surface,
    borderColor: palette.border,
  },
  tone_success: {
    backgroundColor: palette.successSoft,
    borderColor: '#b7ecd8',
  },
  tone_warning: {
    backgroundColor: palette.warningSoft,
    borderColor: '#f7d6a2',
  },
  tone_danger: {
    backgroundColor: palette.dangerSoft,
    borderColor: '#f6c0c0',
  },
  tone_info: {
    backgroundColor: palette.infoSoft,
    borderColor: '#bfd0ff',
  },
  statLabel: {
    color: palette.textSoft,
    fontSize: typography.small,
    fontWeight: '800',
  },
  statValue: {
    color: palette.text,
    fontSize: typography.h3,
    fontWeight: '900',
  },
  statHint: {
    color: palette.textMuted,
    fontSize: typography.small,
    fontWeight: '700',
  },
  primaryButton: {
    minHeight: 48,
    borderRadius: radius.md,
    backgroundColor: palette.primary,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  primaryButtonText: {
    color: palette.white,
    fontWeight: '900',
    fontSize: typography.body,
  },
  secondaryButton: {
    minHeight: 46,
    borderRadius: radius.md,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.borderStrong,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  secondaryButtonDanger: {
    backgroundColor: palette.dangerSoft,
    borderColor: '#f3b8b8',
  },
  secondaryButtonText: {
    color: palette.text,
    fontWeight: '900',
    fontSize: typography.body,
  },
  buttonPressed: {
    opacity: 0.92,
    transform: [{ scale: 0.99 }],
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  fieldLabel: {
    color: palette.text,
    fontWeight: '800',
    fontSize: typography.small,
    marginBottom: 8,
  },
  fieldHelper: {
    color: palette.textMuted,
    fontWeight: '700',
    fontSize: typography.small,
    marginTop: 8,
  },
  input: {
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.borderStrong,
    backgroundColor: palette.surface,
    paddingHorizontal: spacing.md,
    color: palette.text,
    fontWeight: '700',
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: palette.borderStrong,
    backgroundColor: palette.surface,
  },
  chipActive: {
    backgroundColor: palette.primarySoft,
    borderColor: '#bfd0ff',
  },
  chipActiveSuccess: {
    backgroundColor: palette.successSoft,
    borderColor: '#b7ecd8',
  },
  chipActiveWarning: {
    backgroundColor: palette.warningSoft,
    borderColor: '#f7d6a2',
  },
  chipText: {
    color: palette.text,
    fontWeight: '800',
    fontSize: typography.small,
  },
  chipActiveText: {
    color: palette.info,
  },
  chipActiveTextSuccess: {
    color: palette.success,
  },
  chipActiveTextWarning: {
    color: palette.warning,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  emptyIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: palette.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    color: palette.text,
    fontWeight: '900',
    fontSize: typography.h3,
  },
  emptyDescription: {
    color: palette.textSoft,
    textAlign: 'center',
    lineHeight: 20,
    fontWeight: '600',
  },
  progressTrack: {
    height: 10,
    borderRadius: radius.pill,
    backgroundColor: '#e9eef6',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.pill,
  },
  progressPrimary: { backgroundColor: palette.primary },
  progressSuccess: { backgroundColor: palette.success },
  progressWarning: { backgroundColor: palette.warning },
  progressDanger: { backgroundColor: palette.danger },
  listRow: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
    padding: spacing.lg,
  },
  listTitle: {
    color: palette.text,
    fontWeight: '900',
    fontSize: typography.body,
  },
  listSubtitle: {
    color: palette.textSoft,
    fontWeight: '700',
    lineHeight: 18,
    fontSize: typography.small,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: palette.overlay,
    justifyContent: 'flex-end',
  },
  modalShell: {
    maxHeight: '90%',
    backgroundColor: palette.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
  modalTitle: {
    color: palette.text,
    fontWeight: '900',
    fontSize: typography.h2,
  },
  modalSubtitle: {
    color: palette.textSoft,
    fontWeight: '600',
    lineHeight: 18,
  },
  modalFooter: {
    marginTop: spacing.md,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: palette.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.surface,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  badgeText: {
    fontWeight: '900',
    fontSize: typography.small,
  },
});
