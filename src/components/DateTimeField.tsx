import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import { createElement } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Text } from './AppText';
import { colors, fonts, radius, touch } from '../lib/theme';

type Props = { value: Date; onChange: (d: Date) => void };

// Every 15 minutes of the day, as minutes after midnight
const TIMES = Array.from({ length: 96 }, (_, i) => i * 15);
const label12 = (m: number) => format(new Date(2000, 0, 1, Math.floor(m / 60), m % 60), 'h:mm a');

// Pick a date and time. Shows the choice in plain words, e.g. "Tue 28 Oct 2026, 2:30 PM".
export default function DateTimeField({ value, onChange }: Props) {
  if (Platform.OS === 'web') {
    // The browser's own date-and-time box shows 24-hour time on many phones, so the time is our own list
    // in 12-hour form (2:30 PM), every 15 minutes. The date box only shows a date.
    const mins = value.getHours() * 60 + Math.round(value.getMinutes() / 15) * 15;
    const box = { flex: 1, border: 'none', outline: 'none', fontSize: 17, fontFamily: fonts.body,
      color: colors.text, backgroundColor: 'transparent', minHeight: 40, minWidth: 0 };
    return (
      <View style={s.box}>
        <Ionicons name="calendar-outline" size={20} color={colors.textSoft} />
        {createElement('input', {
          type: 'date',
          value: format(value, 'yyyy-MM-dd'),
          'aria-label': 'Date',
          onChange: (e: any) => {
            if (!e.target.value) return;
            const d = new Date(e.target.value + 'T00:00');
            d.setHours(value.getHours(), value.getMinutes(), 0, 0);
            onChange(d);
          },
          style: box,
        })}
        {createElement('select', {
          value: String(mins),
          'aria-label': 'Time',
          onChange: (e: any) => {
            const m = Number(e.target.value);
            const d = new Date(value);
            d.setHours(Math.floor(m / 60), m % 60, 0, 0);
            onChange(d);
          },
          style: { ...box, flex: 'none', width: 120 },
        }, TIMES.map((m) => createElement('option', { key: m, value: String(m) }, label12(m))))}
      </View>
    );
  }
  if (Platform.OS === 'ios') {
    return (
      <View style={[s.box, { justifyContent: 'flex-start' }]}>
        <DateTimePicker value={value} mode="datetime" minuteInterval={15} accentColor={colors.primary}
          onChange={(_, d) => d && onChange(d)} />
      </View>
    );
  }
  // Android: open the date dialog, then the time dialog
  const open = () => DateTimePickerAndroid.open({
    value, mode: 'date',
    onChange: (e, d) => {
      if (e.type !== 'set' || !d) return;
      DateTimePickerAndroid.open({
        value: d, mode: 'time', is24Hour: false,
        onChange: (e2, t) => { if (e2.type === 'set' && t) onChange(t); },
      });
    },
  });
  return (
    <Pressable onPress={open} style={s.box} accessibilityRole="button" accessibilityLabel="Change date and time">
      <Ionicons name="calendar-outline" size={20} color={colors.textSoft} />
      <Text style={s.text}>{format(value, 'EEE d MMM yyyy, h:mm a')}</Text>
      <Text style={s.change}>Change</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, minHeight: touch.min + 6 },
  text: { flex: 1, fontSize: 17 },
  change: { color: colors.textSoft, fontFamily: fonts.bodyBold, fontSize: 15 },
});
