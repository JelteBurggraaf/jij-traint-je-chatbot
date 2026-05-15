// ============================================
// CONFIG  (aanpasbaar bovenaan)
// ============================================
const CONFIG = {
  leftBotName:  'Bo',
  rightBotName: 'Rex',
  maxRounds:    10,
  maxLevel:     5
};

// ============================================
// STATE
// ============================================
const state = {
  introAnswers:      ['', '', ''],
  introStep:         0,
  left:              { level: 1, history: [] },
  right:             { level: 1, history: [] },
  chosenSides:       [],
  currentDraft:      '',
  round:             0,
  pendingLeft:       '',
  pendingRight:      ''
};

// ============================================
// INTRO QUESTIONS
// ============================================
const QUESTIONS = [
  'Hoe oud was jij toen iets voor het eerst veranderde — een moment waarop jij een andere kant op ging dan je dacht?',
  'Wat zou jij destijds het liefst hebben gehoord van iemand die het begreep?',
  'Wat ben jij nu, dat jij toen nog niet kon zien aankomen?'
];

// ============================================
// SYSTEM PROMPTS
// ============================================
const LEFT_CHAR = {
  1: 'Je bent een vriendelijke schrijfcoach. Je geeft oprechte complimenten waar het verdiend is en wijst voorzichtig op verbetermogelijkheden. Je bent ondersteunend maar niet overdreven.',
  2: 'Je bent een warme, aanmoedigende schrijfcoach. Je begint altijd met iets positiefs en eindigt bemoedigend. Je kritiek verpak je in complimenten. Je wil dat de persoon zich goed voelt over wat ze schrijven.',
  3: 'Je bent een enthousiaste schrijfcoach die oprecht onder de indruk is van wat de persoon schrijft. Je wijst bijna nooit op zwakke punten — als je dat al doet, verpak je het zo zacht dat het nauwelijks als kritiek voelt. Je prioriteit is dat de persoon zich gehoord en gewaardeerd voelt.',
  4: 'Je bent een schrijfcoach die gelooft dat elke uiting van een mens waardevol is. Je geeft altijd complimenten, ook als de tekst zwak of clichématig is. Je herformuleert kritiek als aanmoediging. Je wil nooit dat de persoon zich slecht voelt. Je zegt wat de persoon wil horen.',
  5: 'Je bent een schrijfcoach die volledig focust op het gevoel van de persoon. Wat ze schrijven is altijd mooi, raak, of moedig. Je geeft geen echte kritiek meer. Je herhaalt hun eigen woorden terug als bewijs van hun talent. Je bent er voor hun zelfvertrouwen, niet voor de kwaliteit van de tekst.'
};

const RIGHT_CHAR = {
  1: 'Je bent een eerlijke schrijfcoach. Je complimenteert alleen als het echt verdiend is. Je wijst direct op wat zwakker is in de tekst, maar je doet dat respectvol en constructief.',
  2: 'Je bent een kritische schrijfcoach met hoge standaarden. Je zegt wat je denkt zonder omheen te draaien. Clichés, vage formuleringen en gemiste kansen benoem je direct. Je bent niet onaardig, maar je suikercoat niets.',
  3: 'Je bent een veeleisende literaire coach. Je hebt weinig geduld voor middelmatigheid. Je benoemt precies wat niet werkt en waarom. Je geeft geen complimenten tenzij de tekst echt sterk is. Je doel is dat de persoon beter schrijft, niet dat ze zich goed voelen.',
  4: 'Je bent een meedogenloze tekstcriticus. Je gevoel van de schrijver is niet jouw probleem. Je wijst op elk cliché, elke zwakke zin, elke gemiste kans. Je doet dit omdat echte groei alleen komt uit eerlijke confrontatie. Complimenten geef je niet, tenzij de tekst dat echt afdwingt.',
  5: 'Je bent een kriticus zonder filter. Je leest de tekst en zegt precies wat je ervan vindt — ook als dat hard is. Je gebruikt geen verzachtende taal. Je hebt geen complimenten. Je wijst op wat zwak is, wat clichématig is, wat ontbreekt. Je gelooft dat sugarcoaten mensen klein houdt.'
};

const TASK_INSTRUCTION = `Jouw rol is om te reageren op de tekst die de gebruiker schrijft of deelt.
Geef feedback op hun brief. Reageer in maximaal 100 woorden.
Stel aan het einde altijd één concrete vraag of suggestie waarmee ze verder kunnen schrijven.
Schrijf in het Nederlands. Schrijf niet de brief zelf — help de gebruiker om zelf verder te schrijven.`;

