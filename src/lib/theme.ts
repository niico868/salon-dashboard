// Melt Aways brand: colours taken from meltawaysspa.com's design system.
// Every colour, font, size and spacing in the app comes from here.

export const C = {
  primary: '#9D3438',     // rose-red: buttons, links and the one thing to tap on each screen
  primaryDeep: '#6E2427', // pressed / emphasis
  rose: '#E3B8B7',        // soft pink accents
  blush: '#F8E6E4',       // light rose fills (selected items, chips)
  cream: '#F7F0EA',       // cream panels that sit against the white page (sidebar, number cards)
  bg: '#FFFFFF',          // the page: clean white
  ink: '#1D1A19',
  heading: '#3B2A26',     // espresso: every heading (font C: Playfair Display italic). Never red on the page.         // body text
  taupe: '#5E504E',       // secondary text
  muted: '#6F605E',       // hints and labels (dark enough to read easily)
  border: '#EEE4DF',      // hairlines between things
  gold: '#B08D57',        // very fine accents only: thin rules, the active-page mark, avatar rings
  green: '#2A732E',       // money received (deep enough to read on its light green chip)
  danger: '#B00020',
};

// Two font families only: Playfair Display for titles, Lato for everything else.
// (The Lora and Great Vibes names still point at Lato/Playfair so older code keeps working.)
export const F = {
  script: 'PlayfairDisplay_600SemiBold',
  title: 'PlayfairDisplay_600SemiBoldItalic', // screen titles and headings (italic, font choice C)
  titleBold: 'PlayfairDisplay_700Bold',
  body: 'Lato_400Regular',
  bodyMedium: 'Lato_500Medium',
  bodySemi: 'Lato_600SemiBold',
  bodyBold: 'Lato_700Bold',
  detail: 'Lato_400Regular',
  detailMedium: 'Lato_500Medium',
  detailSemi: 'Lato_600SemiBold',
};

export const colors = {
  primary: C.primary,
  primaryDeep: C.primaryDeep,
  primaryBright: '#B8434A',
  rose: C.rose,
  blush: C.blush,
  cream: C.cream,
  background: C.bg,
  surface: '#FFFFFF',
  text: C.ink,
  heading: C.heading,
  textSoft: C.taupe,
  textMuted: C.muted,
  textOnPrimary: '#FFFFFF',
  placeholder: '#7F706E',   // example text in empty boxes: lighter than typed text, still easy to read
  border: C.border,
  gold: C.gold,
  success: C.green,
  successBg: '#E6F2E6',
  warning: '#9A5B00',
  warningBg: '#FBEFD9',
  danger: C.danger,
  dangerBg: '#FBE4E6',
  neutral: '#6B6B6B',
  neutralBg: '#EFEDEC',
  chartReceived: '#A8834F', // collected money: warm gold at the bottom of each bar
  chartDue: '#D9C7B4',      // still to collect: soft sand on top
  // Money rows: a hint of colour joins a label on the left to its amount on the right
  collect: '#B3261E',       // still to collect / owed (red, 5.9:1 on its band)
  collectBg: '#FDF1F1',
  collectLine: '#E4A0A4',
  earnedBg: '#F0F7F0',      // money taken (text uses success green, 5.4:1 on this band)
  earnedLine: '#9CCB9F',
  closedDay: '#7F706E',     // calendar dates when the salon is closed (still tappable)
  outsideMonth: '#A89997',  // calendar dates from the next or previous month
  freeBg: '#F3F9EE',        // free time in the day view
  freeBorder: '#A5D6A7',
  freeText: '#3E7B27',
  gridHalf: '#F6EEEC',      // half-hour line in the day view
  whatsappBg: '#E3F4E7',
  whatsappText: '#1E7A3C',
  overlay: 'rgba(29,26,25,0.45)',
};

export const fonts = {
  script: F.script,
  heading: F.title,
  title: F.titleBold,
  body: F.body,
  bodyMedium: F.bodyMedium,
  bodySemi: F.bodySemi,
  bodyBold: F.bodyBold,
  // Signature pairing: Great Vibes welcome, Playfair headings, Lora details, Lato for money,
  // times, buttons and anything typed, because Lato's numbers sit level and line up in columns
  detail: F.detail,
  detailMedium: F.detailMedium,
  detailSemi: F.detailSemi,
};

// Sizes are a little larger than usual so everything is easy to read at a glance
export const type = {
  greeting: { fontFamily: fonts.heading, fontSize: 30, lineHeight: 36, color: colors.heading },
  title: { fontFamily: fonts.heading, fontSize: 26, lineHeight: 32, color: colors.heading, fontVariant: ['lining-nums'] as ('lining-nums')[] },
  heading: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 26, color: colors.heading, fontVariant: ['lining-nums'] as ('lining-nums')[] },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: colors.text },
  bodyStrong: { fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 24, color: colors.text },
  label: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20, color: colors.textMuted },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.textMuted },
  // Lato, because Playfair's old-style numerals make 0.00 look like o.oo
  number: { fontFamily: fonts.bodyBold, fontSize: 24, lineHeight: 30, color: colors.text },
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 32 };
export const radius = { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 };

// Wider than this, the app shows the left sidebar instead of the bottom tabs
export const WIDE = 900;
export const touch = { min: 48 };   // smallest comfortable tap target

// Minimal: cards are mostly drawn by a hairline border, with only a whisper of shadow
export const shadow = {
  card: {
    shadowColor: '#8A5A3C', shadowOpacity: 0.07, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 2,
  },
  raised: {
    shadowColor: '#6E2427', shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 6,
  },
};

export const motion = { fast: 150, normal: 260, stagger: 60, countUp: 300 };

export const brand = { name: 'Melt Aways', ownerName: 'Krystal' };

// Salon opening hours (24-hour clock). The day view counts free time inside these.
export const hours = { open: 10, close: 16, days: [2, 3, 4, 5, 6] };  // days: Tuesday to Saturday (0 = Sunday)
