import { useState } from 'react';
import { StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { colors, fonts, radius } from '@/theme/tokens';

/** A labelled text field: "Bride’s name · बेहुली". */
export function TextField({
  label,
  labelNe,
  style,
  ...input
}: TextInputProps & { label: string; labelNe?: string; style?: StyleProp<ViewStyle> }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.field, style]}>
      <AppText size={14} weight="semibold">
        {label}
        {labelNe ? (
          <AppText font="neBody" size={14} weight="medium" color={colors.muted}>
            {` · ${labelNe}`}
          </AppText>
        ) : null}
      </AppText>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.placeholder}
        {...input}
        onFocus={(e) => {
          setFocused(true);
          input.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          input.onBlur?.(e);
        }}
        style={[styles.input, input.multiline && styles.multiline, focused && styles.inputFocused]}
      />
    </View>
  );
}

/** Rounded search box with a magnifier. */
export function SearchBox({
  height = 48,
  shadow = false,
  style,
  ...input
}: TextInputProps & { height?: number; shadow?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.search, { height, borderRadius: height / 2 }, shadow && styles.searchShadow, style]}>
      <Icon name="search-01" size={height > 50 ? 20 : 19} strokeWidth={1.7} />
      <TextInput
        placeholderTextColor={colors.placeholder}
        returnKeyType="search"
        {...input}
        style={styles.searchInput}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  input: {
    height: 52,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    color: colors.ink,
    fontFamily: fonts.body.regular,
    fontSize: 16,
    outlineWidth: 0,
  },
  inputFocused: { borderWidth: 1.5, borderColor: colors.ink, paddingHorizontal: 15.5 },
  multiline: { height: undefined, minHeight: 120, paddingTop: 13, paddingBottom: 13, lineHeight: 22, textAlignVertical: 'top' },
  search: {
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.white,
  },
  searchShadow: {
    paddingHorizontal: 18,
    boxShadow: '0 1px 2px rgba(31, 26, 23, 0.04), 0 6px 16px rgba(31, 26, 23, 0.05)',
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    color: colors.ink,
    fontFamily: fonts.body.regular,
    fontSize: 16,
    outlineWidth: 0,
  },
});
