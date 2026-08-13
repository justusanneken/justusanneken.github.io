'use strict';

/* ---------- Kern-Hilfsfunktionen für IPv6 (128 Bit via BigInt) ---------- */

const ALL_ONES_128 = (1n << 128n) - 1n;

function hex4(n) { return n.toString(16).padStart(4, '0'); }

function intsToFull(ints) { return ints.map(hex4).join(':'); }

function intsToBigInt(ints) {
  return ints.reduce((acc, g) => (acc << 16n) | BigInt(g), 0n);
}

function bigIntToGroups(big) {
  const groups = [];
  for (let i = 7; i >= 0; i--) groups.push(Number((big >> BigInt(i * 16)) & 0xFFFFn));
  return groups;
}

function abbreviate(ints) {
  let bestStart = -1, bestLen = 0, curStart = -1, curLen = 0;
  for (let i = 0; i < 8; i++) {
    if (ints[i] === 0) {
      if (curLen === 0) curStart = i;
      curLen++;
      if (curLen > bestLen) { bestLen = curLen; bestStart = curStart; }
    } else curLen = 0;
  }
  const stripped = ints.map(n => n.toString(16));
  if (bestLen >= 2) {
    const before = stripped.slice(0, bestStart).join(':');
    const after = stripped.slice(bestStart + bestLen).join(':');
    return before + '::' + after;
  }
  return stripped.join(':');
}

function abbrFromBigInt(big) { return abbreviate(bigIntToGroups(big)); }
function fullFromBigInt(big) { return intsToFull(bigIntToGroups(big)); }

function parseIPv6(addr) {
  addr = addr.trim().toLowerCase();
  let groups;
  if (addr.includes('::')) {
    const parts = addr.split('::');
    if (parts.length !== 2) throw new Error('ungültige Adresse');
    const left = parts[0] ? parts[0].split(':') : [];
    const right = parts[1] ? parts[1].split(':') : [];
    const missing = 8 - (left.length + right.length);
    if (missing < 0) throw new Error('ungültige Adresse');
    groups = [...left, ...Array(missing).fill('0'), ...right];
  } else {
    groups = addr.split(':');
  }
  if (groups.length !== 8) throw new Error('ungültige Adresse');
  return groups.map(g => {
    if (!/^[0-9a-f]{1,4}$/.test(g)) throw new Error('ungültige Gruppe');
    return parseInt(g, 16);
  });
}

function prefixMask(prefixLen) {
  return prefixLen === 0 ? 0n : (ALL_ONES_128 << BigInt(128 - prefixLen)) & ALL_ONES_128;
}

function networkRange(addrBig, prefixLen) {
  const mask = prefixMask(prefixLen);
  const network = addrBig & mask;
  const last = network | (ALL_ONES_128 ^ mask);
  return { network, last };
}

function classify(big) {
  if (big === 0n) return 'unspecified';
  if (big === 1n) return 'loopback';
  if ((big >> 120n) === 0xffn) return 'multicast';
  if ((big >> 118n) === 0b1111111010n) return 'link-local';
  if ((big >> 121n) === 0b1111110n) return 'unique-local';
  if ((big >> 125n) === 0b001n) return 'global-unicast';
  return 'other';
}

const TYPE_LABELS = {
  'global-unicast': 'Global Unicast',
  'link-local': 'Link-Local',
  'unique-local': 'Unique Local (ULA)',
  'multicast': 'Multicast',
  'loopback': 'Loopback',
  'unspecified': 'Unspecified'
};

function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function randHexGroup() { return randInt(0, 0xffff); }

function randomAddressOfType(type) {
  const g = [];
  for (let i = 0; i < 8; i++) g.push(randHexGroup());
  if (type === 'global-unicast') { g[0] = randInt(0x2000, 0x3fff); }
  else if (type === 'link-local') { g[0] = 0xfe80; g[1] = 0; g[2] = 0; g[3] = 0; }
  else if (type === 'unique-local') { g[0] = randInt(0xfd00, 0xfdff); }
  else if (type === 'multicast') { g[0] = randInt(0xff00, 0xffff); }
  else if (type === 'loopback') { return [0, 0, 0, 0, 0, 0, 0, 1]; }
  else if (type === 'unspecified') { return [0, 0, 0, 0, 0, 0, 0, 0]; }
  return g;
}

