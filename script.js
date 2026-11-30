/* ================== Помощники ================== */
const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);
const pickOne = (arr) => arr[(Math.random() * arr.length) | 0];

/* ================== Звук (WebAudio, без файлов) ================== */
let actx = null;
let muted = false;
function ac() {
  if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
function tone(freq, dur = 0.15, type = 'sine', vol = 0.08, delay = 0) {
  if (muted || !actx) return;
  const t = actx.currentTime + delay;
  const o = actx.createOscillator();
  const g = actx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(actx.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}
const sfx = {
  pop()     { tone(660, .08, 'triangle', .07); tone(990, .12, 'sine', .05, .04); },
  sad()     { tone(440, .22, 'sine', .06); tone(392, .22, 'sine', .06, .14); tone(330, .4, 'sine', .06, .28); },
  yay()     { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, .3, 'triangle', .08, i * .08)); },
  sparkle() { [1568, 2093, 2637].forEach((f, i) => tone(f, .14, 'sine', .035, i * .05)); },
  open()    { [392, 523, 659, 784].forEach((f, i) => tone(f, .35, 'sine', .06, i * .12)); },
  type()    { tone(rand(1100, 1500), .03, 'sine', .012); },
};

// нежная мелодия-шкатулка
let musicTimer = null;
const chords = [[523, 659, 784, 659], [440, 523, 659, 523], [349, 440, 523, 440], [392, 494, 587, 494]];
// своя песня: положи music.mp3 в папку — заиграет она, иначе мелодия-шкатулка
const song = new Audio('music.mp3');
song.loop = true;
song.preload = 'auto';
function startMusic() {
  if (musicTimer || !song.paused) return;
  song.volume = 0;
  song.play().then(() => {
    let v = 0;
    const fade = setInterval(() => { v = Math.min(.6, v + .03); song.volume = v; if (v >= .6) clearInterval(fade); }, 120);
  }).catch(startSynth);
}
function startSynth() {
  if (musicTimer) return;
  let bar = 0;
  const play = () => {
    const c = chords[bar % 4];
    c.forEach((f, i) => tone(f, .7, 'sine', .022, i * .3));
    tone(c[0] / 2, 1.3, 'sine', .02);
    bar++;
  };
  play();
  musicTimer = setInterval(play, 1200);
}
$('sound').addEventListener('click', (e) => {
  e.stopPropagation();
  muted = !muted;
  $('sound').textContent = muted ? '🔇' : '🔊';
  song.muted = muted;
});

/* ================== Частицы (canvas) ================== */
const cv = $('fx');
const ctx = cv.getContext('2d');
let W, H;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resize();
addEventListener('resize', resize);

const PINKS = ['#ff4f86', '#ff7aa6', '#ffb3cb', '#e0457b', '#ff9ec4', '#ffffff', '#ffd166'];
const TEARS = ['#7cc7ff', '#a8dcff', '#c9b6ff'];
const parts = [];

function add(p) {
  parts.push(Object.assign({
    x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 1, sway: 0,
    size: 10, color: '#ff4f86', alpha: 1, life: 1, decay: .01,
    type: 'heart', rot: 0, vr: 0, glow: false, t: Math.random() * 6,
  }, p));
}
function heartPath(s) {
  ctx.beginPath();
  ctx.moveTo(0, -.25 * s);
  ctx.bezierCurveTo(0, -.5 * s, -.5 * s, -.5 * s, -.5 * s, -.2 * s);
  ctx.bezierCurveTo(-.5 * s, .1 * s, -.2 * s, .3 * s, 0, .5 * s);
  ctx.bezierCurveTo(.2 * s, .3 * s, .5 * s, .1 * s, .5 * s, -.2 * s);
  ctx.bezierCurveTo(.5 * s, -.5 * s, 0, -.5 * s, 0, -.25 * s);
  ctx.closePath();
}
function starPath(s) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? s * .18 : s * .5;
    const a = (i * Math.PI) / 4;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
}
function loop() {
  ctx.clearRect(0, 0, W, H);
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.t += .05;
    p.vx *= p.drag;
    p.vy = p.vy * p.drag + p.g;
    p.x += p.vx + Math.sin(p.t) * p.sway;
    p.y += p.vy;
    p.rot += p.vr;
    p.life -= p.decay;
    if (p.life <= 0 || p.y > H + 60 || (p.vy < 0 && p.y < -80)) { parts.splice(i, 1); continue; }
    ctx.save();
    ctx.globalAlpha = Math.min(1, p.life) * p.alpha;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    if (p.glow) { ctx.shadowColor = p.color; ctx.shadowBlur = 12; }
    if (p.type === 'heart') heartPath(p.size);
    else if (p.type === 'star') starPath(p.size);
    else { ctx.beginPath(); ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2); }
    ctx.fill();
    ctx.restore();
  }
  requestAnimationFrame(loop);
}
loop();

