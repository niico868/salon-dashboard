// The client pictures: illustrated, circular portraits that ship inside the app (assets/avatars/).
// Each client stores just the id (clients.avatar_id, e.g. "f07"), like a coat-check ticket: the
// database keeps the small ticket, the app keeps the coats. Add more by dropping a 288x288 .webp in
// assets/avatars/ and a line below (f.. = woman, m.. = man). Never reuse or renumber an id.

export type AvatarGender = 'female' | 'male';
export type AvatarItem = { id: string; gender: AvatarGender; source: number };

export const AVATARS: AvatarItem[] = [
  { id: 'f01', gender: 'female', source: require('../../assets/avatars/f01.webp') },
  { id: 'f02', gender: 'female', source: require('../../assets/avatars/f02.webp') },
  { id: 'f03', gender: 'female', source: require('../../assets/avatars/f03.webp') },
  { id: 'f04', gender: 'female', source: require('../../assets/avatars/f04.webp') },
  { id: 'f05', gender: 'female', source: require('../../assets/avatars/f05.webp') },
  { id: 'f06', gender: 'female', source: require('../../assets/avatars/f06.webp') },
  { id: 'f07', gender: 'female', source: require('../../assets/avatars/f07.webp') },
  { id: 'f08', gender: 'female', source: require('../../assets/avatars/f08.webp') },
  { id: 'f09', gender: 'female', source: require('../../assets/avatars/f09.webp') },
  { id: 'f10', gender: 'female', source: require('../../assets/avatars/f10.webp') },
  { id: 'f11', gender: 'female', source: require('../../assets/avatars/f11.webp') },
  { id: 'f12', gender: 'female', source: require('../../assets/avatars/f12.webp') },
  { id: 'f13', gender: 'female', source: require('../../assets/avatars/f13.webp') },
  { id: 'f14', gender: 'female', source: require('../../assets/avatars/f14.webp') },
  { id: 'f15', gender: 'female', source: require('../../assets/avatars/f15.webp') },
  { id: 'f16', gender: 'female', source: require('../../assets/avatars/f16.webp') },
  { id: 'f17', gender: 'female', source: require('../../assets/avatars/f17.webp') },
  { id: 'f18', gender: 'female', source: require('../../assets/avatars/f18.webp') },
  { id: 'f19', gender: 'female', source: require('../../assets/avatars/f19.webp') },
  { id: 'f20', gender: 'female', source: require('../../assets/avatars/f20.webp') },
  { id: 'f21', gender: 'female', source: require('../../assets/avatars/f21.webp') },
  { id: 'f22', gender: 'female', source: require('../../assets/avatars/f22.webp') },
  { id: 'm01', gender: 'male', source: require('../../assets/avatars/m01.webp') },
  { id: 'm02', gender: 'male', source: require('../../assets/avatars/m02.webp') },
  { id: 'm03', gender: 'male', source: require('../../assets/avatars/m03.webp') },
  { id: 'm04', gender: 'male', source: require('../../assets/avatars/m04.webp') },
  { id: 'm05', gender: 'male', source: require('../../assets/avatars/m05.webp') },
  { id: 'm06', gender: 'male', source: require('../../assets/avatars/m06.webp') },
];

/** The plain, no-gender picture (drawn in Avatar.tsx). */
export const NEUTRAL_ID = 'n00';

export const avatarById = (id: string | null | undefined) => AVATARS.find((a) => a.id === id);