/* Erzeugt eine "interessante" Adresse mit Nullblöcken für Kurzschreibweise-Übungen */
function randomAddressWithZeroRun() {
  const g = [];
  for (let i = 0; i < 8; i++) g.push(randHexGroup());
  g[0] = randInt(0x2000, 0xfdff);
  if (Math.random() < 0.75) {
    const len = randInt(2, 5);
    const start = randInt(1, 8 - len);
    for (let i = start; i < start + len; i++) g[i] = 0;
  }
  return g;
}

/* ---------- UI-Helfer ---------- */

function el(id) { return document.getElementById(id); }

function renderFields(containerId, fields) {
  const c = el(containerId);
  c.innerHTML = '';
  fields.forEach(f => {
    const wrap = document.createElement('div');
    wrap.className = 'field';
    const label = document.createElement('label');
    label.textContent = f.label;
    label.setAttribute('for', f.id);
    const input = document.createElement('input');
    input.type = 'text';
    input.id = f.id;
    input.autocomplete = 'off';
    input.spellcheck = false;
    wrap.appendChild(label);
    wrap.appendChild(input);
    c.appendChild(wrap);
  });
}

function normalize(s) { return (s || '').trim().toLowerCase(); }

function showFeedback(id, ok, okText, badText) {
  const f = el(id);
  f.className = 'feedback show ' + (ok ? 'ok' : 'bad');
  f.textContent = ok ? (okText || 'Richtig!') : (badText || 'Noch nicht ganz richtig - vergleiche mit der Lösung.');
}

function updateScore(id, state, ok) {
  state.total++;
  if (ok) state.correct++;
  el(id).textContent = state.correct + '/' + state.total + ' richtig';
}

function bindControls(exerciseId, handlers) {
  const box = el(exerciseId);
  box.querySelectorAll('button[data-act]').forEach(btn => {
    btn.addEventListener('click', () => {
      const act = btn.getAttribute('data-act');
      if (act === 'new' && handlers.onNew) handlers.onNew();
      if (act === 'check' && handlers.onCheck) handlers.onCheck();
      if (act === 'sol' && handlers.onSolution) handlers.onSolution();
    });
  });
}

/* ================= Übung 1: Hex <-> Binär (Nibble) ================= */

(function () {
  const state = { total: 0, correct: 0, current: null };
  const hexDigits = '0123456789abcdef';

  function newTask() {
    const mode = Math.random() < 0.5 ? 'toBin' : 'toHex';
    const value = randInt(0, 15);
    state.current = { mode, value };
    if (mode === 'toBin') {
      el('ex-hex-task').innerHTML = 'Wandle die Hexadezimalziffer <span class="mono">' + hexDigits[value] + '</span> in eine 4-Bit-Binärzahl um.';
      renderFields('ex-hex-fields', [{ id: 'ex-hex-a1', label: 'Binär (4 Stellen)' }]);
    } else {
      const bin = value.toString(2).padStart(4, '0');
      el('ex-hex-task').innerHTML = 'Wandle die Binärzahl <span class="mono">' + bin + '</span> in eine Hexadezimalziffer um.';
      renderFields('ex-hex-fields', [{ id: 'ex-hex-a1', label: 'Hexadezimalziffer' }]);
    }
    el('ex-hex-feedback').classList.remove('show');
    el('ex-hex-solution').classList.remove('show');
  }

  function check() {
    const s = state.current;
    const answer = s.mode === 'toBin' ? s.value.toString(2).padStart(4, '0') : hexDigits[s.value];
    const input = el('ex-hex-a1');
    const ok = normalize(input.value) === normalize(answer);
    input.classList.remove('correct', 'incorrect');
    input.classList.add(ok ? 'correct' : 'incorrect');
    updateScore('ex-hex-score', state, ok);
    showFeedback('ex-hex-feedback', ok, 'Richtig!', 'Nicht ganz - richtige Antwort: ' + answer);
  }

  function solution() {
    const s = state.current;
    const box = el('ex-hex-solution');
    box.textContent = 'Hex ' + hexDigits[s.value] + ' = Dezimal ' + s.value + ' = Binär ' + s.value.toString(2).padStart(4, '0');
    box.classList.add('show');
  }

  bindControls('ex-hex', { onNew: newTask, onCheck: check, onSolution: solution });
  newTask();
})();

/* ================= Übung 2a: Adresse abkürzen ================= */

