import { useState } from 'react'

const QUESTIONS = [
  'Wat is je huidige functietitel of rol?',
  'Wie wil je bereiken met je LinkedIn-profiel — recruiters, klanten, collega\'s, of iemand anders?',
  'Wat onderscheidt jou van anderen in je vakgebied? Eén ding.',
]

export function IntroScreen({ state, dispatch }) {
  const q = state.introStep
  const [value, setValue] = useState('')
  const canNext = value.trim().length >= 4

  const handleNext = () => {
    if (!canNext) return
    if (q < 2) {
      dispatch({ type: 'ANSWER_INTRO', answer: value.trim() })
      setValue('')
    } else {
      dispatch({ type: 'FINISH_INTRO', answer: value.trim() })
    }
  }

  return (
    <div className="screen" key={q}>
      <div className="content">
        <div className="dots">
          {[0, 1, 2].map(i => (
            <div key={i} className={`dot ${i < q ? 'done' : i === q ? 'active' : ''}`} />
          ))}
        </div>

        <p className="eyebrow">LinkedIn Bio Trainer — setup</p>

        <h2 className="heading">{QUESTIONS[q]}</h2>

        <textarea
          key={q}
          autoFocus
          rows={4}
          placeholder="Schrijf hier je antwoord…"
          value={value}
          onChange={e => setValue(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey && canNext) {
              e.preventDefault()
              handleNext()
            }
          }}
        />

        <div className="row">
          <span className="hint">{q + 1} van 3 — Enter om door te gaan</span>
          <button className="btn btn-primary" disabled={!canNext} onClick={handleNext}>
            {q === 2 ? 'Begin' : 'Volgende'}
          </button>
        </div>
      </div>
    </div>
  )
}
