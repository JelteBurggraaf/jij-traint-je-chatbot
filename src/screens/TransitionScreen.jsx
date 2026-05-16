export function TransitionScreen({ dispatch }) {
  return (
    <div className="screen" style={{ textAlign: 'center' }}>
      <div className="content" style={{ maxWidth: 540 }}>
        <p className="eyebrow">Hoe het werkt</p>
        <p className="body-copy">
          Je schrijft een eerste versie van je LinkedIn bio. Daarna krijg je feedback van twee AI-coaches met een andere stijl.
          <br /><br />
          Jij bepaalt per ronde welke stijl je het meest helpt. Op basis van jouw keuzes leert het systeem wat voor jou werkt.
          <br /><br />
          Drie rondes. Daarna zie je het resultaat.
        </p>
        <div style={{ marginTop: '2.5rem' }}>
          <button
            className="btn btn-primary"
            onClick={() => dispatch({ type: 'SET_SCREEN', screen: 'write' })}
          >
            Schrijf je bio
          </button>
        </div>
      </div>
    </div>
  )
}
