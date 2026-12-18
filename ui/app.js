'use strict';
const $ = (id) => document.getElementById(id);
const send = (cmd, data = {}) => window.ipc.postMessage(JSON.stringify({ cmd, ...data }));
const paths = {
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M9 9a3 3 0 1 1 5 2.2Q12 12 12 14 M12 17h.01',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M12 11v5 M12 7h.01',
  undo: 'M9 5 3 11l6 6 M3 11h11q7 0 7 8',
  down: 'm6 9 6 6 6-6',
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  left: 'M3 4v6h6 M3.5 10a9 9 0 1 1 1.7 8',
  right: 'M21 4v6h-6 M20.5 10a9 9 0 1 0-1.7 8',
  press: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  upload: 'M12 16V3 M6 9l6-6 6 6 M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4',
  check: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M8 12l3 3 5-6',
  keyboard:
    'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2 M6 9h.1 M10 9h.1 M14 9h.1 M18 9h.1 M6 12h.1 M10 12h.1 M14 12h.1 M18 12h.1 M8 15h8',
  local: 'M3 4h18v13H3z M2 20h20',
  mute: 'M3 9h4l5-4v14l-5-4H3z M16 9l6 6 M22 9l-6 6',
  play: 'M4 5l10 7-10 7z M17 5v14 M21 5v14',
  next: 'M4 5l12 7-12 7z M20 5v14',
  prev: 'M20 5 8 12l12 7z M4 5v14',
  stop: 'M5 5h14v14H5z',
  loud: 'M2 9h4l5-4v14l-5-4H2z M15 9q3 3 0 6 M18 5q7 7 0 14',
  quiet: 'M2 9h4l5-4v14l-5-4H2z M15 9q3 3 0 6',
  mouse: 'M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0z M12 6v4',
  plus: 'M5 12h14 M12 5v14',
};
function icon(name, size = 18) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
}
const names = [
  'Taste 1',
  'Taste 2',
  'Taste 3',
  'Taste 4',
  'Taste 5',
  'Taste 6',
  'Links drehen',
  'Drücken',
  'Rechts drehen',
];
const dialIcons = ['left', 'press', 'right'];
const modKeys = [
  [8, '⌘', 'cmd'],
  [2, '⇧', 'shift'],
  [4, '⌥', 'alt'],
  [1, '⌃', 'ctrl'],
];
const mediaNames = {
  205: 'Play / Pause',
  181: 'Nächster Titel',
  182: 'Voriger Titel',
  183: 'Stopp',
  226: 'Stumm',
  233: 'Lauter',
  234: 'Leiser',
};
const mediaIcons = {
  205: 'play',
  181: 'next',
  182: 'prev',
  183: 'stop',
  226: 'mute',
  233: 'loud',
  234: 'quiet',
};
const mouseNames = {
  1: 'Linksklick',
  2: 'Rechtsklick',
  4: 'Mittelklick',
  8: 'Nach oben scrollen',
  16: 'Nach unten scrollen',
};
const keys = {};
const physical = {};
function key(code, label, dom) {
  keys[code] = label;
  physical[dom] = code;
}
[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].forEach((letter, i) =>
  key(i + 4, letter === 'Y' ? 'Z' : letter === 'Z' ? 'Y' : letter, 'Key' + letter),
);
[...'1234567890'].forEach((digit, i) => key(i + 30, digit, 'Digit' + digit));
[
  'Enter',
  'Escape',
  'Backspace',
  'Tab',
  'Space',
  'Minus',
  'Equal',
  'BracketLeft',
  'BracketRight',
  'Backslash',
  'IntlHash',
  'Semicolon',
  'Quote',
  'Backquote',
  'Comma',
  'Period',
  'Slash',
  'CapsLock',
].forEach((dom, i) =>
  key(
    i + 40,
    [
      'Return',
      'Esc',
      'Löschen',
      'Tab',
      'Leertaste',
      'ß',
      '´',
      'Ü',
      '+',
      '#',
      '# (ISO)',
      'Ö',
      'Ä',
      '^',
      ',',
      '.',
      '−',
      'Feststelltaste',
    ][i],
    dom,
  ),
);
for (let f = 1; f <= 24; f++) key(f <= 12 ? 57 + f : 91 + f, 'F' + f, 'F' + f);
[
  'Insert',
  'Home',
  'PageUp',
  'Delete',
  'End',
  'PageDown',
  'ArrowRight',
  'ArrowLeft',
  'ArrowDown',
  'ArrowUp',
].forEach((dom, i) =>
  key(
    i + 73,
    ['Einfügen', 'Pos 1', 'Bild ↑', 'Entfernen', 'Ende', 'Bild ↓', '→', '←', '↓', '↑'][i],
    dom,
  ),
);
key(100, '&lt;', 'IntlBackslash');
const shortNames = {
  40: '↩',
  41: 'Esc',
  42: '⌫',
  43: '⇥',
  44: '␣',
  57: '⇪',
  73: 'Ins',
  74: '↖',
  75: '⇞',
  76: '⌦',
  77: '↘',
  78: '⇟',
};
const common = {
  '8:6': 'Kopieren',
  '8:25': 'Einfügen',
  '8:28': 'Rückgängig',
  '8:27': 'Ausschneiden',
  '8:4': 'Alles wählen',
  '8:22': 'Sichern',
  '8:44': 'Spotlight',
  '10:33': 'Screenshot',
  '10:28': 'Wiederholen',
  '8:9': 'Suchen',
  '10:9': 'Projektsuche',
  '8:19': 'Datei öffnen',
  '10:19': 'Befehle',
  '1:43': 'Nächster Tab',
  '8:43': 'App wechseln',
  '8:26': 'Schließen',
  '8:23': 'Neuer Tab',
  '8:17': 'Neu',
};
const chord = (code, mods = 8) => ({ type: 'keys', value: [[mods, code]] });
const media = (value) => ({ type: 'media', value });
const volume = () => [media(234), media(226), media(233)];
const blank = () => Array(9).fill(null);
// Both agents use the same physical layout. Use HID Control, not Command.
// The two agents assign different actions to Ctrl+O and Ctrl+T.
const agents = {
  Claude: { title: 'Claude Code CLI', transcript: 18, extra: 23, label: 'Aufgaben' },
  Codex: { title: 'Codex CLI', transcript: 23, extra: 18, label: 'Antwort kop.' },
};
function agentLayer(agent) {
  return [
    chord(21, 1), chord(agent.transcript, 1), chord(10, 1),
    chord(25, 1), chord(agent.extra, 1), chord(41, 0),
    chord(82, 0), media(226), chord(81, 0),
  ];
}
function agentLabel(agent, action) {
  if (!agent || action?.type !== 'keys' || action.value.length !== 1) return;
  const [mods, code] = action.value[0];
  if (!mods && code === 41) return 'Abbrechen';
  if (mods !== 1) return;
  return { 21: 'Suche', 10: 'Editor', 25: 'Bild einfügen',
    [agent.transcript]: 'Transkript', [agent.extra]: agent.label }[code];
}
const presets = {
  'Mac-Basics': () => [
    chord(6),
    chord(25),
    chord(28),
    chord(33, 10),
    chord(44),
    media(205),
    ...volume(),
  ],
  Musik: () => [182, 205, 181, 234, 226, 233].map(media).concat(volume()),
  Bearbeiten: () => [
    chord(27),
    chord(6),
    chord(25),
    chord(28),
    chord(28, 10),
    chord(22),
    chord(80, 0),
    chord(40, 0),
    chord(79, 0),
  ],
  Programmieren: () => [
    chord(9),
    chord(9, 10),
    chord(19),
    chord(19, 10),
    chord(22),
    chord(43, 1),
    ...volume(),
  ],
  [agents.Claude.title]: () => agentLayer(agents.Claude),
  [agents.Codex.title]: () => agentLayer(agents.Codex),
  'F13 bis F18': () => [104, 105, 106, 107, 108, 109].map((c) => chord(c, 0)).concat(volume()),
  'Leerer Entwurf': blank,
};
let draft = { layer: 0, layers: [presets['Mac-Basics'](), blank(), blank()] };
let slot = 0,
  step = 0,
  recording = false,
  connected = false,
  busy = false,
  ready = false,
  canSave = false,
  toastTimer;
