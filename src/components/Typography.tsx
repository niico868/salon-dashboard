import { Text, TextProps } from 'react-native';
import { type } from '../lib/theme';

// Brand text styles. Use these instead of plain <Text> so fonts stay consistent.
// Titles and headings tell screen readers they are headings, so Krystal (or anyone using
// VoiceOver / TalkBack) can jump from section to section.
const make = (style: object, name: string, role?: TextProps['accessibilityRole']) => {
  const C = ({ style: extra, ...rest }: TextProps) => <Text accessibilityRole={role} style={[style, extra]} {...rest} />;
  C.displayName = name;
  return C;
};

export const Greeting = make(type.greeting, 'Greeting');       // Great Vibes script
export const Title = make(type.title, 'Title', 'header');                // Playfair Bold: screen titles
export const Heading = make(type.heading, 'Heading', 'header');          // Playfair SemiBold: section headings
export const Body = make(type.body, 'Body');                   // Lato: everyday text
export const BodyStrong = make(type.bodyStrong, 'BodyStrong');
export const Label = make(type.label, 'Label');                // small grey labels above values
export const Small = make(type.small, 'Small');
