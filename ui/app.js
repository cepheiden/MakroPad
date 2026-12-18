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
let msg = catalog[locale];
const languages = {
  de: 'Deutsch',
  en: 'English',
  es: 'Español',
  fr: 'Français',
  it: 'Italiano',
  pt: 'Português',
  tr: 'Türkçe',
};
const layerName = (n) => `${msg.layer} ${n + 1}`;
const keyName = (n) => `${msg.key} ${n + 1}`;
let names, mediaNames, mouseNames, common, rgbColors, layerColors;
let lastStatus;
let draftStatus = 'local';
const dialIcons = ['left', 'press', 'right'];
const modKeys = [
  [8, '⌘', 'cmd'],
  [2, '⇧', 'shift'],
  [4, '⌥', 'alt'],
  [1, '⌃', 'ctrl'],
];
const mediaLabels = {
  205: 'play',
  181: 'next',
  182: 'previous',
  183: 'stop',
  226: 'mute',
  233: 'louder',
  234: 'quieter',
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
const mouseLabels = {
  1: 'leftClick',
  2: 'rightClick',
  4: 'middleClick',
  8: 'scrollUp',
  16: 'scrollDown',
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
      '⌫',
      'Tab',
      msg.space,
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
      msg.caps,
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
].forEach((dom, i) => key(i + 73, ['Ins', '↖', '⇞', '⌦', '↘', '⇟', '→', '←', '↓', '↑'][i], dom));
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
const shortcutLabels = {
  '8:6': 'copy',
  '8:25': 'paste',
  '8:28': 'undo',
  '8:27': 'cut',
  '8:4': 'selectAll',
  '8:22': 'save',
  '10:33': 'screenshot',
  '10:28': 'redo',
  '8:9': 'find',
  '10:9': 'projectSearch',
  '8:19': 'file',
  '10:19': 'commands',
  '1:43': 'nextTab',
  '8:43': 'switchApp',
  '8:26': 'close',
  '8:23': 'newTab',
  '8:17': 'new',
};
const chord = (code, mods = 8) => ({ type: 'keys', value: [[mods, code]] });
const media = (value) => ({ type: 'media', value });
const volume = () => [media(234), media(226), media(233)];
const blank = () => Array(9).fill(null);
// Both agents use the same physical layout. Use HID Control, not Command.
// The two agents assign different actions to Ctrl+O and Ctrl+T.
const agents = {
  Claude: { title: 'Claude Code CLI', transcript: 18, extra: 23, label: 'tasks' },
  Codex: { title: 'Codex CLI', transcript: 23, extra: 18, label: 'copyReply' },
};
function agentLayer(agent) {
  return [
    chord(21, 1),
    chord(agent.transcript, 1),
    chord(10, 1),
    chord(25, 1),
    chord(agent.extra, 1),
    chord(41, 0),
    chord(82, 0),
    media(226),
    chord(81, 0),
  ];
}
function agentLabel(agent, action) {
  if (!agent || action?.type !== 'keys' || action.value.length !== 1) return;
  const [mods, code] = action.value[0];
  if (!mods && code === 41) return msg.cancel;
  if (mods !== 1) return;
  return {
    21: msg.find,
    10: msg.editor,
    25: msg.image,
    [agent.transcript]: msg.transcript,
    [agent.extra]: msg[agent.label],
  }[code];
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
    msg.colors + ' · ' + layerName(n),
    `
  <div id="paletteBox">
    <div class="ledScope"><span id="ledScope"></span><button id="whole" aria-pressed="false">${msg.allKeys}</button></div>
    <div class="lampGrid">${row.map((_, i) => `<button aria-label="${keyName(i)}" class="lamp"><span></span>0${i + 1}</button>`).join('')}</div>
    <div class="paint">${swatches.map((hex) => `<button aria-label="${hex === '#000000' ? msg.off : hex}" title="${hex === '#000000' ? msg.off : hex}" style="background:${hex}">${hex === '#000000' ? '⏻' : ''}</button>`).join('')}</div>
    <div class="mix"><div>${[msg.red, msg.green, msg.blue].map((name, i) => `<label>${name}<input type="range" min="0" max="255" aria-label="${name}" style="accent-color:${['#D64448', '#1D996D', '#417CDB'][i]}"><output></output></label>`).join('')}</div>
    <div><div id="chip"></div><input id="hex" maxlength="7" aria-label="${msg.hex}" spellcheck="false"></div></div>
    <div id="colorStatus" role="status">${msg.colorHint}</div>
  </div>`,
    `<button id="previewColors">${msg.preview}</button><button class="primary" id="saveColors">${msg.savePad}</button>`,
  );
  const lamps = [...document.querySelectorAll('.lamp')];
  const sliders = [...document.querySelectorAll('.mix input[type=range]')];
  const refresh = () => {
    $('ledScope').textContent = all ? msg.allKeys : keyName(selected);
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
        status.textContent = msg.previewEnd;
      }, 6000);
      $('colorStatus').textContent = msg.previewRun;
    });
  $('saveColors').onclick = () =>
    colorCommand('save', n, row, () => {
      $('modal').close();
      render();
      notify(layerName(n) + ' · ' + msg.colorsSaved);
    });
  refresh();
}

