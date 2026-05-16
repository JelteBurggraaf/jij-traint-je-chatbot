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
        <p className="eyebrow">Jouw LinkedIn bio</p>
        <h2 className="heading">Schrijf je 'About' sectie</h2>
        <p className="body-copy" style={{ marginBottom: '1.5rem' }}>
          Vertel wie je bent, wat je doet en waarom dat ertoe doet. Het hoeft niet perfect te zijn — dat is precies waar de coaches voor zijn.
        </p>

        <textarea
          autoFocus
          rows={9}
          placeholder="Ik ben…"
          value={value}
          onChange={e => setValue(e.target.value)}
        />

        <div className="row">
          <span className="hint">Minstens twee zinnen</span>
          <button className="btn btn-primary" disabled={!canSubmit} onClick={handleSubmit}>
            Ontvang feedback
          </button>
        </div>
      </div>
    </div>
  )
}