(function () {
  const state = { total: 0, correct: 0, current: null };

  function newTask() {
    const ints = randomAddressWithZeroRun();
    state.current = { ints };
    el('ex-abbrev-task').innerHTML = 'Kürze diese Adresse so weit wie möglich ab:<br><span class="mono">' + intsToFull(ints) + '</span>';
    renderFields('ex-abbrev-fields', [{ id: 'ex-abbrev-a1', label: 'Abgekürzte Adresse' }]);
    el('ex-abbrev-feedback').classList.remove('show');
    el('ex-abbrev-solution').classList.remove('show');
  }

  function check() {
    const answer = abbreviate(state.current.ints);
    const input = el('ex-abbrev-a1');
    const ok = normalize(input.value) === normalize(answer);
    input.classList.remove('correct', 'incorrect');
    input.classList.add(ok ? 'correct' : 'incorrect');
    updateScore('ex-abbrev-score', state, ok);
    showFeedback('ex-abbrev-feedback', ok, 'Richtig!', 'Nicht ganz - richtige Antwort: ' + answer);
  }

  function solution() {
    const ints = state.current.ints;
    const box = el('ex-abbrev-solution');
    box.textContent = 'Vollständig:        ' + intsToFull(ints) + '\nFührende Nullen weg: ' + ints.map(n => n.toString(16)).join(':') + '\nAbgekürzt:           ' + abbreviate(ints);
    box.classList.add('show');
  }

  bindControls('ex-abbrev', { onNew: newTask, onCheck: check, onSolution: solution });
  newTask();
})();

/* ================= Übung 2b: Adresse erweitern ================= */

(function () {
  const state = { total: 0, correct: 0, current: null };

  function newTask() {
    const ints = randomAddressWithZeroRun();
    state.current = { ints };
    el('ex-expand-task').innerHTML = 'Schreibe diese Adresse vollständig aus (8 Blöcke à 4 Hex-Stellen):<br><span class="mono">' + abbreviate(ints) + '</span>';
    renderFields('ex-expand-fields', [{ id: 'ex-expand-a1', label: 'Vollständige Adresse' }]);
    el('ex-expand-feedback').classList.remove('show');
    el('ex-expand-solution').classList.remove('show');
  }

  function check() {
    const answer = intsToFull(state.current.ints);
    const input = el('ex-expand-a1');
    const ok = normalize(input.value) === normalize(answer);
    input.classList.remove('correct', 'incorrect');
    input.classList.add(ok ? 'correct' : 'incorrect');
    updateScore('ex-expand-score', state, ok);
    showFeedback('ex-expand-feedback', ok, 'Richtig!', 'Nicht ganz - richtige Antwort: ' + answer);
  }

  function solution() {
    const ints = state.current.ints;
    const box = el('ex-expand-solution');
    box.textContent = 'Abgekürzt:    ' + abbreviate(ints) + '\nVollständig:  ' + intsToFull(ints) + '\n(jede fehlende Gruppe der :: -Lücke wird als 0000 eingesetzt, jeder Block auf 4 Stellen mit führenden Nullen aufgefüllt)';
    box.classList.add('show');
  }

  bindControls('ex-expand', { onNew: newTask, onCheck: check, onSolution: solution });
  newTask();
})();

/* ================= Übung 3: Präfix -> Netzbereich ================= */

