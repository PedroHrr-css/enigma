const app = document.querySelector("#app");
const CALENDAR_URL = new URL("./assets/level-2-source.svg", import.meta.url).href;
let screenVersion = 0;

async function request(path, options) {
  const response = await fetch(path, options);
  if (!response.ok) throw new Error("Falha na comunicação com o servidor.");
  return response.json();
}

async function submitAnswer(level, value) {
  return request("/api/answer", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ level, value })
  });
}

function setScreen(markup) {
  screenVersion += 1;
  app.innerHTML = markup;
  window.scrollTo(0, 0);
}

function renderLanding() {
  setScreen(`
    <main class="landing-shell" aria-labelledby="landing-title">
      <div class="difficulty" aria-label="Dificuldade fácil: uma de três estrelas">
        <span class="difficulty-stars" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="m12 2.8 2.8 5.7 6.3.9-4.6 4.4 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.4 6.3-.9Z" /></svg>
          <svg viewBox="0 0 24 24"><path d="m12 2.8 2.8 5.7 6.3.9-4.6 4.4 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.4 6.3-.9Z" /></svg>
          <svg viewBox="0 0 24 24"><path d="m12 2.8 2.8 5.7 6.3.9-4.6 4.4 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.4 6.3-.9Z" /></svg>
        </span>
        <span class="difficulty-label">fácil</span>
      </div>
      <button class="challenge-card" type="button" aria-label="Começar ou continuar o desafio">
        <h1 id="landing-title">PRIMEIRA FASE DO DESAFIO</h1>
        <p>PREMIAÇÃO PARA O PRIMEIRO<br />QUE CHEGAR AO FINAL</p>
      </button>
      <p class="no-ai"><span aria-hidden="true">Ø</span> USO DE IA</p>
    </main>
  `);

  document.querySelector(".challenge-card").addEventListener("click", async () => {
    try {
      const state = await request("/api/state");
      renderStage(state.stage, state.completionKey);
    } catch {
      document.querySelector(".no-ai").textContent = "erro de conexão.";
    }
  });
}

function renderStage(stage, completionKey) {
  if (stage === 1) renderStageOne();
  else if (stage === 2) renderStageTwo();
  else if (stage === 3) renderStageThree();
  else renderFinal(completionKey);
}

function bindAnswerForm({ formSelector, inputSelector, feedbackSelector, level }) {
  const form = document.querySelector(formSelector);
  const input = document.querySelector(inputSelector);
  const feedback = document.querySelector(feedbackSelector);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    input.disabled = true;

    try {
      const result = await submitAnswer(level, input.value);
      if (result.correct) {
        feedback.textContent = "correto.";
        setTimeout(() => renderStage(result.nextStage, result.completionKey), 700);
        return;
      }

      feedback.textContent = "tente outra vez.";
      input.disabled = false;
      input.classList.remove("is-wrong");
      void input.offsetWidth;
      input.classList.add("is-wrong");
      input.select();
    } catch {
      feedback.textContent = "erro de conexão.";
      input.disabled = false;
    }
  });

  input.addEventListener("input", () => {
    feedback.textContent = "";
    input.classList.remove("is-wrong");
  });
}

function renderStageOne() {
  setScreen(`
    <main class="page-shell level-three" aria-labelledby="stage-one-title">
      <header class="address-bar" aria-label="Endereço da fase atual"><span>https://enigma.com/_ 7182</span></header>
      <h1 id="stage-one-title" class="sr-only">Primeiro enigma</h1>
      <section class="card-sequence" aria-label="Sequência: dez, valete, dama, ás e uma carta vazia">
        <div class="playing-card">10</div><div class="playing-card">J</div><div class="playing-card">Q</div><div class="playing-card">A</div><div class="playing-card blank" aria-label="Carta vazia"></div>
      </section>
      <form class="points-form" novalidate>
        <label for="points">pts</label>
        <input id="points" name="points" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" aria-describedby="points-feedback" />
        <p id="points-feedback" class="feedback" role="status" aria-live="polite"></p>
      </form>
      <div class="progress-mark" aria-label="Progresso">24/25</div>
      <div class="target" aria-label="Alvo">
        <span class="target-ring ring-one"></span><span class="target-ring ring-two"></span><span class="target-ring ring-red"></span><span class="target-center"></span>
      </div>
    </main>
  `);
  bindAnswerForm({ formSelector: ".points-form", inputSelector: "#points", feedbackSelector: "#points-feedback", level: 1 });
}

