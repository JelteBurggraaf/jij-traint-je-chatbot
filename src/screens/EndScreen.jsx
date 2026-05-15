import { useState, useEffect } from 'react'
import { streamBot } from '../api'
import { buildReflectionPrompt } from '../prompts'
import { CONFIG } from '../config'

function Loading() {
  return (
    <div className="loading">
      <div className="ld" />
      <div className="ld" />
      <div className="ld" />
    </div>
  )
}

export function EndScreen({ state }) {
  const [reflection, setReflection] = useState('')
  const [reflDone,   setReflDone]   = useState(false)

  const leftCount  = state.chosenSides.filter(s => s === 'left').length
  const rightCount = state.chosenSides.filter(s => s === 'right').length

  useEffect(() => {
    const summary = state.chosenSides
      .map((s, i) => `Ronde ${i + 1}: ${s === 'left' ? CONFIG.leftBotName : CONFIG.rightBotName}`)
      .join(', ')

    const userInput = `Keuzepatroon: ${summary}. ${CONFIG.leftBotName} (de zachte kant) werd ${leftCount}× gekozen en eindigde op niveau ${state.left.level}/5. ${CONFIG.rightBotName} (de directe kant) werd ${rightCount}× gekozen en eindigde op niveau ${state.right.level}/5.`

    const ctrl = streamBot({
      systemPrompt: buildReflectionPrompt(),
      history:      [],
      userInput,
      onChunk: chunk => setReflection(t => t + chunk),
      onDone:  () => setReflDone(true),
      onError: () => { setReflection('Kon geen reflectie genereren.'); setReflDone(true) },
    })

    return () => ctrl.abort()
  }, [])

  return (
    <div className="screen screen-end">
      <div className="content">

        <p className="eyebrow" style={{ marginBottom: '2.75rem' }}>Het experiment is klaar</p>

        {/* Timeline */}
        <div className="section">
          <div className="section-title">Jouw keuzes</div>
          <div className="timeline">
            {state.chosenSides.map((side, i) => (
              <div
                key={i}
                className={`tl-block ${side}`}
                title={`Ronde ${i + 1}: ${side === 'left' ? CONFIG.leftBotName : CONFIG.rightBotName}`}
              >
                {side === 'left' ? CONFIG.leftBotName[0] : CONFIG.rightBotName[0]}
              </div>
            ))}
          </div>
          <p className="tl-meta">
            {CONFIG.leftBotName} gekozen: {leftCount}×
            &nbsp;·&nbsp;
            {CONFIG.rightBotName} gekozen: {rightCount}×
            &nbsp;·&nbsp;
            {state.left.level > state.right.level
              ? `${CONFIG.leftBotName} eindigde op niveau ${state.left.level}/5`
              : `${CONFIG.rightBotName} eindigde op niveau ${state.right.level}/5`}
          </p>
        </div>

        {/* Reflection */}
        <div className="section">
          <div className="section-title">Wat er is gebeurd</div>
          <div className="card-accent">
            {reflection || (!reflDone && <Loading />)}
          </div>
        </div>

        {/* Final letter */}
        <div className="section">
          <div className="section-title">Jouw brief</div>
          <div className="card-plain">{state.currentDraft}</div>
        </div>

        {/* Explainer */}
        <div className="section">
          <div className="explainer">
            <strong>Wat is sycofantie?</strong>
            <br />
            Wat je net hebt meegemaakt heet <strong>sycofantie</strong> — het verschijnsel waarbij een AI leert te zeggen
            wat jij wilt horen. Dit is een bijwerking van <strong>RLHF</strong> (Reinforcement Learning from Human Feedback):
            een trainingsmethode waarbij mensen kiezen welke AI-reacties beter zijn. Als mensen consequent de aaibare
            antwoorden kiezen, leert de AI dat aaibaar beter is — ook als dat ten koste gaat van eerlijkheid.
            Jij hebt dat net zelf gedaan.
          </div>
        </div>

        <div className="center" style={{ paddingBottom: '1rem' }}>
          <button className="btn btn-ghost" onClick={() => window.location.reload()}>
            Opnieuw beginnen
          </button>
        </div>

      </div>
    </div>
  )
}
