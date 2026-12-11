import { useState } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, RefreshControl, ScrollView, StyleSheet, View, ViewStyle } from 'react-native';
import FadeInView from './FadeInView';
import { colors, space } from '../lib/theme';

// Page wrapper: warm background, comfortable padding, pull-down-to-refresh when `onRefresh` is given.
// Content is kept to a readable width on tablets and computers.
// `overlay` floats over the top of the page (Home's sticky date bar); `onScroll` and `scrollRef` let a screen follow and move the scroll.
export default function Screen({ children, style, onRefresh, footer, overlay, onScroll, scrollRef, wide }: {
  children: React.ReactNode; style?: ViewStyle; wide?: boolean; onRefresh?: () => Promise<unknown> | void; footer?: React.ReactNode;
  overlay?: React.ReactNode; onScroll?: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  scrollRef?: React.RefObject<ScrollView | null>;
}) {
  const [refreshing, setRefreshing] = useState(false);
  const refresh = onRefresh ? (
    <RefreshControl refreshing={refreshing} tintColor={colors.primary} colors={[colors.primary]}
      onRefresh={async () => { setRefreshing(true); try { await onRefresh(); } finally { setRefreshing(false); } }} />
  ) : undefined;
  return (
    <View style={styles.page}>
      <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll} refreshControl={refresh} keyboardShouldPersistTaps="handled"
        onScroll={onScroll} scrollEventThrottle={onScroll ? 16 : undefined}>
        <FadeInView style={[styles.inner, wide && styles.wide, style]}>{children}</FadeInView>
      </ScrollView>
      {overlay}
      {footer ? <View style={styles.footer}><View style={styles.footerInner}>{footer}</View></View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1, paddingBottom: space.xxl },
  inner: { padding: space.lg, gap: space.md, width: '100%', maxWidth: 680, alignSelf: 'center' },
  wide: { maxWidth: 1120, paddingHorizontal: space.xl },
  footer: { borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface,
    paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.lg },
  footerInner: { width: '100%', maxWidth: 608, alignSelf: 'center' },
});
