export const TTD = (n: number) =>
  'TT$' + n.toLocaleString('en-TT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Shorter money for chips and buttons: TT$450 (cents only when there are some). */
export const TTDshort = (n: number) =>
  'TT$' + n.toLocaleString('en-TT', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
