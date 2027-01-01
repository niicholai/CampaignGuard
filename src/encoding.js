export function decodeUtf8Bytes(input) {
  const bytes =
    input instanceof Uint8Array
      ? input
      : input instanceof ArrayBuffer
        ? new Uint8Array(input)
        : new Uint8Array(input?.buffer ?? input ?? [])
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    return { ok: true, text }
  } catch {
    return {
      ok: false,
      error: {
        code: 'INVALID_UTF8',
        message:
          'The selected file is not valid UTF-8. Re-export it as UTF-8 and try again.',
      },
    }
  }
}
