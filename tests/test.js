// 執行：node tests/test.js
const assert = require('assert');
const { schedule } = require('../task1/script.js');
const { newState, step, allDone } = require('../task2/script.js');
const { simulate } = require('../task3/script.js');
const mk = a => a.map(([at, bt], i) => ({ id: 'P' + (i + 1), at, bt }));
const basic = mk([[0, 5], [1, 3], [2, 8], [3, 6]]);
assert.strictEqual(schedule('FCFS', basic).avgWT, 5.75);
const sjf = schedule('SJF', basic); assert.strictEqual(sjf.avgWT, 5.25);
assert.deepStrictEqual(sjf.segs.map(g => g.pid), ['P1', 'P2', 'P4', 'P3']);
const idle = schedule('FCFS', mk([[2, 3], [8, 2]])); assert.strictEqual(idle.segs[0].pid, null); assert.strictEqual(idle.segs[0].e, 2);
const rr = schedule('RR', mk([[0, 5], [1, 3], [2, 1]]), 2);
assert.deepStrictEqual(rr.rows.map(r => r.ct), [9, 8, 5]);
assert.deepStrictEqual(rr.segs[0].ready, ['P2', 'P3', 'P1']); // 新抵達者先入列，執行者再回到尾端
assert.strictEqual(schedule('RR', mk([[0, 6]]), 4).segs.length, 2);
// Priority 非搶先式（數字越小優先權越高）。
const priority = schedule('PRIORITY', [[0,3,3],[0,2,1],[0,1,2]].map(([at,bt,priority],i)=>({id:'P'+(i+1),at,bt,priority})), 2);
assert.deepStrictEqual(priority.segs.map(g=>g.pid), ['P2','P3','P1']);
// MLQ：固定佇列，Q1 優先於 Q2，再優先於 Q3。
const mlq = schedule('MLQ', [{id:'P1',at:0,bt:3,queue:2},{id:'P2',at:0,bt:2,queue:0}], 1);
assert.strictEqual(mlq.segs[0].pid, 'P2');
const mlqPre = schedule('MLQ', [[0,5,1],[1,3,0],[2,8,2],[3,6,1]].map(([at,bt,queue],i)=>({id:'P'+(i+1),at,bt,queue})), 2);
assert.deepStrictEqual(mlqPre.rows.map(r=>r.ct), [8,4,22,14]); assert.strictEqual(mlqPre.avgWT, 5);
// MLFQ：新工作先進最高層，耗盡時間片後逐層降級。
const mlfq = schedule('MLFQ', [{id:'P1',at:0,bt:7},{id:'P2',at:1,bt:1}], 2);
assert.strictEqual(mlfq.rows.length, 2);
assert(mlfq.segs.some(g => g.why.includes('降至下一層')));
// MLFQ：Q2 執行期間有新 Q1 工作抵達，應立即切換；原工作仍留在 Q2。
const mlfqPreempt = schedule('MLFQ', [
  {id:'P1',at:0,bt:8}, {id:'P2',at:3,bt:1}
], 2);
assert.deepStrictEqual(mlfqPreempt.segs.slice(0,3).map(g=>g.pid), ['P1','P1','P2']);
assert.deepStrictEqual(mlfqPreempt.segs.slice(0,3).map(g=>[g.s,g.e]), [[0,2],[2,3],[3,4]]);
// Task 2
let s = newState('nolock'); [1, 2, 1, 2, 1, 2].forEach(i => step(s, i)); assert(allDone(s)); assert.strictEqual(s.counter, 1);
s = newState('mutex');
for (let i = 0; i < 30; i++) { step(s, i % 2 + 1); assert(s.lock === null || [1, 2].includes(s.lock)); }
assert(allDone(s)); assert.strictEqual(s.counter, 2);
// Mutex 被占用時，另一個 Thread 不得進入 Critical Section。
s = newState('mutex'); assert.strictEqual(step(s, 1).ok, true);
assert.strictEqual(step(s, 2).ok, false); assert.strictEqual(s.th[1].state, 'Waiting');
assert.strictEqual(s.lock, 1);
// Task 3
assert.strictEqual(simulate('FIFO', [7,0,1,2,0,3,0,4,2,3,0,3,2,1,2,0,1,7,0,1], 3).faults, 15);
assert.strictEqual(simulate('LRU', [7,0,1,2,0,3,0,4,2,3,0,3,2,1,2,0,1,7,0,1], 3).faults, 12);
assert.strictEqual(simulate('FIFO', [1,1,1,1], 2).faults, 1);
assert.strictEqual(simulate('LRU', [1,1,1,1], 2).hits, 3);
const clock = simulate('CLOCK', [7,0,1,2,0,3,0,4,2,3,0,3,2,1,2,0,1,7,0,1], 3);
assert.strictEqual(clock.faults, 14);
assert(clock.steps.every(x => x.referenceBits.length === x.frames.length && x.referenceBits.every(bit => bit === 0 || bit === 1)));
assert(clock.steps.every(x => Number.isInteger(x.hand) && x.hand >= 0 && x.hand < 3));
assert.strictEqual(simulate('OPTIMAL', [7,0,1,2,0,3,0,4,2,3,0,3,2,1,2,0,1,7,0,1], 3).faults, 9);
assert.strictEqual(simulate('OPTIMAL', [1,2,3], 3).faults, 3);
const B = [1,2,3,4,1,2,5,1,2,3,4,5];
assert.strictEqual(simulate('FIFO', B, 3).faults, 9); assert.strictEqual(simulate('FIFO', B, 4).faults, 10);
const { pcNew, pcStep, dlNew, dlStep, dlDead } = require('../task2/extra.js');
const pc = pcNew(); for (let i = 0; i < 21; i++) pcStep(pc, 'P');
assert.strictEqual(pc.buf.length, 4); assert.deepStrictEqual(pc.sem.empty.q, ['P']);
for (let i = 0; i < 5; i++) pcStep(pc, 'C'); assert.strictEqual(pc.sem.empty.q.length, 0);
const pc2 = pcNew(); pcStep(pc2, 'C'); assert.deepStrictEqual(pc2.sem.full.q, ['C']);
for (const [mode, dead] of [['opposite', true], ['same', false]]) {
  const d = dlNew(mode); for (let i = 0; i < 20; i++) dlStep(d, i % 2 + 1);
  assert.strictEqual(dlDead(d), dead); if (!dead) assert(d.pc.every(x => x === 4));
}
console.log('ALL TESTS PASSED');