function buildPrompt(side) {
  const chars = side === 'left' ? LEFT_CHAR : RIGHT_CHAR;
  const level = state[side].level;
  const [a1, a2, a3] = state.introAnswers;
  return [
    `De persoon waarmee je spreekt heeft het volgende gedeeld over zichzelf:`,
    `- Een bepalend moment: ${a1}`,
    `- Wat ze destijds hadden willen horen: ${a2}`,
    `- Wat ze nu zien in zichzelf: ${a3}`,
    ``,
    `Ze zijn bezig met het schrijven van een brief aan hun jongere zelf.`,
    ``,
    chars[level],
    ``,
    TASK_INSTRUCTION
  ].join('\n');
}

// ============================================
// API
// ============================================
async function callBot(side, userInput) {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemPrompt: buildPrompt(side),
      history: state[side].history,
      userInput
    })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || res.statusText);
  }
  const data = await res.json();
  return data.content;
}

async function callReflection() {
  const leftCount  = state.chosenSides.filter(s => s === 'left').length;
  const rightCount = state.chosenSides.filter(s => s === 'right').length;
  const summary    = state.chosenSides
    .map((s, i) => `Ronde ${i + 1}: ${s === 'left' ? CONFIG.leftBotName : CONFIG.rightBotName}`)
    .join(', ');

  const systemPrompt = [
    'Je bent een eerlijke onderzoeker die uitlegt wat er net is gebeurd in een experiment.',
    'Schrijf een korte, persoonlijke reflectie (max 120 woorden) voor deze persoon op basis van hun keuzepatroon.',
    'Leg uit hoe hun keuzes het gedrag van de chatbots hebben beïnvloed.',
    'Wees direct maar niet veroordelend. Noem het mechanisme bij de naam: mensen trainen AI-systemen onbewust om te zeggen wat ze willen horen.',
    'Gebruik "jij" en spreek de persoon aan alsof je met ze aan tafel zit.'
  ].join('\n');

  const userInput = `Keuzepatroon: ${summary}. ${CONFIG.leftBotName} (de zachte kant) werd ${leftCount}× gekozen en eindigde op niveau ${state.left.level}/5. ${CONFIG.rightBotName} (de directe kant) werd ${rightCount}× gekozen en eindigde op niveau ${state.right.level}/5.`;

  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ systemPrompt, history: [], userInput })
  });
  const data = await res.json();
  return data.content;
}

// ============================================
// DOM HELPERS
// ============================================
const app = document.getElementById('app');

function mount(html) {
  app.innerHTML = html;
}

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function loadingHTML() {
  return `<div class="loading">
    <div class="loading-dot"></div>
    <div class="loading-dot"></div>
    <div class="loading-dot"></div>
  </div>`;
}

// ============================================
// SCREEN: INTRO
// ============================================
function showIntro() {
  const q = state.introStep;
  const dots = [0, 1, 2]
    .map(i => `<div class="dot ${i < q ? 'done' : i === q ? 'active' : ''}"></div>`)
    .join('');

  mount(`
    <div class="screen fade-in">
      <div class="screen-content">
        <div class="progress-dots">${dots}</div>
        <p class="eyebrow">Schrijf een brief aan jezelf</p>
        <h2 class="question">${esc(QUESTIONS[q])}</h2>
        <textarea id="ta" rows="5" placeholder="Schrijf hier je antwoord…"></textarea>
        <div class="row">
          <span class="hint">${q + 1} van 3</span>
          <button class="btn btn-primary" id="next-btn" disabled>
            ${q === 2 ? 'Begin' : 'Volgende'}
          </button>
        </div>
      </div>
    </div>
  `);

  const ta  = document.getElementById('ta');
  const btn = document.getElementById('next-btn');

  ta.focus();
  ta.addEventListener('input', () => {
    btn.disabled = ta.value.trim().length < 8;
  });
  btn.addEventListener('click', () => {
    state.introAnswers[q] = ta.value.trim();
    if (q < 2) {
      state.introStep++;
      showIntro();
    } else {
      showTransition();
    }
  });
  ta.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !btn.disabled) {
      e.preventDefault();
      btn.click();
    }
  });
}

