import { CHAPTERS, QUESTIONS } from './questions.js';
import { STORAGE_KEY, DEFAULT_TEAMS, duration, freshState, scores, setAward, restoreState } from './state.js';

const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icons = {
  play: '<path d="m9 5 11 7-11 7z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  sound: '<path d="M11 4 5 9H2v6h3l6 5zM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute: '<path d="M11 4 5 9H2v6h3l6 5zM16 9l6 6m0-6-6 6"/>',
  motion: '<path d="M4 16c3 0 3-8 6-8s3 8 6 8 3-8 6-8M2 12h2"/>',
  expand: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
  collapse: '<path d="M3 8h5V3m13 5h-5V3M8 21v-5H3m13 5v-5h5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 8.5a2.5 2.5 0 0 1 5 .5c0 2-2.5 2-2.5 4m0 3h.01"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  star: '<path d="m12 2 2.5 6.5L21 11l-6.5 2.5L12 20l-2.5-6.5L3 11l6.5-2.5z"/>',
  trophy: '<path d="M8 3h8v7a4 4 0 0 1-8 0zM8 5H4v3a4 4 0 0 0 4 4m8-7h4v3a4 4 0 0 1-4 4m-4 2v5m-4 2h8"/>',
  restart: '<path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/>',
  book: '<path d="M12 5C8 2 3 4 3 4v15s5-2 9 1c4-3 9-1 9-1V4s-5-2-9 1zm0 0v15"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
};
const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.star}</svg>`;
const main = $('#main');
const modal = $('#modal');
let state = freshState();
let saved = null;
let timer = null;
let sound = false;
let audioContext;
let toastTimeout;
let reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let modalWasRunning = false;
try { saved = restoreState(localStorage.getItem(STORAGE_KEY)); } catch { /* Storage can be unavailable in private browsers. */ }
document.documentElement.classList.toggle('reduced-motion', reduced);

function persist() {
  saved = structuredClone(state);
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { showToast('Прогресс осы сессияда ғана сақталады.'); }
}
function announce(text) { $('#announcement').textContent = text; }
function showToast(text) {
  const toast = $('#toast');
  toast.textContent = text;
  toast.classList.add('visible');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove('visible'), 3800);
}
function chime(kind = 'select') {
  if (!sound) return;
  try {
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === 'suspended') audioContext.resume();
    const notes = kind === 'reveal' ? [523.25, 659.25, 783.99] : kind === 'chapter' ? [261.63, 392, 523.25] : [440];
    notes.forEach((hz, index) => {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      const at = audioContext.currentTime + index * 0.12;
      oscillator.type = 'sine'; oscillator.frequency.value = hz;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.045, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.65);
      oscillator.connect(gain).connect(audioContext.destination);
      oscillator.start(at); oscillator.stop(at + 0.7);
    });
  } catch { sound = false; updateUtilities(); }
}
function updateUtilities() {
  $('#sound-button').innerHTML = icon(sound ? 'sound' : 'mute');
  $('#sound-button').setAttribute('aria-pressed', String(sound));
  $('#sound-button').setAttribute('aria-label', sound ? 'Дыбысты өшіру' : 'Дыбысты қосу');
  $('#motion-button').innerHTML = icon('motion');
  $('#motion-button').setAttribute('aria-pressed', String(reduced));
  $('#motion-button').setAttribute('aria-label', reduced ? 'Толық анимацияны қосу' : 'Қимылды азайту');
  $('#fullscreen-button').innerHTML = icon(document.fullscreenElement ? 'collapse' : 'expand');
  $('#fullscreen-button').setAttribute('aria-label', document.fullscreenElement ? 'Толық экраннан шығу' : 'Толық экран');
  $('#help-button').innerHTML = icon('help');
  $('.modal-close').innerHTML = icon('close');
}

function render({ focus = true } = {}) {
  clearInterval(timer);
  document.body.dataset.screen = state.screen;
  document.body.dataset.chapter = state.screen === 'home' ? 'home' : QUESTIONS[state.index].chapter;
  if (state.screen === 'home') renderHome();
  if (state.screen === 'chapter') renderChapter();
  if (state.screen === 'question') renderQuestion();
  if (state.screen === 'results') renderResults();
  if (focus) {
    main.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  if (state.screen === 'question') runTimer();
}

function routeMarkup() {
  return `<div class="journey-route" aria-label="Ойынның үш тарауы"><div class="route-track" aria-hidden="true"></div>${CHAPTERS.map((chapter, i) => `<div class="route-stop"><span class="route-node" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><div><span class="route-meta">${chapter.years}</span><h2>${escape(chapter.title)}</h2><span class="route-caption">5 сұрақ</span></div></div>`).join('')}</div>`;
}
function renderHome() {
  const canContinue = saved && saved.screen !== 'home';
  main.innerHTML = `<section class="home-scene scene-enter" aria-labelledby="hero-title">
    <div class="hero-art" aria-hidden="true"><div class="art-halo"></div><img src="./assets/hero-art.svg" alt="" fetchpriority="high"><div class="art-coordinate"><span>Ұлы дала</span><span>Еркіндік кеңістігі</span></div></div>
    <div class="hero-content"><p class="eyebrow"><span class="line"></span>16 желтоқсан · Тәуелсіздік күні</p>
      <h1 id="hero-title"><span class="hero-country">Тәуелсіздік.</span><span>Өткеннен</span><span class="hero-future">болашаққа.</span></h1>
      <p class="hero-description">Ел тарихының 15 белесі.<br>Өткенді танып, болашаққа бірге қадам басайық.</p>
      <div class="hero-actions"><button class="button button-primary" id="start-button"><span class="button-play">${icon('play')}</span>${canContinue ? (saved.screen === 'results' ? 'Нәтижені көру' : 'Жалғастыру') : 'Саяхатты бастау'}</button><button class="button button-text" id="about-button">${icon('book')}Ойын туралы</button></div>
      ${canContinue ? '<button class="resume-new text-link" id="new-game-button">Жаңа ойын бастау</button>' : '<p class="hero-duration">Үш тарау<span></span>15 сұрақ<span></span>20–25 минут</p>'}
    </div>
    <div class="anniversary-seal" aria-label="Тәуелсіздікке 35 жыл"><span>1991 — 2026</span><strong>35</strong><span>жыл тәуелсіздік</span></div>
    ${routeMarkup()}
  </section>`;
  $('#start-button').onclick = () => {
    if (canContinue) { state = structuredClone(saved); state.paused = true; render(); }
    else openSetup();
  };
  $('#about-button').onclick = openAbout;
  $('#new-game-button')?.addEventListener('click', openSetup);
}

function openModal(html, { resume = true } = {}) {
  modalWasRunning = resume && state.screen === 'question' && !state.paused && !state.answers[state.index].revealed;
  if (state.screen === 'question' && !state.paused) { state.paused = true; updateTimer(); persist(); }
  $('#modal-content').innerHTML = html;
  if (!modal.open) modal.showModal();
}
function openAbout() {
  openModal(`<p class="eyebrow">Тарихты бірге танып-білейік</p><h2 id="modal-title">Бір ел. Үш тарау.<br>Он бес белес.</h2>
    <p class="modal-lead">Тәуелсіздік күніне арналған командалық зияткерлік ойын. Бір экран, ортақ сұрақтар және бірге ашылатын тарих.</p>
    <div class="rules-list"><div><span>01</span><p><strong>Командаларды дайындаңыз</strong>2–4 команда. Жүргізуші ойынды үлкен экраннан басқарады.</p></div><div><span>02</span><p><strong>Жауапты бірге іздеңіз</strong>Әр сұраққа 30 секунд, соңғы тапсырмаға 45 секунд. Командалар жауаптарын қағазға жазады.</p></div><div><span>03</span><p><strong>Нәтижені белгілеңіз</strong>Жүргізуші дұрыс жауапты ашады және дұрыс жауап берген командаларды белгілейді. Әр сұрақ — 1 ұпай.</p></div></div>
    <div class="keyboard-guide"><span><kbd>1</kbd>–<kbd>4</kbd> Жауапты таңдау</span><span><kbd>Space</kbd> Үзіліс</span><span><kbd>Enter</kbd> Ашу / жалғастыру</span></div>
    <p class="small-note">Прогресс осы браузерде сақталады. Дереккөздер әр жауап ашылғаннан кейін көрсетіледі.</p><div class="credits">Елтаңба: <a href="https://commons.wikimedia.org/wiki/File:Coat_of_arms_of_Kazakhstan.png" target="_blank" rel="noopener noreferrer">TelenoX / Wikimedia Commons</a>, <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 3.0</a>. Карта: Natural Earth, public domain. Қаріп: Golos Text, SIL OFL.</div>`);
}
function openSetup() {
  const names = saved?.teams?.map(team => team.name) || DEFAULT_TEAMS;
  openModal(`<p class="eyebrow">Саяхатқа дайындық</p><h2 id="modal-title">Командаларыңыз<br>дайын ба?</h2><p class="modal-lead">Атауларын енгізіңіз. Барлық команда бір сұраққа қатар жауап береді.</p><form id="setup-form"><div id="team-inputs">${names.map((name, i) => teamInput(name, i)).join('')}</div><div class="setup-tools"><button type="button" class="button button-text" id="add-team">${icon('plus')}Команда қосу</button><span>2–4 команда</span></div><p class="form-error" id="form-error" role="alert"></p><button class="button button-primary setup-submit" type="submit">${icon('play')}Ойынды бастау</button><p class="small-note">${saved && saved.screen !== 'home' ? 'Ойын басталғанда алдыңғы прогресс ауыстырылады.' : 'Әр дұрыс жауап — 1 ұпай. Ең жоғары нәтиже — 15 ұпай.'}</p></form>`, { resume: false });
  bindSetup();
}
function teamInput(name, i) {
  return `<div class="team-input-row"><label for="team-${i}"><span class="team-color team-color-${i}"></span>${i + 1}-команда</label><div class="team-input-wrap"><input id="team-${i}" name="team" maxlength="24" required value="${escape(name)}" autocomplete="off" placeholder="Команда атауы"><button type="button" class="remove-team icon-button" aria-label="${i + 1}-команданы алып тастау">${icon('close')}</button></div></div>`;
}
function bindSetup() {
  const container = $('#team-inputs');
  const update = () => {
    const rows = $$('.team-input-row', container);
    $$('.remove-team', container).forEach(button => button.disabled = rows.length <= 2);
    $('#add-team').disabled = rows.length >= 4;
  };
  container.onclick = event => {
    const button = event.target.closest('.remove-team');
    if (!button || $$('input', container).length <= 2) return;
    const names = $$('input', container).filter(input => input !== $('input', button.closest('.team-input-row'))).map(input => input.value);
    container.innerHTML = names.map(teamInput).join(''); update();
  };
  $('#add-team').onclick = () => {
    const names = $$('input', container).map(input => input.value);
    if (names.length < 4) {
      names.push(''); container.innerHTML = names.map(teamInput).join(''); update(); $$('input', container).at(-1).focus();
    }
  };
  $('#setup-form').onsubmit = event => {
    event.preventDefault();
    const names = $$('input', container).map(input => input.value.trim());
    if (names.some(name => !name) || new Set(names.map(name => name.toLocaleLowerCase('kk'))).size !== names.length) {
      $('#form-error').textContent = 'Әр команданың атауы толтырылған және бірегей болуы керек.'; return;
    }
    state = freshState(names); state.screen = 'chapter'; modalWasRunning = false; modal.close(); persist(); chime('chapter'); render();
  };
  update();
}

function chapterArt(chapter) {
  if (chapter === 0) return '<div class="chapter-history-art"><img src="./assets/kazakhstan.svg" alt="" class="chapter-map"><div class="history-orbit"></div><span class="history-year">1991</span><span class="history-caption">Азаттық таңы</span></div>';
  if (chapter === 1) return '<div class="chapter-symbol-art"><div class="symbol-ring"></div><img src="./assets/emblem.png" alt="Қазақстан Республикасының Мемлекеттік елтаңбасы"></div>';
  return '<div class="chapter-future-art"><img src="./assets/expo-art.svg" alt="" class="expo-image"><div class="future-orbit"></div></div>';
}
function renderChapter() {
  const chapter = CHAPTERS[QUESTIONS[state.index].chapter];
  main.innerHTML = `<section class="chapter-scene scene-enter chapter-${chapter.id}" aria-labelledby="chapter-title"><div class="chapter-art" aria-hidden="true">${chapterArt(chapter.id)}</div><div class="chapter-content"><p class="eyebrow"><span class="line"></span>${String(chapter.id + 1).padStart(2, '0')} / 03 тарау</p><p class="chapter-years">${chapter.years}</p><h1 id="chapter-title">${escape(chapter.title)}</h1><p class="chapter-subtitle">${escape(chapter.subtitle)}</p><p class="chapter-description">${escape(chapter.intro)}</p><div class="chapter-details"><span>5 сұрақ</span><span>Әр жауап — 1 ұпай</span></div><button class="button button-primary" id="chapter-start">${icon('play')}Тарауды бастау</button></div><div class="chapter-bottom"><span>Өткенді тану.</span><span>Бүгінді бағалау.</span><span>Болашақты бірге құру.</span></div></section>`;
  $('#chapter-start').onclick = () => { state.screen = 'question'; state.remaining = duration(state.index); state.paused = false; persist(); render(); };
}

function scoreMarkup() {
  return `<div class="scoreboard" aria-label="Командалар ұпайы">${scores(state).map(team => `<div class="score-team"><span class="team-color team-color-${team.id}"></span><span class="score-name">${escape(team.name)}</span><strong>${team.score}</strong></div>`).join('')}</div>`;
}
function progressMarkup() {
  return `<div class="progress-steps" aria-label="Ойын барысы">${QUESTIONS.map((q, index) => `<span class="progress-step ${index === state.index ? 'current' : ''} ${state.answers[index].revealed ? 'complete' : ''}" ${index === state.index ? 'aria-current="step"' : ''} title="${index + 1}-сұрақ"></span>`).join('')}</div>`;
}
function globeSVG() {
  return `<svg viewBox="0 0 500 500" class="globe-svg" aria-hidden="true"><defs><radialGradient id="globe-fill" cx="35%" cy="30%"><stop stop-color="#123e4a" stop-opacity=".7"/><stop offset="1" stop-color="#061321" stop-opacity=".2"/></radialGradient></defs><circle cx="250" cy="250" r="177" fill="url(#globe-fill)"/><g fill="none" stroke="currentColor"><circle cx="250" cy="250" r="177" stroke-width="1.5"/><ellipse cx="250" cy="250" rx="85" ry="177"/><ellipse cx="250" cy="250" rx="145" ry="177"/><ellipse cx="250" cy="250" rx="177" ry="60"/><ellipse cx="250" cy="250" rx="177" ry="123"/><path d="M73 250h354M250 73v354"/><ellipse cx="250" cy="250" rx="230" ry="69" transform="rotate(-28 250 250)" stroke="#DDB66B" stroke-dasharray="4 9"/></g><circle cx="386" cy="150" r="5" fill="#DDB66B"/></svg>`;
}
function sceneVisual(q, revealed) {
  let artwork;
  if (q.visual === 'flag') artwork = '<div class="flag-mount"><img src="./assets/flag.jpg" alt="Қазақстан Республикасының Мемлекеттік туы"></div>';
  else if (q.visual === 'emblem') artwork = '<img src="./assets/emblem.png" class="emblem-image" alt="Қазақстан Республикасының Мемлекеттік елтаңбасы">';
  else if (q.visual === 'world') artwork = globeSVG();
  else if (q.visual === 'expo') artwork = '<img src="./assets/expo-art.svg" class="expo-image" alt="Астанадағы Нұр Әлем сферасының көркем бейнесі">';
  else if (q.visual === 'tenge') artwork = '<div class="tenge-coin"><span>₸</span></div><div class="coin-orbit"></div>';
  else if (q.visual === 'anthem') artwork = `<div class="sound-sculpture" aria-hidden="true">${Array.from({ length: 39 }, (_, i) => `<span style="--height:${20 + Math.abs(Math.sin(i * .47)) * 110 + Math.sin(i * .23) * 35}px;--delay:${i * -0.08}s"></span>`).join('')}</div><span class="visual-caption">Ел үні</span>`;
  else if (q.visual === 'space') artwork = '<div class="space-sculpture"><div class="planet"></div><div class="space-orbit"></div><div class="space-orbit second"></div><span class="space-star">✦</span></div>';
  else if (q.visual === 'document' || q.visual === 'constitution') artwork = `<div class="document-sculpture">${icon('star')}<div class="document-rule"></div><div class="document-rule short"></div><div class="document-rule"></div><div class="document-rule short"></div><span class="document-seal">${icon('star')}</span></div>`;
  else if (q.visual === 'anniversary') artwork = '<div class="anniversary-art"><span>1991</span><span class="year-connector"></span><span>2026</span></div><img src="./assets/kazakhstan.svg" class="anniversary-map" alt="">';
  else if (q.visual === 'timeline') artwork = '<div class="timeline-sculpture"><span></span><i></i><span></span><i></i><span></span></div><span class="visual-caption">Тарих сабақтастығы</span>';
  else artwork = '<img src="./assets/kazakhstan.svg" class="question-map" alt="Қазақстанның картасы"><div class="map-sun"></div>';
  return `<div class="question-art art-${q.visual} ${revealed ? 'is-revealed' : ''}" aria-hidden="${q.visual === 'emblem' || q.visual === 'flag' ? 'false' : 'true'}"><div class="visual-orbit"></div>${artwork}<span class="art-edition">Тәуелсіздік / ${String(q.id).padStart(2, '0')}</span></div>`;
}
function optionsMarkup(q, answer) {
  if (q.type === 'order') {
    const order = answer.revealed ? q.answer : (answer.selected || [0, 1, 2]);
    return `<div class="order-options ${answer.revealed ? 'revealed' : ''}">${order.map((original, position) => `<div class="order-item"><span class="order-position">${String(position + 1).padStart(2, '0')}</span><span class="order-label">${escape(q.options[original])}${answer.revealed ? `<small>${[1993, 1991, 1992][original]}</small>` : ''}</span>${answer.revealed ? icon('check') : `<label class="order-control"><span class="sr-only">${escape(q.options[original])}: орны</span><select data-order="${original}" aria-label="${escape(q.options[original])}: орны" ${state.remaining <= 0 ? 'disabled' : ''}>${[0, 1, 2].map(p => `<option value="${p}" ${p === position ? 'selected' : ''}>${p + 1}-орын</option>`).join('')}</select></label>`}</div>`).join('')}</div>`;
  }
  return `<div class="answer-options ${answer.revealed ? 'revealed' : ''}" role="group" aria-label="Жауап нұсқалары">${q.options.map((option, i) => `<button class="answer-option ${answer.selected === i ? 'selected' : ''} ${answer.revealed && q.answer === i ? 'correct' : ''} ${answer.revealed && answer.selected === i && q.answer !== i ? 'incorrect' : ''}" data-answer="${i}" aria-pressed="${answer.selected === i}" ${answer.revealed || state.remaining === 0 ? 'disabled' : ''}><span class="answer-letter">${'ABCD'[i]}</span><span>${escape(option)}</span><span class="answer-indicator">${answer.revealed && q.answer === i ? icon('check') : ''}</span></button>`).join('')}</div>`;
}
function revealMarkup(q, answer) {
  if (!answer.revealed) return '';
  return `<div class="answer-reveal"><div class="reveal-copy"><p class="reveal-heading">${icon('check')}Дұрыс жауап</p><h2>${escape(q.fact)}</h2><p>${escape(q.explanation)}</p><a href="${escape(q.source.url)}" target="_blank" rel="noopener noreferrer" class="source-link">Дереккөз: ${escape(q.source.label)}</a></div><div class="award-panel"><p>Дұрыс жауап берген командалар</p><div class="award-buttons">${state.teams.map(team => `<button class="award-button ${answer.winners.includes(team.id) ? 'awarded' : ''}" data-award="${team.id}" aria-pressed="${answer.winners.includes(team.id)}"><span class="award-check">${icon('check')}</span><span>${escape(team.name)}</span><strong>+1</strong></button>`).join('')}</div><small>Команданы басып, ұпайын белгілеңіз.</small></div></div>`;
}
function renderQuestion() {
  const q = QUESTIONS[state.index];
  const chapter = CHAPTERS[q.chapter];
  const answer = state.answers[state.index];
  main.innerHTML = `<section class="question-scene scene-enter ${answer.revealed ? 'answer-open' : ''}" aria-labelledby="question-title"><div class="game-topline"><div class="game-chapter"><span>${String(q.chapter + 1).padStart(2, '0')} / 03</span>${escape(chapter.title)}</div>${scoreMarkup()}</div><div class="question-progress"><span>Сұрақ <strong>${String(q.id).padStart(2, '0')}</strong><span class="progress-total"> / 15</span></span>${progressMarkup()}<div class="timer" id="timer" role="timer" aria-label="Қалған уақыт"><svg viewBox="0 0 48 48" aria-hidden="true"><circle class="timer-track" cx="24" cy="24" r="21"/><circle class="timer-line" cx="24" cy="24" r="21"/></svg><span id="timer-value">${state.remaining}</span></div></div>
    <div class="question-stage"><div class="question-heading"><p class="eyebrow">${escape(chapter.subtitle)}</p><h1 id="question-title" class="${q.title.length > 75 ? 'long-question' : ''}">${escape(q.title)}</h1><p class="question-instruction">${q.type === 'order' ? 'Әр оқиғаның орнын таңдап, ретін өзгертіңіз.' : 'Командалар, жауаптарыңызды дайындаңыздар.'}</p></div>${sceneVisual(q, answer.revealed)}</div>
    ${optionsMarkup(q, answer)}${revealMarkup(q, answer)}
    <div class="question-bottom"><div class="question-secondary"><button class="button button-text back-question" id="back-question" ${state.index === 0 || !answer.revealed ? 'disabled' : ''}>Алдыңғы сұрақ</button>${!answer.revealed ? `<button class="button button-text pause-button" id="pause-button">${icon(state.paused ? 'play' : 'pause')}<span>${state.paused ? 'Жалғастыру' : 'Үзіліс'}</span></button>` : ''}</div><p class="keyboard-hint">${answer.revealed ? '<kbd>Enter</kbd> Жалғастыру' : '<kbd>Space</kbd> Үзіліс · <kbd>Enter</kbd> Жауап'}</p><button class="button button-primary question-next" id="question-next">${answer.revealed ? (state.index === 14 ? 'Нәтижені көру' : (state.index === 4 || state.index === 9 ? 'Келесі тарау' : 'Келесі сұрақ')) : 'Жауапты ашу'}${icon(answer.revealed && state.index === 14 ? 'trophy' : answer.revealed ? 'play' : 'check')}</button></div>
  </section>`;
  $$('[data-answer]').forEach(button => button.onclick = () => choose(Number(button.dataset.answer)));
  $$('[data-order]').forEach(select => select.onchange = () => reorder(Number(select.dataset.order), Number(select.value)));
  $$('[data-award]').forEach(button => button.onclick = () => award(Number(button.dataset.award)));
  $('#question-next').onclick = () => answer.revealed ? nextQuestion() : revealAnswer();
  $('#pause-button')?.addEventListener('click', togglePause);
  $('#back-question').onclick = previousQuestion;
  updateTimer();
}
function choose(index) {
  const answer = state.answers[state.index];
  if (state.screen !== 'question' || answer.revealed || state.remaining <= 0 || QUESTIONS[state.index].type !== 'choice') return;
  answer.selected = answer.selected === index ? null : index;
  persist(); chime();
  $$('[data-answer]').forEach(button => {
    const selected = Number(button.dataset.answer) === answer.selected;
    button.classList.toggle('selected', selected); button.setAttribute('aria-pressed', String(selected));
  });
}
function reorder(original, position) {
  const answer = state.answers[state.index];
  if (answer.revealed || state.remaining <= 0) return;
  const order = [...(answer.selected || [0, 1, 2])];
  const previous = order.indexOf(original);
  order.splice(previous, 1); order.splice(position, 0, original);
  answer.selected = order; persist();
  const holder = $('.order-options');
  holder.outerHTML = optionsMarkup(QUESTIONS[state.index], answer);
  $$('[data-order]').forEach(select => select.onchange = () => reorder(Number(select.dataset.order), Number(select.value)));
  $(`[data-order="${original}"]`)?.focus();
}
function award(teamId) {
  setAward(state, teamId); persist();
  $('.scoreboard').outerHTML = scoreMarkup();
  $$('[data-award]').forEach(button => {
    const active = state.answers[state.index].winners.includes(Number(button.dataset.award));
    button.classList.toggle('awarded', active); button.setAttribute('aria-pressed', String(active));
  });
}
function revealAnswer() {
  if (state.screen !== 'question' || state.answers[state.index].revealed) return;
  state.answers[state.index].revealed = true;
  state.paused = true; persist(); chime('reveal'); render();
  announce(`Дұрыс жауап: ${QUESTIONS[state.index].fact}`);
}
function nextQuestion() {
  if (!state.answers[state.index].revealed) return;
  if (state.index === 14) {
    if (!state.answers.every(answer => answer.revealed)) return;
    state.screen = 'results'; state.paused = true; persist(); chime('chapter'); render(); return;
  }
  state.index += 1;
  state.remaining = duration(state.index); state.paused = false;
  if ((state.index === 5 || state.index === 10) && !state.answers[state.index].revealed) {
    state.screen = 'chapter'; state.paused = true; chime('chapter');
  }
  persist(); render();
}
function previousQuestion() {
  if (state.index <= 0 || !state.answers[state.index].revealed) return;
  state.index -= 1; state.screen = 'question'; state.remaining = duration(state.index); state.paused = true; persist(); render();
}
function togglePause() {
  if (state.screen !== 'question' || state.answers[state.index].revealed || state.remaining <= 0) return;
  state.paused = !state.paused; updateTimer(); persist();
}
function updateTimer() {
  const el = $('#timer');
  if (!el) return;
  const answer = state.answers[state.index];
  const ratio = state.remaining / duration(state.index);
  el.style.setProperty('--timer-offset', `${(1 - ratio) * 132}`);
  el.classList.toggle('timer-warning', state.remaining <= 7 && !answer.revealed);
  el.classList.toggle('timer-paused', state.paused && !answer.revealed);
  el.classList.toggle('timer-finished', answer.revealed);
  el.setAttribute('aria-label', answer.revealed ? 'Жауап ашылды' : `${state.remaining} секунд${state.paused ? ', үзіліс' : ''}`);
  $('#timer-value').innerHTML = answer.revealed ? icon('check') : String(state.remaining).padStart(2, '0');
  const button = $('#pause-button');
  if (button) {
    button.innerHTML = `${icon(state.paused ? 'play' : 'pause')}<span>${state.remaining <= 0 ? 'Уақыт аяқталды' : state.paused ? 'Жалғастыру' : 'Үзіліс'}</span>`;
    button.disabled = state.remaining <= 0;
  }
}
function runTimer() {
  let last = performance.now();
  timer = setInterval(() => {
    const now = performance.now();
    if (state.paused || state.answers[state.index].revealed || state.remaining <= 0 || state.screen !== 'question') { last = now; return; }
    const seconds = Math.floor((now - last) / 1000);
    if (seconds < 1) return;
    last += seconds * 1000;
    state.remaining = Math.max(0, state.remaining - seconds); updateTimer();
    if (state.remaining === 0) {
      state.paused = true; $$('[data-answer], [data-order]').forEach(input => input.disabled = true);
      persist(); chime(); announce('Уақыт аяқталды. Жауаптарыңызды көрсетіңіздер.');
      showToast('Уақыт аяқталды. Жауаптарыңызды көрсетіңіздер.');
    }
  }, 200);
}

function renderResults() {
  const ranking = scores(state).sort((a, b) => b.score - a.score);
  const winners = ranking.filter(team => team.score === ranking[0].score);
  const tied = winners.length > 1;
  main.innerHTML = `<section class="results-scene scene-enter" aria-labelledby="result-title"><div class="results-art" aria-hidden="true"><img src="./assets/kazakhstan.svg" class="results-map" alt=""><div class="results-sun"></div><img src="./assets/skyline-art.svg" class="results-skyline" alt=""></div><div class="results-content"><p class="eyebrow">15 белес артта. Болашақ алда.</p><h1 id="result-title">Тәуелсіздік — аманат.<br><span>Болашақ — біздің қолымызда.</span></h1><div class="winner-announcement">${icon('trophy')}<span>${tied ? 'Ортақ жеңіс' : 'Жеңімпаз команда'}</span><strong>${winners.map(team => escape(team.name)).join(' · ')}</strong></div><div class="results-ranking">${ranking.map(team => `<div class="rank-team ${team.score === ranking[0].score ? 'rank-winner' : ''}"><span class="rank-number">${team.score === ranking[0].score ? icon('star') : String(ranking.findIndex(other => other.score === team.score) + 1).padStart(2, '0')}</span><span class="team-color team-color-${team.id}"></span><span class="rank-name">${escape(team.name)}</span><strong>${team.score}<small> / 15</small></strong></div>`).join('')}</div><div class="results-actions"><button class="button button-primary" id="review-button">${icon('book')}Жауаптарды шолу</button><button class="button button-text" id="replay-button">${icon('restart')}Қайта ойнау</button></div><p class="results-closing">Тәуелсіздік күні құтты болсын!</p></div></section>`;
  $('#review-button').onclick = openReview;
  $('#replay-button').onclick = openSetup;
}
function openReview() {
  openModal(`<p class="eyebrow">Ел тарихының 15 белесі</p><h2 id="modal-title">Білгенімізді бекітейік.</h2><div class="review-list">${QUESTIONS.map(q => `<details><summary><span>${String(q.id).padStart(2, '0')}</span>${escape(q.title)}</summary><div><strong>${escape(q.fact)}</strong><p>${escape(q.explanation)}</p><a href="${escape(q.source.url)}" target="_blank" rel="noopener noreferrer">${escape(q.source.label)}</a></div></details>`).join('')}</div>`);
}

$('#home-button').onclick = () => {
  if (state.screen === 'home') return;
  state.paused = true; persist(); state = freshState(); render();
};
$('#sound-button').onclick = () => { sound = !sound; updateUtilities(); if (sound) chime(); showToast(sound ? 'Дыбыс қосылды' : 'Дыбыс өшірілді'); };
$('#motion-button').onclick = () => { reduced = !reduced; document.documentElement.classList.toggle('reduced-motion', reduced); document.documentElement.classList.toggle('motion-enabled', !reduced); updateUtilities(); showToast(reduced ? 'Қимыл азайтылды' : 'Толық анимация қосылды'); };
$('#fullscreen-button').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
    else showToast('Браузер мәзірінен толық экранды таңдаңыз.');
  } catch { showToast('Браузер мәзірінен толық экранды таңдаңыз.'); }
};
document.addEventListener('fullscreenchange', updateUtilities);
$('#help-button').onclick = openAbout;
$('.modal-close').onclick = () => modal.close();
modal.addEventListener('click', event => { if (event.target === modal) { const rect = modal.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) modal.close(); } });
modal.addEventListener('close', () => {
  if (modalWasRunning && state.screen === 'question' && state.remaining > 0 && !state.answers[state.index].revealed) { state.paused = false; updateTimer(); persist(); }
  modalWasRunning = false;
});
document.addEventListener('keydown', event => {
  if (modal.open || ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName) || event.ctrlKey || event.altKey || event.metaKey || event.repeat) return;
  // Native button activation owns Enter/Space when a button has focus.
  if (['Enter', ' '].includes(event.key) && document.activeElement.closest('button, a')) return;
  if (state.screen === 'question') {
    if (/^[1-4]$/.test(event.key)) { event.preventDefault(); choose(Number(event.key) - 1); }
    if (event.key === ' ') { event.preventDefault(); togglePause(); }
    if (event.key === 'Enter') { event.preventDefault(); state.answers[state.index].revealed ? nextQuestion() : revealAnswer(); }
  } else if (state.screen === 'chapter' && event.key === 'Enter') { event.preventDefault(); $('#chapter-start').click(); }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.screen === 'question' && !state.answers[state.index].revealed) { state.paused = true; updateTimer(); persist(); }
});
window.addEventListener('pagehide', () => { if (state.screen !== 'home') persist(); });
main.addEventListener('pointermove', event => {
  if (reduced || event.pointerType === 'touch' || state.screen !== 'home') return;
  const rect = main.getBoundingClientRect();
  main.style.setProperty('--pointer-x', `${((event.clientX - rect.left) / rect.width - .5) * 12}px`);
  main.style.setProperty('--pointer-y', `${((event.clientY - rect.top) / rect.height - .5) * 9}px`);
});
main.addEventListener('pointerleave', () => { main.style.setProperty('--pointer-x', '0px'); main.style.setProperty('--pointer-y', '0px'); });
updateUtilities(); render({ focus: false });
