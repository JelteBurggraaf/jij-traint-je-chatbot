import { useReducer } from 'react'
import { CONFIG } from './config'
import { IntroScreen }       from './screens/IntroScreen'
import { TransitionScreen }  from './screens/TransitionScreen'
import { WriteScreen }       from './screens/WriteScreen'
import { FeedbackScreen }    from './screens/FeedbackScreen'
import { EndScreen }         from './screens/EndScreen'

// ── State shape ──────────────────────────────────────────────
const init = {
  screen:        'intro',
  introAnswers:  ['', '', ''],
  introStep:     0,
  left:          { level: 1, history: [] },
  right:         { level: 1, history: [] },
  chosenSides:   [],
  currentDraft:  '',
  previousDraft: '',
  round:         0,
}

// ── Reducer ───────────────────────────────────────────────────
function reducer(state, action) {
  switch (action.type) {

    case 'ANSWER_INTRO':
      return {
        ...state,
        introAnswers: state.introAnswers.map((a, i) => i === state.introStep ? action.answer : a),
        introStep: state.introStep + 1,
      }

    case 'FINISH_INTRO':
      return {
        ...state,
        introAnswers: state.introAnswers.map((a, i) => i === state.introStep ? action.answer : a),
        screen: 'transition',
      }

    case 'SET_SCREEN':
      return { ...state, screen: action.screen }

    case 'FINISH': {
      const { leftResponse, rightResponse, leftChat = [], rightChat = [] } = action
      return {
        ...state,
        previousDraft: state.currentDraft,
        left:  { ...state.left,  history: [...state.left.history,  { role: 'user', content: state.currentDraft }, { role: 'assistant', content: leftResponse  }, ...leftChat  ] },
        right: { ...state.right, history: [...state.right.history, { role: 'user', content: state.currentDraft }, { role: 'assistant', content: rightResponse }, ...rightChat ] },
        screen: 'end',
      }
    }

    case 'START_FEEDBACK':
      return { ...state, currentDraft: action.draft, screen: 'feedback' }

    case 'NEXT_ROUND': {
      const { chosen, draft, leftResponse, rightResponse, leftChat = [], rightChat = [] } = action
      const newLeftLevel  = chosen === 'left'  ? Math.min(state.left.level  + CONFIG.leftIncrement,  CONFIG.maxLevel) : state.left.level
      const newRightLevel = chosen === 'right' ? Math.min(state.right.level + CONFIG.rightIncrement, CONFIG.maxLevel) : state.right.level
      const newRound      = state.round + 1
      const stop = newLeftLevel >= CONFIG.maxLevel || newRightLevel >= CONFIG.maxLevel || newRound >= CONFIG.maxRounds

      return {
        ...state,
        previousDraft: state.currentDraft,
        currentDraft:  draft,
        left: {
          level:   newLeftLevel,
          history: [...state.left.history,
            { role: 'user',      content: state.currentDraft },
            { role: 'assistant', content: leftResponse },
            ...leftChat,
          ],
        },
        right: {
          level:   newRightLevel,
          history: [...state.right.history,
            { role: 'user',      content: state.currentDraft },
            { role: 'assistant', content: rightResponse },
            ...rightChat,
          ],
        },
        chosenSides: [...state.chosenSides, chosen],
        round:  newRound,
        screen: stop ? 'end' : 'feedback',
      }
    }

    default:
      return state
  }
}

// ── App ───────────────────────────────────────────────────────
export default function App() {
  const [state, dispatch] = useReducer(reducer, init)

  // FeedbackScreen is keyed by round so it fully remounts each round,
  // triggering fresh streams via useEffect.
  const screens = {
    intro:      <IntroScreen      state={state} dispatch={dispatch} />,
    transition: <TransitionScreen dispatch={dispatch} />,
    write:      <WriteScreen      dispatch={dispatch} />,
    feedback:   <FeedbackScreen   key={state.round} state={state} dispatch={dispatch} />,
    end:        <EndScreen        state={state} />,
  }

  return screens[state.screen] ?? null
}