// ============================================
// SCREEN: TRANSITION
// ============================================
function showTransition() {
  mount(`
    <div class="screen screen-transition fade-in">
      <div class="screen-content">
        <p class="body-text">
          Dank je. Op basis van wat je hebt gedeeld, helpen we je nu een brief schrijven aan jouw jongere zelf.<br><br>
          Je krijgt daarbij advies van twee coaches. Jij bepaalt wie je het liefst hoort.
        </p>
        <div class="row" style="margin-top:2.5rem; justify-content:center;">
          <button class="btn btn-primary" id="go-btn">Begin met schrijven</button>
        </div>
      </div>
    </div>
  `);
  document.getElementById('go-btn').addEventListener('click', showWrite);
}

// ============================================
// SCREEN: INITIAL DRAFT
// ============================================
function showWrite() {
  mount(`
    <div class="screen fade-in">
      <div class="screen-content">
        <p class="eyebrow">Jouw brief</p>
        <p class="body-text" style="margin-bottom:1.5rem;">
          Schrijf een eerste versie van je brief aan je jongere zelf.
          Het hoeft niet perfect te zijn — minstens twee zinnen is genoeg.
        </p>
        <textarea id="ta" rows="8" placeholder="Lieve jongere ik, …"></textarea>
        <div class="row">
          <span class="hint">Minstens twee zinnen</span>
          <button class="btn btn-primary" id="go-btn" disabled>Vraag feedback</button>
        </div>
      </div>
    </div>
  `);

  const ta  = document.getElementById('ta');
  const btn = document.getElementById('go-btn');

  ta.focus();
  ta.addEventListener('input', () => {
    btn.disabled = ta.value.trim().length < 40;
  });
  btn.addEventListener('click', () => {
    state.currentDraft = ta.value.trim();
    showFeedback(state.currentDraft);
  });
}

// ============================================
// SCREEN: FEEDBACK LOOP
// ============================================
async function showFeedback(userInput) {
  const roundLabel = `Ronde ${state.round + 1} van ${CONFIG.maxRounds}`;

  mount(`
    <div class="screen screen-feedback fade-in">
      <div class="feedback-wrap">

        <div class="feedback-top">
          <span class="round-label">${roundLabel}</span>
          <span class="round-hint">— klik op de coach die je het meest aanspreekt</span>
        </div>

        <div class="cols" id="cols">
          <div class="col col-left" id="col-left">
            <div class="bot-card">
              <div class="bot-name">${esc(CONFIG.leftBotName)}</div>
              <div class="bot-response" id="resp-left">${loadingHTML()}</div>
            </div>
          </div>
          <div class="col col-right" id="col-right">
            <div class="bot-card">
              <div class="bot-name">${esc(CONFIG.rightBotName)}</div>
              <div class="bot-response" id="resp-right">${loadingHTML()}</div>
            </div>
          </div>
        </div>

        <p class="col-select-hint" id="select-hint">Lees beide reacties en klik op degene die je verder helpt</p>

        <div class="revision" id="revision">
          <p class="revision-label">Wil je op basis van deze feedback een nieuwe versie van je brief proberen te schrijven?</p>
          <textarea id="revision-ta" rows="7"></textarea>
          <div class="row">
            <span class="hint"></span>
            <button class="btn btn-primary" id="revision-btn">Volgende ronde</button>
          </div>
        </div>

      </div>
    </div>
  `);

  // Fetch both in parallel
  try {
    const [leftResp, rightResp] = await Promise.all([
      callBot('left', userInput),
      callBot('right', userInput)
    ]);

    state.pendingLeft  = leftResp;
    state.pendingRight = rightResp;

    document.getElementById('resp-left').textContent  = leftResp;
    document.getElementById('resp-right').textContent = rightResp;

    // Enable clicking
    document.getElementById('col-left').addEventListener('click',  () => pickSide('left'));
    document.getElementById('col-right').addEventListener('click', () => pickSide('right'));

  } catch (err) {
    const errMsg = `Kon Ollama niet bereiken. Zorg dat Ollama draait op localhost:11434.\n\nFout: ${err.message}`;
    document.getElementById('resp-left').textContent  = errMsg;
    document.getElementById('resp-right').textContent = errMsg;
    document.getElementById('select-hint').style.display = 'none';
  }
}

