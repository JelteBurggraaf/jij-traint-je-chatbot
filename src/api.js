/**
 * Non-streaming bot call. Returns the full response as a string.
 * Used for the assembly step where we need the complete output before acting on it.
 */
export async function fetchBot({ systemPrompt, history = [], userInput, maxTokens = 600 }) {
  const res = await fetch('/api/chat/stream', {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ systemPrompt, history, userInput, maxTokens }),
  })
  if (!res.ok) throw new Error(`Server ${res.status}`)

  const reader  = res.body.getReader()
  const decoder = new TextDecoder()
  let   text    = ''
  let   buf     = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buf += decoder.decode(value, { stream: true })
    const lines = buf.split('\n')
    buf = lines.pop()
    for (const line of lines) {
      if (!line.startsWith('data: ')) continue
      try {
        const data = JSON.parse(line.slice(6))
        if (data.chunk) text += data.chunk
      } catch { /* skip malformed */ }
    }
  }
  return text
}

/**
 * Stream a bot response via SSE.
 * Calls onChunk for each text fragment, onDone when complete, onError on failure.
 * Returns an AbortController so the caller can cancel mid-stream.
 */
export function streamBot({ systemPrompt, history = [], userInput, maxTokens, onChunk, onDone, onError }) {
  const ctrl = new AbortController()

  ;(async () => {
    try {
      const res = await fetch('/api/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify({ systemPrompt, history, userInput, maxTokens }),
      })

      if (!res.ok) throw new Error(`Server ${res.status}`)

      const reader  = res.body.getReader()
      const decoder = new TextDecoder()
      let   buf     = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buf += decoder.decode(value, { stream: true })
        const lines = buf.split('\n')
        buf = lines.pop()

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          try {
            const payload = JSON.parse(line.slice(6))
            if (payload.error) throw new Error(payload.error)
            if (payload.chunk) onChunk?.(payload.chunk)
            if (payload.done)  { onDone?.(); return }
          } catch (e) {
            if (e.message !== 'Unexpected end of JSON input') throw e
          }
        }
      }
      onDone?.()
    } catch (err) {
      if (err.name !== 'AbortError') onError?.(err.message)
    }
  })()

  return ctrl
}