(function () {
  const state = { total: 0, correct: 0, current: null };
  const prefixes = [32, 36, 40, 44, 48, 52, 56, 60, 64];

  function newTask() {
    const ints = randomAddressOfType('global-unicast');
    const prefix = prefixes[randInt(0, prefixes.length - 1)];
    const big = intsToBigInt(ints);
    const range = networkRange(big, prefix);
    state.current = { ints, prefix, range };
    el('ex-prefix-task').innerHTML = 'Gegeben: <span class="mono">' + abbreviate(ints) + '/' + prefix + '</span>. Bestimme die Netzwerkadresse (erste Adresse) und die letzte Adresse dieses Präfixes (jeweils in Kurzschreibweise).';
    renderFields('ex-prefix-fields', [
      { id: 'ex-prefix-a1', label: 'Netzwerkadresse' },
      { id: 'ex-prefix-a2', label: 'Letzte Adresse' }
    ]);
    el('ex-prefix-feedback').classList.remove('show');
    el('ex-prefix-solution').classList.remove('show');
  }

  function check() {
    const range = state.current.range;
    const ansA = abbrFromBigInt(range.network);
    const ansB = abbrFromBigInt(range.last);
    const a1 = el('ex-prefix-a1'), a2 = el('ex-prefix-a2');
    const okA = normalize(a1.value) === normalize(ansA);
    const okB = normalize(a2.value) === normalize(ansB);
    a1.classList.remove('correct', 'incorrect'); a1.classList.add(okA ? 'correct' : 'incorrect');
    a2.classList.remove('correct', 'incorrect'); a2.classList.add(okB ? 'correct' : 'incorrect');
    const ok = okA && okB;
    updateScore('ex-prefix-score', state, ok);
    showFeedback('ex-prefix-feedback', ok, 'Richtig!', 'Nicht ganz - richtig wäre: ' + ansA + ' bis ' + ansB);
  }

  function solution() {
    const s = state.current;
    const box = el('ex-prefix-solution');
    box.textContent =
      'Adresse:    ' + intsToFull(s.ints) + '\n' +
      'Präfix /' + s.prefix + ': die ersten ' + s.prefix + ' Bit bleiben erhalten, der Rest wird 0 (Netz) bzw. 1 (letzte Adresse) gesetzt.\n' +
      'Netzwerkadresse: ' + fullFromBigInt(s.range.network) + '  =>  ' + abbrFromBigInt(s.range.network) + '\n' +
      'Letzte Adresse:  ' + fullFromBigInt(s.range.last) + '  =>  ' + abbrFromBigInt(s.range.last);
    box.classList.add('show');
  }

  bindControls('ex-prefix', { onNew: newTask, onCheck: check, onSolution: solution });
  newTask();
})();

/* ================= Übung 4: Adresstypen erkennen ================= */

