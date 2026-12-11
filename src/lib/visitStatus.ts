import { cancelAppointmentReminder, scheduleAppointmentReminder } from './notifications';
import { T, type TreatmentStatus } from './statuses';
import { supabase } from './supabase';

/**
 * Saves a visit's treatment status and keeps its phone reminder in step.
 * Statuses drive the client emails, so every screen and sheet saves them through here.
 * Returns an error message, or null when it worked.
 */
export async function saveVisitStatus(a: { id: string; client_name: string; service_name: string; starts_at: string },
  status: TreatmentStatus): Promise<string | null> {
  const { error } = await supabase.from('appointments').update({ status }).eq('id', a.id);
  if (error) return error.message;
  if (status === T.awaiting) await scheduleAppointmentReminder(a.id, a.client_name, a.service_name, new Date(a.starts_at));
  else await cancelAppointmentReminder(a.id);
  return null;
}
