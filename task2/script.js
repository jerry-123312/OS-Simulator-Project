// ===== Logic 層：每個 Thread 是一個小型狀態機 =====
const PROG = { nolock: ['LOAD', 'ADD', 'STORE'], mutex: ['LOCK', 'LOAD', 'ADD', 'STORE', 'UNLOCK'] };
function newState(mode) {
  return { mode, counter: 0, lock: null, queue: [], th: [1, 2].map(id => ({ id, pc: 0, reg: null, state: 'Ready' })), log: [] };
}
function refresh(s, active) {
  s.th.forEach(t => {
    if (t.pc >= PROG[s.mode].length) t.state = 'Finished';
    else if (t.id === active) t.state = 'Running';
    else if (t.state === 'Waiting' && s.lock !== null && s.lock !== t.id) t.state = 'Waiting';
    else t.state = 'Ready';
  });
}
function step(s, id) {
  const t = s.th[id - 1], prog = PROG[s.mode];
  if (t.pc >= prog.length) return { ok: false, skipped: true };
  if (s.queue.includes(id)) return { ok: false, blocked: true };
  const ins = prog[t.pc], n = s.log.length + 1;
  if (ins === 'LOCK' && s.lock !== null && s.lock !== id) {
    s.queue.push(id);
    s.log.push({ n, id, ins: 'LOCK ✗', txt: `T${id} 想取得 Lock，但被 T${s.lock} 持有，進入等待` });
    refresh(s, null); t.state = 'Waiting'; return { ok: false };
  }
  let txt = '';
  if (ins === 'LOCK') { s.lock = id; txt = `T${id} 取得 Lock`; }
  else if (ins === 'LOAD') { t.reg = s.counter; txt = `T${id} LOAD：讀到 counter = ${t.reg}`; }
  else if (ins === 'ADD') { t.reg += 1; txt = `T${id} ADD：暫存值變成 ${t.reg}`; }
  else if (ins === 'STORE') { s.counter = t.reg; txt = `T${id} STORE：counter = ${t.reg}`; }
  else if (ins === 'UNLOCK') {
    s.lock = null; txt = `T${id} 釋放 Lock`;
    const w = s.queue.shift();
    if (w) { s.lock = w; s.th[w - 1].pc++; s.th[w - 1].state = 'Ready'; txt += `，喚醒 T${w} 並把 Lock 交給它`; }
  }
  t.pc++; s.log.push({ n, id, ins, txt });
  refresh(s, id);
  return { ok: true };
}
const allDone = s => s.th.every(t => t.pc >= PROG[s.mode].length);
if (typeof module !== 'undefined') module.exports = { newState, step, allDone };

// ===== Render + Controller =====
if (typeof document !== 'undefined') {
  const $ = id => document.getElementById(id);
  let S = newState('nolock'), timer = null; const last = {};
  const colr = id => id === 1 ? '#60a5fa' : '#fbbf24';
  function render() {
    $('counter').textContent = S.counter;
    $('lock').textContent = S.lock ? '🔒' : '🔓'; $('wq').innerHTML = S.queue.length ? S.queue.map(i => `<span class="chip" style="background:${colr(i)}">T${i}</span>`).join('') : '（空）';
    $('holder').innerHTML = S.lock ? `<span class="chip holder" style="background:${colr(S.lock)}">🔑 T${S.lock}</span>` : '';
    $('lock').className = S.lock ? 'locked' : '';
    $('lockinfo').textContent = S.lock ? `Lock：由 T${S.lock} 持有` : 'Lock：未上鎖';
    S.th.forEach(t => {
      const inCS = S.mode === 'mutex' ? S.lock === t.id : (t.pc > 0 && t.pc < 3);
      $('t' + t.id).innerHTML = `<h3 style="color:${colr(t.id)}">Thread ${t.id} <span class="badge">${t.state}</span></h3>` +
        PROG[S.mode].map((p, i) => `<div class="ins ${i < t.pc ? 'done' : i === t.pc ? 'next' : ''}">${p}</div>`).join('') +
        `<p>暫存值（Local）：<b>${t.reg === null ? '—' : t.reg}</b></p><p class="${inCS ? 'cs' : 'mut'}">${inCS ? '⚠ 在 Critical Section 中' : '不在 Critical Section'}</p>`;
    });
    $('tl').innerHTML = '<tr><th>#</th><th style="color:#60a5fa">Thread 1</th><th style="color:#fbbf24">Thread 2</th><th>說明</th></tr>' +
      S.log.map(l => `<tr><td>${l.n}</td><td>${l.id === 1 ? l.ins : ''}</td><td>${l.id === 2 ? l.ins : ''}</td><td style="text-align:left">${l.txt}</td></tr>`).join('');
    let ex = S.mode === 'nolock' ? '無鎖模式：兩個 Thread 可任意交錯。若兩者都先 LOAD 再 STORE，會讀到同一個舊值，後寫入者覆蓋前者。'
      : 'Mutex 模式：必須先 LOCK 才能進入 Critical Section，另一個 Thread 會等待，直到 UNLOCK。';
    if (allDone(S)) {
      last[S.mode] = S.counter;
      ex = S.counter === 2 ? `完成：counter = 2（正確）。` : `完成：counter = ${S.counter}，預期為 2 → Lost Update！兩個 Thread 讀到相同的舊值，其中一次加 1 被覆蓋。`;
    }
    $('explain').textContent = ex;
    $('compare').textContent = `結果比較：No Lock = ${last.nolock ?? '尚未完成'}；Mutex = ${last.mutex ?? '尚未完成'}`;
  }
  function stop() { clearInterval(timer); timer = null; }
  function reset(mode) { stop(); S = newState(mode || $('mode').value); render(); }
  function runSeq(seq) { stop(); let i = 0; timer = setInterval(() => { if (i >= seq.length || allDone(S)) { stop(); render(); return; } step(S, seq[i++]); render(); }, 650); }
  $('mode').onchange = () => reset();
  $('s1').onclick = () => { stop(); step(S, 1); render(); };
  $('s2').onclick = () => { stop(); step(S, 2); render(); };
  $('reset').onclick = () => reset();
  $('auto1').onclick = () => { $('mode').value = 'nolock'; reset('nolock'); runSeq([1, 2, 1, 2, 1, 2]); };
  $('auto2').onclick = () => { $('mode').value = 'mutex'; reset('mutex'); runSeq(Array.from({ length: 20 }, (_, i) => i % 2 + 1)); };
  $('runseq').onclick = () => {
    const seq = $('seq').value.split(/[\s,]+/).filter(Boolean).map(Number);
    if (!seq.length || seq.some(x => x !== 1 && x !== 2)) { $('explain').textContent = '順序只能包含 1 或 2，例如：1 2 1 2 1 2'; return; }
    reset(); runSeq(seq);
  };
  $('pause').onclick = stop;
  render();
}