const historyStack = [];
let rgbPad = false;
let supportsColors = false;
let colorTask = null;
const savedRows = [null, null, null];

const htmlColor = (rgb) =>
  '#' +
  rgb
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
const rgbBytes = (hex) => hex.match(/[0-9a-f]{2}/gi).map((v) => parseInt(v, 16));
function colorCommand(op, n, row, done) {
  if (busy || !supportsColors) return;
  busy = true;
  colorTask = { op, n, done };
  updateReview();
  send('colors', { op, layer: n, colors: row || Array(6).fill([0, 0, 0]) });
}
function colorResponse(data) {
  const task = colorTask;
  colorTask = null;
  busy = false;
  updateReview();
  if (!task) return;
  if (data.error) {
    const status = $('colorStatus');
    if (status && $('modal').open) status.textContent = data.error;
    else notify(data.error);
    return;
  }
  const row = data.row;
  if (task.op !== 'preview') savedRows[task.n] = row;
  task.done(row);
}
function readPalettes(n = 0) {
  colorCommand('read', n, null, () => {
    if (n === 2) render();
    else readPalettes(n + 1);
  });
}
function showColors() {
  if (!connected || busy) return;
  const n = draft.layer;
  colorCommand('read', n, null, (row) => colorEditor(n, structuredClone(row)));
}
function colorEditor(n, row) {
  let selected = slot < 6 ? slot : 0;
  let all = false;
  const swatches = [
    '#FF2030',
    '#FF8200',
    '#FFDA00',
    '#34FF60',
    '#00F4DD',
    '#007FFF',
    '#0000FF',
    '#A640FF',
    '#FF29B3',
    '#FFFFFF',
    '#000000',
  ];
  dialog(
    'LED-Farben · Ebene ' + (n + 1),
    `
  <div id="paletteBox">
    <div class="ledScope"><span id="ledScope"></span><button id="whole" aria-pressed="false">Alle 6 Tasten</button></div>
    <div class="lampGrid">${row.map((_, i) => `<button aria-label="Taste ${i + 1}" class="lamp"><span></span>0${i + 1}</button>`).join('')}</div>
    <div class="paint">${swatches.map((hex) => `<button aria-label="${hex === '#000000' ? 'Licht aus' : hex}" title="${hex === '#000000' ? 'Aus' : hex}" style="background:${hex}">${hex === '#000000' ? '⏻' : ''}</button>`).join('')}</div>
    <div class="mix"><div>${['Rot', 'Grün', 'Blau'].map((name, i) => `<label>${name}<input type="range" min="0" max="255" aria-label="${name}" style="accent-color:${['#D64448', '#1D996D', '#417CDB'][i]}"><output></output></label>`).join('')}</div>
    <div><div id="chip"></div><input id="hex" maxlength="7" aria-label="Farbcode" spellcheck="false"></div></div>
    <div id="colorStatus" role="status">Die Vorschau dauert 6 Sekunden. Gespeicherte Farben bleiben auch nach dem Ausstecken erhalten.</div>
  </div>`,
    '<button id="previewColors">Vorschau</button><button class="primary" id="saveColors">Auf Pad speichern</button>',
  );
  const lamps = [...document.querySelectorAll('.lamp')];
  const sliders = [...document.querySelectorAll('.mix input[type=range]')];
  const refresh = () => {
    $('ledScope').textContent = all ? 'Ganze Ebene' : 'Taste 0' + (selected + 1);
    $('whole').setAttribute('aria-pressed', String(all));
    lamps.forEach((lamp, i) => {
      lamp.setAttribute('aria-pressed', String(all || i === selected));
      lamp.style.setProperty('--led', htmlColor(row[i]));
    });
    sliders.forEach((s, i) => (s.nextElementSibling.textContent = s.value = row[selected][i]));
    $('hex').value = $('chip').style.background = htmlColor(row[selected]);
  };
  const paint = (rgb) => {
    for (let i = 0; i < 6; i++) if (all || i === selected) row[i] = rgb.slice();
    refresh();
  };
  lamps.forEach(
    (lamp, i) =>
      (lamp.onclick = () => {
        selected = i;
        all = false;
        refresh();
      }),
  );
  $('whole').onclick = () => {
    all = !all;
    if (all) paint(row[selected]);
    else refresh();
  };
  document
    .querySelectorAll('.paint button')
    .forEach((b, i) => (b.onclick = () => paint(rgbBytes(swatches[i]))));
  sliders.forEach((slider) => (slider.oninput = () => paint(sliders.map((s) => Number(s.value)))));
  $('hex').onchange = () => {
    if (/^#?[0-9a-f]{6}$/i.test($('hex').value)) paint(rgbBytes($('hex').value));
    else refresh();
  };
  let previewTimer;
  $('previewColors').onclick = () =>
    colorCommand('preview', n, row, () => {
      clearTimeout(previewTimer);
      const status = $('colorStatus');
      previewTimer = setTimeout(() => {
        status.textContent = 'Vorschau beendet. Änderungen werden erst beim Speichern übernommen.';
      }, 6000);
      $('colorStatus').textContent =
        'Vorschau läuft für 6 Sekunden. Die aktive Ebene bleibt unverändert.';
    });
  $('saveColors').onclick = () =>
    colorCommand('save', n, row, () => {
      $('modal').close();
      render();
      notify('LED-Farben für Ebene ' + (n + 1) + ' auf dem Pad gespeichert.');
    });
  refresh();
}

const rgbColors = ['Blau', 'Rot', 'Weiß'];
const rgbInfo =
  '<p>Beim Einstecken startet das Pad auf Ebene 1. Ein Doppelklick wechselt zwischen den drei Ebenen. Ein Klick sendet die Stummtaste. Das funktioniert auch ohne App.</p><p>Das Fenster zeigt den Entwurf. Unter „LED-Farben“ kannst du die Farben pro Taste auf dem Pad speichern. Die aktive Ebene erkennst du am Licht des Pads.</p>';
const rgbTransfer =
  '<p>Alle drei Tastenprofile werden gemeinsam ersetzt. Die LED-Farben bleiben erhalten. Freie Positionen auf Ebene 2 übernehmen die Belegung von Ebene 1. Freie Positionen auf Ebene 1 und 3 bleiben ohne Funktion.</p><p>Die Änderungen gelten bis zum Trennen der Stromversorgung. Danach lädt das Pad die in der Firmware hinterlegten Profile. Dein Entwurf bleibt auf dem Mac.</p>';
let runtime = { enabled: false, active: 0, registered: false };
const layerColors = ['Grün', 'Blau', 'Violett'];
const reserved = (i) => (rgbPad || runtime.enabled) && i === 7;
const otherLayer = () => !rgbPad && runtime.enabled && runtime.active !== draft.layer;
const hasBindings = () =>
  rgbPad
    ? draft.layers.some((l) => l.some((a, i) => a && i !== 7))
    : layer().some((a, i) => a && !reserved(i));
const layer = () => draft.layers[draft.layer];
const current = () => layer()[slot];
function shortcut([mods, code], short = false) {
  return (
    modKeys
      .filter(([bit]) => mods & bit)
      .reverse()
      .map((m) => m[1])
      .join('') + ((short && shortNames[code]) || keys[code])
  );
}
function describe(a) {
  if (!a) return rgbPad ? 'Frei' : 'Unverändert';
  if (a.type === 'media') return mediaNames[a.value];
  if (a.type === 'mouse') return mouseNames[a.value];
  return a.value.map((k) => shortcut(k, true)).join(' → ');
}
function face(a) {
  if (!a) return [icon('plus', '1em'), 'Frei'];
  if (a.type === 'media') return [icon(mediaIcons[a.value], '1.05em'), describe(a)];
  if (a.type === 'mouse') return [icon('mouse', '1em'), describe(a)];
  if (a.value.length > 1) return [a.value.length + '×', 'Tastenfolge'];
  const [mods, code] = a.value[0];
  return [shortcut(a.value[0], true), common[mods + ':' + code] || (mods ? 'Kurzbefehl' : 'Taste')];
}
function notify(text) {
  clearTimeout(toastTimer);
  $('toast').textContent = text;
  $('toast').hidden = false;
  toastTimer = setTimeout(() => ($('toast').hidden = true), 4600);
}
function local(text, symbol = 'local') {
  $('local').innerHTML = icon(symbol, 17) + text;
}
function persist() {
  if (canSave) send('save', { draft });
}
function change(edit) {
  historyStack.push({ draft: structuredClone(draft), slot, step });
  if (historyStack.length > 60) historyStack.shift();
  edit();
  persist();
  render();
}
function choose(index) {
  slot = index;
  step = 0;
  render();
}
function updateReview() {
  $('review').disabled = !ready || !connected || busy || !hasBindings();
  $('review').innerHTML =
    icon('upload') +
    (rgbPad
      ? 'Alle Profile senden …'
      : otherLayer()
        ? 'Ebene ' + (draft.layer + 1) + ' aktivieren …'
        : 'Auf Pad übertragen …');
  $('mode').disabled = busy || !ready;
  for (const id of ['previewColors', 'saveColors', 'cancel'])
    if ($(id) && $('colorStatus')) $(id).disabled = busy;
  if ($('paletteBox')) $('paletteBox').inert = busy;
  if ($('previewLED')) $('previewLED').disabled = !connected || busy;
  if ($('toggleMode')) $('toggleMode').disabled = !connected || busy;
  if ($('activate')) $('activate').disabled = !connected || busy;

  $('review').title = !connected
    ? 'Pad über USB verbinden'
    : !hasBindings()
      ? 'Zuerst eine Taste belegen'
      : 'Auswahl vor dem Schreiben prüfen';
  if ($('syncRgb')) $('syncRgb').disabled = !connected || busy;
  if ($('confirm'))
    $('confirm').disabled = !connected || busy || !document.querySelector('.pick:checked');
}
function render() {
  recording = false;
  $('undo').disabled = !historyStack.length;
  document.body.dataset.active = rgbPad ? draft.layer : runtime.active;
  document.body.classList.toggle('rgb', rgbPad);
  $('lockOption').hidden = !supportsColors;
  $('mode').classList.toggle('enabled', rgbPad || (runtime.enabled && runtime.registered));
  $('mode').title = supportsColors
    ? 'Farben für diese Ebene auf dem Pad bearbeiten'
    : 'Ebenenwechsel und LED einrichten';
  $('mode').innerHTML =
    icon('press', 16) +
    (rgbPad
      ? supportsColors
        ? 'LED-Farben'
        : 'RGB · Regler & LED'
      : runtime.enabled
        ? runtime.registered
          ? 'Aktiv · Ebene ' + (runtime.active + 1)
          : 'Regler prüfen'
        : 'Regler & LED');
  const agent = agents[draft.agents?.[draft.layer]];
  $('hint').textContent = agent
    ? agent.title + ' · Terminal fokussieren'
    : rgbPad || runtime.enabled ? 'Doppelklick · Ebene wechseln' : '';

  $('layers').innerHTML = [0, 1, 2]
    .map(
      (n) =>
        `<button class="${!rgbPad && runtime.enabled && n === runtime.active ? 'activeLayer' : ''}" aria-pressed="${draft.layer === n}" title="Ebene ${n + 1} bearbeiten">${rgbPad && !supportsColors ? rgbColors[n] : 'Ebene ' + (n + 1)}</button>`,
    )
    .join('');
  [...$('layers').children].forEach(
    (b, n) =>
      (b.onclick = () => {
        draft.layer = n;
        step = 0;
        render();
        persist();
      }),
  );
  document
    .querySelectorAll('.lights i')
    .forEach((i, n) =>
      i.classList.toggle('on', n === (!rgbPad && runtime.enabled ? runtime.active : draft.layer)),
    );
  const shown = rgbPad && draft.layer === 1 ? layer().map((a, i) => a || draft.layers[0][i]) : layer();
  $('keys').innerHTML = shown
    .slice(0, 6)
    .map((a, i) => {
      const [main, fallback] = face(a);
      const label = agentLabel(agent, a) || fallback;
      const color = supportsColors && savedRows[draft.layer]?.[i];
      return `<button class="key" aria-pressed="${i === slot}" title="${names[i]} · ${describe(a)}"><small>0${i + 1}</small>${color ? '<i class="pixel" style="background:' + htmlColor(color) + '"></i>' : ''}<strong class="${!main.includes('svg') && main.length >= 4 ? 'long' : ''}">${main}</strong><span class="caption">${label}</span></button>`;
    })
    .join('');
  [...$('keys').children].forEach((b, i) => (b.onclick = () => choose(i)));
  $('knob').classList.toggle('active', slot >= 6);
  $('turns').innerHTML = shown
    .slice(6)
    .map(
      (a, i) =>
        `<button aria-pressed="${slot === i + 6}" title="${reserved(i + 6) ? 'Klick für Stumm, Doppelklick für Ebenenwechsel' : describe(a)}">${icon(dialIcons[i], 20)}<span><small>${names[i + 6]}</small>${reserved(i + 6) ? 'Stumm / Ebene' : describe(a)}</span></button>`,
    )
    .join('');
  [...$('turns').children].forEach((b, i) => (b.onclick = () => choose(i + 6)));
  $('badge').innerHTML = slot < 6 ? '0' + (slot + 1) : icon(dialIcons[slot - 6]);
  $('title').textContent = names[slot];
  renderEditor();
  updateReview();
}
function field(label, id, values, value) {
  return `<label class="field"><span>${label}</span><div class="select"><select id="${id}">${Object.entries(
    values,
  )
    .map(([v, name]) => `<option value="${v}" ${v == value ? 'selected' : ''}>${name}</option>`)
    .join('')}</select>${icon('down', 15)}</div></label>`;
}
function renderEditor() {
  if (rgbPad && reserved(slot)) {
    $('editor').innerHTML = '<div class="explain"><b>Reglerdruck</b>' + rgbInfo + '</div>';
    $('note').textContent = 'Der Reglerdruck ist in der Firmware festgelegt.';
    return;
  }
  if (reserved(slot)) {
    $('editor').innerHTML =
      '<div class="explain"><b>Ein Klick</b><p>Ton nach 0,35 Sekunden stummschalten oder wieder einschalten.</p><b>Doppelklick</b><p>Zur nächsten belegten Ebene wechseln. Das Pad blinkt kurz ein-, zwei- oder dreimal. Der Mac zeigt die Ebenennummer 10 Sekunden lang in einer festen Farbe an.</p><button id="editMode">Regler & LED</button></div>';
    $('editMode').onclick = showMode;
    $('note').innerHTML =
      icon('info', 16) + 'MakroPad läuft bei geschlossenem Fenster weiter. Mit ⌘Q beendest du die App.';
    return;
  }

  const a = current();
  const type = a?.type || 'skip';
  let html = field(
    'Aktion',
    'type',
    {
      keys: 'Tastenkürzel',
      media: 'Mediensteuerung',
      mouse: 'Maus',
      skip: rgbPad
        ? draft.layer === 1
          ? 'Von Ebene 1 übernehmen'
          : 'Ohne Funktion'
        : 'Nicht übertragen',
    },
    type,
  );
  if (type === 'keys') {
    const [mods, code] = a.value[step];
    html += `<div class="row steps">${a.value.length === 1 ? '<span class="stepLabel">Einzelnes Kürzel</span>' : a.value.map((_, n) => `<button aria-pressed="${n === step}">#${n + 1}</button>`).join('')}${a.value.length < 5 ? `<button id="append" title="Schritt hinzufügen">+ ${a.value.length === 1 ? 'Schritt' : ''}</button>` : ''}${a.value.length > 1 ? '<button id="remove" title="Schritt entfernen">−</button>' : ''}</div>`;
    html += field('Taste · Deutsch (QWERTZ)', 'code', keys, code);
    html +=
      '<span class="label">Kombination</span><div class="row mods">' +
      modKeys
        .map(
          ([bit, glyph, label]) =>
            `<button aria-pressed="${!!(mods & bit)}">${glyph}<small>${label}</small></button>`,
        )
        .join('') +
      '</div>';
    html += '<button id="record">' + icon('keyboard') + 'Kürzel aufnehmen</button>';
  }
  if (type === 'media' || type === 'mouse')
    html += field('Funktion', 'function', type === 'media' ? mediaNames : mouseNames, a.value);
  $('editor').innerHTML = html;
  $('type').onchange = (e) =>
    change(() => {
      step = 0;
      layer()[slot] = {
        keys: chord(4, 0),
        media: media(205),
        mouse: { type: 'mouse', value: 1 },
        skip: null,
      }[e.target.value];
    });
  if ($('function')) $('function').onchange = (e) => change(() => (a.value = Number(e.target.value)));
  if (type === 'keys') {
    document.querySelectorAll('.steps button[aria-pressed]').forEach(
      (b, n) =>
        (b.onclick = () => {
          step = n;
          render();
        }),
    );
    if ($('append'))
      $('append').onclick = () =>
        change(() => {
          a.value.push([0, 4]);
          step = a.value.length - 1;
        });
    if ($('remove'))
      $('remove').onclick = () =>
        change(() => {
          a.value.splice(step, 1);
          step = Math.max(0, step - 1);
        });
    $('code').onchange = (e) => change(() => (a.value[step][1] = Number(e.target.value)));
    document
      .querySelectorAll('.mods button')
      .forEach((b, n) => (b.onclick = () => change(() => (a.value[step][0] ^= modKeys[n][0]))));
    $('record').onclick = () => {
      if (recording) return render();
      recording = true;
      $('record').className = 'listening';
      $('record').textContent = 'Kürzel drücken · Esc beendet';
    };
  }
  $('note').innerHTML =
    icon('info', 16) +
    '<span>' +
    (rgbPad
      ? draft.layer === 1 && type === 'skip'
        ? 'Übernimmt von Ebene 1 · ' + describe(draft.layers[0][slot])
        : 'Änderungen gelten nach dem Senden bis zum Ausstecken.'
      : type === 'skip'
        ? 'Diese Position bleibt beim Übertragen auf dem Gerät unverändert.'
        : runtime.enabled
          ? 'Beim Wechsel zu dieser Ebene werden ihre belegten Tasten auf das Pad geschrieben.'
          : 'Lokaler Entwurf. Die Belegung auf dem Pad lässt sich nicht auslesen.') +
    '</span>';
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') $('menu').hidden = true;
  if (!recording || $('modal').open) return;
  e.preventDefault();
  if (e.key === 'Escape') return render();
  if (e.repeat || ['Meta', 'Shift', 'Alt', 'Control'].includes(e.key)) return;
  const code = physical[e.code];
  if (!code) return notify('Diese Taste wird nicht unterstützt.');
  change(
    () => (current().value[step] = [+e.ctrlKey + 2 * e.shiftKey + 4 * e.altKey + 8 * e.metaKey, code]),
  );
});
window.addEventListener('blur', () => {
  if (recording) render();
});
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.presets')) $('menu').hidden = true;
  if (recording && !e.target.closest('#record')) {
    recording = false;
    $('record').className = '';
    $('record').innerHTML = icon('keyboard') + 'Kürzel aufnehmen';
  }
});
$('undo').innerHTML = icon('undo');
$('undo').onclick = () => {
  const past = historyStack.pop();
  if (past) {
    ({ draft, slot, step } = past);
    persist();
    render();
  }
};
$('knob').onclick = () => choose(7);
$('template').innerHTML = icon('grid', 15) + 'Vorlagen' + icon('down', 14);
$('template').onclick = () => ($('menu').hidden = !$('menu').hidden);
for (const [name, create] of Object.entries(presets)) {
  const button = document.createElement('button');
  button.textContent = name;
  button.onclick = () => {
    $('menu').hidden = true;
    change(() => {
      const agent = Object.keys(agents).find((id) => agents[id].title === name);
      if (agent || draft.agents) {
        draft.agents ??= [null, null, null];
        draft.agents[draft.layer] = agent || null;
      }
      draft.layers[draft.layer] = create();
      slot = step = 0;
    });
    notify(name + ' · Ebene ' + (draft.layer + 1) + ' · Nur lokal geändert.');
  };
  $('menu').append(button);
}
function dialog(title, content, actions = '') {
  $('toast').hidden = true;
  $('modal').innerHTML =
    `<h2 id="modalTitle">${title}</h2>${content}<div class="row"><button id="cancel">${actions ? 'Abbrechen' : 'Verstanden'}</button>${actions}</div>`;
  $('cancel').onclick = () => $('modal').close();
  if (!$('modal').open) $('modal').showModal();
}
$('lockLeds').onchange = () => {
  $('lockLeds').disabled = true;
  send('togglelock');
};
$('help').innerHTML = icon('help', 20);
$('help').onclick = () =>
  rgbPad
    ? dialog('MakroPad RGB', rgbInfo + (supportsColors ? '<p><strong>Mac sperren</strong><br>„LEDs beim Sperren ausschalten“ gilt für alle Ebenen. Beim Entsperren leuchtet wieder die aktive Ebene. Du findest den Schalter unten im Fenster und im MakroPad-Menü oben auf dem Mac. Auch bei geschlossenem Fenster bleibt MakroPad in der Menüleiste aktiv.</p>' : '') + rgbTransfer)
    : dialog(
        'Dein MakroPad einrichten',
        `
  <p><strong>1. Entwurf anpassen</strong><br>Wähle eine Taste oder eine der drei Regleraktionen. Die erste Vorlage ist ein Vorschlag. Deine Änderungen speichert die App automatisch auf diesem Mac.</p>
  <p><strong>2. Kürzel festlegen</strong><br>Wähle eine Taste und die Zusatztasten. Mit „+ Schritt“ erstellst du eine Folge aus bis zu fünf Kürzeln. Vom System reservierte Kürzel bitte über die Auswahl einstellen. Die Beschriftung entspricht einer deutschen Tastatur.</p>
  <p><strong>3. Auswahl übertragen</strong><br>Prüfe die Häkchen vor dem Schreiben. Nur markierte Positionen werden überschrieben. „Rückgängig“ gilt nur für den lokalen Entwurf. Merk dir die alte Belegung vor dem ersten Schreiben.</p>
  <p><strong>Ebenen</strong><br>Oben wählst du den Entwurf zum Bearbeiten. „Regler & LED“ richtet den Wechsel per Doppelklick ein. Das Pad nutzt dafür immer die erste Hardware-Ebene. Ohne Reglerwechsel setzt die App einen physischen Ebenenschalter voraus.</p>
  <p>USB · 1189:8890 · CH57x-2</p>`,
      );