const paragraphs = (...texts) => texts.map((text) => `<p>${text}</p>`).join('');
const rgbInfo = () => paragraphs(msg.rgbInfo, ...(supportsColors ? [msg.rgbColors] : []));
const rgbTransfer = () => paragraphs(msg.rgbTransfer, msg.boot);
let runtime = { enabled: false, active: 0, registered: false };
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
  if (!a) return rgbPad ? msg.free : msg.unchanged;
  if (a.type === 'media') return mediaNames[a.value];
  if (a.type === 'mouse') return mouseNames[a.value];
  return a.value.map((k) => shortcut(k, true)).join(' → ');
}
function face(a) {
  if (!a) return [icon('plus', '1em'), msg.free];
  if (a.type === 'media') return [icon(mediaIcons[a.value], '1.05em'), describe(a)];
  if (a.type === 'mouse') return [icon('mouse', '1em'), describe(a)];
  if (a.value.length > 1) return [a.value.length + '×', msg.sequence];
  const [mods, code] = a.value[0];
  return [shortcut(a.value[0], true), common[mods + ':' + code] || (mods ? msg.shortcut : msg.key)];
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
      ? msg.sendAll + ' …'
      : otherLayer()
        ? msg.activate + ' · ' + layerName(draft.layer) + ' …'
        : msg.sendPad + ' …');
  $('mode').disabled = busy || !ready;
  for (const id of ['previewColors', 'saveColors', 'cancel'])
    if ($(id) && $('colorStatus')) $(id).disabled = busy;
  if ($('paletteBox')) $('paletteBox').inert = busy;
  if ($('previewLED')) $('previewLED').disabled = !connected || busy;
  if ($('toggleMode')) $('toggleMode').disabled = !connected || busy;
  if ($('activate')) $('activate').disabled = !connected || busy;

  $('review').title = !connected ? msg.connect : !hasBindings() ? msg.assign : msg.review;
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
  $('mode').title = supportsColors ? msg.colors : msg.knobLed;
  $('mode').innerHTML =
    icon('press', 16) +
    (rgbPad
      ? supportsColors
        ? msg.colors
        : 'RGB · ' + msg.knobLed
      : runtime.enabled
        ? runtime.registered
          ? msg.active + ' · ' + layerName(runtime.active)
          : msg.checkKnob
        : msg.knobLed);
  const agent = agents[draft.agents?.[draft.layer]];
  $('hint').textContent = agent
    ? agent.title + ' · ' + msg.focus
    : rgbPad || runtime.enabled
      ? msg.double
      : '';

  $('layers').innerHTML = [0, 1, 2]
    .map(
      (n) =>
        `<button class="${!rgbPad && runtime.enabled && n === runtime.active ? 'activeLayer' : ''}" aria-pressed="${draft.layer === n}" title="${layerName(n)}">${rgbPad && !supportsColors ? rgbColors[n] : layerName(n)}</button>`,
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
  const shown =
    rgbPad && draft.layer === 1 ? layer().map((a, i) => a || draft.layers[0][i]) : layer();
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
        `<button aria-pressed="${slot === i + 6}" title="${reserved(i + 6) ? msg.gestures : describe(a)}">${icon(dialIcons[i], 20)}<span><small>${names[i + 6]}</small>${reserved(i + 6) ? msg.muteLayer : describe(a)}</span></button>`,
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
    $('editor').innerHTML = `<div class="explain"><b>${msg.press}</b>${rgbInfo()}</div>`;
    $('note').textContent = msg.fixed;
    return;
  }
  if (reserved(slot)) {
    $('editor').innerHTML =
      `<div class="explain">${paragraphs(msg.gestures, msg.pulses)}<button id="editMode">${msg.knobLed}</button></div>`;
    $('editMode').onclick = showMode;
    $('note').innerHTML = icon('info', 16) + msg.running;
    return;
  }

  const a = current();
  const type = a?.type || 'skip';
  let html = field(
    msg.action,
    'type',
    {
      keys: msg.shortcut,
      media: msg.media,
      mouse: msg.mouse,
      skip: rgbPad ? (draft.layer === 1 ? msg.inherit : msg.none) : msg.skip,
    },
    type,
  );
  if (type === 'keys') {
    const [mods, code] = a.value[step];
    html += `<div class="row steps">${a.value.length === 1 ? `<span class="stepLabel">${msg.single}</span>` : a.value.map((_, n) => `<button aria-pressed="${n === step}">#${n + 1}</button>`).join('')}${a.value.length < 5 ? `<button id="append" title="${msg.addStep}">+ ${a.value.length === 1 ? msg.step : ''}</button>` : ''}${a.value.length > 1 ? '<button id="remove" title="${msg.removeStep}">−</button>' : ''}</div>`;
    html += field(msg.key + ' · QWERTZ (DE)', 'code', keys, code);
    html +=
      `<span class="label">${msg.mods}</span><div class="row mods">` +
      modKeys
        .map(
          ([bit, glyph, label]) =>
            `<button aria-pressed="${!!(mods & bit)}">${glyph}<small>${label}</small></button>`,
        )
        .join('') +
      '</div>';
    html += '<button id="record">' + icon('keyboard') + msg.record + '</button>';
  }
  if (type === 'media' || type === 'mouse')
    html += field(msg.function, 'function', type === 'media' ? mediaNames : mouseNames, a.value);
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
  if ($('function'))
    $('function').onchange = (e) => change(() => (a.value = Number(e.target.value)));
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
      $('record').textContent = msg.listening;
    };
  }
  $('note').innerHTML =
    icon('info', 16) +
    '<span>' +
    (rgbPad
      ? draft.layer === 1 && type === 'skip'
        ? msg.inherit + ' · ' + describe(draft.layers[0][slot])
        : msg.temp
      : type === 'skip'
        ? msg.skipNote
        : runtime.enabled
          ? msg.switchNote
          : msg.draftNote) +
    '</span>';
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') $('menu').hidden = true;
  if (!recording || $('modal').open) return;
  e.preventDefault();
  if (e.key === 'Escape') return render();
  if (e.repeat || ['Meta', 'Shift', 'Alt', 'Control'].includes(e.key)) return;
  const code = physical[e.code];
  if (!code) return notify(msg.unsupported);
  change(
    () =>
      (current().value[step] = [+e.ctrlKey + 2 * e.shiftKey + 4 * e.altKey + 8 * e.metaKey, code]),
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
    $('record').innerHTML = icon('keyboard') + msg.record;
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
const presetNames = {
  'Mac-Basics': 'basics',
  Musik: 'music',
  Bearbeiten: 'editing',
  Programmieren: 'coding',
  'Leerer Entwurf': 'blank',
};
function renderPresets() {
  $('template').innerHTML = icon('grid', 15) + msg.presets + icon('down', 14);
  $('menu').replaceChildren();
  for (const [name, create] of Object.entries(presets)) {
    const button = document.createElement('button');
    button.textContent = name === 'F13 bis F18' ? 'F13 – F18' : msg[presetNames[name]] || name;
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
      notify([button.textContent, layerName(draft.layer), msg.local].join(' · '));
    };
    $('menu').append(button);
  }
}
$('template').onclick = () => ($('menu').hidden = !$('menu').hidden);
function dialog(title, content, actions = '') {
  $('toast').hidden = true;
  $('modal').innerHTML =
    `<h2 id="modalTitle">${title}</h2>${content}<div class="row"><button id="cancel">${actions ? msg.cancel : msg.ok}</button>${actions}</div>`;
  $('cancel').onclick = () => $('modal').close();
  if (!$('modal').open) $('modal').showModal();
}
$('lockLeds').onchange = () => {
  $('lockLeds').disabled = true;
  send('togglelock');
};
$('help').innerHTML = icon('help', 20);
$('help').onclick = () => {
  if (rgbPad) {
    dialog(
      'MakroPad RGB',
      rgbInfo() +
        (supportsColors ? paragraphs(msg.lockHint) : '') +
        paragraphs(msg.running) +
        rgbTransfer(),
    );
  } else {
    dialog(
      'MakroPad · ' + msg.help,
      paragraphs(
        msg.editHelp,
        msg.keysHelp,
        msg.warning,
        msg.layersHelp,
        msg.running,
        'USB · 1189:8890 · CH57x-2',
      ),
    );
  }
};
function showMode() {
  if (supportsColors) return showColors();
  if (rgbPad) return dialog(msg.knobLed, rgbInfo());
  const enabled = runtime.enabled;
  const retry = enabled && !runtime.registered;
  dialog(
    msg.knobLed,
    paragraphs(msg.gestures, msg.running, msg.pulses) +
      `<div class="lightTest"><span>${layerName(draft.layer)} · ${layerColors[draft.layer]} · ${draft.layer + 1} × 650 ms</span><button id="previewLED">${msg.test}</button></div>` +
      paragraphs(msg.switchNote, retry ? msg.hotkey : enabled ? msg.disableNote : msg.enableNote),
    `<button id="toggleMode" class="primary">${retry ? msg.retry : enabled ? msg.disable : msg.enable}</button>`,
  );
  $('previewLED').onclick = () => {
    send('preview', { layer: draft.layer });
    $('modal').close();
    notify(msg.testHint);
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
      msg.confirmAll,
      rgbTransfer(),
      `<button id="syncRgb" class="primary">${msg.sendAll}</button>`,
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
      msg.activate + ' · ' + layerName(n) + '?',
      paragraphs(msg.switchNote, msg.reserved) +
        layer()
          .map((a, i) =>
            a && !reserved(i)
              ? `<div class="check">${names[i]}<span>${describe(a)}</span></div>`
              : '',
          )
          .join(''),
      `<button id="activate" class="primary">${msg.activate}</button>`,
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
    msg.send + ' · ' + layerName(draft.layer),
    `<p>${msg.warning}</p><div><label class="check"><input type="checkbox" id="all">${msg.selectAll}</label>` +
      rows +
      '</div>',
    '<button id="confirm" class="primary"></button>',
  );
  const boxes = [...document.querySelectorAll('.pick')];
  function sync() {
    const n = boxes.filter((b) => b.checked).length;
    $('all').checked = n === boxes.length;
    $('all').indeterminate = n > 0 && n < boxes.length;
    $('confirm').textContent = msg.send + ' (' + n + ')';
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
    $('modal').innerHTML = `<h2 id="modalTitle">${msg.sending}</h2><p>${msg.stay}</p>`;
    send('apply', { layer: draft.layer, bindings });
  };
};
$('modal').oncancel = (e) => {
  if (busy) e.preventDefault();
};
function receive(kind, data) {
  switch (kind) {
    case 'language':
      setLanguage(data.code || 'auto', data.resolved);
      $('language').disabled = false;
      break;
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
      notify(data || msg.knob + ' · ' + (runtime.enabled ? msg.on : msg.disabled));
      break;
    case 'warning':
      notify(data);
      break;
    case 'loadError':
    case 'loaded':
      ready = true;
      canSave = kind === 'loaded';
      if (!canSave) {
        setDraftStatus('loadFail');
        notify(msg.loadFail + ' · ' + data);
      } else if (data) {
        draft = data;
        setDraftStatus('saved');
      } else setDraftStatus('local');
      render();
      break;
    case 'saved':
      setDraftStatus(data ? 'saveFail' : 'saved');
      if (data) notify(data);
      break;
    case 'status':
      lastStatus = data;
      connected = data === null;
      renderStatus();
      updateReview();
      break;
    case 'error':
    case 'finished':
      busy = false;
      $('modal').close();
      if (data) {
        dialog(msg.failed, '<p id="reason"></p>');
        $('reason').textContent = data;
      } else notify(rgbPad ? msg.sentAll : layerName(draft.layer) + ' · ' + msg.sent);
      send('status');
      break;
  }
}
function renderStatus() {
  const status = $('status');
  status.classList.toggle('ok', connected);
  status.textContent =
    lastStatus === undefined
      ? msg.searching
      : connected
        ? rgbPad
          ? 'USB · RGB'
          : msg.online
        : lastStatus === 'offline'
          ? msg.offline
          : msg.checkUsb;
  status.title = lastStatus === 'offline' ? msg.noPad : lastStatus || '1189:8890 · USB';
}
function setDraftStatus(key) {
  draftStatus = key;
  local(msg[key], key === 'saved' ? 'check' : key === 'local' ? 'local' : 'info');
}
function setLanguage(code, resolved) {
  locale = resolved;
  msg = catalog[locale];
  document.documentElement.lang = locale;
  const picker = $('language');
  picker.replaceChildren(
    new Option(msg.auto, 'auto'),
    ...Object.entries(languages).map(([id, name]) => new Option(name, id)),
  );
  picker.value = code;
  picker.setAttribute('aria-label', msg.language);
  picker.title = msg.language + ' · ' + languages[locale];
  $('languageCode').textContent = locale.toUpperCase();
  document.querySelectorAll('[data-msg]').forEach((el) => (el.textContent = msg[el.dataset.msg]));
  document.querySelectorAll('[data-label]').forEach((el) => {
    el.title = msg[el.dataset.label];
    el.setAttribute('aria-label', el.title);
  });
  $('lockOption').title = msg.lockHint;
  $('toast').hidden = true;
  names = [
    ...Array.from({ length: 6 }, (_, i) => keyName(i)),
    msg.turnLeft,
    msg.press,
    msg.turnRight,
  ];
  const localize = (labels) =>
    Object.fromEntries(Object.entries(labels).map(([key, id]) => [key, msg[id]]));
  mediaNames = localize(mediaLabels);
  mouseNames = localize(mouseLabels);
  common = { ...localize(shortcutLabels), '8:44': 'Spotlight' };
  keys[44] = msg.space;
  keys[57] = msg.caps;
  rgbColors = [msg.blue, msg.red, msg.white];
  layerColors = [msg.green, msg.blue, msg.purple];
  renderPresets();
  setDraftStatus(draftStatus);
  renderStatus();
  render();
}
$('language').onchange = (e) => {
  e.target.disabled = true;
  send('language', { code: e.target.value });
};
setLanguage('auto', locale);
send('load');
send('status');
setInterval(() => {
  if (!busy) send('status');
}, 2500);