function renderStageTwo() {
  setScreen(`
    <main class="page-shell" aria-labelledby="stage-two-title">
      <header class="address-bar" aria-label="Endereço da fase atual"><span>https://enigma.com/40</span></header>
      <section class="puzzle" aria-label="Segundo enigma">
        <h1 id="stage-two-title" class="sr-only">Segundo enigma</h1>
        <div class="clue" aria-label="Um menos vinte e dois. Dois menos vinte e um, com vinte e um circulado.">
          <div>1-22</div><div>2-<span class="circled">21</span></div>
        </div>
        <form class="answer-form" novalidate>
          <label for="answer">id</label>
          <input id="answer" name="answer" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" aria-describedby="answer-feedback" />
          <p id="answer-feedback" class="feedback" role="status" aria-live="polite"></p>
        </form>
      </section>
      <div class="morse-beacon" aria-hidden="true"><span class="morse-dot"></span><span class="morse-dash"></span></div>
      <footer class="signature" aria-label="Assinatura">At:O-url</footer>
    </main>
  `);
  bindAnswerForm({ formSelector: ".answer-form", inputSelector: "#answer", feedbackSelector: "#answer-feedback", level: 2 });
  blinkMorse(screenVersion);
}

function renderStageThree() {
  setScreen(`
    <main class="page-shell level-two" aria-labelledby="stage-three-title">
      <header class="address-bar" aria-label="Endereço da fase atual"><span>https://enigma.com/MeSH:D_ _ _ _ _ _</span></header>
      <h1 id="stage-three-title" class="sr-only">Terceiro enigma</h1>
      <figure class="calendar-image" aria-label="Calendário cifrado"><img src="${CALENDAR_URL}" alt="Calendário de fevereiro com marcações cifradas" /></figure>
      <div class="triangle" aria-label="Triângulo com os três vértices circulados">
        <span class="vertex vertex-top"></span><span class="vertex vertex-left"></span><span class="vertex vertex-right"></span>
        <span class="edge edge-left"></span><span class="edge edge-right"></span><span class="edge edge-bottom"></span>
      </div>
      <form class="reference-form" novalidate>
        <label for="reference">Ref.</label>
        <input id="reference" name="reference" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" aria-describedby="reference-feedback" />
        <p id="reference-feedback" class="feedback" role="status" aria-live="polite"></p>
      </form>
      <div class="level-two-footnote" aria-hidden="true"><span>muroludneputomedevis</span><small>31</small></div>
    </main>
  `);
  bindAnswerForm({ formSelector: ".reference-form", inputSelector: "#reference", feedbackSelector: "#reference-feedback", level: 3 });
}

function renderFinal(completionKey) {
  const safeKey = String(completionKey || "").replace(/[&<>"']/g, "");
  setScreen(`
    <main class="final-shell" aria-labelledby="completion-title">
      <section class="completion-card">
        <h1 id="completion-title">PRIMEIRA FASE CONCLUÍDA</h1>
        <p>${safeKey}</p>
      </section>
      <p class="coming-soon">em breve parte 2</p>
    </main>
  `);
}

const MORSE_SEQUENCE = "--- / -.-- / .. ..--- / -.-- .----. / .. ..--- / ..-. ..--- / ..- / .-- / .. ..--- / ..-. / .. ..--- / ..- ..--- / .-- ..--- / .. / ..-. / -.-- / --- ..---";
const MORSE_UNIT = 180;
const wait = (duration) => new Promise((resolve) => setTimeout(resolve, duration));

async function blinkMorse(version) {
  const groups = MORSE_SEQUENCE.split(" / ");
  while (version === screenVersion) {
    for (let groupIndex = 0; groupIndex < groups.length && version === screenVersion; groupIndex += 1) {
      const letters = groups[groupIndex].split(" ");
      for (let letterIndex = 0; letterIndex < letters.length && version === screenVersion; letterIndex += 1) {
        const symbols = [...letters[letterIndex]];
        for (let symbolIndex = 0; symbolIndex < symbols.length && version === screenVersion; symbolIndex += 1) {
          const isDot = symbols[symbolIndex] === ".";
          const light = document.querySelector(isDot ? ".morse-dot" : ".morse-dash");
          light?.classList.add("is-lit");
          await wait(isDot ? MORSE_UNIT : MORSE_UNIT * 3);
          light?.classList.remove("is-lit");
          if (symbolIndex < symbols.length - 1) await wait(MORSE_UNIT);
        }
        if (letterIndex < letters.length - 1) await wait(MORSE_UNIT * 3);
      }
      if (groupIndex < groups.length - 1) await wait(MORSE_UNIT * 7);
    }
    if (version === screenVersion) await wait(6000);
  }
}

renderLanding();
