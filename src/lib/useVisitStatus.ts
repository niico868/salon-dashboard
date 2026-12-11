import { format } from 'date-fns';
import { router } from 'expo-router';
import { Alert } from 'react-native';
import { useToast } from '../components/Toast';
import { haptic } from './motion';
import { cancelAppointmentReminder, scheduleAppointmentReminder } from './notifications';
import { T, TREATMENT, type TreatmentStatus } from './statuses';
import { supabase } from './supabase';
import type { AppointmentBalance } from './types';

// Changing a visit's treatment status, the same way from every screen (the visit page, swiping a
// row, long-pressing a row). Statuses send emails, so the rules live in one place:
//  - Cancelled asks first, because the client gets a "booking cancelled" email.
//  - Done and No-show can be undone for 5 seconds (aftercare waits a minute, so Undo always wins).
//  - Done on a visit that is still Unpaid goes straight to Take payment.
export function useVisitStatus(onChanged: () => void) {
  const toast = useToast();

  async function set(a: AppointmentBalance, status: TreatmentStatus) {
    const { error } = await supabase.from('appointments').update({ status }).eq('id', a.id);
    if (error) return Alert.alert('Update failed', error.message);
    if (status === T.awaiting) await scheduleAppointmentReminder(a.id, a.client_name, a.service_name, new Date(a.starts_at));
    else await cancelAppointmentReminder(a.id);
    const word = status === T.awaiting ? `Back to ${TREATMENT.booked.label}`
      : status === T.cancelled ? 'Booking cancelled' : `${a.client_name.split(' ')[0]}: ${TREATMENT[status].label}`;
    if (status === T.done || status === T.noShow) {
      haptic.success();
      toast.show(word, { duration: 5000, action: { label: 'Undo', onPress: () => set({ ...a, status }, T.awaiting) } });
    } else toast.show(word);
    onChanged();
    if (status === T.done && Number(a.price) > 0 && Number(a.balance) > 0) router.push(`/payment/new?appointmentId=${a.id}`);
  }

  function pick(a: AppointmentBalance, status: TreatmentStatus) {
    if (status === a.status) return;
    if (status !== T.cancelled) return set(a, status);
    haptic.warning();
    Alert.alert('Cancel this booking?', `${a.client_name} · ${format(new Date(a.starts_at), 'EEE d MMM, h:mm a')}\nThey will get a "booking cancelled" email.`, [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Cancel booking', style: 'destructive', onPress: () => set(a, T.cancelled) },
    ]);
  }

  return { pick };
}
