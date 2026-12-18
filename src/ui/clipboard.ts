/** true po udanym navigator.clipboard.writeText(text); false, gdy API brak albo zapis odrzucony. Nigdy nie rzuca. */
export function copyText(text: string): Promise<boolean> {
  if (typeof navigator === 'undefined' || typeof navigator.clipboard?.writeText !== 'function') {
    return Promise.resolve(false);
  }

  try {
    return navigator.clipboard.writeText(text).then(
      () => true,
      () => false,
    );
  } catch {
    return Promise.resolve(false);
  }
}
