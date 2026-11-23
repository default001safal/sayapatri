import { useState } from 'react';
import { Platform, StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';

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
        style={[styles.input, focused && styles.inputFocused]}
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
  search: {
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.fill,
  },
  // On Home the search box floats over the page instead of sitting in it.
  searchShadow: {
    paddingHorizontal: 18,
    backgroundColor: colors.white,
    boxShadow: '0px 1px 2px rgba(58, 38, 22, 0.05), 0px 8px 22px rgba(58, 38, 22, 0.08)',
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    color: colors.ink,
    fontFamily: fonts.body.regular,
    fontSize: 16,
    outlineWidth: 0,
    // The browser's own focus ring, inside the round box, on the web build.
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
});