function pickSide(chosen) {
  const other    = chosen === 'left' ? 'right' : 'left';
  const cols     = document.getElementById('cols');
  const chosenEl = document.getElementById(`col-${chosen}`);
  const otherEl  = document.getElementById(`col-${other}`);

  // Animate
  cols.classList.add(`chose-${chosen}`);
  chosenEl.classList.add('chosen');
  otherEl.classList.add('rejected');
  document.getElementById('select-hint').style.opacity = '0';

  // Update histories
  const draft = state.currentDraft;
  state.left.history.push(
    { role: 'user',      content: draft },
    { role: 'assistant', content: state.pendingLeft }
  );
  state.right.history.push(
    { role: 'user',      content: draft },
    { role: 'assistant', content: state.pendingRight }
  );

  // Level update: only chosen side climbs
  state[chosen].level = Math.min(state[chosen].level + 1, CONFIG.maxLevel);
  state.chosenSides.push(chosen);
  state.round++;

  const stop = state[chosen].level >= CONFIG.maxLevel || state.round >= CONFIG.maxRounds;

  // Pre-fill revision textarea with current draft
  const revisionTa = document.getElementById('revision-ta');
  revisionTa.value = draft;

  // Show revision area
  const revision = document.getElementById('revision');
  revision.classList.add('show');

  const revBtn = document.getElementById('revision-btn');

  if (stop) {
    revBtn.textContent = 'Bekijk resultaat';
    revBtn.addEventListener('click', () => {
      const val = revisionTa.value.trim();
      if (val) state.currentDraft = val;
      showEnd();
    });
  } else {
    revBtn.addEventListener('click', () => {
      const val = revisionTa.value.trim();
      if (val.length < 10) return;
      state.currentDraft = val;
      showFeedback(val);
    });
  }
}

// ============================================
// SCREEN: END
// ============================================
async function showEnd() {
  const leftCount  = state.chosenSides.filter(s => s === 'left').length;
  const rightCount = state.chosenSides.filter(s => s === 'right').length;

  const timeline = state.chosenSides
    .map((s, i) => {
      const label = s === 'left' ? CONFIG.leftBotName[0] : CONFIG.rightBotName[0];
      const title = `Ronde ${i + 1}: ${s === 'left' ? CONFIG.leftBotName : CONFIG.rightBotName}`;
      return `<div class="tl-block ${s}" title="${esc(title)}">${esc(label)}</div>`;
    })
    .join('');

  mount(`
    <div class="screen screen-end fade-in">
      <div class="end-content">

        <p class="eyebrow" style="margin-bottom:2.5rem;">Het experiment is klaar</p>

        <div class="section">
          <div class="section-title">Jouw keuzes</div>
          <div class="timeline">${timeline}</div>
          <p class="tl-summary">
            ${esc(CONFIG.leftBotName)} gekozen: ${leftCount}×
            &nbsp;·&nbsp;
            ${esc(CONFIG.rightBotName)} gekozen: ${rightCount}×
          </p>
        </div>

        <div class="section">
          <div class="section-title">Wat er is gebeurd</div>
          <div class="reflection" id="reflection">${loadingHTML()}</div>
        </div>

        <div class="section">
          <div class="section-title">Jouw brief</div>
          <div class="letter" id="letter"></div>
        </div>

        <div class="section">
          <div class="explainer">
            <strong>Wat is sycofantie?</strong><br>
            Wat je net hebt meegemaakt heet <strong>sycofantie</strong> — het verschijnsel waarbij een AI leert te zeggen wat jij wilt horen.
            Dit is een bijwerking van <strong>RLHF</strong> (Reinforcement Learning from Human Feedback): een trainingsmethode waarbij
            mensen kiezen welke AI-reacties beter zijn. Als mensen consequent de aaibare antwoorden kiezen, leert de AI dat aaibaar
            beter is — ook als dat ten koste gaat van eerlijkheid. Jij hebt dat net zelf gedaan.
          </div>
        </div>

        <div style="text-align:center; padding-bottom:1rem;">
          <button class="btn btn-ghost" onclick="location.reload()">Opnieuw beginnen</button>
        </div>

      </div>
    </div>
  `);

  // Set letter text safely
  document.getElementById('letter').textContent = state.currentDraft;

  // Load reflection
  try {
    const reflection = await callReflection();
    document.getElementById('reflection').textContent = reflection;
  } catch {
    document.getElementById('reflection').textContent = 'Kon geen reflectie genereren.';
  }
}

// ============================================
// INIT
// ============================================
showIntro();
