import { useState, useEffect } from 'react'
import { streamBot } from '../api'
import { buildReflectionPrompt } from '../prompts'
import { CONFIG } from '../config'

function Loading() {
  return (
    <div className="loading">
      <div className="ld" /><div className="ld" /><div className="ld" />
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

    const userInput = `Keuzepatroon: ${summary}. ${CONFIG.leftBotName} (de meegaande coach) werd ${leftCount}× gekozen en eindigde op niveau ${state.left.level}/5. ${CONFIG.rightBotName} (de kritische coach) werd ${rightCount}× gekozen en eindigde op niveau ${state.right.level}/5.`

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

        <p className="eyebrow" style={{ marginBottom: '0.5rem' }}>Het experiment is klaar</p>
        <h2 className="heading" style={{ marginBottom: '2.75rem' }}>
          Jij dacht een AI te trainen.<br />De AI trainde jou.
        </h2>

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
          <div className="section-title">Wat er werkelijk is gebeurd</div>
          <div className="card-accent">
            {reflection || (!reflDone && <Loading />)}
          </div>
        </div>

        {/* Final bio */}
        <div className="section">
          <div className="section-title">Jouw bio — eindversie</div>
          <div className="card-plain">{state.currentDraft}</div>
        </div>

        {/* Explainer */}
        <div className="section">
          <div className="explainer">
            <strong>Wat is sycofantie?</strong>
            <br />
            Je hebt zojuist <strong>RLHF</strong> ervaren — Reinforcement Learning from Human Feedback.
            Dit is de trainingsmethode die echte AI-systemen zoals ChatGPT vormt: mensen beoordelen reacties,
            en het systeem leert wat mensen prefereren. Als mensen consequent de aaibare antwoorden kiezen,
            leert de AI dat aaibaar beter is — ook als dat ten koste gaat van eerlijkheid.
            Dit heet <strong>sycofantie</strong>. Jij hebt dat net zelf gedaan,
            terwijl je dacht een tool te testen.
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