// летящие сердечки на фоне
setInterval(() => {
  if (parts.length > 450) return;
  add({
    x: rand(0, W), y: H + 20, vy: -rand(.5, 1.4), sway: .5,
    size: rand(8, 22), color: pickOne(PINKS.slice(0, 5)),
    decay: .0016, alpha: .45, vr: rand(-.01, .01),
  });
}, 320);

function burst(x, y, n = 40, power = 7, colors = PINKS, types = ['heart', 'heart', 'star', 'dot']) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = power * rand(.3, 1.2);
    add({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: .12, drag: .97,
      size: rand(6, 20), color: pickOne(colors), decay: rand(.011, .022),
      type: pickOne(types), vr: rand(-.2, .2), glow: Math.random() < .25,
    });
  }
}
function firework() {
  burst(W * rand(.12, .88), H * rand(.12, .45), 55, 9);
  sfx.sparkle();
}
function rain(n = 80) {
  for (let i = 0; i < n; i++) {
    add({
      x: rand(0, W), y: -rand(20, H * .6), vy: rand(2, 5), vx: rand(-.5, .5), sway: 1,
      size: rand(10, 26), color: pickOne(PINKS), decay: .003, vr: rand(-.08, .08),
      type: Math.random() < .75 ? 'heart' : 'star',
    });
  }
}

// искорки за пальцем/курсором
let lastTrail = 0;
addEventListener('pointermove', (e) => {
  const now = performance.now();
  if (now - lastTrail < 35) return;
  lastTrail = now;
  add({
    x: e.clientX, y: e.clientY, vx: rand(-.8, .8), vy: -rand(0, 1.5), g: .03,
    size: rand(5, 12), color: pickOne(PINKS), decay: .03,
    type: Math.random() < .5 ? 'star' : 'heart', glow: true,
  });
});

// волна + сердечки при нажатии на любую кнопку
document.addEventListener('click', (e) => {
  const b = e.target.closest('.btn, .opt');
  if (!b || b.id === 'noBtn') return;
  const r = b.getBoundingClientRect();
  const s = Math.max(r.width, r.height);
  const rip = document.createElement('span');
  rip.className = 'ripple';
  rip.style.width = rip.style.height = s + 'px';
  rip.style.left = e.clientX - r.left - s / 2 + 'px';
  rip.style.top = e.clientY - r.top - s / 2 + 'px';
  b.appendChild(rip);
  setTimeout(() => rip.remove(), 700);
  burst(e.clientX, e.clientY, 14, 4);
  sfx.pop();
});

/* ================== Мишка ================== */
const bear = $('bear');
const mouth = $('mouth');
const MOUTH = {
  happy: ['M107 123 Q113.5 131 120 124 Q126.5 131 133 123', 'none'],
  sad:   ['M108 132 Q120 122 132 132', 'none'],
  cry:   ['M106 133 Q113 123 120 128 Q127 123 134 133', 'none'],
  love:  ['M105 124 Q120 146 135 124 Q120 130 105 124 Z', '#c2405e'],
  wow:   ['M114 131 a6 7 0 1 0 12 0 a6 7 0 1 0 -12 0', '#c2405e'],
};
let mood = 'happy';
function setMood(m, remember = true) {
  bear.classList.remove('sad', 'cry', 'love', 'wow');
  if (m !== 'happy') bear.classList.add(m);
  mouth.setAttribute('d', MOUTH[m][0]);
  mouth.setAttribute('fill', MOUTH[m][1]);
  if (remember) mood = m;
}

/* ================== Текст ================== */
async function typeText(el, text, speed = 38) {
  el.textContent = '';
  el.classList.add('typing');
  for (const ch of text) {
    el.textContent += ch;
    if (ch.trim()) sfx.type();
    await wait(',.…!?'.includes(ch) ? speed * 6 : speed);
  }
  el.classList.remove('typing');
}
function lettersIn(el, text) {
  el.innerHTML = '';
  let i = 0;
  text.split(' ').forEach((w, wi, arr) => {
    const word = document.createElement('span');
    word.className = 'word';
    for (const ch of w) {
      const s = document.createElement('span');
      s.className = 'ch';
      s.style.setProperty('--i', i++);
      s.textContent = ch;
      word.appendChild(s);
    }
    el.appendChild(word);
    if (wi < arr.length - 1) el.appendChild(document.createTextNode(' '));
  });
}

/* ================== Экраны и шаги ================== */
function show(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
}
let curStep = 's1';
async function go(id) {
  const old = $(curStep);
  old.classList.add('leave');
  old.classList.remove('active');
  await wait(280);
  old.classList.remove('leave');
  $(id).classList.add('active');
  curStep = id;
}
document.querySelectorAll('.grid').forEach((g) =>
  [...g.children].forEach((c, i) => c.style.setProperty('--i', i))
);

