import { randomInt } from 'node:crypto';

// No 0/O, 1/I/L or 5/S, so a parent can read a code aloud or copy it from a
// phone screen without mistakes.
const alphabet = '234679ABCDEFGHJKMNPQRTUVWXYZ';

/** A new student code such as `K7QM-4X2P`. */
export function newStudentCode() {
  let code = '';
  for (let index = 0; index < 8; index += 1)
    code += alphabet[randomInt(alphabet.length)];
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

/**
 * Reads a code as people type it: any case, with or without the dash or
 * spaces. Returns null when it cannot be a student code.
 */
export function normalizeStudentCode(input: string) {
  const compact = input.toUpperCase().replace(/[\s-]/g, '');
  if (compact.length !== 8) return null;
  for (const character of compact)
    if (!alphabet.includes(character)) return null;
  return `${compact.slice(0, 4)}-${compact.slice(4)}`;
}

/** Shows enough of a nickname to confirm the right student, not all of it. */
export function maskedName(nickname: string | null | undefined) {
  const name = nickname?.trim();
  if (!name) return 'Student';
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part, index) =>
      index === 0 ? part : `${part.charAt(0).toUpperCase()}.`,
    )
    .join(' ');
}
