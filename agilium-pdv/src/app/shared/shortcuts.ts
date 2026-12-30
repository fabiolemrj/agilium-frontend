export function normalizeShortcut(event: KeyboardEvent): string {
  const key = event.key;
  if (key === undefined || key.length === 0) {
    return '';
  }

  if (/^F([1-9]|1[0-2])$/.test(key)) {
    return key.toUpperCase();
  }

  if (event.ctrlKey && !event.altKey && !event.metaKey && /^[0-9]$/.test(key)) {
    return `CTRL+${key}`;
  }

  return '';
}

export function addShortcutListener(
  handler: (event: KeyboardEvent) => void,
): () => void {
  const listener = (event: KeyboardEvent): void => handler(event);
  document.addEventListener('keydown', listener, true);
  return () => document.removeEventListener('keydown', listener, true);
}
