// The safety word. Anything that changes or removes a lot at once (bulk actions, deleting a client,
// editing a booking) asks for it typed in capitals, then Enter. One place, so it's the same everywhere.
export const SAFETY_WORD = 'MELT AWAYS';

/** Typed exactly, in capitals. "melt aways" (lower case) doesn't count, so it can't happen by accident. */
export const safetyWordOk = (typed: string) => typed.trim().replace(/\s+/g, ' ') === SAFETY_WORD;
