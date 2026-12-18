// Runs in a test-only build. The host routes all writes to the packet encoder only.
(async () => {
  const assert = (ok, label) => {
    if (!ok) throw Error(label);
  };
  const wait = async (condition, label) => {
    for (let i = 0; i < 80; i++) {
      if (condition()) return;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw Error(label);
  };
  await wait(() => ready && connected, 'IPC initialization');
  assert($('keys').children.length === 6 && $('turns').children.length === 3, 'layout');
  assert(
    document.querySelector('aside').scrollHeight <=
      document.querySelector('aside').clientHeight + 1,
    'clipping',
  );
  $('review').click();
  assert(document.querySelectorAll('.pick:checked').length === 1, 'selective upload');
  $('cancel').click();
  $('layers').children[1].click();
  assert($('review').disabled, 'empty layer');
  $('menu').children[1].click();
  $('turns').children[1].click();
  assert(current().value === 226, 'knob');
  $('type').value = 'keys';
  $('type').dispatchEvent(new Event('change'));
  $('record').click();
  document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyZ', key: 'y', metaKey: true }));
  assert(describe(current()) === '⌘Y', 'record german Y');
  $('append').click();
  assert(current().value.length === 2, 'second step');
  $('undo').click();
  assert(current().value.length === 1, 'undo');
  await wait(() => $('local').textContent.includes('gespeichert'), 'save');
  draft.layer = 0;
  send('load');
  await wait(() => draft.layer === 1 && describe(current()) === '⌘Y', 'disk reload');
  $('review').click();
  $('all').click();
  assert(document.querySelectorAll('.pick:checked').length === 9, 'select all');
  $('all').click();
  assert($('confirm').disabled, 'empty selection');
  document.querySelectorAll('.pick')[7].click();
  $('confirm').click();
  await wait(() => !busy && !$('modal').open, 'mock upload');
  $('mode').click();
  $('toggleMode').click();
  await wait(() => runtime.enabled && runtime.registered && !busy, 'setup knob');
  assert($('editMode'), 'knob reserved');
  $('layers').children[1].click();
  $('review').click();
  $('activate').click();
  await wait(() => runtime.active === 1, 'activate second layer');
  $('review').click();
  assert(document.querySelectorAll('.pick').length === 8, 'no manual knob overwrite');
  $('cancel').click();
  const receiveFromRust = window.receive;
  let mutes = 0,
    reopened = false;
  window.receive = (kind, data) => {
    if (kind === 'muted') mutes++;
    else if (kind === 'reopened') reopened = true;
    else receiveFromRust(kind, data);
  };
  send('click');
  await wait(() => mutes === 1, 'single click mutes');
  assert(runtime.active === 1, 'single click keeps layer');
  send('click');
  await new Promise((resolve) => setTimeout(resolve, 120));
  send('click');
  await wait(() => runtime.active === 0, 'double click skips empty layer');
  await new Promise((resolve) => setTimeout(resolve, 450));
  assert(mutes === 1, 'double click must not mute');
  receive('rgb', true);
  $('layers').children[1].click();
  assert($('layers').children[1].textContent === 'Rot', 'red profile');
  $('turns').children[1].click();
  assert(!$('type') && $('editor').textContent.includes('Doppelklick'), 'on-device press');
  $('review').click();
  assert($('syncRgb') && !$('activate'), 'RGB sync dialog');
  $('syncRgb').click();
  await wait(() => !busy && !$('modal').open, 'mock RGB transfer');
  assert($('lockOption').hidden, 'no lock option on older firmware');
  receive('palette', true);
  await wait(() => !busy && savedRows.every(Boolean), 'read all saved colors');
  assert(document.querySelectorAll('.pixel').length === 6, 'LED indicators');
  assert(!$('lockOption').hidden && $('lockLeds').checked, 'lock LEDs enabled by default');
  $('lockLeds').click();
  await wait(() => !$('lockLeds').disabled && !$('lockLeds').checked, 'disable lock LEDs');
  send('testmenu');
  await wait(() => $('lockLeds').checked, 'menu toggles lock LEDs back on');
  assert(
    savedRows[1].every((c) => htmlColor(c) === '#FF0000'),
    'lock toggle preserves colors',
  );
  $('keys').children[2].click();
  $('mode').click();
  await wait(() => !busy && $('modal').open && $('whole'), 'read palette');
  assert($('hex').value === '#FF0000', 'default red');
  assert($('modal').scrollHeight <= $('modal').clientHeight + 1, 'color dialog fits');
  document.querySelectorAll('.paint button')[2].click();
  $('previewColors').click();
  await wait(() => !busy, 'LED preview');
  $('saveColors').click();
  await wait(() => !busy && !$('modal').open, 'save palette');
  assert(
    htmlColor(savedRows[1][2]) === '#FFDA00' && htmlColor(savedRows[1][0]) === '#FF0000',
    'per-key colors',
  );
  $('mode').click();
  await wait(() => !busy && $('modal').open, 'reopen');
  $('whole').click();
  document.querySelectorAll('.paint button')[6].click();
  $('saveColors').click();
  await wait(() => !busy && !$('modal').open, 'save uniform');
  assert(
    savedRows[1].every((c) => htmlColor(c) === '#0000FF'),
    'all keys',
  );
  for (const [name, transcript, extra, label] of [
    ['Claude Code CLI', 18, 23, 'Aufgaben'],
    ['Codex CLI', 23, 18, 'Antwort kop.'],
  ]) {
    const original = JSON.stringify(draft);
    $('template').click();
    [...$('menu').children].find((b) => b.textContent === name).click();
    const expected = [
      [1, 21],
      [1, transcript],
      [1, 10],
      [1, 25],
      [1, extra],
      [0, 41],
      [0, 82],
      null,
      [0, 81],
    ];
    const actual = layer().map((a) =>
      a.type === 'keys' && a.value.length === 1 ? a.value[0] : null,
    );
    assert(JSON.stringify(expected) === JSON.stringify(actual) && layer()[7].value === 226, name);
    assert($('keys').children[4].textContent.includes(label), 'action label');
    draft.agents = null;
    send('load');
    await wait(() => $('hint').textContent.includes(name) && draft.agents, 'agent preset reload');
    $('review').click();
    $('syncRgb').click();
    await wait(() => !busy && !$('modal').open, 'encode agent layer');
    $('undo').click();
    assert(JSON.stringify(draft) === original, 'undo agent preset');
  }
  const beforeLanguages = JSON.stringify([draft, slot, step, savedRows, historyStack, runtime]);
  const lang = $('language');
  assert(lang.options.length === 8 && lang.value === 'auto', 'system language by default');
  for (const [code, layerTitle] of Object.entries({
    en: 'Layer',
    es: 'Capa',
    fr: 'Couche',
    it: 'Livello',
    pt: 'Camada',
    tr: 'Katman',
    de: 'Ebene',
    auto: 'Ebene',
  })) {
    lang.value = code;
    lang.dispatchEvent(new Event('change'));
    await wait(() => !lang.disabled && lang.value === code, 'set language ' + code);
    const expected = catalog[code === 'auto' ? 'de' : code];
    assert(document.documentElement.lang === (code === 'auto' ? 'de' : code), 'document language');
    assert($('layers').firstElementChild.textContent === layerTitle + ' 1', 'translated layer');
    assert(
      $('mode').textContent === expected.colors &&
        $('lockOption').innerText.trim() === expected.lock,
      'translated switches',
    );
    assert($('menu').children[1].textContent === expected.music, 'translated presets');
    assert(!$('keys').innerText.includes('undefined'), 'translated keycaps');
    for (const selector of ['header', 'footer', '#tools', '#turns']) {
      const area = document.querySelector(selector);
      assert(area.scrollWidth <= area.clientWidth + 1, code + ' overflow ' + selector);
    }
    $('help').click();
    assert($('modal').textContent.includes(expected.lockHint), 'translated help');
    $('cancel').click();
    $('review').click();
    assert($('modalTitle').textContent === expected.confirmAll, 'translated confirmation');
    $('cancel').click();
    $('mode').click();
    await wait(() => !busy && $('modal').open, 'color editor ' + code);
    assert($('previewColors').textContent === expected.preview, 'translated preview');
    assert($('modal').scrollWidth <= $('modal').clientWidth + 1, 'dialog width ' + code);
    $('cancel').click();
    assert(
      JSON.stringify([draft, slot, step, savedRows, historyStack, runtime]) === beforeLanguages,
      'language must preserve profiles',
    );
  }
  receive('palette', false);
  receive('rgb', false);
  receive('status', 'offline');
  assert($('review').disabled, 'disconnected');
  reopened = false;
  send('testclose');
  await wait(() => reopened, 'close to menu bar and reopen without a pad');
  send('passed');
})().catch((err) => send('failed', { message: String(err) }));