// Deterministic randomized invariant checks for scheduling and page replacement.
let seed = 20261209;
const rnd = max => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed % max; };
for (let trial = 0; trial < 250; trial++) {
  const count = 1 + rnd(6);
  const ps = Array.from({ length: count }, (_, i) => ({
    id: 'P' + (i + 1), at: rnd(9), bt: 1 + rnd(8), priority: 1 + rnd(5)
  }));
  for (const algo of ['FCFS', 'SJF', 'RR', 'PRIORITY', 'MLQ', 'MLFQ']) {
    const out = schedule(algo, ps, 1 + rnd(4));
    assert.strictEqual(out.rows.length, count);
    assert(out.rows.every(r => r.ct >= r.at + r.bt && r.wt >= 0));
    const cpuTime = out.segs.reduce((sum, g) => sum + (g.pid ? g.e - g.s : 0), 0);
    assert.strictEqual(cpuTime, ps.reduce((sum, p) => sum + p.bt, 0));
    for (let i = 1; i < out.segs.length; i++) assert.strictEqual(out.segs[i - 1].e, out.segs[i].s);
  }
  const refs = Array.from({ length: 1 + rnd(25) }, () => rnd(8));
  const frames = 1 + rnd(5);
  const outcomes = ['FIFO', 'LRU', 'CLOCK', 'OPTIMAL'].map(a => simulate(a, refs, frames));
  outcomes.forEach(o => {
    assert.strictEqual(o.faults + o.hits, refs.length);
    assert(o.steps.every(st => st.frames.length <= frames));
  });
  assert(outcomes[3].faults <= Math.min(outcomes[0].faults, outcomes[1].faults, outcomes[2].faults));
}
console.log('RANDOMIZED INVARIANT TESTS PASSED (250 cases × 6 schedulers + 4 page algorithms)');

// Task 4: Banker's Algorithm
const { safety } = require('../task4/script.js');
const banker = safety([3,3,2], [[0,1,0],[2,0,0],[3,0,2],[2,1,1],[0,0,2]], [[7,5,3],[3,2,2],[9,0,2],[2,2,2],[4,3,3]]);
assert.strictEqual(banker.safe, true);
assert.deepStrictEqual(banker.sequence, ['P1','P3','P4','P0','P2']);
const unsafe = safety([0,0,0], [[1,0,1],[0,1,0]], [[2,1,1],[1,2,1]]);
assert.strictEqual(unsafe.safe, false);
assert.strictEqual(unsafe.unfinished.length, 2);
assert.throws(() => safety([1,2], [[0,0]], [[0,0,0]]));

// Task 5: Dynamic partition allocation strategies
const { allocate, rankStrategies } = require('../task5/script.js');
const sizes = [100,500,200,300,600], jobs = [212,417,112,426];
for (const strategy of ['FIRST','BEST','WORST']) {
  const result = allocate(strategy, sizes, jobs);
  assert.strictEqual(result.results.length, jobs.length);
  assert(result.results.every(x => x.block === null || x.remaining >= 0));
  assert.strictEqual(result.free + result.results.filter(x => x.block !== null).reduce((sum,x) => sum + x.size,0), sizes.reduce((a,b)=>a+b,0));
}
// 外部碎裂：總空閒 300 KB，但最大 Hole 200 KB，無法配置 250 KB。
const fragmented = allocate('FIRST', [100,200], [250]);
assert.strictEqual(fragmented.results[0].block, null);
assert(fragmented.results[0].failureReason.includes('外部碎裂'));
// 總空間不足應顯示不同原因。
const insufficient = allocate('FIRST', [100,100], [250]);
assert(insufficient.results[0].failureReason.includes('總空間不足'));
// 三種策略成績完全相同時，必須全部列為並列最佳。
const tied = rankStrategies({FIRST:{allocated:2,largest:50},BEST:{allocated:2,largest:50},WORST:{allocated:1,largest:100}});
assert.deepStrictEqual(tied.winners, ['FIRST','BEST']);
assert.strictEqual(tied.bestAllocated, 2); assert.strictEqual(tied.bestLargest, 50);

console.log('TASK 4 & TASK 5 TESTS PASSED');
