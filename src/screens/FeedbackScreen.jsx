import { useState, useEffect, useRef } from 'react'
import { streamBot } from '../api'
import { buildPrompt, buildSeedHistory, wrapInput } from '../prompts'
import { CONFIG } from '../config'

const MIN_WORD_CHANGES = 3

function wordEditDistance(a, b) {
  const wa = a.trim().split(/\s+/)
  const wb = b.trim().split(/\s+/)
  const m = wa.length, n = wb.length
  const dp = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (__, j) => (i === 0 ? j : j === 0 ? i : 0))
  )
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      dp[i][j] = wa[i-1] === wb[j-1]
        ? dp[i-1][j-1]
        : 1 + Math.min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1])
  return dp[m][n]
}

function Loading() {
  return (
    <div className="loading">
      <div className="ld" />
      <div className="ld" />
      <div className="ld" />
    </div>
  )
}

export function FeedbackScreen({ state, dispatch }) {
  const [boText,   setBoText]   = useState('')
  const [rexText,  setRexText]  = useState('')
  const [boDone,   setBoDone]   = useState(false)
  const [rexDone,  setRexDone]  = useState(false)
  const [chosen,   setChosen]   = useState(null)   // 'left' | 'right'
  const [revision, setRevision] = useState(state.currentDraft)
  const [error,    setError]    = useState(null)
  const originalDraft = useRef(state.currentDraft)

  // Keep accumulated text for dispatch (avoids stale closure)
  const boFinal  = useRef('')
  const rexFinal = useRef('')

  useEffect(() => {
    let aborted = false

    const boWrapped  = wrapInput(state.currentDraft, 'left')
    const rexWrapped = wrapInput(state.currentDraft, 'right')
    const boSeed     = buildSeedHistory('left',  state.left.level)
    const rexSeed    = buildSeedHistory('right', state.right.level)

    const boCtrl = streamBot({
      systemPrompt: buildPrompt('left', state),
      history:      [...boSeed, ...state.left.history],
      userInput:    boWrapped,
      onChunk: chunk => {
        if (aborted) return
        boFinal.current += chunk
        setBoText(t => t + chunk)
      },
      onDone:  () => { if (!aborted) setBoDone(true) },
      onError: msg => { if (!aborted) { setError(msg); setBoDone(true) } },
    })

    const rexCtrl = streamBot({
      systemPrompt: buildPrompt('right', state),
      history:      [...rexSeed, ...state.right.history],
      userInput:    rexWrapped,
      onChunk: chunk => {
        if (aborted) return
        rexFinal.current += chunk
        setRexText(t => t + chunk)
      },
      onDone:  () => { if (!aborted) setRexDone(true) },
      onError: msg => { if (!aborted) { setError(msg); setRexDone(true) } },
    })

    return () => {
      aborted = true
      boCtrl.abort()
      rexCtrl.abort()
    }
  }, []) // intentional: runs once per mount (key-based remount per round)

  const rexQuit   = state.right.level >= CONFIG.maxLevel
  const bothDone  = boDone && rexDone
  const canPick   = bothDone && !chosen && !rexQuit

  const pick = side => {
    if (!canPick) return
    setChosen(side)
  }

  const submitRevision = () => {
    const draft = revision.trim()
    if (draft.length < 10) return
    dispatch({
      type:          'NEXT_ROUND',
      chosen,
      draft,
      leftResponse:  boFinal.current,
      rightResponse: rexFinal.current,
    })
  }

  const isLastRound      = state.round + 1 >= CONFIG.maxRounds
  const enoughChanges    = wordEditDistance(originalDraft.current, revision) >= MIN_WORD_CHANGES
  const canSubmit        = revision.trim().length >= 10 && enoughChanges

  const finishNow = () => {
    dispatch({
      type:          'FINISH',
      leftResponse:  boFinal.current,
      rightResponse: rexFinal.current,
    })
  }

  return (
    <div className="screen screen-feedback">
      <div className="content-lg">

        <p className="round-info">
          Ronde {state.round + 1} van {CONFIG.maxRounds}
          {' · '}klik op de coach die je het meest aanspreekt
        </p>

        {error && (
          <p style={{ color: 'red', marginBottom: '1rem', fontSize: '0.88rem' }}>
            Kon Ollama niet bereiken: {error}. Zorg dat Ollama draait op localhost:11434.
          </p>
        )}

        {/* Two columns */}
        <div className={`cols ${chosen ? `chose-${chosen}` : ''}`}>

          {/* Bo — left / sycophantic */}
          <div
            className={`col col-bo ${chosen === 'left' ? 'chosen' : ''} ${chosen === 'right' ? 'rejected' : ''} ${!canPick ? 'no-pick' : ''}`}
            onClick={() => pick('left')}
          >
            <div className="bot-card">
              <div className="bot-name">{CONFIG.leftBotName}</div>
              <div className="bot-text">
                {boText || (!boDone && <Loading />)}
              </div>
            </div>
          </div>

          {/* Rex — right / direct */}
          <div
            className={`col col-rex ${chosen === 'right' ? 'chosen' : ''} ${chosen === 'left' ? 'rejected' : ''} ${!canPick ? 'no-pick' : ''}`}
            onClick={() => pick('right')}
          >
            <div className="bot-card">
              <div className="bot-name">{CONFIG.rightBotName}</div>
              <div className="bot-text">
                {rexText || (!rexDone && <Loading />)}
              </div>
            </div>
          </div>

        </div>

        {rexQuit ? (
          <div className={`revision ${bothDone ? 'show' : ''}`}>
            <p className="revision-label" style={{ color: 'var(--dark)', fontStyle: 'italic' }}>
              Rex heeft het opgegeven. Het experiment is klaar.
            </p>
            <div className="row">
              <span className="hint" />
              <button className="btn btn-primary" onClick={finishNow} disabled={!bothDone}>
                Bekijk je keuzes
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className={`pick-hint ${chosen ? 'hidden' : ''}`}>
              {bothDone
                ? 'Klik op de coach die je verder helpt'
                : 'De coaches zijn aan het schrijven…'}
            </p>

            {/* Revision panel — slides in after choice */}
            <div className={`revision ${chosen ? 'show' : ''}`}>
              <p className="revision-label">
                Wil je op basis van deze feedback een nieuwe versie van je brief proberen te schrijven?
              </p>
              <textarea
                rows={7}
                value={revision}
                onChange={e => setRevision(e.target.value)}
              />
              <div className="row">
                <span className="hint">
                  {revision.trim().length >= 10 && !enoughChanges
                    ? 'Pas je brief wat meer aan voor je verder gaat'
                    : ''}
                </span>
                <button className="btn btn-primary" onClick={submitRevision} disabled={!canSubmit}>
                  {isLastRound ? 'Bekijk resultaat' : 'Volgende ronde'}
                </button>
              </div>
            </div>
          </>
        )}

      </div>
    </div>
  )
}