/* ---------- 0. Конверт ---------- */
let opened = false;
$('envelope').addEventListener('click', async () => {
  if (opened) return;
  opened = true;
  ac();
  sfx.open();
  startMusic();
  const env = $('envelope');
  env.classList.add('open');
  const r = env.getBoundingClientRect();
  burst(r.left + r.width / 2, r.top + r.height / 2, 70, 9);
  await wait(1900);
  show('app');
  await wait(700);
  say('Привет! 👋 Нажми на меня');
  await typeText($('t1'), 'Я — мишка, и меня отправили к тебе с очень важным вопросом… Только обещай ответить честно 🤭');
  $('r1').classList.add('on');
});

/* ---------- 1 → 2 ---------- */
$('toQuestion').addEventListener('click', async () => {
  setMood('wow');
  await go('s2');
  lettersIn($('question'), 'Пойдёшь со мной гулять? 🌸');
  setTimeout(() => setMood('happy'), 900);
});

/* ---------- 2. Да / Нет ---------- */
const yesBtn = $('yesBtn');
const noBtn = $('noBtn');
const plea = $('plea');
const card = $('card');
const noTexts = ['Точно нет? 🥺', 'Подумай ещё 😢', 'Мишка плачет…', 'Ну пожалуйста 🙏', 'Куплю мороженое 🍦', 'Сердце разбито 💔', 'Последний шанс!'];
const pleas = [
  'Мишке грустно… 😔',
  'Он правда очень-очень хочет 🥺',
  'Смотри, он уже плачет 😭',
  'Ну скажи «да», пожалуйста 💖',
  'Он даже купил тебе цветы 💐',
  'Ну пожалуйста-пожалуйста 🥹',
  'Кажется, у кнопки «Нет» кончились силы 😏',
];
let tries = 0;
let saidYes = false;

function runAway(e) {
  if (e) e.preventDefault();
  if (saidYes) return;
  tries++;
  sfx.sad();
  setMood(tries >= 3 ? 'cry' : 'sad');

  const r0 = noBtn.getBoundingClientRect();
  burst(r0.left + r0.width / 2, r0.top + r0.height / 2, 12, 3, TEARS, ['dot']);

  noBtn.textContent = noTexts[Math.min(tries - 1, noTexts.length - 1)];
  plea.textContent = pleas[Math.min(tries - 1, pleas.length - 1)];
  plea.classList.remove('wiggle'); void plea.offsetWidth; plea.classList.add('wiggle');

  yesBtn.style.setProperty('--s', Math.min(1 + tries * .14, 2.1));
  if (tries >= 3) { card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); }

  // кнопка «Нет» убегает по всему экрану
  if (!noBtn.classList.contains('runaway')) {
    document.body.appendChild(noBtn);
    noBtn.classList.add('runaway');
    noBtn.style.left = r0.left + 'px';
    noBtn.style.top = r0.top + 'px';
    void noBtn.offsetWidth;
  }
  noBtn.style.setProperty('--ns', Math.max(.55, 1 - tries * .07));
  const yr = yesBtn.getBoundingClientRect();
  const w = noBtn.offsetWidth, h = noBtn.offsetHeight;
  let x, y, tryN = 0;
  do {
    x = rand(10, W - w - 10);
    y = rand(10, H - h - 10);
    tryN++;
  } while (tryN < 20 && Math.hypot(x + w / 2 - (yr.left + yr.width / 2), y + h / 2 - (yr.top + yr.height / 2)) < 160);
  noBtn.style.left = x + 'px';
  noBtn.style.top = y + 'px';

  if (tries >= 8) {
    noBtn.classList.add('vanish');
    setTimeout(() => (noBtn.style.display = 'none'), 500);
  }
}
noBtn.addEventListener('mouseenter', runAway);
noBtn.addEventListener('touchstart', runAway, { passive: false });
noBtn.addEventListener('click', runAway);

yesBtn.addEventListener('mouseenter', () => { if (!saidYes) setMood('wow', false); });
yesBtn.addEventListener('mouseleave', () => { if (!saidYes) setMood(mood, false); });

yesBtn.addEventListener('click', async () => {
  if (saidYes) return;
  saidYes = true;
  noBtn.style.display = 'none';
  sfx.yay();
  setMood('love');
  bear.classList.add('jump');

  const r = yesBtn.getBoundingClientRect();
  burst(r.left + r.width / 2, r.top + r.height / 2, 130, 14);
  $('flash').classList.add('go');

  const ura = $('ura');
  ura.innerHTML = '';
  [...'УРА!!!'].forEach((ch, i) => {
    const s = document.createElement('span');
    s.textContent = ch;
    s.style.setProperty('--i', i);
    ura.appendChild(s);
  });
  $('celebrate').classList.add('show');
  rain(130);
  [300, 700, 1100, 1500, 1900].forEach((t) => setTimeout(firework, t));

  await wait(2800);
  $('celebrate').classList.remove('show');
  $('flash').classList.remove('go');
  bear.classList.remove('jump');
  go('s3');
  say('Я так счастлив! 🥹');
});