$('review').innerHTML = icon('upload') + 'Auf Pad übertragen …';
function showMode() {
  if (supportsColors) return showColors();
  if (rgbPad) return dialog('Regler & LED', rgbInfo);
  const enabled = runtime.enabled;
  const retry = enabled && !runtime.registered;
  dialog(
    'Regler & LED',
    `
    <p><strong>Ein Klick</strong> schaltet den Ton um. Ein <strong>Doppelklick</strong> wechselt zur nächsten belegten Ebene. Das funktioniert auch bei geschlossenem Fenster, solange MakroPad läuft.</p>
    <p><strong>LED-Signal</strong><br>Jeder Lichtimpuls dauert 0,65 Sekunden. Auf dem Mac erscheint die Ebene 10 Sekunden lang in Grün (1), Blau (2) oder Violett (3).</p>
    <div class="lightTest"><span>Ebene ${draft.layer + 1} · ${layerColors[draft.layer]} · ${draft.layer + 1}× 0,65 s</span><button id="previewLED">LED testen</button></div>
    <p>Der Wechsel schreibt die belegten Positionen des lokalen Entwurfs auf die erste Geräteebene. Leere Positionen behalten ihre letzte Funktion.</p>
    <p>${retry ? 'Das Kürzel ist belegt. Beende andere Instanzen von MakroPad und versuche es erneut.' : enabled ? 'Beim Deaktivieren erhält der Regler wieder die normale Stummtaste. Die übrigen Tasten bleiben unverändert.' : 'Einrichten ersetzt nur den Reglerdruck durch das globale Kürzel ⌃⌥F19. Die frühere Belegung lässt sich nicht auslesen.'}</p>`,
    '<button id="toggleMode" class="primary">' +
      (retry ? 'Erneut einrichten' : enabled ? 'Wechsel deaktivieren' : 'Regler einrichten') +
      '</button>',
  );
  $('previewLED').onclick = () => {
    send('preview', { layer: draft.layer });
    $('modal').close();
    notify('Lichttest · Die aktive Ebene bleibt unverändert.');
  };
  $('toggleMode').onclick = () => {
    busy = true;
    updateReview();
    send('knob', { enabled: !enabled || retry });
  };
  updateReview();
}
$('mode').onclick = showMode;
$('review').onclick = () => {
  if (rgbPad) {
    dialog(
      'Alle drei Profile senden?',
      rgbTransfer,
      '<button id="syncRgb" class="primary">Profile senden</button>',
    );
    $('syncRgb').onclick = () => {
      if (!connected || busy || !rgbPad) return;
      busy = true;
      updateReview();
      send('rgb', { draft });
    };
    return;
  }
  if (otherLayer()) {
    const n = draft.layer;
    dialog(
      'Ebene ' + (n + 1) + ' aktivieren?',
      '<p>Die App schreibt alle belegten Positionen dieser Ebene auf das Pad. Der Reglerdruck bleibt für den Wechsel reserviert. Leere Positionen bleiben unverändert.</p>' +
        layer()
          .map((a, i) =>
            a && !reserved(i) ? `<div class="check">${names[i]}<span>${describe(a)}</span></div>` : '',
          )
          .join(''),
      '<button id="activate" class="primary">Aktivieren</button>',
    );
    $('activate').onclick = () => {
      $('modal').close();
      persist();
      send('activate', { layer: n });
    };
    updateReview();
    return;
  }

  const rows = layer()
    .map((a, i) =>
      a && !reserved(i)
        ? `<label class="check"><input type="checkbox" class="pick" value="${i}" ${i === slot ? 'checked' : ''}>${names[i]}<span>${describe(a)}</span></label>`
        : '',
    )
    .join('');
  dialog(
    'Ebene ' + (draft.layer + 1) + ' übertragen',
    '<p>Nur markierte Belegungen werden auf dem Pad überschrieben. Die bisherigen Werte lassen sich nicht wiederherstellen.</p><div><label class="check"><input type="checkbox" id="all">Alle auswählen</label>' +
      rows +
      '</div>',
    '<button id="confirm" class="primary">Übertragen</button>',
  );
  const boxes = [...document.querySelectorAll('.pick')];
  function sync() {
    const n = boxes.filter((b) => b.checked).length;
    $('all').checked = n === boxes.length;
    $('all').indeterminate = n > 0 && n < boxes.length;
    $('confirm').textContent = n + ' übertragen';
    updateReview();
  }
  $('all').onchange = () => {
    boxes.forEach((b) => (b.checked = $('all').checked));
    sync();
  };
  boxes.forEach((b) => (b.onchange = sync));
  sync();
  $('confirm').onclick = () => {
    if (busy || !connected) return;
    const bindings = blank();
    boxes.filter((b) => b.checked).forEach((b) => (bindings[b.value] = layer()[b.value]));
    if (!bindings.some(Boolean)) return;
    busy = true;
    $('modal').innerHTML =
      '<h2 id="modalTitle">Übertragung läuft …</h2><p>Bitte lass das Pad angeschlossen.</p>';
    send('apply', { layer: draft.layer, bindings });
  };
};
$('modal').oncancel = (e) => {
  if (busy) e.preventDefault();
};
function receive(kind, data) {
  switch (kind) {
    case 'lockSetting':
      $('lockLeds').checked = data;
      $('lockLeds').disabled = false;
      break;
    case 'palette':
      supportsColors = data;
      savedRows.fill(null);
      if (data) readPalettes();
      if (!data && $('modal').open) $('modal').close();
      render();
      break;
    case 'colors':
      colorResponse(data);
      break;
    case 'rgb':
      if ($('modal').open) $('modal').close();
      rgbPad = data;
      render();
      break;
    case 'runtime':
      runtime = data;
      render();
      break;
    case 'switched':
      runtime.active = data;
      draft.layer = data;
      step = 0;
      if ($('modal').open) $('modal').close();
      render();
      persist();
      $('toast').hidden = true;
      break;
    case 'configured':
      busy = false;
      $('modal').close();
      render();
      notify(data || (runtime.enabled ? 'Reglerwechsel eingerichtet.' : 'Reglerwechsel deaktiviert.'));
      break;
    case 'warning':
      notify(data);
      break;
    case 'loadError':
    case 'loaded':
      ready = true;
      canSave = kind === 'loaded';
      if (!canSave) {
        local('Lokaler Entwurf nicht lesbar · Speichern deaktiviert', 'info');
        notify('Fehler beim Laden: ' + data);
      } else if (data) {
        draft = data;
        local('Entwurf lokal gespeichert', 'check');
      } else local('Lokaler Entwurf · Vorlage „Mac-Basics“');
      render();
      break;
    case 'saved':
      local(data ? 'Speichern fehlgeschlagen' : 'Entwurf lokal gespeichert', data ? 'info' : 'check');
      if (data) notify(data);
      break;
    case 'status':
      connected = data === null;
      $('status').classList.toggle('ok', connected);
      $('status').textContent = connected
        ? rgbPad
          ? 'USB · RGB'
          : 'USB verbunden'
        : data === 'Kein Pad verbunden'
          ? 'Nicht verbunden'
          : 'USB prüfen';
      $('status').title = data || '1189:8890 · USB';
      updateReview();
      break;
    case 'error':
    case 'finished':
      busy = false;
      $('modal').close();
      if (data) {
        dialog('Übertragung fehlgeschlagen', '<p id="reason"></p>');
        $('reason').textContent = data;
      } else
        notify(
          rgbPad
            ? 'Drei Profile gesendet · gültig bis zum Ausstecken.'
            : 'Auswahl an das Pad gesendet. Teste die Tasten auf Ebene ' + (draft.layer + 1) + '.',
        );
      send('status');
      break;
  }
}
send('load');
send('status');
setInterval(() => {
  if (!busy) send('status');
}, 2500);
