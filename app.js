{
  const $ = id => document.getElementById(id);
  const f2 = (x, d = 2) => Number.isFinite(x) ? x.toFixed(d) : '–';
  const sg = (x, d = 3) => Number.isFinite(x) ? (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(d) : '–';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const MAX = 10, SEMS = 8;
  const GR = [['O',10],['A+',9],['A',8],['B+',7],['B',6],['C',5],['P',4],['F',0]];
  const LADDER = [0,4,5,6,7,8,9,10];
  const gname = p => (GR.find(x => x[1] === p) || [String(p)])[0];
  const opts = sel => GR.map(([n, p]) => `<option value="${p}"${p === sel ? ' selected' : ''}>${n} (${p})</option>`).join('');

  /* SJEC 2025 scheme, Mechanical Engineering stream */
  const PRESET = {
    I: [['1BMATM101','Applied Mathematics-I',4,8],['1BCHEM102','Applied Chemistry',4,7],['1BCED103','Computer Aided Engineering Drawing',3,8],['1BESC104x','Engineering Science Course-I',3,7],['1BPLC105A','Introduction to C Programming',4,8],['1BENG106','English Communication Skills',1,9],['1BETP108L','Emerging Technologies: A Primer',1,9]],
    II: [['1BMATM201','Applied Mathematics-II',4,7],['1BPHYM202','Applied Physics',4,7],['1BEME203','Elements of Mechanical Engineering',3,8],['1BESC204x','Engineering Science Course-II',3,7],['1BETC205','Introduction to AI and Applications',3,8],['1BEME206L','Elements of Mechanical Engg Lab',1,9],['1BKSK207','Samskrutika / Balake Kannada',1,9],['1BPFT208L','Prototype Fabrication and Testing',1,9]]
  };
  const load = k => PRESET[k].map(([code, name, c, g]) => ({code, name, c, g}));
  const SAMPLE = () => ({
    hist: [{c:20, s:7.2}], subs: load('II'), preset: 'II', tgt: '8.00', planSems: '7', perSem: '20', failCounted: true,
    bls: [{name:'1BMATM101 Applied Mathematics-I', c:4, o:0, n:6}, {name:'1BCED103 Computer Aided Engg Drawing', c:3, o:5, n:8}]
  });

  let hist, subs, bls;

  /* ---------- pure maths engine (Chapter 4) ---------- */
  const Engine = {
    cgpa(h){ let C = 0, P = 0; h.forEach(x => { if (x.c > 0) { C += x.c; P += x.c * x.s; } }); return {C, P, G: C > 0 ? P / C : NaN}; },
    sreq(T, C, G, M){ return M > 0 ? (T * (C + M) - (C > 0 ? G : 0) * C) / M : NaN; },
    leverage(c, Ctot){ return Ctot > 0 ? c / Ctot : NaN; },
    retake(c, gNew, gOld, Ctot){ return Ctot > 0 ? c * (gNew - gOld) / Ctot : NaN; },
    verdict(S){
      if (!Number.isFinite(S)) return null;
      if (S <= 0) return {cls:'ok', tag:'Already achieved'};
      if (S <= 9) return {cls:'ok', tag:'Achievable'};
      if (S <= MAX) return {cls:'warn', tag:'Stretch'};
      return {cls:'bad', tag:'Mathematically out of reach'};
    }
  };

  const num = id => { const v = parseFloat($(id).value); return Number.isFinite(v) ? v : NaN; };
  const semSum = () => { let U = 0, P = 0; subs.forEach(s => { if (s.c > 0) { U += s.c; P += s.c * s.g; } }); return {U, P}; };
  function applyBl(G, C, list){
    const counted = $('failCounted').checked;
    let n = C > 0 ? G * C : 0, d = C;
    list.forEach(b => {
      if (!(b.c > 0)) return;
      if (b.o === 0 && !counted) { n += b.c * b.n; d += b.c; } else n += b.c * (b.n - b.o);
    });
    return {num: n, den: d, g: d > 0 ? n / d : NaN};
  }

  /* ---------- editable tables ---------- */
  function renderHist(){
    $('histT').tBodies[0].innerHTML = hist.map((h, i) => `<tr data-i="${i}">
      <td><b>Sem ${i + 1}</b></td>
      <td><input class="w-cr" data-k="c" type="number" min="0" step="1" value="${h.c}" aria-label="Credits semester ${i + 1}"></td>
      <td><input class="w-cr" data-k="s" type="number" min="0" max="10" step="0.01" value="${h.s}" aria-label="SGPA semester ${i + 1}"></td>
      <td class="n" data-o="cum">–</td>
      <td><button class="x" data-del="${i}" aria-label="Remove semester">×</button></td></tr>`).join('');
    $('addHist').disabled = hist.length >= SEMS - 1;
  }
  function renderSubs(){
    $('subT').tBodies[0].innerHTML = subs.map((s, i) => `<tr data-i="${i}">
      <td><input data-k="name" value="${esc(s.name)}" aria-label="Course name">${s.code ? `<span class="code">${esc(s.code)}</span>` : ''}</td>
      <td><input class="w-cr" data-k="c" type="number" min="0" step="1" value="${s.c}" aria-label="Credits"></td>
      <td><select class="w-g" data-k="g" aria-label="Expected grade">${opts(s.g)}</select></td>
      <td class="n" data-o="lev">–</td><td class="n" data-o="gain">–</td>
      <td><button class="x" data-del="${i}" aria-label="Remove course">×</button></td></tr>`).join('');
  }
  function renderBl(){
    $('blT').tBodies[0].innerHTML = bls.map((b, i) => `<tr data-i="${i}">
      <td><input data-k="name" value="${esc(b.name)}" aria-label="Course name"></td>
      <td><input class="w-cr" data-k="c" type="number" min="0" step="1" value="${b.c}" aria-label="Credits"></td>
      <td><select class="w-g" data-k="o" aria-label="Old grade">${opts(b.o)}</select></td>
      <td><select class="w-g" data-k="n" aria-label="New grade">${opts(b.n)}</select></td>
      <td class="n" data-o="d">–</td>
      <td><button class="x" data-del="${i}" aria-label="Remove course">×</button></td></tr>`).join('');
  }

  /* ---------- main update ---------- */
  function update(){
    const {C, G} = Engine.cgpa(hist);
    const n = hist.length, R = Math.max(0, SEMS - n);
    const Gc = C > 0 ? G : 0;
    const T = num('tgt'), per = num('perSem');
    let k = Math.round(num('planSems'));
    if (!(k >= 1)) k = 1;
    const M = (per > 0 ? per : 0) * k;

    let cc = 0, cp = 0;
    $('histT').querySelectorAll('tbody tr').forEach(tr => {
      const h = hist[+tr.dataset.i];
      if (h.c > 0) { cc += h.c; cp += h.c * h.s; }
      tr.querySelector('[data-o="cum"]').textContent = cc > 0 ? f2(cp / cc) : '–';
    });
    $('kG').textContent = f2(G); $('kC').textContent = C; $('kR').textContent = R;
    $('mOut').value = M;

    // inverse target solver
    const S = Engine.sreq(T, C, G, M);
    const maxReach = C + M > 0 ? (Gc * C + MAX * M) / (C + M) : NaN;
    $('kMax').textContent = f2(maxReach); $('kTot').textContent = C + M;
    const v = Engine.verdict(S), box = $('reqBox');
    box.className = 'big' + (v ? ' ' + v.cls : '');
    $('reqV').textContent = Number.isFinite(S) ? f2(S) : '–';
    $('reqTag').textContent = v ? v.tag : ''; $('reqTag').style.display = v ? '' : 'none';
    let msg = 'Enter a target CGPA and credits per semester.';
    if (v) msg = S <= 0 ? `Your target of ${f2(T)} is already secured.`
      : S <= 9 ? `Score an SGPA of ${f2(S)} in each of the next ${k} semester${k > 1 ? 's' : ''} (${M} credits) to reach ${f2(T)}.`
      : S <= MAX ? `It's possible, but you'd need an SGPA of ${f2(S)} in each of the next ${k} semester${k > 1 ? 's' : ''}. Focus on the high-credit courses.`
      : `You'd need an SGPA of ${f2(S)}, which is above 10. Even straight O grades only reach ${f2(maxReach)}. Plan over more semesters or lower the target.`;
    $('reqMsg').textContent = msg;

    // leverage module
    const {U, P} = semSum();
    const CT = C + U;
    const Sp = U > 0 ? P / U : NaN;
    const PC = CT > 0 ? (Gc * C + P) / CT : NaN;
    $('subT').querySelectorAll('tbody tr').forEach(tr => {
      const s = subs[+tr.dataset.i];
      tr.querySelector('[data-o="lev"]').textContent = s.c > 0 ? sg(Engine.leverage(s.c, CT), 4) : '–';
      tr.querySelector('[data-o="gain"]').textContent = s.c > 0 ? sg(Engine.retake(s.c, MAX, s.g, CT)) : '–';
    });
    $('kS').textContent = f2(Sp); $('kPC').textContent = f2(PC);
    const on = $('kOn');
    if (Number.isFinite(Sp) && Number.isFinite(S)) {
      const d = Sp - Math.max(S, 0);
      on.textContent = d >= 0 ? 'On track ✓' : sg(d, 2); on.className = d >= 0 ? 'up' : 'down';
    } else { on.textContent = '–'; on.className = ''; }

    const pathEl = $('path');
    if (!Number.isFinite(S) || U <= 0) pathEl.innerHTML = 'Add courses and a target to see the optimal study allocation.';
    else if (Sp >= S) pathEl.innerHTML = `<b>On track.</b> Your projected SGPA of ${f2(Sp)} meets the required ${f2(Math.max(S, 0))}.`;
    else {
      let need = S * U - P;
      const steps = [];
      subs.map(s => ({...s})).filter(s => s.c > 0).sort((a, b) => b.c - a.c || a.g - b.g).forEach(s => {
        if (need <= 1e-9) return;
        let g = s.g;
        while (need > 1e-9 && g < MAX) { const nx = LADDER.find(p => p > g); need -= s.c * (nx - g); g = nx; }
        if (g !== s.g) steps.push(`Raise <b>${esc(s.name)}</b> (${s.c} credits) from ${gname(s.g)} to <b>${gname(g)}</b>`);
      });
      pathEl.innerHTML = need > 1e-9
        ? `<b>Even O grades in every course this semester can't reach the required SGPA of ${f2(S)}.</b> You'll need to make it up later or revise the target.`
        : `<b>Optimal study allocation</b> to reach an SGPA of ${f2(S)} this semester. High-credit courses give the most gain per grade:<ol>${steps.map(x => `<li>${x}</li>`).join('')}</ol>`;
    }

    // retake module
    $('blT').querySelectorAll('tbody tr').forEach(tr => {
      const b = bls[+tr.dataset.i];
      const d = applyBl(Gc, C, [b]).g - Gc;
      const td = tr.querySelector('[data-o="d"]');
      td.textContent = C > 0 ? sg(d) : '–';
      td.className = 'n ' + (d > 1e-9 ? 'up' : d < -1e-9 ? 'down' : '');
    });
    const bl = applyBl(Gc, C, bls), bd = bl.g - Gc;
    $('bA').textContent = f2(G); $('bB').textContent = C > 0 ? f2(bl.g) : '–';
    $('bD').textContent = C > 0 ? sg(bd) : '–'; $('bD').className = bd > 1e-9 ? 'up' : bd < -1e-9 ? 'down' : '';

    // leverage ranking chart
    const ranked = subs.filter(s => s.c > 0).map(s => ({...s, gain: CT > 0 ? s.c * (MAX - s.g) / CT : 0}))
      .sort((a, b) => b.gain - a.gain || b.c - a.c);
    const top = Math.max(1e-9, ...ranked.map(r => r.gain));
    $('lev').innerHTML = ranked.length ? ranked.map(r => `<div class="lb">
      <div class="nm" title="${esc(r.name)}">${esc(r.name)}<small>${r.c} credit${r.c > 1 ? 's' : ''}</small></div>
      <div class="tr"><div class="fl" style="width:${r.gain / top * 100}%;background:${r.c >= 3 ? 'var(--red)' : 'var(--teal)'}"></div></div>
      <div class="v">${sg(r.gain)}</div></div>`).join('') : '<p class="hint">Add courses to see their leverage.</p>';

    // summary
    const all = bl.den + U > 0 ? (bl.num + P) / (bl.den + U) : NaN;
    $('sNow').textContent = f2(G); $('sBl').textContent = C > 0 ? f2(bl.g) : '–';
    $('sAll').textContent = f2(all); $('sT').textContent = f2(T);
    $('sMsg').textContent = !Number.isFinite(all) || !Number.isFinite(T) ? '' :
      all >= T ? `You reach the target CGPA of ${f2(T)} after this semester.` :
      `You'd be ${f2(T - all)} below the target of ${f2(T)} after this semester, with ${Math.max(0, R - 1)} semester(s) left to close the gap.`;

    drawTraj({C, Gc, n, T, per, k, S, Sp});
    Store.persist();
  }

  /* ---------- trajectory chart ---------- */
  let lastArgs = null;
  function drawTraj(a){
    lastArgs = a;
    const svg = $('traj'), W = svg.clientWidth || 500, H = 300, L = 38, Rp = 14, Tp = 14, B = 34;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const {C, Gc, n, T, per, k, S, Sp} = a;
    const last = Math.max(2, Math.min(SEMS + 4, n + k));
    const done = []; let cc = 0, cp = 0;
    hist.forEach((h, i) => { if (h.c > 0) { cc += h.c; cp += h.c * h.s; } if (cc > 0) done.push([i + 1, cp / cc]); });
    const future = s => {
      if (!Number.isFinite(s) || !(per > 0)) return [];
      s = Math.min(MAX, Math.max(0, s));
      const pts = n > 0 && C > 0 ? [[n, Gc]] : [];
      let c2 = C, p2 = Gc * C;
      for (let j = n + 1; j <= last; j++) { c2 += per; p2 += per * s; pts.push([j, p2 / c2]); }
      return pts;
    };
    const series = [
      {pts: future(MAX), col: 'var(--steel)'},
      {pts: future(Number.isFinite(Sp) ? Sp : Gc), col: 'var(--red)'},
      {pts: future(S), col: 'var(--teal)'},
      {pts: done, col: 'var(--ink)'}
    ];
    const ys = series.flatMap(s => s.pts.map(p => p[1])).concat(Number.isFinite(T) ? [T] : []);
    let lo = Math.floor(Math.min(...ys, 9) - 0.5); lo = Math.max(0, Math.min(lo, 9));
    const hi = MAX;
    const X = j => L + (j - 1) / (last - 1) * (W - L - Rp);
    const Y = v => Tp + (hi - v) / (hi - lo) * (H - Tp - B);
    let g = '';
    for (let v = lo; v <= hi; v++) g += `<line x1="${L}" x2="${W - Rp}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e4e1d8"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
    for (let j = 1; j <= last; j++) g += `<text x="${X(j)}" y="${H - B + 18}" text-anchor="middle">${j}</text>`;
    g += `<text x="${(L + W - Rp) / 2}" y="${H - 3}" text-anchor="middle" style="font-weight:600">Semester</text>`;
    if (Number.isFinite(T) && T >= lo && T <= hi) g += `<line x1="${L}" x2="${W - Rp}" y1="${Y(T)}" y2="${Y(T)}" stroke="#8a8a8a" stroke-dasharray="4 4"/><text x="${W - Rp}" y="${Y(T) - 6}" text-anchor="end">Target CGPA ${f2(T)}</text>`;
    series.forEach(s => {
      if (!s.pts.length) return;
      g += `<polyline fill="none" stroke="${s.col}" stroke-width="2.5" stroke-linejoin="round" points="${s.pts.map(p => `${X(p[0])},${Y(p[1])}`).join(' ')}"/>`;
      g += s.pts.map(p => `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="3.6" fill="${s.col}"><title>Sem ${p[0]}: ${f2(p[1])}</title></circle>`).join('');
    });
    svg.innerHTML = g;
  }
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => lastArgs && drawTraj(lastArgs)); ro.observe($('traj')); }

  /* ---------- state ---------- */
  function getState(){
    return {hist, subs, bls, preset: $('preset').value, tgt: $('tgt').value, planSems: $('planSems').value,
      perSem: $('perSem').value, failCounted: $('failCounted').checked};
  }
  function applyState(s){
    const d = SAMPLE();
    hist = Array.isArray(s.hist) ? s.hist : d.hist;
    subs = Array.isArray(s.subs) ? s.subs : d.subs;
    bls = Array.isArray(s.bls) ? s.bls : d.bls;
    $('preset').value = s.preset || d.preset;
    $('tgt').value = s.tgt ?? d.tgt;
    $('planSems').value = s.planSems ?? d.planSems;
    $('perSem').value = s.perSem ?? d.perSem;
    $('failCounted').checked = s.failCounted ?? d.failCounted;
    renderHist(); renderSubs(); renderBl(); update();
  }

  /* ---------- storage: Supabase when logged in, this device otherwise ---------- */
  const LOCAL = 'sjec-cgpa-guest-v1';
  const Store = {
    user: null, profile: {}, ready: false, timer: null,
    persist(){
      if (!this.ready) return;
      if (this.user) {
        this.status('Saving…', true);
        clearTimeout(this.timer);
        this.timer = setTimeout(() => this.saveRemote(), 700);
      } else {
        try { localStorage.setItem(LOCAL, JSON.stringify(getState())); } catch (e) {}
      }
    },
    async saveRemote(){
      const {error} = await DB.client.from('student_records').upsert({
        user_id: this.user.id, full_name: this.profile.full_name || null, usn: this.profile.usn || null,
        data: getState(), updated_at: new Date().toISOString()
      });
      const t = new Date().toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'});
      this.status(error ? `Couldn't save: ${error.message}` : `Saved to your account ✓ ${t}`, !error);
    },
    status(text, on){
      const el = $('saveState');
      el.textContent = text; el.className = 'savestate' + (on ? ' on' : '');
    },
    guestStatus(){
      $('saveState').innerHTML = DB.configured
        ? 'Guest mode: saved on this device only. <a href="login.html">Log in</a> to save to your account.'
        : 'Guest mode: saved on this device only.';
      $('saveState').className = 'savestate';
    },
    renderAcct(){
      const a = $('acct');
      if (this.user) {
        const nm = this.profile.full_name || this.user.email;
        a.innerHTML = `<span class="who">${esc(nm)}${this.profile.usn ? ' · ' + esc(this.profile.usn) : ''}</span><button class="btn small ghost" id="logout">Log out</button>`;
        $('ctaLogin').style.display = 'none';
        $('logout').addEventListener('click', async () => { await DB.client.auth.signOut(); location.reload(); });
      } else {
        a.innerHTML = '<a class="btn small" href="login.html">Student login</a>';
        $('ctaLogin').style.display = '';
      }
    },
    async init(){
      let state = null;
      if (DB.configured) {
        try {
          const {data: {session}} = await DB.client.auth.getSession();
          this.user = session ? session.user : null;
        } catch (e) { this.user = null; }
      }
      if (this.user) {
        const meta = this.user.user_metadata || {};
        const {data: row, error} = await DB.client.from('student_records').select('*').eq('user_id', this.user.id).maybeSingle();
        this.profile = {full_name: (row && row.full_name) || meta.full_name || '', usn: (row && row.usn) || meta.usn || ''};
        if (row && row.data && Array.isArray(row.data.hist)) state = row.data;
        this.status(error ? `Couldn't load your data: ${error.message}` : 'Logged in: changes save to your account automatically', !error);
      } else {
        try { const s = localStorage.getItem(LOCAL); if (s) state = JSON.parse(s); } catch (e) {}
        this.guestStatus();
      }
      this.renderAcct();
      applyState(state || SAMPLE());
      this.ready = true;
      if (this.user && !state) this.saveRemote();
    }
  };

  /* ---------- Chapter 8.3 test cases ---------- */
  const TESTS = [
    {t:'Test case 1 · Target recovery', d:'40 completed credits at 7.20 CGPA, target 7.80 over the next 20 credits.',
     f:'[7.80 × 60 − 7.20 × 40] / 20', exp: 9.00,
     got: () => Engine.sreq(7.8, 40, 7.2, 20), show: v => `SGPA_req = ${f2(v)} → ${Engine.verdict(v).tag}`,
     state: {tgt:'7.80'}},
    {t:'Test case 2 · Unreachable target', d:'Same student, target raised to 8.50 CGPA.',
     f:'[8.50 × 60 − 7.20 × 40] / 20', exp: 11.10,
     got: () => Engine.sreq(8.5, 40, 7.2, 20), show: v => `SGPA_req = ${f2(v)} → ${Engine.verdict(v).tag}`,
     state: {tgt:'8.50'}},
    {t:'Test case 3 · Credit leverage', d:'4-credit theory course vs 1-credit lab, out of 60 total credits.',
     f:'4/60 vs 1/60 per +1 grade point', exp: 4,
     got: () => Engine.leverage(4, 60) / Engine.leverage(1, 60),
     show: v => `+${Engine.leverage(4, 60).toFixed(3)} vs +${Engine.leverage(1, 60).toFixed(3)} → ratio ${f2(v, 0)}:1`,
     state: {tgt:'7.80'}}
  ];
  $('tests').innerHTML = TESTS.map((x, i) => {
    const v = x.got(), pass = Math.abs(v - x.exp) < 0.005;
    return `<div class="tc"><h4>${x.t}</h4><p>${x.d}</p><code>${x.f}</code>
      <p class="res">${x.show(v)} <span class="${pass ? 'pass' : 'fail'}">${pass ? '✓ Matches hand calculation' : '✗ Mismatch'}</span></p>
      <button class="btn ghost" data-test="${i}">Load into simulator</button></div>`;
  }).join('');
  $('tests').addEventListener('click', e => {
    const b = e.target.closest('[data-test]'); if (!b) return;
    const x = TESTS[+b.dataset.test];
    applyState(Object.assign(getState(), {hist: [{c:20, s:7.2}, {c:20, s:7.2}], planSems: '1', perSem: '20', preset: 'II', subs: load('II')}, x.state));
    $('sim').scrollIntoView({behavior: 'smooth'});
  });

  /* ---------- events ---------- */
  function wire(tid, getArr, render){
    const tb = $(tid).tBodies[0];
    const onEdit = e => {
      const key = e.target.dataset.k; if (!key) return;
      const it = getArr()[+e.target.closest('tr').dataset.i];
      it[key] = key === 'name' ? e.target.value : (parseFloat(e.target.value) || 0);
      update();
    };
    tb.addEventListener('input', onEdit);
    tb.addEventListener('change', onEdit);
    tb.addEventListener('click', e => {
      const d = e.target.closest('[data-del]'); if (!d) return;
      getArr().splice(+d.dataset.del, 1); render(); update();
    });
  }
  wire('histT', () => hist, renderHist);
  wire('subT', () => subs, renderSubs);
  wire('blT', () => bls, renderBl);
  ['tgt', 'perSem', 'planSems'].forEach(id => $(id).addEventListener('input', update));
  $('failCounted').addEventListener('change', update);
  $('preset').addEventListener('change', e => { subs = load(e.target.value); renderSubs(); update(); });
  $('addHist').addEventListener('click', () => {
    if (hist.length >= SEMS - 1) return;
    hist.push({c:20, s:7.5}); renderHist();
    const R = SEMS - hist.length; if (num('planSems') > R) $('planSems').value = R;
    update();
  });
  $('addSub').addEventListener('click', () => { subs.push({code:'', name:'New course', c:3, g:8}); renderSubs(); update(); });
  $('addBl').addEventListener('click', () => { bls.push({name:'Course', c:3, o:0, n:6}); renderBl(); update(); });
  $('resetBtn').addEventListener('click', () => applyState(SAMPLE()));

  window.CGPA = {Engine};
  Store.init();
}
