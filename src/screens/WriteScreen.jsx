import { useState } from 'react'

export function WriteScreen({ dispatch }) {
  const [value, setValue] = useState('')
  const canSubmit = value.trim().length >= 40

  const handleSubmit = () => {
    if (!canSubmit) return
    dispatch({ type: 'START_FEEDBACK', draft: value.trim() })
  }

  return (
    <div className="screen">
      <div className="content">
        <p className="eyebrow">Jouw brief</p>
        <h2 className="heading">Schrijf een eerste versie</h2>
        <p className="body-copy" style={{ marginBottom: '1.5rem' }}>
          Het hoeft niet perfect te zijn. Minstens twee zinnen is genoeg — schrijf gewoon wat er opkomt.
        </p>

        <textarea
          autoFocus
          rows={9}
          placeholder="Lieve jongere ik, …"
          value={value}
          onChange={e => setValue(e.target.value)}
        />

        <div className="row">
          <span className="hint">Minstens twee zinnen</span>
          <button className="btn btn-primary" disabled={!canSubmit} onClick={handleSubmit}>
            Vraag feedback
          </button>
        </div>
      </div>
    </div>
  )
}
