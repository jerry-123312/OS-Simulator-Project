// ===== Logic 層：純函式，不碰 DOM（可用 Node 測試）=====
function schedule(algo, ps, q) {
  const P = ps.map((p, i) => ({ ...p, i, rem: p.bt, priority: Number.isFinite(p.priority) ? p.priority : 1, queue: Number.isInteger(p.queue) ? p.queue : 1 }));
  const n = P.length, segs = [], ct = {};
  let t = 0, done = 0;
  const log = (pid, s, e, ready, why) => segs.push({ pid, s, e, ready, why });
  const order = [...P].sort((a, b) => a.at - b.at || a.i - b.i);
  const admit = (k, queues) => { while (k.i < n && order[k.i].at <= t) queues[algo === 'MLQ' ? order[k.i].queue : 0].push(order[k.i++]); };
  if (algo === 'RR' || algo === 'MLQ' || algo === 'MLFQ') {
    const queues = algo === 'RR' ? [[]] : [[], [], []];
    const cursor = { i: 0 }; admit(cursor, queues);
    while (done < n) {
      if (!queues.some(x => x.length)) {
        const nt = order[cursor.i].at; log(null, t, nt, [], '沒有已抵達的 Process，CPU Idle'); t = nt; admit(cursor, queues); continue;
      }
      const level = queues.findIndex(x => x.length), p = queues[level].shift();
      const quantum = algo === 'RR' ? q : algo === 'MLQ' ? [q, q * 2, Infinity][level] : [q, q * 2, q * 4][level];
      let used = 0, s = t;
      while (p.rem > 0 && used < quantum) {
        t++; used++; p.rem--; admit(cursor, queues);
        if (algo !== 'RR' && queues.slice(0, level).some(x => x.length)) break;
      }
      if (p.rem === 0) { ct[p.id] = t; done++; }
      else if (algo === 'MLFQ') {
        // 被較高層的新工作搶先時，留在原層；只有用完時間片才降一層。
        p.queue = used >= quantum ? Math.min(2, level + 1) : level;
        queues[p.queue].push(p);
      } else if (algo === 'MLQ' && used < quantum) queues[level].unshift(p); // 被高層搶先，回到原層隊首
      else queues[level].push(p);
      const ready = queues.flat().map(x => x.id);
      const why = algo === 'RR' ? `RR：${p.id} 執行 ${used} 個時間單位；${p.rem > 0 ? '尚未完成，回到 Ready Queue 尾端' : '已完成'}。`
        : algo === 'MLQ' ? `MLQ：${p.id} 屬於第 ${level + 1} 層固定佇列（${['高優先權 RR','中優先權 RR','低優先權 FCFS'][level]}），執行 ${used} 個時間單位。`
        : `MLFQ：${p.id} 在第 ${level + 1} 層執行 ${used} 個時間單位；${p.rem === 0 ? '已完成' : used >= quantum ? '用完時間片，降至下一層' : '較高層新工作抵達，暫停並留在本層'}。`;
      log(p.id, s, t, ready, why);
    }
  } else {
    const rest = [...P];
    while (rest.length) {
      const av = rest.filter(p => p.at <= t);
      if (!av.length) { const nt = Math.min(...rest.map(p => p.at)); log(null, t, nt, [], '沒有已抵達的 Process，CPU Idle'); t = nt; continue; }
      if (algo === 'FCFS') av.sort((a, b) => a.at - b.at || a.i - b.i);
      else if (algo === 'PRIORITY') av.sort((a,b)=>a.priority-b.priority || a.at-b.at || a.i-b.i);
      else av.sort((a, b) => a.bt - b.bt || a.at - b.at || a.i - b.i);
      const p = av[0], s = t;
      const why = algo === 'FCFS' ? `FCFS：${p.id} 最早抵達（AT=${p.at}）`
        : algo === 'PRIORITY' ? `Priority：${p.id} 優先權最高（數字越小代表優先權越高，Priority=${p.priority}）`
        : `SJF：已抵達 ${av.map(x => x.id + '(BT=' + x.bt + ')').join('、')}，${p.id} 的 Burst 最短`;
      t += p.bt; ct[p.id] = t; rest.splice(rest.indexOf(p), 1);
      log(p.id, s, t, av.slice(1).map(x => x.id), why);
    }
  }
  const rows = P.map(p => { const tat = ct[p.id] - p.at; return { id: p.id, at: p.at, bt: p.bt, priority:p.priority, queue:p.queue, ct: ct[p.id], tat, wt: tat - p.bt }; });
  const avg = k => rows.reduce((a, r) => a + r[k], 0) / rows.length;
  const total = segs.length ? segs[segs.length - 1].e : 0;
  const idle = segs.filter(g => !g.pid).reduce((a, g) => a + g.e - g.s, 0);
  return { segs, rows, avgWT: avg('wt'), avgTAT: avg('tat'), idle, util: total ? (total - idle) / total * 100 : 0 };
}
if (typeof module !== 'undefined') module.exports = { schedule };

