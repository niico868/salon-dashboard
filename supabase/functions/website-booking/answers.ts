// Turns what a website form sent into readable "label / answer" pairs.
//
// The forms send their answers as one text, "Label: answer" parts joined by ". " or by new lines:
//   "VIP consultation request. Preferred contact: WhatsApp. Goals: Fat loss, Toning. Health: Pregnant? No; Surgery? Yes (knee)"
// becomes
//   Preferred contact | WhatsApp
//   Goals             | Fat loss, Toning
//   Health            | Pregnant? No
//                     | Surgery? Yes (knee)
//
// Text with no labels (a contact form message, a note typed by hand) comes back as one answer
// under `plain`, e.g. "Message".
//
// KEEP IN SYNC: supabase/functions/website-booking/answers.ts is a copy of this file for the
// emails (the function can't import from src/). A test fails if the two differ.

export type Answer = { label: string; value: string };

// A new part starts after ". " when the next words look like a label ("Preferred contact: ")
const NEXT_PART = /\.\s+(?=[A-Z][^:.\n]{0,60}:\s)/;
const LABELLED = /^([A-Z][^:\n]{0,60}):\s+([\s\S]+)$/;
// The first part of the VIP form only repeats what the form is
const HEADINGS = /^(vip )?consultation request$/i;

export function parseAnswers(text: string | null | undefined, plain = 'Message'): Answer[] {
  const parts = String(text ?? '')
    .split(/\r?\n/)
    .flatMap((line) => line.split(NEXT_PART))
    .map((p) => p.trim())
    .filter((p) => p && !HEADINGS.test(p.replace(/\.$/, '')));

  const out: Answer[] = [];
  for (const p of parts) {
    const m = LABELLED.exec(p);
    if (m) {
      // "a; b; c" lists (the health questions) read better one per line
      const value = m[2].replace(/\.$/, '').split(/;\s+/).map((v) => v.trim()).filter(Boolean).join('\n');
      out.push({ label: m[1].trim(), value });
    } else {
      const last = out[out.length - 1];
      if (last && last.label === plain) last.value += `\n${p}`; // keep free text together
      else out.push({ label: plain, value: p });
    }
  }
  return out;
}

// True when the text really was form answers (worth showing as a list), not just a sentence
export const isFormAnswers = (answers: Answer[], plain = 'Message') =>
  answers.filter((a) => a.label !== plain).length >= 2;

// Back to plain text, one "Label: answer" per line, e.g. for a client's notes
export const answersToText = (answers: Answer[]) =>
  answers.map((a) => `${a.label}: ${a.value.replace(/\n/g, '; ')}`).join('\n');
