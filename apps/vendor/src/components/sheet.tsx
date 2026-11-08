import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { IconButton } from '@/components/buttons';
import { Mark } from '@/components/Mark';
import { NeEyebrow } from '@/components/ui';
import { colors, layout, radius } from '@/theme/tokens';

const isWeb = Platform.OS === 'web';

type SheetProps = {
  visible: boolean;
  onClose: () => void;
  /** Red Nepali line over the title. */
  ne?: string;
  title: string;
  sub?: ReactNode;
  children: ReactNode;
  /** Pinned under the scrolling content, usually the main action. */
  footer?: ReactNode;
};

/**
 * A bottom sheet on lokta paper: handle, red Nepali eyebrow, Fraunces title and a close button.
 * Used for every choice that doesn't need a screen of its own (city, details, filters, swap, visit, request).
 */
export function Sheet({ visible, onClose, ne, title, sub, children, footer }: SheetProps) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.wrap}>
        <Animated.View entering={FadeIn.duration(180)} style={StyleSheet.absoluteFill}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.scrim} />
        </Animated.View>
        <Animated.View
          entering={SlideInDown.duration(260)}
          accessibilityViewIsModal
          style={[styles.sheet, { maxHeight: height * 0.92, paddingBottom: Math.max(insets.bottom, 12) + 4 }]}>
          <View style={styles.handle} />
          <View style={styles.head}>
            <View style={styles.flex}>
              {ne ? <NeEyebrow>{ne}</NeEyebrow> : null}
              <AppText font="display" size={22} lineHeight={27} accessibilityRole="header">
                {title}
              </AppText>
              {typeof sub === 'string' ? (
                <AppText size={13.5} lineHeight={18} color={colors.muted} style={styles.sub}>
                  {sub}
                </AppText>
              ) : (
                sub
              )}
            </View>
            <IconButton icon="cancel-01" label="Close" onPress={onClose} style={styles.close} />
          </View>
          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** A small centred dialog for a yes/no question, e.g. signing out. */
export function Dialog({ visible, onClose, title, body, children }: { visible: boolean; onClose: () => void; title: string; body: string; children: ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.center}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={[StyleSheet.absoluteFill, styles.scrim]} />
        <View accessibilityViewIsModal style={styles.dialog}>
          <Mark size={40} full />
          <AppText font="display" size={22} lineHeight={27} align="center" accessibilityRole="header" style={styles.dialogTitle}>
            {title}
          </AppText>
          <AppText size={14.5} lineHeight={21} align="center" color={colors.muted} style={styles.dialogBody}>
            {body}
          </AppText>
          <View style={styles.dialogActions}>{children}</View>
        </View>
      </View>
    </Modal>
  );
}

/** A label over a group in a sheet, e.g. "Guests" or "Free on". */
export function SheetLabel({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View style={styles.label}>
      <AppText size={14} weight="semibold" style={styles.flex}>
        {children}
      </AppText>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  scrim: { flex: 1, backgroundColor: 'rgba(31, 26, 23, 0.42)' },
  sheet: {
    width: '100%',
    maxWidth: isWeb ? layout.webMaxWidth : undefined,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    backgroundColor: colors.lokta,
  },
  handle: { alignSelf: 'center', marginTop: 8, width: 38, height: 4, borderRadius: 2, backgroundColor: colors.lineStrong },
  head: { paddingTop: 12, paddingLeft: layout.gutter, paddingRight: 10, flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  sub: { marginTop: 2 },
  close: { marginTop: 4 },
  body: { flexGrow: 0 },
  bodyContent: { paddingHorizontal: layout.gutter, paddingTop: 14, paddingBottom: 8 },
  footer: { paddingHorizontal: layout.gutter, paddingTop: 10, flexDirection: 'row', gap: 10 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 },
  dialog: {
    width: '100%',
    maxWidth: 340,
    paddingTop: 24,
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderRadius: radius.xl + 4,
    backgroundColor: colors.white,
    alignItems: 'center',
  },
  dialogTitle: { marginTop: 12 },
  dialogBody: { marginTop: 6 },
  dialogActions: { marginTop: 18, alignSelf: 'stretch', gap: 4 },
  label: { marginTop: 18, marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
});
