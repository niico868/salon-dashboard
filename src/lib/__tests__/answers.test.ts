import { answersToText, isFormAnswers, parseAnswers } from '../answers';

declare const require: (id: string) => any;
declare const __dirname: string;

describe('parseAnswers', () => {
  it('splits the VIP form into one row per answer, without the heading', () => {
    const a = parseAnswers('VIP consultation request. Preferred contact: WhatsApp. Preferred time: 10:30 AM. Goals: Fat loss, Toning. Twice a week OK: Yes');
    expect(a).toEqual([
      { label: 'Preferred contact', value: 'WhatsApp' },
      { label: 'Preferred time', value: '10:30 AM' },
      { label: 'Goals', value: 'Fat loss, Toning' },
      { label: 'Twice a week OK', value: 'Yes' },
    ]);
  });

  it('accepts answers on separate lines too', () => {
    expect(parseAnswers('Suggested plan: Sculpt\nAge: 35-44\n')).toEqual([
      { label: 'Suggested plan', value: 'Sculpt' }, { label: 'Age', value: '35-44' },
    ]);
  });

  it('puts each health answer on its own line', () => {
    expect(parseAnswers('Location: Arima. Health: Pregnant? No; Recent surgery? Yes (knee)')[1])
      .toEqual({ label: 'Health', value: 'Pregnant? No\nRecent surgery? Yes (knee)' });
  });

  it('keeps sentences inside an answer together', () => {
    expect(parseAnswers('Concerns: Bad knee. Also asthma. Age: 40')).toEqual([
      { label: 'Concerns', value: 'Bad knee. Also asthma' }, { label: 'Age', value: '40' },
    ]);
  });

  it('treats a plain message as one answer', () => {
    const a = parseAnswers('Hi, do you have space Saturday? Thanks.\nAna');
    expect(a).toEqual([{ label: 'Message', value: 'Hi, do you have space Saturday? Thanks.\nAna' }]);
    expect(isFormAnswers(a)).toBe(false);
    expect(parseAnswers('')).toEqual([]);
  });

  it('turns answers back into readable note lines', () => {
    expect(answersToText(parseAnswers('Goals: Toning. Health: A? No; B? Yes')))
      .toBe('Goals: Toning\nHealth: A? No; B? Yes');
  });

  it('matches the copy the website-booking emails use', () => {
    // Jest runs in Node; the app's types don't include Node's, hence the plain require
    const { readFileSync } = require('fs');
    const read = (f: string): string => readFileSync(`${__dirname}/../../../${f}`, 'utf8');
    expect(read('supabase/functions/website-booking/answers.ts')).toBe(read('src/lib/answers.ts'));
  });
});
