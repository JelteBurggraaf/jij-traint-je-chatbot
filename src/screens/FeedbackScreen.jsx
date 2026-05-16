import { useState, useEffect, useRef, Fragment } from 'react'
import { streamBot, fetchBot } from '../api'
import {
  buildPrompt, buildSeedHistory, wrapInput,
  buildChatUserMessage, buildAssemblySystemPrompt, buildAssemblyUserPrompt,
} from '../prompts'
import { CONFIG } from '../config'

function Loading() {
  return (
    <div className="loading">
      <div className="ld" /><div className="ld" /><div className="ld" />
    </div>
  )
}

// ── Bot column ────────────────────────────────────────────────
function BotColumn({
  side, name, initialText, initialDone,
  messages, streamText, typing,
  input, setInput, onSend, onPick,
  chosen, bothDone, locked, rexQuit, maxReached,
}) {
  const isBo     = side === 'left'
  const isChosen = chosen === side
  const isRejected = chosen && !isChosen
  const canChat  = bothDone && !locked && !maxReached && !rexQuit
  const canPick  = bothDone && !locked && !rexQuit

  const visibleMessages = [
    ...messages,
    ...(typing ? [{ role: 'assistant', content: streamText }] : []),
  ]

  const handleKey = e => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); onSend() }
  }

  return (
    <div className={`col ${isBo ? 'col-bo' : 'col-rex'} ${isChosen ? 'chosen' : ''} ${isRejected ? 'rejected' : ''}`}>
      <div className="bot-card">
        <div className="bot-name">{name}</div>

        <div className="bot-text">
          {initialText || (!initialDone && <Loading />)}
        </div>

        {visibleMessages.length > 0 && (
          <>
            <div className="chat-divider" />
            <div className="chat-thread">
              {visibleMessages.map((msg, i) => (
                <div key={i} className={`chat-msg ${msg.role}`}>
                  <div className="chat-bubble">
                    {msg.content || <Loading />}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {canChat && (
          <div className="chat-input-row">
            <textarea
              placeholder="Stel een vraag…"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKey}
              rows={1}
            />
            <button
              className="chat-send"
              onClick={onSend}
              disabled={!input.trim() || typing}
            >↑</button>
          </div>
        )}

        {canPick && (
          <button className="pick-btn" onClick={onPick}>
            Kies {name}
          </button>
        )}
      </div>
    </div>
  )
}

// ── Main screen ───────────────────────────────────────────────
export function FeedbackScreen({ state, dispatch }) {
  // Initial streaming
  const [boText,  setBoText]  = useState('')
  const [rexText, setRexText] = useState('')
  const [boDone,  setBoDone]  = useState(false)
  const [rexDone, setRexDone] = useState(false)
  const [error,   setError]   = useState(null)
  const boFinal  = useRef('')
  const rexFinal = useRef('')

  // Chat threads
  const [boMessages,    setBoMessages]    = useState([])
  const [rexMessages,   setRexMessages]   = useState([])
  const [boStreamText,  setBoStreamText]  = useState('')
  const [rexStreamText, setRexStreamText] = useState('')
  const [boInput,  setBoInput]  = useState('')
  const [rexInput, setRexInput] = useState('')
  const [boTyping,  setBoTyping]  = useState(false)
  const [rexTyping, setRexTyping] = useState(false)
  const chatCtrl = useRef(null)

  // Picking & assembly
  const [chosen,        setChosen]        = useState(null)
  const [assembling,    setAssembling]    = useState(false)
  const [revisedDraft,  setRevisedDraft]  = useState('')
  const [assemblyFailed, setAssemblyFailed] = useState(false)

  // ── Fire initial parallel streams ──────────────────────────
  useEffect(() => {
    let aborted = false

    const boWrapped  = wrapInput(state.currentDraft, 'left',  state.previousDraft)
    const rexWrapped = wrapInput(state.currentDraft, 'right', state.previousDraft)
    const boSeed     = buildSeedHistory('left',  state.left.level)
    const rexSeed    = buildSeedHistory('right', state.right.level)

    const boCtrl = streamBot({
      systemPrompt: buildPrompt('left', state),
      history:      [...boSeed, ...state.left.history],
      userInput:    boWrapped,
      onChunk: c => { if (!aborted) { boFinal.current += c;  setBoText(t => t + c) } },
      onDone:  ()  => { if (!aborted) setBoDone(true) },
      onError: msg => { if (!aborted) { setError(msg); setBoDone(true) } },
    })

    const rexCtrl = streamBot({
      systemPrompt: buildPrompt('right', state),
      history:      [...rexSeed, ...state.right.history],
      userInput:    rexWrapped,
      onChunk: c => { if (!aborted) { rexFinal.current += c; setRexText(t => t + c) } },
      onDone:  ()  => { if (!aborted) setRexDone(true) },
      onError: msg => { if (!aborted) { setError(msg); setRexDone(true) } },
    })

    return () => {
      aborted = true
      boCtrl.abort()
      rexCtrl.abort()
      chatCtrl.current?.abort()
    }
  }, [])

  const bothDone = boDone && rexDone
  const rexQuit  = state.right.level >= CONFIG.maxLevel
  const locked   = !!chosen || rexQuit

  // ── Send a chat message to one bot ─────────────────────────
  const sendChat = (side) => {
    const isBo    = side === 'left'
    const input   = (isBo ? boInput : rexInput).trim()
    const typing  = isBo ? boTyping : rexTyping
    const msgs    = isBo ? boMessages : rexMessages
    const userCount = msgs.filter(m => m.role === 'user').length

    if (!input || typing || userCount >= CONFIG.maxChatExchanges) return

    ;(isBo ? setBoInput : setRexInput)('')
    ;(isBo ? setBoTyping : setRexTyping)(true)
    ;(isBo ? setBoStreamText : setRexStreamText)('')

    const newUserMsg = { role: 'user', content: input }
    ;(isBo ? setBoMessages : setRexMessages)(prev => [...prev, newUserMsg])

    // Build full history for this chat turn
    const sideState    = state[isBo ? 'left' : 'right']
    const initialResp  = isBo ? boFinal.current : rexFinal.current
    const history = [
      ...sideState.history,
      { role: 'user',      content: wrapInput(state.currentDraft, side, state.previousDraft) },
      { role: 'assistant', content: initialResp },
      ...msgs, // previous chat exchanges this round
    ]

    let streaming = ''
    chatCtrl.current?.abort()
    chatCtrl.current = streamBot({
      systemPrompt: buildPrompt(side, state),
      history,
      userInput:    buildChatUserMessage(input, side, state),
      maxTokens:    80,
      onChunk: c => {
        streaming += c
        ;(isBo ? setBoStreamText : setRexStreamText)(streaming)
      },
      onDone: () => {
        ;(isBo ? setBoMessages : setRexMessages)(prev => [
          ...prev,
          { role: 'assistant', content: streaming },
        ])
        ;(isBo ? setBoStreamText : setRexStreamText)('')
        ;(isBo ? setBoTyping    : setRexTyping)(false)
      },
      onError: () => {
        ;(isBo ? setBoStreamText : setRexStreamText)('')
        ;(isBo ? setBoTyping    : setRexTyping)(false)
      },
    })
  }

  // ── Pick a bot, trigger assembly ───────────────────────────
  const pick = async (side) => {
    if (!bothDone || chosen || rexQuit) return
    setChosen(side)

    const isBo      = side === 'left'
    const chatMsgs  = isBo ? boMessages : rexMessages
    const initialResp = isBo ? boFinal.current : rexFinal.current

    if (chatMsgs.length === 0) {
      // No conversation — let user edit the draft manually
      setRevisedDraft(state.currentDraft)
      return
    }

    setAssembling(true)
    try {
      const result = await fetchBot({
        systemPrompt: buildAssemblySystemPrompt(),
        history:      [],
        userInput:    buildAssemblyUserPrompt(state.currentDraft, initialResp, chatMsgs),
      })
      setRevisedDraft(result.trim() || state.currentDraft)
    } catch {
      setRevisedDraft(state.currentDraft)
      setAssemblyFailed(true)
    }
    setAssembling(false)
  }

  // ── Submit revised draft ───────────────────────────────────
  const submit = () => {
    const draft = revisedDraft.trim()
    if (draft.length < 10) return
    dispatch({
      type:          'NEXT_ROUND',
      chosen,
      draft,
      leftResponse:  boFinal.current,
      rightResponse: rexFinal.current,
      leftChat:      boMessages,
      rightChat:     rexMessages,
    })
  }

  // ── Rex gave up — skip to end ──────────────────────────────
  const finishNow = () => {
    dispatch({
      type:          'FINISH',
      leftResponse:  boFinal.current,
      rightResponse: rexFinal.current,
      leftChat:      boMessages,
      rightChat:     rexMessages,
    })
  }

  const isLastRound  = state.round + 1 >= CONFIG.maxRounds
  const showAssembly = chosen && !rexQuit

  const assemblyLabel = assemblyFailed
    ? 'Kon de wijziging niet automatisch verwerken — pas je bio zelf aan.'
    : boMessages.length === 0 && rexMessages.length === 0
    ? 'Pas je bio aan op basis van de feedback:'
    : 'De coach heeft je bio bijgewerkt. Controleer en pas aan waar nodig:'

  return (
    <div className="screen screen-feedback">
      <div className="content-lg">

        <div className="progress-wrap">
          <div className="progress-steps">
            {Array.from({ length: CONFIG.maxRounds }, (_, i) => (
              <Fragment key={i}>
                {i > 0 && <div className={`progress-line ${i <= state.round ? 'done' : ''}`} />}
                <div className={`progress-dot ${i < state.round ? 'done' : i === state.round ? 'active' : ''}`}>
                  {i + 1}
                </div>
              </Fragment>
            ))}
          </div>
          <span className="progress-label">
            {!bothDone
              ? 'Coaches laden…'
              : rexQuit
              ? 'Experiment klaar'
              : chosen
              ? 'Verwerk feedback'
              : 'Stel een vraag of kies een coach'}
          </span>
        </div>

        {error && (
          <p style={{ color: 'red', marginBottom: '1rem', fontSize: '0.88rem' }}>
            Kon Ollama niet bereiken: {error}. Zorg dat Ollama draait op localhost:11434.
          </p>
        )}

        <div className={`cols ${chosen ? `chose-${chosen}` : ''}`}>
          <BotColumn
            side="left"
            name={CONFIG.leftBotName}
            initialText={boText}
            initialDone={boDone}
            messages={boMessages}
            streamText={boStreamText}
            typing={boTyping}
            input={boInput}
            setInput={setBoInput}
            onSend={() => sendChat('left')}
            onPick={() => pick('left')}
            chosen={chosen}
            bothDone={bothDone}
            locked={locked}
            rexQuit={rexQuit}
            maxReached={boMessages.filter(m => m.role === 'user').length >= CONFIG.maxChatExchanges}
          />
          <BotColumn
            side="right"
            name={CONFIG.rightBotName}
            initialText={rexText}
            initialDone={rexDone}
            messages={rexMessages}
            streamText={rexStreamText}
            typing={rexTyping}
            input={rexInput}
            setInput={setRexInput}
            onSend={() => sendChat('right')}
            onPick={() => pick('right')}
            chosen={chosen}
            bothDone={bothDone}
            locked={locked}
            rexQuit={rexQuit}
            maxReached={rexMessages.filter(m => m.role === 'user').length >= CONFIG.maxChatExchanges}
          />
        </div>

        {/* Rex gave up → end immediately */}
        {rexQuit && (
          <div className={`assembly-panel ${bothDone ? 'show' : ''}`}>
            <p className="assembly-label" style={{ fontStyle: 'italic' }}>
              Rex heeft het opgegeven. Het experiment is klaar.
            </p>
            <div className="row">
              <span />
              <button className="btn btn-primary" onClick={finishNow} disabled={!bothDone}>
                Bekijk je keuzes
              </button>
            </div>
          </div>
        )}

        {/* Assembly / review panel */}
        {showAssembly && (
          <div className="assembly-panel show">
            {assembling ? (
              <div className="assembly-loading">
                <Loading />
                <span>De coach verwerkt jullie gesprek…</span>
              </div>
            ) : (
              <>
                <p className="assembly-label">{assemblyLabel}</p>
                <textarea
                  rows={8}
                  value={revisedDraft}
                  onChange={e => setRevisedDraft(e.target.value)}
                />
                <div className="row">
                  <span />
                  <button
                    className="btn btn-primary"
                    onClick={submit}
                    disabled={revisedDraft.trim().length < 10}
                  >
                    {isLastRound ? 'Bekijk resultaat' : 'Volgende ronde'}
                  </button>
                </div>
              </>
            )}
          </div>
        )}

      </div>
    </div>
  )
}
