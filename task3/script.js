// ===== Logic 層 =====
function simulate(algo, refs, n) {
  const fr = [], ar = {}, ts = {}, use = {}, steps = []; let faults = 0, hand = 0;
  refs.forEach((p, t) => {
    const hit = fr.includes(p); let victim = null, why;
    if (hit) { why = `${p} 已在 Frame 中 → Page Hit`; if (algo === 'CLOCK') use[p] = 1; }
    else {
      faults++;
      if (fr.length < n) { fr.push(p); why = `Page Fault：有空 Frame，直接放入 ${p}`; use[p] = 1; }
      else {
        let vi = 0;
        if (algo === 'FIFO') { for (let i=1;i<n;i++) if(ar[fr[i]]<ar[fr[vi]]) vi=i; }
        else if (algo === 'LRU') { for (let i=1;i<n;i++) if(ts[fr[i]]<ts[fr[vi]]) vi=i; }
        else if (algo === 'OPTIMAL') {
          let far=-1; for(let i=0;i<n;i++){ const next=refs.indexOf(fr[i],t+1); const distance=next===-1?Infinity:next; if(distance>far){far=distance;vi=i;} }
        } else if (algo === 'CLOCK') {
          while (true) { const candidate=fr[hand]; if (!use[candidate]) { vi=hand; break; } use[candidate]=0; hand=(hand+1)%n; }
          hand=(vi+1)%n;
        }
        victim = fr[vi];
        const reason = algo==='FIFO' ? `最早進入的 ${victim}` : algo==='LRU' ? `最久未使用的 ${victim}` : algo==='OPTIMAL' ? `未來最晚才會再次使用（或不再使用）的 ${victim}` : `Clock 指標找到 Reference Bit = 0 的 ${victim}`;
        why = `Page Fault：${reason} → 替換`;
        fr[vi] = p; use[p]=1;
      }
      ar[p] = t;
    }
    ts[p] = t;
    steps.push({ page: p, hit, frames: [...fr], referenceBits: fr.map(page => use[page] || 0), victim, why, hand });
  });
  return { steps, faults, hits: refs.length - faults };
}
if (typeof module !== 'undefined') module.exports = { simulate };

