export function TransitionScreen({ dispatch }) {
  return (
    <div className="screen" style={{ textAlign: 'center' }}>
      <div className="content" style={{ maxWidth: 540 }}>
        <p className="body-copy">
          Dank je. Op basis van wat je hebt gedeeld, helpen we je nu een brief schrijven aan jouw jongere zelf.
          <br /><br />
          Je krijgt daarbij advies van twee coaches. Jij bepaalt wie je het liefst hoort.
        </p>
        <div style={{ marginTop: '2.5rem' }}>
          <button className="btn btn-primary" onClick={() => dispatch({ type: 'SET_SCREEN', screen: 'write' })}>
            Begin met schrijven
          </button>
        </div>
      </div>
    </div>
  )
}