// ===== Render + Controller 層 =====
if (typeof document !== 'undefined') {
  const $ = id => document.getElementById(id);
  const COLORS = ['#2dd4bf', '#60a5fa', '#fbbf24', '#f472b6', '#a78bfa', '#4ade80', '#fb923c', '#22d3ee'];
  const PRESETS = { basic: [[0, 5, 2], [1, 3, 1], [2, 8, 3], [3, 6, 2]], idle: [[2, 3, 2], [8, 2, 1], [9, 4, 3]], tie: [[0, 4, 2], [0, 4, 1], [0, 2, 3]], single: [[0, 6, 1]] };
  let procs = [], res = null, idx = 0, timer = null;
  const col = pid => COLORS[(parseInt(pid.slice(1)) - 1) % COLORS.length];
  const load = k => { procs = PRESETS[k].map(([at, bt, priority], i) => ({ id: 'P' + (i + 1), at, bt, priority, queue: Math.min(2, priority - 1) })); drawTable(); };
  function drawTable() {
    $('pt').innerHTML = '<tr><th>PID</th><th>Arrival</th><th>Burst</th><th>Priority<br><small>數字越小越優先</small></th><th>MLQ Queue</th><th>刪除</th></tr>' + procs.map((p, i) =>
      `<tr><td>${p.id}</td><td><input type="number" min="0" value="${p.at}" data-i="${i}" data-k="at"></td><td><input type="number" min="1" value="${p.bt}" data-i="${i}" data-k="bt"></td><td><input type="number" min="1" max="9" value="${p.priority ?? 1}" data-i="${i}" data-k="priority"></td><td><select data-i="${i}" data-k="queue"><option value="0" ${p.queue===0?'selected':''}>Q1 高</option><option value="1" ${p.queue===1?'selected':''}>Q2 中</option><option value="2" ${p.queue===2?'selected':''}>Q3 低</option></select></td><td><button class="sec" data-del="${i}">✕</button></td></tr>`).join('');
  }
  $('pt').onclick = e => { if (e.target.dataset.del !== undefined) { procs.splice(+e.target.dataset.del, 1); procs.forEach((p, i) => p.id = 'P' + (i + 1)); drawTable(); } };
  $('pt').onchange = e => { const d = e.target.dataset; if (d.k) procs[+d.i][d.k] = e.target.value === '' ? NaN : Number(e.target.value); };
  $('add').onclick = () => { procs.push({ id: 'P' + (procs.length + 1), at: 0, bt: 1, priority: 1, queue: 0 }); drawTable(); };
  $('preset').onchange = () => load($('preset').value);
  function validate() {
    if (!procs.length) return '請至少新增一個 Process';
    for (const p of procs) {
      if (!Number.isInteger(p.at) || p.at < 0 || p.at > 1000) return p.id + ' 的 Arrival 必須是 0~1000 的整數';
      if (!Number.isInteger(p.bt) || p.bt < 1 || p.bt > 1000) return p.id + ' 的 Burst 必須是 1~1000 的整數';
      if (!Number.isInteger(p.priority ?? 1) || (p.priority ?? 1) < 1 || (p.priority ?? 1) > 9) return p.id + ' 的 Priority 必須是 1~9 的整數';
    }
    const q = Number($('q').value);
    if (['RR', 'MLQ', 'MLFQ'].includes($('algo').value) && (!Number.isInteger(q) || q < 1)) return 'Time Quantum 必須是大於 0 的整數';
    return '';
  }
  function run() {
    stop(); const err = validate(); $('msg').textContent = err;
    if (err) { res = null; idx = 0; $('gantt').innerHTML = ''; $('ganttAxis').innerHTML = ''; $('cur').textContent = '請修正輸入資料後重新執行。'; $('rq').textContent = '—'; $('why').textContent = '—'; $('stepno').textContent = '—'; $('stats').innerHTML = ''; $('rt').innerHTML = ''; $('cmp').innerHTML = ''; $('best').textContent = ''; return; }
    const q = Number($('q').value) || 1;
    res = schedule($('algo').value, procs, q); idx = 0; draw(); results(); compare(q); play();
  }
  function draw() {
    if (!res) return;
    const visible = res.segs.slice(0, idx);
    $('gantt').innerHTML = visible.map(g => `<div class="seg ${g.pid ? '' : 'idle-seg'}" title="${g.pid || 'CPU Idle'}：${g.s} 到 ${g.e}" style="flex:${g.e - g.s} 0 0;background:${g.pid ? col(g.pid) : '#64748b'}"><span>${g.pid || 'IDLE'}</span><small>${g.s}–${g.e}</small></div>`).join('');
    const ticks = visible.length ? [visible[0].s, ...visible.map(g => g.e)] : [];
    $('ganttAxis').innerHTML = ticks.map((t, i) => `<span style="left:${i === ticks.length - 1 ? 100 : (visible.slice(0, i).reduce((sum, g) => sum + g.e - g.s, 0) / Math.max(1, visible.reduce((sum, g) => sum + g.e - g.s, 0)) * 100)}%">${t}</span>`).join('');
    const g = res.segs[idx - 1];
    $('cur').textContent = g ? (g.pid || 'CPU Idle') + `（${g.s} → ${g.e}）` : '—';
    $('rq').innerHTML = g ? (g.ready.length ? g.ready.map(id => `<span class="chip" style="background:${col(id)}">${id}</span>`).join('') : '（空）') : '—';
    $('why').textContent = g ? g.why : '—';
    $('stepno').textContent = `步驟 ${idx}/${res.segs.length}`;
  }
  function results() {
    $('stats').innerHTML = [['Average Waiting Time', res.avgWT.toFixed(2)], ['Average Turnaround Time', res.avgTAT.toFixed(2)], ['CPU Utilization', res.util.toFixed(1) + '%'], ['CPU Idle Time', res.idle]]
      .map(([k, v]) => `<div class="stat"><b>${v}</b>${k}</div>`).join('');
    $('rt').innerHTML = '<tr><th>PID</th><th>AT</th><th>BT</th><th>Priority</th><th>Completion</th><th>Turnaround</th><th>Waiting</th></tr>' + res.rows.map(r => `<tr><td>${r.id}</td><td>${r.at}</td><td>${r.bt}</td><td>${r.priority}</td><td>${r.ct}</td><td>${r.tat}</td><td>${r.wt}</td></tr>`).join('');
  }
  function compare(q) {
    const all = ['FCFS', 'SJF', 'RR', 'PRIORITY', 'MLQ', 'MLFQ'].map(a => [a, schedule(a, procs, q)]);
    const min = Math.min(...all.map(x => x[1].avgWT));
    $('cmp').innerHTML = '<tr><th>演算法</th><th>平均等待</th><th>平均周轉</th><th>CPU 使用率</th><th>圖表（等待時間）</th></tr>' + all.map(([a, r]) =>
      `<tr><td>${a}${r.avgWT === min ? ' ★' : ''}</td><td>${r.avgWT.toFixed(2)}</td><td>${r.avgTAT.toFixed(2)}</td><td>${r.util.toFixed(1)}%</td><td style="text-align:left"><div style="background:#2dd4bf;height:14px;width:${min ? r.avgWT / Math.max(...all.map(x => x[1].avgWT)) * 100 : 5}%"></div></td></tr>`).join('');
    $('best').textContent = `在目前案例中，平均等待時間最低：${all.filter(x => x[1].avgWT === min).map(x => x[0]).join('、')}（${min.toFixed(2)}）。RR 使用 Quantum=${q}。`;
  }
  function next() { if (res && idx < res.segs.length) { idx++; draw(); } else stop(); }
  function play() { stop(); if (!res) return; if (idx >= res.segs.length) idx = 0; timer = setInterval(next, 800); }
  function stop() { clearInterval(timer); timer = null; }
  $('run').onclick = run; $('play').onclick = play; $('pause').onclick = stop;
  $('next').onclick = () => { stop(); next(); }; $('replay').onclick = () => { idx = 0; draw(); play(); };
  load('basic');
  $('algo').onchange = () => { $('q').disabled = !['RR', 'MLQ', 'MLFQ'].includes($('algo').value); }; $('q').disabled = true;
}
