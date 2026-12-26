// ===== Semaphore Producer–Consumer =====
const CODE = { P: ['wait(empty)', 'wait(mutex)', '放入 item', 'signal(mutex)', 'signal(full)'], C: ['wait(full)', 'wait(mutex)', '取出 item', 'signal(mutex)', 'signal(empty)'] };
const NAME = { P: 'Producer', C: 'Consumer' };
function pcNew() {
  return { buf: [], next: 1, pc: { P: 0, C: 0 }, log: [], sem: { empty: { v: 4, q: [] }, full: { v: 0, q: [] }, mutex: { v: 1, q: [] } } };
}
const blockedOn = (s, who) => Object.keys(s.sem).find(k => s.sem[k].q.includes(who));
function pcStep(s, who) {
  const b = blockedOn(s, who);
  if (b) return `${NAME[who]} 正在等 ${b}，需要對方 signal(${b}) 才能繼續。`;
  const ins = CODE[who][s.pc[who]], m = ins.match(/(wait|signal)\((\w+)\)/);
  let msg = `${NAME[who]}：${ins}`;
  const advance = w => { s.pc[w] = (s.pc[w] + 1) % 5; };
  if (!m) {
    if (who === 'P') s.buf.push(s.next++); else msg += ` #${s.buf.shift()}`;
    advance(who);
  } else if (m[1] === 'wait') {
    const x = s.sem[m[2]];
    if (x.v > 0) { x.v--; advance(who); } else { x.q.push(who); msg += ' → 值為 0，進入等待'; }
  } else {
    const x = s.sem[m[2]], w = x.q.shift();
    if (w) { advance(w); msg += ` → 喚醒 ${NAME[w]}`; } else x.v++;
    advance(who);
  }
  s.log.push(msg);
  return msg;
}
// ===== Deadlock：每個 Thread 依序 lock 兩把鎖，再反向 unlock =====
function dlNew(mode) {
  return { order: [['A', 'B'], mode === 'same' ? ['A', 'B'] : ['B', 'A']], pc: [0, 0], owner: { A: 0, B: 0 }, wait: [null, null] };
}
const dlProg = (s, i) => { const [x, y] = s.order[i]; return [['lock', x], ['lock', y], ['unlock', y], ['unlock', x]]; };
const dlDead = s => s.wait.every(Boolean);
function dlStep(s, id) {
  const i = id - 1, cur = dlProg(s, i)[s.pc[i]];
  if (!cur) return `T${id} 已完成。`;
  if (s.wait[i]) return `T${id} 正在等 Lock ${s.wait[i]}。`;
  const [op, L] = cur;
  if (op === 'lock') {
    if (s.owner[L]) { s.wait[i] = L; return `T${id} 要 Lock ${L}，但在 T${s.owner[L]} 手上，進入等待。`; }
    s.owner[L] = id; s.pc[i]++; return `T${id} 取得 Lock ${L}。`;
  }
  s.owner[L] = 0; s.pc[i]++;
  const j = 1 - i;
  if (s.wait[j] === L) { s.owner[L] = j + 1; s.wait[j] = null; s.pc[j]++; return `T${id} 釋放 Lock ${L}，T${j + 1} 被喚醒並取得它。`; }
  return `T${id} 釋放 Lock ${L}。`;
}
if (typeof module !== 'undefined') module.exports = { pcNew, pcStep, dlNew, dlStep, dlDead };

if (typeof document !== 'undefined') {
  const $ = id => document.getElementById(id);
  const ins = (list, pc) => list.map((c, k) => `<div class="ins ${k < pc ? 'done' : k === pc ? 'next' : ''}">${c}</div>`).join('');
  let S = pcNew(), D, timer = null;
  function pcDraw(msg) {
    $('pcbuffer').innerHTML = [0, 1, 2, 3].map(k => `<div class="pc-slot ${S.buf[k] ? 'filled' : ''}">${S.buf[k] ? '📦 ' + S.buf[k] : '空位'}</div>`).join('');
    $('sems').innerHTML = Object.entries(S.sem).map(([k, x]) => `<div class="stat"><b>${x.v}</b>${k}<br><small>等待：${x.q.map(w => NAME[w]).join('、') || '無'}</small></div>`).join('');
    $('actors').innerHTML = ['P', 'C'].map(w => `<div><h3>${NAME[w]} <span class="badge">${blockedOn(S, w) ? 'Blocked' : 'Ready'}</span></h3>${ins(CODE[w], S.pc[w])}</div>`).join('');
    $('pcstatus').textContent = msg;
    $('pclog').innerHTML = S.log.slice().reverse().map(x => `<p>${x}</p>`).join('');
  }
  const one = w => pcDraw(pcStep(S, w));
  const round = w => { let m; do { m = pcStep(S, w); } while (!blockedOn(S, w) && S.pc[w] !== 0); pcDraw(m); };
  $('pp').onclick = () => one('P'); $('cc').onclick = () => one('C');
  $('pr').onclick = () => round('P'); $('cr').onclick = () => round('C');
  $('pcreset').onclick = () => { S = pcNew(); pcDraw('已重設。'); };
  function dlDraw(msg) {
    const locks = ['A', 'B'].map(L => `<div class="stat"><b>${D.owner[L] ? '🔒 T' + D.owner[L] : '🔓'}</b>Lock ${L}</div>`).join('');
    const th = [0, 1].map(i => `<div><h3>T${i + 1} <span class="badge">${D.pc[i] === 4 ? 'Finished' : D.wait[i] ? '等待 ' + D.wait[i] : 'Ready'}</span></h3>${ins(dlProg(D, i).map(([o, L]) => `${o}(${L})`), D.pc[i])}</div>`);
    $('dview').innerHTML = th[0] + `<div>${locks}</div>` + th[1];
    $('dmsg').textContent = dlDead(D) ? `⚠ Deadlock：T1 握著 ${D.wait[1]} 等 ${D.wait[0]}，T2 握著 ${D.wait[0]} 等 ${D.wait[1]}，形成循環等待。` : D.pc.every(x => x === 4) ? '兩個 Thread 都完成，沒有死結。' : msg;
    $('dmsg').classList.toggle('dead', dlDead(D));
  }
  const dstop = () => { clearInterval(timer); timer = null; };
  const dreset = () => { dstop(); D = dlNew($('dmode').value); dlDraw('按下一步開始。'); };
  $('d1').onclick = () => { dstop(); dlDraw(dlStep(D, 1)); };
  $('d2').onclick = () => { dstop(); dlDraw(dlStep(D, 2)); };
  $('dreset').onclick = dreset; $('dmode').onchange = dreset;
  $('dauto').onclick = () => {
    dreset(); let k = 0;
    timer = setInterval(() => { dlDraw(dlStep(D, k++ % 2 + 1)); if (dlDead(D) || D.pc.every(x => x === 4) || k > 30) dstop(); }, 700);
  };
  pcDraw('Buffer 目前為空。'); dreset();
}
