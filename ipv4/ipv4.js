'use strict';

/* ---------- Kern-Hilfsfunktionen für IPv4 ---------- */

function ipToInt(ip) {
  const p = ip.split('.').map(Number);
  return ((p[0] << 24) | (p[1] << 16) | (p[2] << 8) | p[3]) >>> 0;
}
function intToIp(n) {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
}
function cidrToMaskInt(prefix) {
  return prefix === 0 ? 0 : (0xFFFFFFFF << (32 - prefix)) >>> 0;
}
function maskIntToCidr(maskInt) {
  let c = 0, m = maskInt >>> 0;
  for (let i = 31; i >= 0; i--) { if ((m >>> i) & 1) c++; else break; }
  return c;
}
function toBinaryOctet(n) { return n.toString(2).padStart(8, '0'); }
function ipToBinary(ip) { return ip.split('.').map(o => toBinaryOctet(Number(o))).join('.'); }

function networkInfo(ip, prefix) {
  const ipInt = ipToInt(ip);
  const maskInt = cidrToMaskInt(prefix);
  const network = (ipInt & maskInt) >>> 0;
  const broadcast = (network | (~maskInt >>> 0)) >>> 0;
  const hostBits = 32 - prefix;
  let hostCount, firstHost, lastHost;
  if (hostBits === 0) { hostCount = 1; firstHost = network; lastHost = network; }
  else if (hostBits === 1) { hostCount = 2; firstHost = network; lastHost = broadcast; }
  else { hostCount = Math.pow(2, hostBits) - 2; firstHost = (network + 1) >>> 0; lastHost = (broadcast - 1) >>> 0; }
  return {
    ipInt, maskInt, network, broadcast, hostBits, hostCount,
    networkStr: intToIp(network), broadcastStr: intToIp(broadcast),
    maskStr: intToIp(maskInt), firstHostStr: intToIp(firstHost), lastHostStr: intToIp(lastHost)
  };
}

function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function randomIp() {
  // vermeidet 0.x, 127.x (loopback) und 224-255.x (Multicast/reserviert), damit Beispiele "normal" aussehen
  const first = randInt(1, 223) === 127 ? 128 : randInt(1, 223);
  return [first === 127 ? 128 : first, randInt(0, 255), randInt(0, 255), randInt(0, 255)].join('.');
}

/* ---------- generische UI-Helfer ---------- */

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

/* ================= Übung 1: Dezimal <-> Binär ================= */

(function () {
  const state = { total: 0, correct: 0, current: null };

  function newTask() {
    const mode = Math.random() < 0.5 ? 'toBin' : 'toDec';
    if (mode === 'toBin') {
      const value = randInt(1, 255);
      state.current = { mode, value };
      el('ex-binary-task').innerHTML = 'Wandle die Dezimalzahl <span class="mono">' + value + '</span> in eine 8-Bit-Binärzahl um.';
      renderFields('ex-binary-fields', [{ id: 'ex-binary-a1', label: 'Binär (8 Stellen)', answer: toBinaryOctet(value) }]);
    } else {
      const bin = randInt(0, 255);
      const binStr = toBinaryOctet(bin);
      state.current = { mode, value: bin };
      el('ex-binary-task').innerHTML = 'Wandle die Binärzahl <span class="mono">' + binStr + '</span> in eine Dezimalzahl um.';
      renderFields('ex-binary-fields', [{ id: 'ex-binary-a1', label: 'Dezimal', answer: String(bin) }]);
    }
    el('ex-binary-feedback').classList.remove('show');
    el('ex-binary-solution').classList.remove('show');
  }

  function check() {
    const input = el('ex-binary-a1');
    const answer = state.current.mode === 'toBin' ? toBinaryOctet(state.current.value) : String(state.current.value);
    const ok = normalize(input.value).replace(/\s+/g, '') === normalize(answer);
    input.classList.remove('correct', 'incorrect');
    input.classList.add(ok ? 'correct' : 'incorrect');
    updateScore('ex-binary-score', state, ok);
    showFeedback('ex-binary-feedback', ok, 'Richtig!', 'Nicht ganz - richtige Antwort: ' + answer);
  }

  function solution() {
    const s = state.current;
    let text;
    if (s.mode === 'toBin') {
      text = 'Stellenwerte: 128 64 32 16 8 4 2 1\n' + s.value + ' aufteilen:\n';
      let rem = s.value, bits = [];
      [128, 64, 32, 16, 8, 4, 2, 1].forEach(w => { if (rem >= w) { bits.push(1); rem -= w; } else bits.push(0); });
      text += bits.join(' ') + '  =>  ' + toBinaryOctet(s.value);
    } else {
      const binStr = toBinaryOctet(s.value);
      const parts = binStr.split('').map((b, i) => b === '1' ? [128, 64, 32, 16, 8, 4, 2, 1][i] : null).filter(x => x !== null);
      text = binStr + ' = ' + (parts.length ? parts.join(' + ') : '0') + ' = ' + s.value;
    }
    const box = el('ex-binary-solution');
    box.textContent = text;
    box.classList.add('show');
  }

  bindControls('ex-binary', { onNew: newTask, onCheck: check, onSolution: solution });
  newTask();
})();