(function () {
  const state = { total: 0, correct: 0, current: null };
  const types = ['global-unicast', 'link-local', 'unique-local', 'multicast', 'loopback', 'unspecified'];

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = randInt(0, i);[a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  function newTask() {
    const chosen = shuffle(types).slice(0, 5);
    const items = chosen.map(t => ({ type: t, addr: abbreviate(randomAddressOfType(t)) }));
    state.current = { items };
    const list = el('ex-classify-fields');
    list.innerHTML = '';
    items.forEach((item, i) => {
      const row = document.createElement('div');
      row.className = 'classify-row';
      const addr = document.createElement('span');
      addr.className = 'addr';
      addr.textContent = item.addr;
      const select = document.createElement('select');
      select.id = 'ex-classify-a' + i;
      select.innerHTML = '<option value="">-- Typ wählen --</option>' + types.map(t => '<option value="' + t + '">' + TYPE_LABELS[t] + '</option>').join('');
      row.appendChild(addr);
      row.appendChild(select);
      list.appendChild(row);
    });
    el('ex-classify-feedback').classList.remove('show');
    el('ex-classify-solution').classList.remove('show');
  }

  function check() {
    const items = state.current.items;
    let allOk = true;
    items.forEach((item, i) => {
      const select = el('ex-classify-a' + i);
      const ok = select.value === item.type;
      select.style.borderColor = ok ? 'var(--success)' : 'var(--error)';
      if (!ok) allOk = false;
    });
    updateScore('ex-classify-score', state, allOk);
    showFeedback('ex-classify-feedback', allOk, 'Alles richtig!', 'Es gibt noch Fehler - vergleiche mit der Lösung.');
  }

  function solution() {
    const items = state.current.items;
    const box = el('ex-classify-solution');
    box.textContent = items.map(item => item.addr + '  =>  ' + TYPE_LABELS[item.type]).join('\n');
    box.classList.add('show');
  }

  bindControls('ex-classify', { onNew: newTask, onCheck: check, onSolution: solution });
  newTask();
})();

/* ================= Übung 5: Subnetz-ID (/48 -> /64) ================= */

(function () {
  const state = { total: 0, correct: 0, current: null };

  function newTask() {
    const ints = randomAddressOfType('global-unicast');
    for (let i = 3; i < 8; i++) ints[i] = 0; // sauberes /48
    const baseBig = intsToBigInt(ints);
    const subnetNum = randInt(1, 4095);
    state.current = { ints, subnetNum, baseBig };
    el('ex-subnetid-task').innerHTML =
      'Zugewiesenes Präfix: <span class="mono">' + abbreviate(ints) + '/48</span>. Bilde daraus das Subnetz Nr. <span class="mono">' + subnetNum +
      '</span> (dezimal) als /64-Subnetz. Gib die Subnetzadresse in Kurzschreibweise an.';
    renderFields('ex-subnetid-fields', [{ id: 'ex-subnetid-a1', label: 'Subnetzadresse (mit /64)' }]);
    el('ex-subnetid-feedback').classList.remove('show');
    el('ex-subnetid-solution').classList.remove('show');
  }

  function computeSubnet(s) {
    const subnetBig = s.baseBig | (BigInt(s.subnetNum) << 64n);
    return abbrFromBigInt(subnetBig) + '/64';
  }

  function check() {
    const answer = computeSubnet(state.current);
    const input = el('ex-subnetid-a1');
    let value = input.value.trim().toLowerCase();
    if (!value.includes('/')) value += '/64';
    const ok = value === answer;
    input.classList.remove('correct', 'incorrect');
    input.classList.add(ok ? 'correct' : 'incorrect');
    updateScore('ex-subnetid-score', state, ok);
    showFeedback('ex-subnetid-feedback', ok, 'Richtig!', 'Nicht ganz - richtige Antwort: ' + answer);
  }

  function solution() {
    const s = state.current;
    const hex = s.subnetNum.toString(16);
    const box = el('ex-subnetid-solution');
    box.textContent =
      'Subnetz Nr. ' + s.subnetNum + ' dezimal = ' + hex + ' hexadezimal\n' +
      'Diesen Wert in den 4. Block (Position 48-64) der /48-Adresse einsetzen:\n' +
      abbreviate(s.ints) + '/48  =>  ' + computeSubnet(s);
    box.classList.add('show');
  }

  bindControls('ex-subnetid', { onNew: newTask, onCheck: check, onSolution: solution });
  newTask();
})();

/* ================= Übung 6: Gemischte Prüfungsaufgabe ================= */

(function () {
  const state = { total: 0, correct: 0, current: null };
  const prefixes = [32, 36, 40, 44, 48, 52, 56, 60];

  function newTask() {
    const ints = randomAddressOfType('global-unicast');
    const prefix = prefixes[randInt(0, prefixes.length - 1)];
    const big = intsToBigInt(ints);
    const range = networkRange(big, prefix);
    const subnetsAt64 = Math.pow(2, 64 - prefix);
    state.current = { ints, prefix, range, subnetsAt64 };
    el('ex-final6-task').innerHTML = 'Gegeben: <span class="mono">' + intsToFull(ints) + '/' + prefix + '</span>. Bestimme die folgenden Werte.';
    renderFields('ex-final6-fields', [
      { id: 'ex-final6-abbr', label: 'Adresse abgekürzt' },
      { id: 'ex-final6-net', label: 'Netzwerkadresse (Kurzform)' },
      { id: 'ex-final6-last', label: 'Letzte Adresse (Kurzform)' },
      { id: 'ex-final6-subnets', label: 'Anzahl möglicher /64-Subnetze' }
    ]);
    el('ex-final6-feedback').classList.remove('show');
    el('ex-final6-solution').classList.remove('show');
  }

  function check() {
    const s = state.current;
    const pairs = [
      ['ex-final6-abbr', abbreviate(s.ints)],
      ['ex-final6-net', abbrFromBigInt(s.range.network)],
      ['ex-final6-last', abbrFromBigInt(s.range.last)],
      ['ex-final6-subnets', String(s.subnetsAt64)]
    ];
    let allOk = true;
    pairs.forEach(([id, answer]) => {
      const input = el(id);
      const ok = normalize(input.value) === normalize(answer);
      input.classList.remove('correct', 'incorrect');
      input.classList.add(ok ? 'correct' : 'incorrect');
      if (!ok) allOk = false;
    });
    updateScore('ex-final6-score', state, allOk);
    showFeedback('ex-final6-feedback', allOk, 'Alles richtig!', 'Es gibt noch Fehler - vergleiche mit der Lösung.');
  }

  function solution() {
    const s = state.current;
    const box = el('ex-final6-solution');
    box.textContent =
      'Vollständig:      ' + intsToFull(s.ints) + '\n' +
      'Abgekürzt:        ' + abbreviate(s.ints) + '\n' +
      'Netzwerkadresse:  ' + fullFromBigInt(s.range.network) + '  =>  ' + abbrFromBigInt(s.range.network) + '\n' +
      'Letzte Adresse:   ' + fullFromBigInt(s.range.last) + '  =>  ' + abbrFromBigInt(s.range.last) + '\n' +
      'Mögliche /64-Subnetze: 2^(64-' + s.prefix + ') = ' + s.subnetsAt64;
    box.classList.add('show');
  }

  bindControls('ex-final6', { onNew: newTask, onCheck: check, onSolution: solution });
  newTask();
})();
