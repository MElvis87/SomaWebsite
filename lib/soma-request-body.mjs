function requestError(message, status) {
  return Object.assign(new Error(message), { status });
}

export async function readJsonBody(request, { limit = 2 * 1024 * 1024, strict = false } = {}) {
  if (Number(request.headers.get('content-length')) > limit) {
    throw requestError('Request is too large.', 413);
  }

  const reader = request.body?.getReader();
  if (!reader && !strict) return {};

  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  if (reader) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel().catch(() => {});
        throw requestError('Request is too large.', 413);
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  }

  try {
    return JSON.parse(text);
  } catch {
    if (strict) throw requestError('Send a valid JSON request.', 400);
    return {};
  }
}