/* ================= Übung 2: CIDR <-> Maske ================= */

(function () {
  const state = { total: 0, correct: 0, current: null };

  function newTask() {
    const mode = Math.random() < 0.5 ? 'toMask' : 'toCidr';
    const prefix = randInt(16, 30);
    state.current = { mode, prefix };
    if (mode === 'toMask') {
      el('ex-mask-task').innerHTML = 'Welche Subnetzmaske gehört zur Präfixlänge <span class="mono">/' + prefix + '</span>?';
      renderFields('ex-mask-fields', [{ id: 'ex-mask-a1', label: 'Subnetzmaske' }]);
    } else {
      el('ex-mask-task').innerHTML = 'Welche CIDR-Präfixlänge (nur die Zahl) gehört zur Subnetzmaske <span class="mono">' + intToIp(cidrToMaskInt(prefix)) + '</span>?';
      renderFields('ex-mask-fields', [{ id: 'ex-mask-a1', label: 'Präfixlänge (Zahl)' }]);
    }
    el('ex-mask-feedback').classList.remove('show');
    el('ex-mask-solution').classList.remove('show');
  }

  function check() {
    const s = state.current;
    const answer = s.mode === 'toMask' ? intToIp(cidrToMaskInt(s.prefix)) : String(s.prefix);
    const input = el('ex-mask-a1');
    const ok = normalize(input.value.replace(/^\//, '')) === normalize(answer);
    input.classList.remove('correct', 'incorrect');
    input.classList.add(ok ? 'correct' : 'incorrect');
    updateScore('ex-mask-score', state, ok);
    showFeedback('ex-mask-feedback', ok, 'Richtig!', 'Nicht ganz - richtige Antwort: ' + answer);
  }

  function solution() {
    const s = state.current;
    const box = el('ex-mask-solution');
    box.textContent = 'Präfix /' + s.prefix + ' bedeutet ' + s.prefix + ' gesetzte Bits von links:\n' +
      ipToBinary(intToIp(cidrToMaskInt(s.prefix))) + '\n=> ' + intToIp(cidrToMaskInt(s.prefix));
    box.classList.add('show');
  }

  bindControls('ex-mask', { onNew: newTask, onCheck: check, onSolution: solution });
  newTask();
})();

/* ================= Übung 3: Hosts pro Subnetz ================= */

(function () {
  const state = { total: 0, correct: 0, current: null };

  function newTask() {
    const prefix = randInt(20, 30);
    state.current = { prefix };
    el('ex-hosts-task').innerHTML = 'Wie viele nutzbare Hostadressen gibt es in einem Subnetz mit Präfix <span class="mono">/' + prefix + '</span>?';
    renderFields('ex-hosts-fields', [{ id: 'ex-hosts-a1', label: 'Anzahl nutzbarer Hosts' }]);
    el('ex-hosts-feedback').classList.remove('show');
    el('ex-hosts-solution').classList.remove('show');
  }

  function hostCountFor(prefix) {
    const hostBits = 32 - prefix;
    if (hostBits === 0) return 1;
    if (hostBits === 1) return 2;
    return Math.pow(2, hostBits) - 2;
  }

  function check() {
    const answer = String(hostCountFor(state.current.prefix));
    const ok = normalize(el('ex-hosts-a1').value) === answer;
    el('ex-hosts-a1').classList.remove('correct', 'incorrect');
    el('ex-hosts-a1').classList.add(ok ? 'correct' : 'incorrect');
    updateScore('ex-hosts-score', state, ok);
    showFeedback('ex-hosts-feedback', ok, 'Richtig!', 'Nicht ganz - richtige Antwort: ' + answer);
  }

  function solution() {
    const prefix = state.current.prefix;
    const hostBits = 32 - prefix;
    const box = el('ex-hosts-solution');
    box.textContent = 'Hostbits = 32 - ' + prefix + ' = ' + hostBits + '\nHosts = 2^' + hostBits + ' - 2 = ' + hostCountFor(prefix);
    box.classList.add('show');
  }

  bindControls('ex-hosts', { onNew: newTask, onCheck: check, onSolution: solution });
  newTask();
})();

/* ================= Übung 3b: Passende Präfixlänge ================= */

(function () {
  const state = { total: 0, correct: 0, current: null };

  function newTask() {
    const need = randInt(3, 500);
    state.current = { need };
    el('ex-needprefix-task').innerHTML = 'Ein Subnetz muss mindestens <span class="mono">' + need + '</span> Hosts versorgen können. Welche CIDR-Präfixlänge ist die kleinstmögliche, passende?';
    renderFields('ex-needprefix-fields', [{ id: 'ex-needprefix-a1', label: 'Präfixlänge (Zahl)' }]);
    el('ex-needprefix-feedback').classList.remove('show');
    el('ex-needprefix-solution').classList.remove('show');
  }

  function neededPrefix(need) {
    let hostBits = 1;
    while (Math.pow(2, hostBits) - 2 < need) hostBits++;
    return 32 - hostBits;
  }

  function check() {
    const answer = String(neededPrefix(state.current.need));
    const ok = normalize(el('ex-needprefix-a1').value.replace(/^\//, '')) === answer;
    el('ex-needprefix-a1').classList.remove('correct', 'incorrect');
    el('ex-needprefix-a1').classList.add(ok ? 'correct' : 'incorrect');
    updateScore('ex-needprefix-score', state, ok);
    showFeedback('ex-needprefix-feedback', ok, 'Richtig!', 'Nicht ganz - richtige Antwort: /' + answer);
  }

  function solution() {
    const need = state.current.need;
    const prefix = neededPrefix(need);
    const hostBits = 32 - prefix;
    const box = el('ex-needprefix-solution');
    box.textContent = 'Suche kleinstes h mit 2^h - 2 >= ' + need + ':\n' +
      '2^' + (hostBits - 1) + ' - 2 = ' + (Math.pow(2, hostBits - 1) - 2) + ' (zu wenig)\n' +
      '2^' + hostBits + ' - 2 = ' + (Math.pow(2, hostBits) - 2) + ' (reicht)\n' +
      '=> Hostbits = ' + hostBits + ', Präfix = 32 - ' + hostBits + ' = /' + prefix;
    box.classList.add('show');
  }

  bindControls('ex-needprefix', { onNew: newTask, onCheck: check, onSolution: solution });
  newTask();
})();

/* ================= Übung 4: Netzwerkadresse ================= */

(function () {
  const state = { total: 0, correct: 0, current: null };

  function newTask() {
    const ip = randomIp();
    const prefix = randInt(18, 30);
    state.current = { ip, prefix, info: networkInfo(ip, prefix) };
    el('ex-network-task').innerHTML = 'Bestimme die Netzwerkadresse zu <span class="mono">' + ip + ' /' + prefix + '</span>.';
    renderFields('ex-network-fields', [{ id: 'ex-network-a1', label: 'Netzwerkadresse' }]);
    el('ex-network-feedback').classList.remove('show');
    el('ex-network-solution').classList.remove('show');
  }

  function check() {
    const answer = state.current.info.networkStr;
    const ok = normalize(el('ex-network-a1').value) === answer;
    el('ex-network-a1').classList.remove('correct', 'incorrect');
    el('ex-network-a1').classList.add(ok ? 'correct' : 'incorrect');
    updateScore('ex-network-score', state, ok);
    showFeedback('ex-network-feedback', ok, 'Richtig!', 'Nicht ganz - richtige Antwort: ' + answer);
  }

  function solution() {
    const s = state.current, info = s.info;
    const box = el('ex-network-solution');
    box.textContent =
      'IP:      ' + ipToBinary(s.ip) + '\n' +
      'Maske:   ' + ipToBinary(info.maskStr) + '\n' +
      'UND:     ' + ipToBinary(info.networkStr) + '\n' +
      '=> Netzwerkadresse: ' + info.networkStr;
    box.classList.add('show');
  }

  bindControls('ex-network', { onNew: newTask, onCheck: check, onSolution: solution });
  newTask();
})();

/* ================= Übung 5: Broadcastadresse ================= */

(function () {
  const state = { total: 0, correct: 0, current: null };

  function newTask() {
    const ip = randomIp();
    const prefix = randInt(18, 30);
    state.current = { ip, prefix, info: networkInfo(ip, prefix) };
    el('ex-broadcast-task').innerHTML = 'Bestimme die Broadcastadresse zu <span class="mono">' + ip + ' /' + prefix + '</span>.';
    renderFields('ex-broadcast-fields', [{ id: 'ex-broadcast-a1', label: 'Broadcastadresse' }]);
    el('ex-broadcast-feedback').classList.remove('show');
    el('ex-broadcast-solution').classList.remove('show');
  }

  function check() {
    const answer = state.current.info.broadcastStr;
    const ok = normalize(el('ex-broadcast-a1').value) === answer;
    el('ex-broadcast-a1').classList.remove('correct', 'incorrect');
    el('ex-broadcast-a1').classList.add(ok ? 'correct' : 'incorrect');
    updateScore('ex-broadcast-score', state, ok);
    showFeedback('ex-broadcast-feedback', ok, 'Richtig!', 'Nicht ganz - richtige Antwort: ' + answer);
  }

  function solution() {
    const s = state.current, info = s.info;
    const box = el('ex-broadcast-solution');
    box.textContent =
      'Netzwerkadresse: ' + info.networkStr + '\n' +
      'Hostbits: ' + info.hostBits + ' => alle Hostbits auf 1 setzen\n' +
      'Netz (binär):      ' + ipToBinary(info.networkStr) + '\n' +
      'Broadcast (binär): ' + ipToBinary(info.broadcastStr) + '\n' +
      '=> Broadcastadresse: ' + info.broadcastStr;
    box.classList.add('show');
  }

  bindControls('ex-broadcast', { onNew: newTask, onCheck: check, onSolution: solution });
  newTask();
})();

/* ================= Übung 6: Hostbereich ================= */

(function () {
  const state = { total: 0, correct: 0, current: null };

  function newTask() {
    const ip = randomIp();
    const prefix = randInt(20, 29);
    state.current = { ip, prefix, info: networkInfo(ip, prefix) };
    el('ex-range-task').innerHTML = 'Bestimme den nutzbaren Hostbereich (erste und letzte Adresse) zu <span class="mono">' + ip + ' /' + prefix + '</span>.';
    renderFields('ex-range-fields', [
      { id: 'ex-range-a1', label: 'Erste nutzbare Adresse' },
      { id: 'ex-range-a2', label: 'Letzte nutzbare Adresse' }
    ]);
    el('ex-range-feedback').classList.remove('show');
    el('ex-range-solution').classList.remove('show');
  }

  function check() {
    const info = state.current.info;
    const okA = normalize(el('ex-range-a1').value) === info.firstHostStr;
    const okB = normalize(el('ex-range-a2').value) === info.lastHostStr;
    el('ex-range-a1').classList.remove('correct', 'incorrect');
    el('ex-range-a1').classList.add(okA ? 'correct' : 'incorrect');
    el('ex-range-a2').classList.remove('correct', 'incorrect');
    el('ex-range-a2').classList.add(okB ? 'correct' : 'incorrect');
    const ok = okA && okB;
    updateScore('ex-range-score', state, ok);
    showFeedback('ex-range-feedback', ok, 'Richtig!', 'Nicht ganz - richtig wäre: ' + info.firstHostStr + ' bis ' + info.lastHostStr);
  }

  function solution() {
    const info = state.current.info;
    const box = el('ex-range-solution');
    box.textContent =
      'Netzwerkadresse:  ' + info.networkStr + '\n' +
      'Broadcastadresse: ' + info.broadcastStr + '\n' +
      'Erste nutzbare Adresse = Netzwerkadresse + 1 = ' + info.firstHostStr + '\n' +
      'Letzte nutzbare Adresse = Broadcastadresse - 1 = ' + info.lastHostStr;
    box.classList.add('show');
  }

  bindControls('ex-range', { onNew: newTask, onCheck: check, onSolution: solution });
  newTask();
})();

/* ================= Übung 7: Feste Subnetze bilden ================= */

(function () {
  const state = { total: 0, correct: 0, current: null };

  function newTask() {
    const baseIp = [randInt(1, 223), randInt(0, 255), randInt(0, 255), 0].join('.');
    const basePrefix = randInt(20, 26);
    const need = [2, 4, 8, 16][randInt(0, 3)];
    const extraBits = Math.ceil(Math.log2(need));
    const newPrefix = basePrefix + extraBits;
    state.current = { baseIp, basePrefix, need, newPrefix };

    el('ex-fixed-task').innerHTML = 'Teile <span class="mono">' + baseIp + ' /' + basePrefix + '</span> in <span class="mono">' + need +
      '</span> gleich große Subnetze auf. Gib die neue Präfixlänge und die Netzwerkadresse jedes Teilnetzes an (durch Komma getrennt, in aufsteigender Reihenfolge).';

    const fields = [{ id: 'ex-fixed-prefix', label: 'Neue Präfixlänge (Zahl)' }];
    for (let i = 0; i < need; i++) fields.push({ id: 'ex-fixed-net' + i, label: 'Subnetz ' + (i + 1) });
    renderFields('ex-fixed-fields', fields);
    el('ex-fixed-fields').classList.add('field-grid');
    el('ex-fixed-feedback').classList.remove('show');
    el('ex-fixed-solution').classList.remove('show');
  }

  function subnetList(baseIp, basePrefix, newPrefix, need) {
    const baseNet = networkInfo(baseIp, basePrefix).network;
    const blockSize = Math.pow(2, 32 - newPrefix);
    const list = [];
    for (let i = 0; i < need; i++) list.push(intToIp((baseNet + i * blockSize) >>> 0));
    return list;
  }

  function check() {
    const s = state.current;
    const list = subnetList(s.baseIp, s.basePrefix, s.newPrefix, s.need);
    let ok = normalize(el('ex-fixed-prefix').value.replace(/^\//, '')) === String(s.newPrefix);
    el('ex-fixed-prefix').classList.remove('correct', 'incorrect');
    el('ex-fixed-prefix').classList.add(ok ? 'correct' : 'incorrect');
    let allOk = ok;
    for (let i = 0; i < s.need; i++) {
      const input = el('ex-fixed-net' + i);
      const okI = normalize(input.value) === list[i];
      input.classList.remove('correct', 'incorrect');
      input.classList.add(okI ? 'correct' : 'incorrect');
      allOk = allOk && okI;
    }
    updateScore('ex-fixed-score', state, allOk);
    showFeedback('ex-fixed-feedback', allOk, 'Richtig!', 'Es gibt noch Fehler - vergleiche mit der Lösung.');
  }

  function solution() {
    const s = state.current;
    const list = subnetList(s.baseIp, s.basePrefix, s.newPrefix, s.need);
    const extraBits = s.newPrefix - s.basePrefix;
    const box = el('ex-fixed-solution');
    box.textContent =
      'Benötigte Subnetze: ' + s.need + ' => 2^b >= ' + s.need + ' => b = ' + extraBits + '\n' +
      'Neues Präfix: /' + s.basePrefix + ' + ' + extraBits + ' = /' + s.newPrefix + '\n' +
      'Blockgröße: 2^(32-' + s.newPrefix + ') = ' + Math.pow(2, 32 - s.newPrefix) + '\n\n' +
      list.map((n, i) => 'Subnetz ' + (i + 1) + ': ' + n + '/' + s.newPrefix).join('\n');
    box.classList.add('show');
  }

  bindControls('ex-fixed', { onNew: newTask, onCheck: check, onSolution: solution });
  newTask();
})();

/* ================= Übung 8: VLSM ================= */

(function () {
  const state = { count: 0 };
  const names = ['Verwaltung', 'Vertrieb', 'Produktion', 'IT-Abteilung', 'Lager', 'Entwicklung', 'Gäste-WLAN', 'Server-Segment', 'Buchhaltung', 'Support'];

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = randInt(0, i);[a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  function newTask() {
    const baseIp = [randInt(1, 223), randInt(0, 255), 0, 0].join('.');
    const basePrefix = 22 + randInt(0, 1) * 0; // /22 -> genug Platz
    const chosenNames = shuffle(names).slice(0, 4);
    const reqs = chosenNames.map(n => ({ name: n, hosts: [100, 60, 30, 12, 6, 2][randInt(0, 5)] }));
    state.current = { baseIp, basePrefix: 22, reqs };

    el('ex-vlsm-task').innerHTML = 'Verfügbares Netz: <span class="mono">' + baseIp + ' /22</span>. Teile es per VLSM passend für folgende Abteilungen auf (jeweils inkl. Reserve für Netz-/Broadcastadresse):';
    const list = el('ex-vlsm-reqs');
    list.innerHTML = '';
    reqs.forEach(r => {
      const li = document.createElement('li');
      li.innerHTML = '<span>' + r.name + '</span><b>' + r.hosts + ' Hosts</b>';
      list.appendChild(li);
    });
    state.count++;
    el('ex-vlsm-score').textContent = state.count + ' Aufgabe' + (state.count === 1 ? '' : 'n') + ' erzeugt';
    el('ex-vlsm-solution').classList.remove('show');
  }

  function solution() {
    const s = state.current;
    const sorted = s.reqs.slice().sort((a, b) => b.hosts - a.hosts);
    let currentInt = networkInfo(s.baseIp, s.basePrefix).network;
    const baseBroadcast = networkInfo(s.baseIp, s.basePrefix).broadcast;
    const lines = [];
    sorted.forEach(req => {
      let hostBits = 1;
      while (Math.pow(2, hostBits) - 2 < req.hosts) hostBits++;
      const prefix = 32 - hostBits;
      const blockSize = Math.pow(2, hostBits);
      if (currentInt + blockSize - 1 > baseBroadcast) {
        lines.push(req.name + ': passt nicht mehr in den verfügbaren Adressraum!');
        return;
      }
      const info = networkInfo(intToIp(currentInt), prefix);
      lines.push(
        req.name + ' (' + req.hosts + ' Hosts benötigt)\n' +
        '  Netz:      ' + info.networkStr + '/' + prefix + '  (Maske ' + info.maskStr + ')\n' +
        '  Broadcast: ' + info.broadcastStr + '\n' +
        '  Hostbereich: ' + info.firstHostStr + ' - ' + info.lastHostStr + '  (' + info.hostCount + ' nutzbar)'
      );
      currentInt = (currentInt + blockSize) >>> 0;
    });
    const box = el('ex-vlsm-solution');
    box.textContent = 'Reihenfolge nach Hostanzahl absteigend sortiert:\n\n' + lines.join('\n\n');
    box.classList.add('show');
  }

  bindControls('ex-vlsm', { onNew: newTask, onSolution: solution });
  newTask();
})();

/* ================= Übung 9: Gemischte Prüfungsaufgabe ================= */

(function () {
  const state = { total: 0, correct: 0, current: null };

  function newTask() {
    const ip = randomIp();
    const prefix = randInt(20, 29);
    state.current = { ip, prefix, info: networkInfo(ip, prefix) };
    el('ex-final-task').innerHTML = 'Gegeben: <span class="mono">' + ip + ' /' + prefix + '</span>. Bestimme alle folgenden Werte.';
    renderFields('ex-final-fields', [
      { id: 'ex-final-mask', label: 'Subnetzmaske' },
      { id: 'ex-final-net', label: 'Netzwerkadresse' },
      { id: 'ex-final-bcast', label: 'Broadcastadresse' },
      { id: 'ex-final-first', label: 'Erste nutzbare Adresse' },
      { id: 'ex-final-last', label: 'Letzte nutzbare Adresse' },
      { id: 'ex-final-count', label: 'Anzahl nutzbarer Hosts' }
    ]);
    el('ex-final-feedback').classList.remove('show');
    el('ex-final-solution').classList.remove('show');
  }

  function check() {
    const info = state.current.info;
    const pairs = [
      ['ex-final-mask', info.maskStr],
      ['ex-final-net', info.networkStr],
      ['ex-final-bcast', info.broadcastStr],
      ['ex-final-first', info.firstHostStr],
      ['ex-final-last', info.lastHostStr],
      ['ex-final-count', String(info.hostCount)]
    ];
    let allOk = true;
    pairs.forEach(([id, answer]) => {
      const input = el(id);
      const ok = normalize(input.value) === normalize(answer);
      input.classList.remove('correct', 'incorrect');
      input.classList.add(ok ? 'correct' : 'incorrect');
      if (!ok) allOk = false;
    });
    updateScore('ex-final-score', state, allOk);
    showFeedback('ex-final-feedback', allOk, 'Alles richtig!', 'Es gibt noch Fehler - vergleiche mit der Lösung.');
  }

  function solution() {
    const s = state.current, info = s.info;
    const box = el('ex-final-solution');
    box.textContent =
      'IP:      ' + ipToBinary(s.ip) + '\n' +
      'Maske:   ' + ipToBinary(info.maskStr) + ' (/' + s.prefix + ')\n' +
      'Netz:    ' + ipToBinary(info.networkStr) + '  => ' + info.networkStr + '\n' +
      'Bcast:   ' + ipToBinary(info.broadcastStr) + '  => ' + info.broadcastStr + '\n' +
      'Bereich: ' + info.firstHostStr + ' - ' + info.lastHostStr + '\n' +
      'Hosts:   2^' + info.hostBits + ' - 2 = ' + info.hostCount;
    box.classList.add('show');
  }

  bindControls('ex-final', { onNew: newTask, onCheck: check, onSolution: solution });
  newTask();
})();