// ===== Render + Controller =====
if (typeof document !== 'undefined') {
  const $ = id => document.getElementById(id);
  let refs = [], n = 3, R = {}, idx = 0, timer = null; const ALGOS=['FIFO','LRU','CLOCK','OPTIMAL'];
  function parse() {
    const toks = $('refs').value.split(/[\s,]+/).filter(Boolean);
    const f = Number($('frames').value);
    if (!toks.length) return '請輸入 Reference String';
    if (toks.some(x => !/^\d+$/.test(x) || !Number.isSafeInteger(Number(x)))) return 'Reference String 只能包含安全範圍內的非負整數（以空白或逗號分隔）';
    if (toks.length > 60) return 'Reference String 最多 60 個頁面';
    if (!Number.isInteger(f) || f < 1 || f > 10) return 'Frame 數量必須是 1~10 的整數';
    refs = toks.map(Number); n = f; return '';
  }
  function run() {
    stop(); R = {}; idx = 0;
    const e = parse(); $('msg').textContent = e;
    if (e) {
      ['fifo', 'lru', 'clock', 'optimal'].forEach(id => $(id).innerHTML = '');
      $('bt').innerHTML = ''; $('sweep').innerHTML = ''; $('sweepwrap').hidden = true; $('analysis').textContent = ''; $('cur').textContent = '請修正輸入資料後重新載入。';
      return false;
    }
    R = Object.fromEntries(ALGOS.map(a=>[a,simulate(a,refs,n)]));
    $('sweepwrap').hidden = true; draw(); return true;
  }
  function panel(a) {
    const r = R[a], cur = r.steps[idx - 1], sh = r.steps.slice(0, idx);
    const faults = sh.filter(s => !s.hit).length, hits = idx - faults;
    const boxes = Array.from({ length: n }, (_, i) => `<span class="box ${cur ? (cur.hit ? (cur.frames[i] === cur.page ? 'hit' : '') : (cur.frames[i] === cur.page ? 'fault new' : '')) : ''}">${cur && cur.frames[i] !== undefined ? cur.frames[i] : ''}</span>`).join('');
    const refBits = a === 'CLOCK' && cur ? `<div class="reference-bits"><span class="frame-label">Reference Bit</span>${cur.referenceBits.map((bit, i) => `<span class="refbit ${bit ? 'set' : ''}">F${i + 1}: ${bit}</span>`).join('')}<span class="frame-label">Clock Hand → F${cur.hand + 1}</span></div>` : '';
    return `<h2>${({FIFO:'FIFO｜先進先出',LRU:'LRU｜最近最少使用',CLOCK:'Clock｜第二次機會',OPTIMAL:'Optimal｜最佳置換'}[a]||a)}</h2><div class="frame-row"><span class="frame-label">Frames</span>${boxes}</div>${refBits}<p><b>${cur ? '存取 ' + cur.page + '：' + (cur.hit ? 'HIT' : 'FAULT') : '尚未開始'}</b>${cur && cur.victim !== null ? '　被替換：' + cur.victim : ''}</p><p class="mut">${cur ? cur.why : ''}</p>
    <p>Hit：<b>${hits}</b>　Fault：<b>${faults}</b>　Fault Rate：<b>${idx ? (faults / idx * 100).toFixed(1) : 0}%</b></p>
    <div class="wrap"><table class="hist"><tr><th>#</th><th>頁</th><th>Frame</th><th>結果</th></tr>${sh.map((s, i) => `<tr><td>${i + 1}</td><td>${s.page}</td><td>${s.frames.join(' ')}</td><td style="color:${s.hit ? '#4ade80' : '#f87171'}">${s.hit ? 'Hit' : 'Fault' + (s.victim !== null ? '（換出 ' + s.victim + '）' : '')}</td></tr>`).join('')}</table></div>`;
  }
  function draw() {
    $('fifo').innerHTML = panel('FIFO'); $('lru').innerHTML = panel('LRU'); $('clock').innerHTML = panel('CLOCK'); $('optimal').innerHTML = panel('OPTIMAL');
    $('cur').textContent = idx ? `目前存取頁面：${refs[idx - 1]}（${idx}/${refs.length}）` : `共 ${refs.length} 次存取，Frame = ${n}`;
    const a = R.FIFO, b = R.LRU, c=R.CLOCK, d=R.OPTIMAL;
    $('analysis').textContent = `完整執行 Page Fault：FIFO ${a.faults}、LRU ${b.faults}、Clock ${c.faults}、Optimal ${d.faults}。Optimal 使用未來存取資訊作為理論最佳基準；Clock 以 Reference Bit 提供近似 LRU 的低成本策略。`;
    $('bt').innerHTML = '<tr><th>演算法</th><th>Page Fault</th><th>Page Hit</th><th>Fault Rate</th></tr>'+ALGOS.map(x=>`<tr><td>${x}</td><td>${R[x].faults}</td><td>${R[x].hits}</td><td>${(R[x].faults/refs.length*100).toFixed(1)}%</td></tr>`).join('');
  }
  function next() { if (!R.FIFO) return; if (idx < refs.length) { idx++; draw(); } else stop(); }
  function stop() { clearInterval(timer); timer = null; }
  function play() { if (!R.FIFO && !run()) return; stop(); if (idx >= refs.length) idx = 0; timer = setInterval(next, 700); }
  $('run').onclick = run; $('play').onclick = play; $('pause').onclick = stop;
  $('next').onclick = () => { stop(); if (!R.FIFO && !run()) return; next(); };
  $('reset').onclick = () => { stop(); idx = 0; if (R.FIFO) draw(); };
  $('preset').onchange = () => { const [r, f] = $('preset').value.split('|'); $('refs').value = r; $('frames').value = f; run(); };
  $('find').onclick = () => {
    for (let k = 0; k < 5000; k++) {
      const r = Array.from({ length: 20 }, () => Math.floor(Math.random() * 7));
      if (simulate('FIFO', r, 3).faults !== simulate('LRU', r, 3).faults) { $('refs').value = r.join(' '); $('frames').value = 3; run(); return; }
    }
  };
  $('belady').onclick = () => {
    const error = parse(); if (error) { $('msg').textContent = error; return; }
    let h = '<tr><th>Frame</th><th>FIFO Fault</th><th>LRU Fault</th></tr>'; const mx = refs.length;
    for (let f = 1; f <= 7; f++) {
      const a = simulate('FIFO', refs, f).faults, b = simulate('LRU', refs, f).faults;
      h += `<tr><td>${f}</td><td><span class="bar" style="width:${a / mx * 60}%;background:#60a5fa"></span> ${a}</td><td><span class="bar" style="width:${b / mx * 60}%;background:#2dd4bf"></span> ${b}</td></tr>`;
    }
    $('sweep').innerHTML = h; $('sweepwrap').hidden = false;
  };
  run();
}
