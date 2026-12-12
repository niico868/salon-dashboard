import { Ionicons } from '@expo/vector-icons';
import { addDays, eachDayOfInterval, endOfMonth, format, isSameMonth, isToday, startOfMonth } from 'date-fns';
import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Calendar } from 'react-native-calendars';
import { Text } from '../../components/AppText';
import DayView from '../../components/DayView';
import EmptyState from '../../components/EmptyState';
import PageHint from '../../components/PageHint';
import { TREATMENT_COLOR } from '../../components/StatusChip';
import LoadError from '../../components/LoadError';
import Segmented from '../../components/Segmented';
import { Heading } from '../../components/Typography';
import { haptic } from '../../lib/motion';
import { TREATMENT } from '../../lib/statuses';
import { supabase } from '../../lib/supabase';
import { colors, fonts, hours, radius, space, WIDE } from '../../lib/theme';
import { useLoad, useSheets } from '../../lib/sheets';
import VisitRow from '../../components/VisitRow';
import AllAppointments from '../../components/AllAppointments';
import type { AppointmentBalance } from '../../lib/types';

const dayKey = (iso: string) => format(new Date(iso), 'yyyy-MM-dd');

export default function CalendarTab() {
  const [mode, setMode] = useState<'month' | 'day' | 'all'>('month');
  const [month, setMonth] = useState(new Date());
  const [selected, setSelected] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [appts, setAppts] = useState<AppointmentBalance[]>([]);
  const [loadError, setLoadError] = useState(false);
  const wide = useWindowDimensions().width >= WIDE;
  const { openBooking } = useSheets();

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('appointment_balances').select('*')
      .gte('starts_at', startOfMonth(month).toISOString())
      .lte('starts_at', endOfMonth(month).toISOString())
      .order('starts_at');
    if (error) return setLoadError(true);
    setLoadError(false);
    setAppts((data as AppointmentBalance[]) ?? []);
  }, [month]);

  useLoad(load);

  const marked = useMemo(() => {
    const m: Record<string, any> = {};
    // Closed days are greyed out, but can still be opened
    for (const d of eachDayOfInterval({ start: startOfMonth(month), end: endOfMonth(month) })) {
      if (!hours.days.includes(d.getDay())) m[format(d, 'yyyy-MM-dd')] = { dots: [], inactive: true };
    }
    for (const a of appts) {
      const k = dayKey(a.starts_at);
      m[k] ??= { dots: [] };
      if (m[k].dots.length < 3) m[k].dots.push({ key: a.id, color: TREATMENT_COLOR[a.status], selectedDotColor: colors.textOnPrimary });
    }
    m[selected] = { ...(m[selected] ?? { dots: [] }), selected: true, selectedColor: colors.primary };
    return m;
  }, [appts, selected, month]);

  const dayList = appts.filter((a) => dayKey(a.starts_at) === selected);
  const selectedDate = new Date(selected + 'T12:00');

  // Moving into another month loads that month's bookings
  function goToDay(d: Date) {
    haptic.tap();
    setSelected(format(d, 'yyyy-MM-dd'));
    if (format(d, 'yyyy-MM') !== format(month, 'yyyy-MM')) setMonth(startOfMonth(d));
  }

  const todayLink = (!isToday(selectedDate) || !isSameMonth(month, new Date())) && (
    <Pressable onPress={() => goToDay(new Date())} hitSlop={10} style={s.todayBtn} accessibilityRole="button"
      accessibilityLabel="Go to today">
      <Text style={s.todayText}>Today</Text>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={s.top}>
        <PageHint page="calendar" text={mode === 'all'
          ? 'Every booking in one list. Use Filters to narrow it down, and Select to mark many as paid, change status or delete.'
          : mode === 'month'
          ? 'Tap a day to see its bookings. Swipe a booking left to set it Done or No-show, or press and hold for all statuses.'
          : 'Tap a free (green) gap to book it. Tap a booking to open it and change its status.'} />
        <Segmented value={mode} onChange={setMode}
          options={[{ value: 'month', label: 'Month' }, { value: 'day', label: 'Day by hour' }, { value: 'all', label: 'All' }]} />
      </View>

      {mode === 'all' ? (
        <ScrollView contentContainerStyle={[s.list, { maxWidth: 820 }]} keyboardShouldPersistTaps="handled">
          <AllAppointments />
        </ScrollView>
      ) : mode === 'day' ? (
        <View style={{ flex: 1 }}>
          <View style={s.nav}>
            <Pressable onPress={() => goToDay(addDays(selectedDate, -1))} style={s.arrow}
              accessibilityRole="button" accessibilityLabel="Previous day">
              <Ionicons name="chevron-back" size={26} color={colors.textSoft} />
            </Pressable>
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Heading>{format(selectedDate, 'EEEE d MMMM')}</Heading>
              {todayLink}
            </View>
            <Pressable onPress={() => goToDay(addDays(selectedDate, 1))} style={s.arrow}
              accessibilityRole="button" accessibilityLabel="Next day">
              <Ionicons name="chevron-forward" size={26} color={colors.textSoft} />
            </Pressable>
          </View>
          {loadError && <View style={{ paddingHorizontal: space.lg }}><LoadError onRetry={load} /></View>}
          <DayView date={selectedDate} appts={dayList}
            onPressAppt={(id) => router.push(`/appointment/${id}`)}
            onPressSlot={(d) => openBooking({ date: selected, time: format(d, 'HH:mm') })} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={[s.list, wide && s.listWide]}>
          <View style={[s.monthCol, wide && { width: 400 }]}>
            <View style={s.calCard}>
              <Calendar key={format(month, 'yyyy-MM')} current={format(month, 'yyyy-MM-dd')} markingType="multi-dot" markedDates={marked}
                onDayPress={(d) => { haptic.tap(); setSelected(d.dateString); }}
                onMonthChange={(d) => setMonth(new Date(d.year, d.month - 1, 1))}
                enableSwipeMonths={false}
                dayComponent={({ date, state, marking }: any) => {
                  if (!date) return <View style={s.day} />;
                  const on = !!marking?.selected;
                  const off = state === 'disabled';
                  const closed = !!marking?.inactive;
                  const today = state === 'today';
                  return (
                    <Pressable onPress={() => { haptic.tap(); setSelected(date.dateString); }} style={[s.day, on && s.dayOn]}
                      accessibilityRole="button" accessibilityState={{ selected: on }}
                      accessibilityLabel={`${format(new Date(date.dateString + 'T12:00'), 'EEEE d MMMM')}${marking?.dots?.length ? `, ${marking.dots.length} booking${marking.dots.length === 1 ? '' : 's'}` : ''}`}>
                      <Text style={[s.dayNum, off && { color: colors.outsideMonth }, closed && !on && { color: colors.closedDay },
                        today && !on && { color: colors.textSoft, fontFamily: fonts.bodyBold }, on && s.dayNumOn]}>{date.day}</Text>
                      <View style={s.dots}>
                        {(marking?.dots ?? []).map((d: { key: string; color: string }) => (
                          <View key={d.key} style={[s.dot, { backgroundColor: on ? colors.textOnPrimary : d.color }]} />
                        ))}
                      </View>
                    </Pressable>
                  );
                }}
                theme={{
                  calendarBackground: colors.surface,
                  todayTextColor: colors.text, arrowColor: colors.textSoft,
                  selectedDayBackgroundColor: colors.primary, selectedDayTextColor: colors.textOnPrimary,
                  dayTextColor: colors.text, textDisabledColor: colors.outsideMonth, textInactiveColor: colors.closedDay, monthTextColor: colors.text,
                  dotStyle: { width: 6, height: 6, borderRadius: 3 },
                  textSectionTitleColor: colors.textMuted,
                  textDayFontFamily: fonts.body, textMonthFontFamily: fonts.heading, textDayHeaderFontFamily: fonts.bodyBold,
                  textDayFontSize: 16, textMonthFontSize: 19, textDayHeaderFontSize: 12,
                }} />
            </View>
            <View style={s.legend}>
              <Legend color={TREATMENT_COLOR.booked} label={TREATMENT.booked.label} />
              <Legend color={TREATMENT_COLOR.completed} label={TREATMENT.completed.label} />
              <Legend color={TREATMENT_COLOR.cancelled} label={`${TREATMENT.cancelled.label} / ${TREATMENT.no_show.label}`} />
              <Legend color={colors.closedDay} label="Closed" />
            </View>
          </View>
          <View style={{ flex: wide ? 1 : undefined, gap: space.md }}>
            {loadError && <LoadError onRetry={load} />}
            <View style={s.dayPanel}>
              <View style={s.dayHead}>
                <Heading style={{ flex: 1 }}>{isToday(selectedDate) ? 'Today' : format(selectedDate, 'EEEE d MMMM')}</Heading>
                {todayLink}
                <Pressable onPress={() => openBooking({ date: selected })} style={s.bookBtn} accessibilityRole="button"
                  accessibilityLabel={`Book ${format(selectedDate, 'EEEE d MMMM')}`}>
                  <Ionicons name="add" size={18} color={colors.textSoft} />
                  <Text style={s.bookText}>Book</Text>
                </Pressable>
              </View>
              <View style={s.goldRule} />
              {dayList.length === 0 && !loadError ? (
                <EmptyState icon="calendar-clear-outline" title="Nothing booked" message={hours.days.includes(selectedDate.getDay()) ? 'This day is free.' : 'The spa is closed this day.'}
                  actionLabel="Book this day" onAction={() => openBooking({ date: selected })} />
              ) : dayList.map((a, i) => <VisitRow key={a.id} a={a} onChanged={load} last={i === dayList.length - 1} />)}
            </View>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const Legend = ({ color, label }: { color: string; label: string }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
    <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
    <Text style={{ fontSize: 14, color: colors.textMuted }}>{label}</Text>
  </View>
);

const s = StyleSheet.create({
  // The selected day is one solid rose circle with its booking dots inside, in white
  day: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', gap: 2 },
  dayOn: { backgroundColor: colors.primary },
  dayNum: { fontFamily: fonts.body, fontSize: 16, lineHeight: 18, color: colors.text },
  dayNumOn: { color: colors.textOnPrimary, fontFamily: fonts.bodyBold },
  dots: { flexDirection: 'row', gap: 3, height: 5 },
  dot: { width: 5, height: 5, borderRadius: 3 },
  top: { paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.sm, width: '100%', maxWidth: 1120, alignSelf: 'center' },
  list: { padding: space.lg, paddingBottom: space.xxl, gap: space.lg, width: '100%', maxWidth: 680, alignSelf: 'center' },
  listWide: { flexDirection: 'row', alignItems: 'flex-start', maxWidth: 1120 },
  monthCol: { gap: space.md },
  calCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.sm, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
  dayPanel: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  goldRule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.gold, opacity: 0.55, marginHorizontal: space.lg },
  bookBtn: { flexDirection: 'row', alignItems: 'center', gap: 2, borderWidth: 1, borderColor: colors.primary, borderRadius: radius.pill,
    paddingHorizontal: 12, minHeight: 34, marginLeft: space.sm },
  bookText: { color: colors.textSoft, fontFamily: fonts.bodyBold, fontSize: 14 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg, justifyContent: 'center' },
  dayHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.md },
  nav: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.sm, paddingVertical: space.xs },
  arrow: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cream },
  todayBtn: { paddingHorizontal: 14, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.primary, marginTop: 4 },
  todayText: { color: colors.textSoft, fontFamily: fonts.bodyBold, fontSize: 14 },
});