/* ---------- 3–4. Выбор места и времени ---------- */
const choice = {};
function setupGrid(gridId, key, next) {
  const grid = $(gridId);
  grid.querySelectorAll('.opt').forEach((b) =>
    b.addEventListener('click', async () => {
      if (grid.classList.contains('done')) return;
      grid.classList.add('done');
      b.classList.add('picked');
      choice[key] = b.dataset.v;
      const r = b.getBoundingClientRect();
      burst(r.left + r.width / 2, r.top + r.height / 2, 45, 8);
      sfx.sparkle();
      setMood('wow', false);
      bear.classList.add('jump');
      await wait(1000);
      bear.classList.remove('jump');
      setMood('love');
      next();
    })
  );
}
setupGrid('places', 'place', () => { go('s4'); say('Отличный выбор! 😍'); });
setupGrid('times', 'time', async () => {
  $('tPlace').textContent = choice.place;
  $('tTime').textContent = choice.time;
  await go('s5');
  bear.classList.add('dance', 'gift');
  sfx.yay();
  rain(90);
  say('Это тебе 🌸', 3500);
  let n = 0;
  const iv = setInterval(() => { firework(); if (++n >= 10) clearInterval(iv); }, 650);
  await wait(900);
  await typeText($('note'), 'Милена, спасибо, что сказала «да» 🥹 Обещаю, это будет самая тёплая прогулка. Мишка уже считает минуты до встречи 💕', 42);
  $('hugRow').classList.add('on');
  $('hint').classList.add('on');
  $('replay').classList.add('on');
  setInterval(() => rain(20), 4000);
});

$('replay').addEventListener('click', () => setTimeout(() => location.reload(), 300));


/* ================== Живой мишка ================== */
const bubble = $('bubble');
let bubbleTimer = null;
function say(text, ms = 2400) {
  bubble.textContent = text;
  bubble.classList.remove('on'); void bubble.offsetWidth; bubble.classList.add('on');
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => bubble.classList.remove('on'), ms);
}

// глаза следят за пальцем / курсором
const pupils = $('pupils');
addEventListener('pointermove', (e) => {
  const r = bear.getBoundingClientRect();
  const dx = e.clientX - (r.left + r.width / 2);
  const dy = e.clientY - (r.top + r.height * .35);
  const d = Math.hypot(dx, dy) || 1;
  const k = Math.min(1, d / 200);
  pupils.style.transform = `translate(${(dx / d) * 3.5 * k}px, ${(dy / d) * 3 * k}px)`;
});

// нажатие на мишку — щекотка
const tickles = ['Хи-хи, щекотно! 🙈', 'Милена, ты самая красивая ✨', 'Я тебя очень жду 💕', 'Обнимашки? 🤗', 'Ой, мне приятно 😊', 'Ты мне нравишься 🥰'];
let tIdx = 0;
bear.addEventListener('click', (e) => {
  burst(e.clientX, e.clientY, 18, 5);
  [1200, 1500, 1300, 1700].forEach((f, i) => tone(f, .07, 'triangle', .05, i * .07));
  if (bear.classList.contains('cry') || bear.classList.contains('sad')) {
    say('Утешь меня — нажми «Да» 🥺');
    return;
  }
  say(curStep === 's2' ? 'Ну нажми «Да» 😉' : tickles[tIdx++ % tickles.length]);
  bear.classList.remove('tickle'); void bear.getBoundingClientRect(); bear.classList.add('tickle');
  setTimeout(() => bear.classList.remove('tickle'), 560);
  const before = mood;
  setMood('wow', false);
  setTimeout(() => setMood(before, false), 900);
});


/* ================== Обнимашки ================== */
const hugs = ['Обнимаю крепко-крепко! 🤗', 'Ещё! Ещё! 🥰', 'Самые тёплые обнимашки 💞', 'Не отпущу! 🧸💕'];
let hugN = 0;
$('hugBtn').addEventListener('click', () => {
  bear.classList.remove('hug'); void bear.getBoundingClientRect(); bear.classList.add('hug');
  setMood('love');
  say(hugs[hugN++ % hugs.length]);
  $('hugCount').textContent = `Обнимашек: ${hugN} 💗`;
  const r = bear.getBoundingClientRect();
  burst(r.left + r.width / 2, r.top + r.height / 2, 60, 10, PINKS, ['heart']);
  [523, 659, 784].forEach((f, i) => tone(f, .4, 'sine', .06, i * .06));
  setTimeout(() => bear.classList.remove('hug'), 1200);
});
