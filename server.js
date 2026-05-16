import express from 'express'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app  = express()
const PORT = 3001

const OLLAMA_URL   = process.env.OLLAMA_URL   || 'http://localhost:11434'
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'llama3'

app.use(express.json({ limit: '10mb' }))

// --- Streaming endpoint (SSE) ---
app.post('/api/chat/stream', async (req, res) => {
  const { systemPrompt, history = [], userInput, maxTokens } = req.body

  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')
  res.flushHeaders()

  const send = (payload) => res.write(`data: ${JSON.stringify(payload)}\n\n`)

  try {
    const messages = [...history, { role: 'user', content: userInput }]

    const ollamaRes = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model:   OLLAMA_MODEL,
        stream:  true,
        system:  systemPrompt || '',
        messages,
        options: { num_predict: maxTokens ?? 220 },
      })
    })

    if (!ollamaRes.ok) throw new Error(`Ollama ${ollamaRes.status}`)

    const reader  = ollamaRes.body.getReader()
    const decoder = new TextDecoder()
    let   buf     = ''

    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      buf += decoder.decode(value, { stream: true })
      const lines = buf.split('\n')
      buf = lines.pop()

      for (const line of lines) {
        if (!line.trim()) continue
        try {
          const data = JSON.parse(line)
          if (data.message?.content) send({ chunk: data.message.content })
          if (data.done)             send({ done: true })
        } catch { /* skip malformed line */ }
      }
    }

    send({ done: true })
    res.end()
  } catch (err) {
    console.error('[Ollama]', err.message)
    send({ error: err.message })
    res.end()
  }
})

// Serve built React app in production
app.use(express.static(path.join(__dirname, 'dist')))
app.get('*', (_, res) => res.sendFile(path.join(__dirname, 'dist', 'index.html')))

app.listen(PORT, () => {
  console.log(`\n  API  → http://localhost:${PORT}`)
  console.log(`  Ollama model: ${OLLAMA_MODEL}\n`)
})
