const MAX_NAME_LENGTH = 200;
const FALLBACK_NAME = 'document.pdf';

const UNSAFE_CHARACTERS = new Set('<>:"|?*');

function isSafeCharacter(character: string): boolean {
  const code = character.charCodeAt(0);
  return code > 0x1f && code !== 0x7f && !UNSAFE_CHARACTERS.has(character);
}

export function sanitizeFileName(raw: string): string {
  const withoutFolders = raw.split(/[/\\]/).pop() ?? '';
  const cleaned = [...withoutFolders.normalize('NFC')]
    .filter(isSafeCharacter)
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '');

  if (!cleaned) return FALLBACK_NAME;
  if (cleaned.length <= MAX_NAME_LENGTH) return cleaned;
  return shortenKeepingExtension(cleaned, MAX_NAME_LENGTH);
}

function shortenKeepingExtension(name: string, maxLength: number): string {
  const dot = name.lastIndexOf('.');
  const extension = dot > 0 && name.length - dot <= 10 ? name.slice(dot) : '';
  return name.slice(0, maxLength - extension.length) + extension;
}
