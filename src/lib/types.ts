import type { PaymentStatus, TreatmentStatus } from './statuses';

export type Service = { id: string; name: string; category: string; price: number; duration_min: number; active: boolean };
export type Client = { id: string; full_name: string; phone: string | null; email: string | null; birthday: string | null;
  preferences: string | null; notes: string | null; follow_up_date: string | null; follow_up_note: string | null;
  marketing_opt_in?: boolean; emails_off?: boolean; avatar_id?: string | null; gender?: 'female' | 'male' | null };
export type MessageKind = 'reminder_2d' | 'reminder_1d' | 'moved' | 'cancelled' | 'aftercare' | 'checkin_1w' | 'rebook_1m' | 'rebook_2m' | 'birthday';
export type ClientMessage = { id: string; kind: MessageKind; channel: 'email' | 'whatsapp';
  status: 'sent' | 'failed' | 'test'; error: string | null; created_at: string };
/** Same as TreatmentStatus in statuses.ts (the fixed list). */
export type AppointmentStatus = TreatmentStatus;
export type Appointment = { id: string; client_id: string; service_id: string | null; service_name: string; price: number;
  starts_at: string; ends_at: string; status: AppointmentStatus; notes: string | null; created_at?: string };
export type AppointmentBalance = Appointment & { client_name: string; paid: number; balance: number };
export type Payment = { id: string; appointment_id: string | null; client_id: string | null; amount: number;
  method: 'cash' | 'card' | 'transfer' | 'online'; status: PaymentStatus;
  paid_at: string | null; reference: string | null; payment_url: string | null; note: string | null };
export type Enquiry = { id: string; client_id: string | null; name: string; phone: string | null; email: string | null;
  source: 'contact' | 'consultation' | 'treatment-finder' | 'visit' | 'other'; message: string;
  status: 'new' | 'done'; created_at: string; handled_at: string | null };
