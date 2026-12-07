// Jogo das Buscas — HTML + CSS + JS puro (sem bibliotecas)
// Fases: sequencial, binária, interpolação, hash fechado, encadeamento, hash extensível, quiz e corrida.
{
/* ---------- utilitários ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const uniq = (n, a, b) => { const s = new Set(); while (s.size < n) s.add(rnd(a, b)); return [...s]; };
const fmt = x => x.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

/* ---------- estado global (XP, sequência, rodadas) ---------- */
const S = { xp: 0, streak: 0, stars: {}, level: 'seq', sent: false, hm: 'linear', lang: 'c', lab: { n: 1000, dist: 'uni' } };
const RANKS = [[0, 'Estagiário'], [60, 'Bibliotecário'], [160, 'Arquivista'], [320, 'Mestre do Hash'], [550, 'Lenda da Busca']];
const save = () => { try { localStorage.setItem('jogo-buscas', JSON.stringify(S)); } catch (e) {} };
const load = () => { try { const t = JSON.parse(localStorage.getItem('jogo-buscas') || 'null'); if (t) Object.assign(S, t); } catch (e) {} };

function hud() {
  $('xp').textContent = S.xp; $('streak').textContent = S.streak;
  let r = RANKS[0][1]; for (const [m, n] of RANKS) if (S.xp >= m) r = n;
  $('rank').textContent = r;
}
function fb(cls, html) { const f = $('feedback'); f.className = 'feedback ' + cls; f.innerHTML = html; }
function clearFb() { const f = $('feedback'); f.className = 'feedback'; f.innerHTML = ''; }
function good(pts, msg) {
  S.streak++; const got = pts + Math.min(S.streak - 1, 5); S.xp += got; hud(); save();
  fb('ok', msg + ` <b>+${got} XP</b>`);
}
function bad(msg) { S.streak = 0; hud(); save(); fb('no', msg); }
function star(id) { S.stars[id] = (S.stars[id] || 0) + 1; save(); renderLevels(); }

/* ---------- peças da interface ---------- */
function setPrompt(title, html, formula) {
  $('ptitle').textContent = title; $('ptext').innerHTML = html;
  const f = $('formula'); if (formula) { f.hidden = false; f.textContent = formula; } else f.hidden = true;
}
// código em C e em Python, linha a linha alinhados (mesmo índice = mesmo passo)
let CODE = { c: [], py: [] }, HL = [];
function drawCode() {
  const lines = CODE[S.lang] || CODE.c;
  $('code').innerHTML = lines.map((l, i) => `<span data-l="${i}" class="${HL.includes(i) ? 'on' : ''}">${esc(l) || ' '}</span>`).join('');
  $('langs').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === S.lang));
}
function setCode(c, py) { CODE = { c, py: py || c }; HL = []; drawCode(); }
function hl(...idx) { HL = idx; $('code').querySelectorAll('span').forEach(s => s.classList.toggle('on', idx.includes(+s.dataset.l))); }
$('langs').onclick = e => { const b = e.target.closest('button'); if (b) { S.lang = b.dataset.lang; save(); drawCode(); } };
const setTip = h => { $('tip').innerHTML = h; };
const setLog = (h, title) => { $('log').innerHTML = h; $('logtitle').textContent = title || 'Registro dos passos'; };
function controls(items) {
  const c = $('controls'); c.innerHTML = '';
  for (const it of items) {
    if (it.html != null) { const d = document.createElement('div'); d.className = 'ctl'; d.innerHTML = it.html; c.appendChild(d); if (it.bind) it.bind(d); continue; }
    const b = document.createElement('button'); b.className = 'btn' + (it.alt ? ' alt' : ''); b.textContent = it.label; b.onclick = it.on; c.appendChild(b);
  }
}
function answer(opts, onPick) {
  const a = $('answer'); a.innerHTML = '';
  opts.forEach(o => {
    const b = document.createElement('button'); b.className = 'opt'; b.textContent = o.t;
    b.onclick = () => {
      [...a.children].forEach(x => x.disabled = true);
      b.classList.add(o.ok ? 'right' : 'wrong');
      if (!o.ok) { const r = [...a.children][opts.findIndex(z => z.ok)]; if (r) r.classList.add('right'); }
      onPick(o);
    };
    a.appendChild(b);
  });
}
const clearAnswer = () => { $('answer').innerHTML = ''; };
function cells(items, onClick, wide) {
  const b = $('board'); b.className = 'board' + (wide ? ' wide' : '');
  b.innerHTML = items.map((c, k) => `<button class="cell ${c.cls || ''}" data-k="${k}" ${c.dis ? 'disabled' : ''} aria-label="${esc(c.aria || ('posição ' + c.i + ', valor ' + c.v))}">` +
    (c.range ? `<span class="range">${esc(c.range)}</span>` : '') +
    `<span class="i">${esc(c.i)}</span><span class="v">${esc(c.v)}</span>` +
    (c.tag ? `<span class="tag">${esc(c.tag)}</span>` : '') + `</button>`).join('');
  b.onclick = e => { const t = e.target.closest('.cell'); if (t && !t.disabled && onClick) onClick(+t.dataset.k); };
}
const T = x => `<span class="target">${esc(x)}</span>`;
let Q = {};   // estado da fase atual

/* =========================================================
   1. BUSCA SEQUENCIAL
   ========================================================= */
const SEQ_CODE = ['int busca_seq(int A[], int n, int x) {', '  for (int i = 0; i < n; i++)  // teste de fim', '    if (A[i] == x)             // comparação de chave', '      return i;                // achou', '  return -1;                   // não achou', '}'];
const SEQ_PY = ['def busca_seq(A, x):', '    for i in range(len(A)):    # teste de fim', '        if A[i] == x:          # comparação de chave', '            return i           # achou', '    return -1                  # não achou', ''];
const SENT_PY = ['def busca_sent(A, x):', '    n = len(A); A.append(x)    # sentinela', '    i = 0', '    while A[i] != x: i += 1    # só comparação de chave', '    A.pop(); return i if i < n else -1  # i == n: sentinela', ''];
const SENT_CODE = ['int busca_sent(int A[], int n, int x) {', '  A[n] = x;                    // sentinela', '  int i = 0;', '  while (A[i] != x) i++;       // só comparação de chave', '  return (i < n) ? i : -1;     // i == n: só achou a sentinela', '}'];

function seqStart() {
  const n = 8, arr = uniq(n, 1, 99); let x;
  if (Math.random() < .75) x = arr[rnd(0, n - 1)]; else do x = rnd(1, 99); while (arr.includes(x));
  Q = { arr, x, n, i: 0, keyC: 0, endC: 0, done: false, open: new Set(), steps: [], strat: Math.random() < .5 ? 'mtf' : 'trans' };
  setCode(S.sent ? SENT_CODE : SEQ_CODE, S.sent ? SENT_PY : SEQ_PY); hl(S.sent ? 1 : 1);
  setTip(`<p><b>Custo:</b> melhor caso 1, pior caso n, média (n+1)/2 com sucesso → <b>O(n)</b>.</p><p>Sem sentinela cada passo faz <b>2 testes</b> (i &lt; n e A[i] == x). Com sentinela, só 1: mesma ordem O(n), constante menor.</p><p><b>Mover-para-frente:</b> o achado vai para o início. <b>Transposição:</b> troca com o anterior.</p>`);
  seqRender();
  setPrompt('Busca sequencial', `As gavetas estão fechadas e <b>fora de ordem</b>. Procure ${T(Q.x)} abrindo uma por vez, na ordem certa.`);
}
function seqRender() {
  const it = Q.arr.map((v, j) => {
    const o = Q.open.has(j);
    return { i: j, v: o ? v : '?', cls: o ? (v === Q.x ? 'hit pop' : 'bad') : 'closed', dis: Q.done || o, aria: `gaveta ${j}` + (o ? ', valor ' + v : ', fechada') };
  });
  if (S.sent) it.push({ i: Q.n, v: Q.x, cls: 'sent' + (Q.done && Q.i === Q.n ? ' hit' : ''), tag: 'sentinela', dis: true });
  cells(it, seqClick);
  const stat = `<span class="stat">Comparações de chave: ${Q.keyC}${S.sent ? '' : ` · testes de fim: ${Q.endC}`}</span>`;
  const items = [{ html: stat }, { label: 'Sentinela: ' + (S.sent ? 'ligada' : 'desligada'), alt: true, on: () => { S.sent = !S.sent; save(); go('seq'); } }];
  if (Q.done) items.push({ label: 'Nova rodada', on: () => go('seq') });
  controls(items);
  setLog(Q.steps.length ? '<table><tr><th>i</th><th>A[i]</th><th>Resultado</th></tr>' + Q.steps.map(s => `<tr><td>${s[0]}</td><td>${s[1]}</td><td>${s[2]}</td></tr>`).join('') + '</table>' : '<p>Abra a gaveta 0 para começar.</p>');
}
function seqClick(j) {
  if (Q.done) return;
  if (j !== Q.i) { bad(`A busca sequencial compara <b>na ordem</b>, uma posição por vez. A próxima é A[${Q.i}].`); hl(S.sent ? 3 : 1); return; }
  const v = Q.arr[j]; Q.open.add(j); Q.keyC++; if (!S.sent) Q.endC++;
  if (v === Q.x) {
    Q.done = true; Q.steps.push([j, v, 'igual: achou']); hl(S.sent ? 3 : 2, S.sent ? 4 : 3);
    good(5, `Achou ${Q.x} na posição ${j} com ${Q.keyC} comparação(ões) de chave${S.sent ? ' (o teste i &lt; n só acontece 1 vez, no final)' : ` e ${Q.endC} testes de fim`}.`);
    seqRender();
    if (j > 0) seqReorg(j); else { star('seq'); }
    return;
  }
  Q.steps.push([j, v, '≠ x, continua']); Q.i++;
  if (Q.i === Q.n) {
    Q.done = true;
    if (S.sent) { Q.keyC++; Q.steps.push([Q.n, Q.x, 'sentinela: para']); hl(3, 4); good(5, `Chegou na sentinela (posição ${Q.n}): como i == n, ${Q.x} <b>não está</b> no vetor. Total: ${Q.keyC} comparações, sem nenhum teste de fim no laço.`); }
    else { Q.endC++; hl(1, 4); good(5, `i chegou a n = ${Q.n}: ${Q.x} <b>não está</b> no vetor. Busca mal sucedida custa n comparações (${Q.keyC}) + ${Q.endC} testes de fim.`); }
    star('seq');
  } else { hl(S.sent ? 3 : 1, S.sent ? 3 : 2); fb('info', `A[${j}] = ${v} ≠ ${Q.x}. Próxima gaveta: ${Q.i}.`); }
  seqRender();
}
function seqReorg(j) {
  const a = Q.arr, v = a[j];
  const mtf = [v, ...a.filter((_, k) => k !== j)];
  const tr = a.slice(); [tr[j - 1], tr[j]] = [tr[j], tr[j - 1]];
  const sw = a.slice(); [sw[0], sw[j]] = [sw[j], sw[0]];
  const name = Q.strat === 'mtf' ? 'mover-para-frente' : 'transposição';
  const right = (Q.strat === 'mtf' ? mtf : tr).join(' ');
  const pool = [right, (Q.strat === 'mtf' ? tr : mtf).join(' '), sw.join(' '), a.join(' ')];
  const opts = shuffle([...new Set(pool)].map(t => ({ t, ok: t === right })));
  setPrompt('Bônus: reorganização', `O vetor original era <b>${a.join(' ')}</b>. Usando <b>${name}</b> depois de achar ${T(v)}, como ele fica?`);
  answer(opts, o => {
    if (o.ok) good(4, Q.strat === 'mtf' ? 'Isso: o registro recuperado vai para o início e os anteriores andam uma casa.' : 'Isso: troca apenas com o vizinho imediatamente anterior.');
    else bad(`Com ${name} fica <b>${right}</b>. ${Q.strat === 'mtf' ? 'O achado vai para a posição 0.' : 'Só troca com a posição anterior (j−1).'}`);
    star('seq');
  });
}

/* =========================================================
   2. BUSCA BINÁRIA
   ========================================================= */
const BIN_CODE = ['int busca_bin(int A[], int n, int x) {', '  int inf = 0, sup = n - 1;', '  while (inf <= sup) {', '    int meio = (inf + sup) / 2;', '    if (A[meio] == x) return meio;', '    else if (x < A[meio]) sup = meio - 1;', '    else inf = meio + 1;', '  }', '  return -1;', '}'];

const BIN_PY = ['def busca_bin(A, x):', '    inf, sup = 0, len(A) - 1', '    while inf <= sup:', '        meio = (inf + sup) // 2', '        if A[meio] == x: return meio', '        elif x < A[meio]: sup = meio - 1', '        else: inf = meio + 1', '', '    return -1', ''];
function binStart() {
  const n = 15, arr = []; let v = rnd(1, 9);
  for (let k = 0; k < n; k++) { arr.push(v); v += rnd(2, 9); }
  let x; const r = Math.random();
  if (r < .7) x = arr[rnd(0, n - 1)]; else if (r < .92) x = arr[rnd(0, n - 2)] + 1; else x = arr[n - 1] + rnd(1, 5);
  Q = { arr, x, n, inf: 0, sup: n - 1, phase: 'pick', m: -1, comps: 0, steps: [], done: false, found: -1 };
  setCode(BIN_CODE, BIN_PY); hl(1, 2);
  setTip(`<p><b>Exige</b> vetor <b>ordenado</b> com acesso por índice.</p><p>Cada comparação descarta metade: após k passos restam n/2<sup>k</sup> → <b>O(log n)</b>. Com n = 15, no máximo ⌊log₂15⌋ + 1 = <b>4</b> comparações.</p><p>Desvantagem: inserir/remover num vetor ordenado custa O(n).</p>`);
  binRender();
}
function binRender() {
  const { arr, inf, sup } = Q;
  cells(arr.map((v, k) => {
    const out = k < inf || k > sup; let cls = '';
    if (Q.found === k) cls = 'hit pop'; else if (out || Q.done) cls = 'dim'; else cls = 'open';
    if (Q.phase === 'dir' && k === Q.m) cls += ' meio';
    let range = ''; if (!Q.done) { if (k === inf && k === sup) range = 'inf = sup'; else if (k === inf) range = 'inf'; else if (k === sup) range = 'sup'; }
    return { i: k, v, cls, range, dis: Q.done || out || Q.phase !== 'pick' };
  }), binClick);
  const f = Q.done ? null : `meio = ⌊(inf + sup) / 2⌋ = ⌊(${inf} + ${sup}) / 2⌋ = ${Q.phase === 'dir' ? Q.m : '?'}`;
  if (!Q.done) setPrompt('Busca binária', Q.phase === 'pick' ? `Procure ${T(Q.x)}. A faixa ativa vai de inf = ${inf} a sup = ${sup}. <b>Clique na posição do meio.</b>` : `A[meio] = A[${Q.m}] = ${arr[Q.m]}. Compare com x = ${Q.x}: para onde a busca vai?`, f);
  controls([{ html: `<span class="stat">Comparações: ${Q.comps} · máximo para n = 15: 4</span>` }, { label: 'Nova rodada', alt: !Q.done, on: () => go('bin') }]);
  setLog(Q.steps.length ? '<table><tr><th>Passo</th><th>inf</th><th>sup</th><th>meio</th><th>A[meio]</th><th>Decisão</th></tr>' + Q.steps.map((s, i) => `<tr><td>${i + 1}</td><td>${s[0]}</td><td>${s[1]}</td><td>${s[2]}</td><td>${s[3]}</td><td>${s[4]}</td></tr>`).join('') + '</table>' : '<p>A tabela inf / sup / meio aparece aqui, igual à que se escreve na prova.</p>');
}
function binClick(k) {
  if (Q.done || Q.phase !== 'pick') return;
  const m = Math.floor((Q.inf + Q.sup) / 2);
  if (k !== m) { bad(`Não é essa. meio = ⌊(${Q.inf} + ${Q.sup}) / 2⌋ = ⌊${(Q.inf + Q.sup) / 2}⌋ = <b>${m}</b>. Divisão inteira arredonda para baixo.`); hl(3); return; }
  Q.m = m; Q.phase = 'dir'; Q.comps++; hl(3); clearFb(); binRender();
  const v = Q.arr[m], rightKey = Q.x === v ? 'eq' : Q.x < v ? 'lt' : 'gt';
  answer([
    { t: `x < A[meio]: vai para a esquerda (sup = ${m - 1})`, ok: rightKey === 'lt', k: 'lt' },
    { t: `x == A[meio]: achou`, ok: rightKey === 'eq', k: 'eq' },
    { t: `x > A[meio]: vai para a direita (inf = ${m + 1})`, ok: rightKey === 'gt', k: 'gt' }
  ], o => {
    if (o.ok) good(3, rightKey === 'eq' ? 'Achou!' : `${Q.x} ${rightKey === 'lt' ? '<' : '>'} ${v}: metade ${rightKey === 'lt' ? 'superior' : 'inferior'} descartada.`);
    else bad(`${Q.x} ${rightKey === 'eq' ? '==' : rightKey === 'lt' ? '<' : '>'} ${v}, então a decisão certa era a marcada em azul.`);
    const dec = rightKey === 'eq' ? 'achou' : rightKey === 'lt' ? `x < ${v} → sup = ${m - 1}` : `x > ${v} → inf = ${m + 1}`;
    Q.steps.push([Q.inf, Q.sup, m, v, dec]);
    const R = Q;
    setTimeout(() => {
      if (Q !== R) return;
      clearAnswer();
      if (rightKey === 'eq') { Q.done = true; Q.found = m; hl(4); fb('ok', `Fim: ${Q.x} está na posição ${m}. ${Q.comps} comparação(ões); a sequencial faria ${m + 1}.`); star('bin'); }
      else {
        if (rightKey === 'lt') { Q.sup = m - 1; hl(5); } else { Q.inf = m + 1; hl(6); }
        Q.phase = 'pick';
        if (Q.inf > Q.sup) { Q.done = true; hl(8); Q.steps.push([Q.inf, Q.sup, '–', '–', 'inf > sup → −1']); fb('ok', `inf = ${Q.inf} > sup = ${Q.sup}: a faixa ficou vazia, ${Q.x} <b>não está</b> no vetor (${Q.comps} comparações).`); star('bin'); }
      }
      binRender();
    }, 650);
  });
}

/* =========================================================
   3. BUSCA POR INTERPOLAÇÃO
   ========================================================= */
const INT_CODE = ['int busca_interp(int A[], int n, int x) {', '  int inf = 0, sup = n - 1;', '  while (inf <= sup && x >= A[inf] && x <= A[sup]) {', '    int pos = inf + (sup - inf) * (x - A[inf])', '                  / (A[sup] - A[inf]);', '    if (A[pos] == x) return pos;', '    if (x < A[pos]) sup = pos - 1;', '    else inf = pos + 1;', '  }', '  return -1;', '}'];
const INT_PY = ['def busca_interp(A, x):', '    inf, sup = 0, len(A) - 1', '    while inf <= sup and A[inf] <= x <= A[sup]:', '        pos = inf if inf == sup else inf + (sup - inf) * (x - A[inf]) \\', '              // (A[sup] - A[inf])', '        if A[pos] == x: return pos', '        if x < A[pos]: sup = pos - 1', '        else: inf = pos + 1', '', '    return -1', ''];
const posOf = (A, x, inf, sup) => inf === sup ? inf : inf + Math.floor((sup - inf) * (x - A[inf]) / (A[sup] - A[inf]));
function binCount(A, x) { let i = 0, s = A.length - 1, c = 0; while (i <= s) { const m = (i + s) >> 1; c++; if (A[m] === x) break; if (x < A[m]) s = m - 1; else i = m + 1; } return c; }

function intStart() {
  const n = 10, arr = []; const clump = Math.random() < .3; let x;
  if (clump) { let v = rnd(1, 3); for (let k = 0; k < n - 1; k++) { arr.push(v); v += rnd(1, 3); } arr.push(v + rnd(800, 990)); x = arr[rnd(3, n - 3)]; }
  else { const a = rnd(1, 20), st = rnd(6, 12); for (let k = 0; k < n; k++) arr.push(a + k * st + (k && k < n - 1 ? rnd(-2, 2) : 0)); x = Math.random() < .8 ? arr[rnd(0, n - 1)] : arr[rnd(1, n - 2)] + 1; }
  Q = { arr, x, n, inf: 0, sup: n - 1, comps: 0, steps: [], done: false, found: -1, clump };
  setCode(INT_CODE, INT_PY); hl(2, 3, 4);
  setTip(`<p>Como procurar "Silva" no fim da lista telefônica: <b>estima</b> a posição pelo valor.</p><p>Chaves uniformes: <b>O(log log n)</b>. Chaves aglomeradas: pode virar <b>O(n)</b>, tão ruim quanto a sequencial.</p><p>Use divisão inteira (arredonda para baixo).</p>`);
  intCheck();
}
function intCheck() {
  const { arr: A, x, inf, sup } = Q;
  if (!(inf <= sup && x >= A[inf] && x <= A[sup])) {
    Q.done = true; hl(9);
    fb('ok', `${inf > sup ? `inf = ${inf} > sup = ${sup}` : `x = ${x} está fora de [A[inf], A[sup]] = [${A[inf]}, ${A[sup]}]`}: ${x} <b>não está</b>. ${Q.comps} comparação(ões).`);
    star('int');
  }
  intRender();
}
function intRender() {
  const { arr: A, x, inf, sup } = Q;
  cells(A.map((v, k) => {
    const out = k < inf || k > sup;
    let range = ''; if (!Q.done) { if (k === inf && k === sup) range = 'inf = sup'; else if (k === inf) range = 'inf'; else if (k === sup) range = 'sup'; }
    return { i: k, v, cls: Q.found === k ? 'hit pop' : (out || Q.done ? 'dim' : 'open'), range, dis: Q.done || out };
  }), intClick);
  const f = Q.done ? null : `pos = inf + (sup − inf) · (x − A[inf]) / (A[sup] − A[inf])\n    = ${inf} + (${sup} − ${inf}) · (${x} − ${A[inf]}) / (${A[sup]} − ${A[inf]}) = ?`;
  if (!Q.done) setPrompt('Busca por interpolação', `Procure ${T(x)}${Q.clump ? ' (cuidado: estas chaves <b>não</b> são uniformes)' : ''}. Calcule a posição estimada e <b>clique nela</b>.`, f);
  else setPrompt('Busca por interpolação', `Rodada encerrada. A binária, no mesmo vetor, faria <b>${binCount(A, x)}</b> comparação(ões); a interpolação fez <b>${Q.comps}</b>.`);
  controls([{ html: `<span class="stat">Comparações: ${Q.comps}</span>` }, { label: 'Nova rodada', alt: !Q.done, on: () => go('int') }]);
  setLog(Q.steps.length ? '<table><tr><th>inf</th><th>sup</th><th>pos</th><th>A[pos]</th><th>Decisão</th></tr>' + Q.steps.map(s => `<tr><td>${s[0]}</td><td>${s[1]}</td><td>${s[2]}</td><td>${s[3]}</td><td>${s[4]}</td></tr>`).join('') + '</table>' : '<p>Cada estimativa aparece aqui.</p>');
}
function intClick(k) {
  if (Q.done) return;
  const { arr: A, x, inf, sup } = Q, p = posOf(A, x, inf, sup);
  if (k !== p) {
    const num = (sup - inf) * (x - A[inf]), den = A[sup] - A[inf];
    bad(inf === sup ? `Com inf = sup = ${inf}, pos = ${inf}.` : `pos = ${inf} + ⌊${sup - inf} · ${x - A[inf]} / ${den}⌋ = ${inf} + ⌊${num} / ${den}⌋ = ${inf} + ${Math.floor(num / den)} = <b>${p}</b>.`);
    hl(3, 4); return;
  }
  Q.comps++; const v = A[p];
  if (v === x) { Q.found = p; Q.done = true; Q.steps.push([inf, sup, p, v, 'achou']); hl(5); good(4, `Estimativa certa! A[${p}] = ${x}.`); star('int'); intRender(); return; }
  if (x < v) { Q.sup = p - 1; Q.steps.push([inf, sup, p, v, `x < ${v} → sup = ${p - 1}`]); hl(6); }
  else { Q.inf = p + 1; Q.steps.push([inf, sup, p, v, `x > ${v} → inf = ${p + 1}`]); hl(7); }
  good(3, `pos = ${p} está certo. A[${p}] = ${v} ≠ ${x}, a faixa encolhe.${Q.clump ? ' Veja como, sem uniformidade, ela anda pouco.' : ''}`);
  intCheck();
}

/* =========================================================
   4. HASH FECHADO (endereçamento aberto)
   ========================================================= */
const HM = {
  linear: { name: 'sondagem linear', f: '(k % B + i) % B' },
  quad: { name: 'sondagem quadrática', f: '(k % B + i*i) % B' },
  duplo: { name: 'hash duplo', f: '(k % B + i * (1 + k % (B-1))) % B' }
};
function probe(k, i, B, m) { const h = k % B; if (m === 'linear') return (h + i) % B; if (m === 'quad') return (h + i * i) % B; return (h + i * (1 + k % (B - 1))) % B; }
function insPos(k, Tb, B, m) { const seq = []; for (let i = 0; i < B; i++) { const j = probe(k, i, B, m); seq.push(j); if (Tb[j] === null || Tb[j] === 'R') return { j, seq }; } return { j: -1, seq }; }
function findPos(k, Tb, B, m) { const seq = []; for (let i = 0; i < B; i++) { const j = probe(k, i, B, m); seq.push(j); if (Tb[j] === null) return { j: -1, seq }; if (Tb[j] === k) return { j, seq }; } return { j: -1, seq }; }
const hfInsCode = m => ['int inserir(int T[], int k) {', '  for (int i = 0; i < B; i++) {', `    int j = ${HM[m].f};`, '    if (T[j] == VAZIO || T[j] == REMOVIDO) {', '      T[j] = k; return j;', '    }', '  }', '  return -1;   // nenhuma posição livre', '}'];
const hfFindCode = m => ['int buscar(int T[], int k) {', '  for (int i = 0; i < B; i++) {', `    int j = ${HM[m].f};`, '    if (T[j] == VAZIO) return -1;  // parou: não está', '    if (T[j] == k) return j;       // REMOVIDO? continua', '  }', '  return -1;', '}'];

const hfInsPy = m => ['def inserir(T, k):', '    for i in range(B):', `        j = ${HM[m].f}`, '        if T[j] is None or T[j] == REMOVIDO:', '            T[j] = k; return j', '', '', '    return -1   # nenhuma posição livre', ''];
const hfFindPy = m => ['def buscar(T, k):', '    for i in range(B):', `        j = ${HM[m].f}`, '        if T[j] is None: return -1   # parou: não está', '        if T[j] == k: return j       # REMOVIDO? continua', '', '    return -1', ''];
function hfStart() {
  const m = S.hm, B = [7, 11, 13][rnd(0, 2)], nk = Math.round(B * .65);
  let keys; do keys = uniq(nk, 1, 99); while (new Set(keys.map(k => k % B)).size > nk - 2);
  Q = { B, m, keys, Tb: Array(B).fill(null), idx: 0, phase: 'ins', trail: [], last: -1, done: false, steps: [] };
  setCode(hfInsCode(m), hfInsPy(m)); hl(1, 2);
  setTip(`<p><b>Hashing fechado = endereçamento aberto:</b> tudo fica na própria tabela.</p><p>Linear forma <b>agrupamento primário</b>. Quadrática espalha mais, mas <b>pode não visitar todas as posições</b>. Hash duplo usa um passo que depende da chave (haux nunca é 0).</p><p>Remoção marca <b>REMOVIDO</b>: a busca passa por ela e continua.</p>`);
  hfRender();
}
function hfFormula(k) {
  const { B, m } = Q, h = k % B;
  let s = `h(k) = k % B = ${k} % ${B} = ${h}`;
  if (m === 'duplo') s += `\nhaux(k) = 1 + k % (B − 1) = 1 + ${k} % ${B - 1} = ${1 + k % (B - 1)}\nh(k, i) = (h + i · haux) % ${B}`;
  else if (m === 'quad') s += `\nh(k, i) = (h + i²) % ${B}`; else s += `\nh(k, i) = (h + i) % ${B}`;
  return s;
}
function hfRender() {
  const { B, Tb } = Q;
  cells(Tb.map((v, j) => {
    let cls = v === null ? 'closed' : v === 'R' ? 'tomb open' : 'open';
    if (Q.trail.includes(j)) cls += ' probe'; if (j === Q.last) cls += ' hit pop';
    return { i: j, v: v === null ? '–' : v === 'R' ? 'REMOVIDO' : v, cls, dis: Q.done || Q.phase === 'msg', aria: `posição ${j}, ` + (v === null ? 'vazia' : v === 'R' ? 'removido' : 'chave ' + v) };
  }), hfClick, true);
  const sel = `<label for="hm">Técnica</label><select id="hm">${Object.entries(HM).map(([k, o]) => `<option value="${k}" ${k === S.hm ? 'selected' : ''}>${o.name}</option>`).join('')}</select>`;
  const items = [{ html: sel, bind: d => d.querySelector('select').onchange = e => { S.hm = e.target.value; save(); go('hf'); } }];
  if (Q.phase === 'ins' && !Q.done) items.push({ label: 'Nenhuma posição (retorna −1)', alt: true, on: () => hfClick(-1) });
  if (Q.phase === 'find' && !Q.done) items.push({ label: 'Não está (retorna −1)', alt: true, on: () => hfClick(-1) });
  items.push({ label: 'Nova tabela', alt: !Q.done, on: () => go('hf') });
  controls(items);
  const fill = Tb.filter(v => v !== null && v !== 'R').length;
  setLog(`<p>B = ${B} · ocupação α = ${fill}/${B} = ${fmt(fill / B)}</p>` + (Q.steps.length ? '<table><tr><th>k</th><th>h(k)</th><th>Sondagens</th></tr>' + Q.steps.map(s => `<tr><td>${s[0]}</td><td>${s[1]}</td><td>${s[2]}</td></tr>`).join('') + '</table>' : ''));
  if (Q.phase === 'ins' && !Q.done) {
    const k = Q.keys[Q.idx];
    setPrompt(`Hash fechado: ${HM[Q.m].name}`, `Chave ${Q.idx + 1} de ${Q.keys.length}: insira ${T(k)}. Se a posição h(k) estiver ocupada, siga a sondagem. <b>Clique onde a chave termina.</b> Fila: ${Q.keys.slice(Q.idx + 1).join(', ') || 'nenhuma'}.`, hfFormula(k));
  }
}
function hfClick(j) {
  if (Q.done) return;
  const { B, m, Tb } = Q;
  if (Q.phase === 'ins') {
    const k = Q.keys[Q.idx], r = insPos(k, Tb, B, m), path = r.seq.join(' → ');
    Q.steps.push([k, k % B, path + (r.j < 0 ? ' (falhou)' : '')]);
    if (j === r.j) {
      if (r.j < 0) good(6, `Certo! A sequência ${path} nunca encontra posição livre: ${m === 'quad' ? 'a quadrática não visita todas as posições' : 'a tabela está cheia'}.`);
      else good(r.seq.length > 1 ? 5 : 3, r.seq.length > 1 ? `Colisão resolvida: ${path}. ${k} fica na posição ${r.j}.` : `Sem colisão: h(${k}) = ${r.j}.`);
    } else bad(r.j < 0 ? `A sondagem ${path} não acha posição livre: a resposta era "Nenhuma posição".` : `A sequência correta é ${path}, então ${k} vai para a posição <b>${r.j}</b>.`);
    if (r.j >= 0) Tb[r.j] = k;
    Q.trail = r.seq.slice(0, -1); Q.last = r.j; hl(r.j < 0 ? 7 : 4);
    Q.idx++;
    if (Q.idx >= Q.keys.length) hfToFind();
    hfRender(); return;
  }
  if (Q.phase === 'find') {
    const r = findPos(Q.y, Tb, B, m), path = r.seq.join(' → ');
    Q.trail = r.seq.slice(0, r.j >= 0 ? -1 : r.seq.length); Q.last = r.j;
    if (j === r.j) good(6, r.j >= 0 ? `Isso! A busca segue ${path}${Q.removedOnPath ? ', passa pelo REMOVIDO sem parar' : ''} e acha ${Q.y} na posição ${r.j}.` : `Isso! A busca segue ${path} e ${Tb[r.seq[r.seq.length - 1]] === null ? 'para numa posição VAZIA' : 'esgota as B tentativas'}: não está.`);
    else bad(r.j >= 0 ? `A busca segue ${path} e acha ${Q.y} na posição <b>${r.j}</b>. ${Q.removedOnPath ? 'Ela <b>não para</b> no REMOVIDO: se parasse, daria "não está" por engano.' : ''}` : `A busca segue ${path} e para numa posição vazia: ${Q.y} <b>não está</b>.`);
    hl(r.j >= 0 ? 4 : 3); Q.done = true; star('hf'); hfRender();
  }
}
function hfToFind() {
  const { B, m, Tb } = Q, present = Tb.filter(v => typeof v === 'number');
  let K = null, Y = null;
  for (const y of shuffle(present.slice())) {
    const seq = findPos(y, Tb, B, m).seq.slice(0, -1);
    const on = seq.find(j => typeof Tb[j] === 'number');
    if (on !== undefined) { K = Tb[on]; Y = y; break; }
  }
  if (K === null || Math.random() < .25) { K = present[rnd(0, present.length - 1)]; do Y = rnd(1, 99); while (present.includes(Y)); if (Math.random() < .5) { const o = present.filter(v => v !== K); if (o.length) Y = o[rnd(0, o.length - 1)]; } }
  const pk = Tb.indexOf(K); Tb[pk] = 'R'; Q.y = Y; Q.phase = 'find'; Q.trail = []; Q.last = -1;
  Q.removedOnPath = findPos(Y, Tb, B, m).seq.includes(pk);
  setCode(hfFindCode(m), hfFindPy(m)); hl(1, 2, 3, 4);
  setPrompt('Remoção e busca', `Todas inseridas! Agora <b>removemos ${K}</b> (a posição ${pk} vira REMOVIDO). Em seguida buscamos ${T(Y)}: <b>clique na posição onde a busca o encontra</b>, ou em "Não está".`, hfFormula(Y));
}

/* =========================================================
   5. HASH ABERTO (encadeamento)
   ========================================================= */
const HA_CODE = ['void inserir(No *T[], int k) {', '  int j = k % B;', '  No **p = &T[j];', '  while (*p != NULL) p = &(*p)->prox;', '  *p = criar(k);           // no fim da lista', '}', 'No *buscar(No *T[], int k) {', '  No *p = T[k % B];', '  while (p != NULL && p->chave != k) p = p->prox;', '  return p;                // NULL: não está', '}'];
const HA_PY = ['def inserir(T, k):           # T = lista de listas', '    j = k % B', '    # cada T[j] já é uma lista Python,', '    # então não precisa andar até o fim', '    T[j].append(k)             # no fim da lista', '', 'def buscar(T, k):', '    lista = T[k % B]', '    for i, c in enumerate(lista):', '        if c == k: return i    # comparou i + 1 chaves', '    return -1                  # não está'];
function haStart() {
  const B = [5, 7][rnd(0, 1)], nk = B + 3;
  let keys; do keys = uniq(nk, 1, 99); while (new Set(keys.map(k => k % B)).size > B - 1);
  Q = { B, keys, L: Array.from({ length: B }, () => []), idx: 0, done: false, last: -1 };
  setCode(HA_CODE, HA_PY); hl(1);
  setTip(`<p><b>Hashing aberto = encadeamento:</b> cada posição aponta para uma lista dos sinônimos.</p><p>Nunca enche; remoção é simples. Busca média <b>O(1 + α)</b>, com α = n/B. Pior caso (tudo no mesmo bucket): O(n).</p><p>Custo: espaço extra com ponteiros.</p>`);
  haRender();
}
function haRender() {
  const b = $('board'); b.className = 'buckets';
  b.innerHTML = Q.L.map((l, j) => `<div class="bucket"><button class="cell ${j === Q.last ? 'hit pop' : 'open'}" data-k="${j}" ${Q.done || Q.idx >= Q.keys.length ? 'disabled' : ''} aria-label="bucket ${j}"><span class="i">T[${j}]</span><span class="v">${l.length ? '•' : '∅'}</span></button>${l.map(k => `<div class="node">${k}</div>`).join('')}</div>`).join('');
  b.onclick = e => { const t = e.target.closest('.cell'); if (t && !t.disabled) haClick(+t.dataset.k); };
  const n = Q.L.reduce((s, l) => s + l.length, 0);
  controls([{ html: `<span class="stat">n = ${n} · B = ${Q.B} · α = ${fmt(n / Q.B)}</span>` }, { label: 'Nova tabela', alt: !Q.done, on: () => go('ha') }]);
  setLog('<table><tr><th>Bucket</th><th>Tamanho</th><th>Lista</th></tr>' + Q.L.map((l, j) => `<tr><td>${j}</td><td>${l.length}</td><td>${l.join(' → ') || 'NULL'}</td></tr>`).join('') + '</table>');
  if (Q.idx < Q.keys.length) { const k = Q.keys[Q.idx]; setPrompt('Encadeamento', `Insira ${T(k)}: clique no bucket certo. Fila: ${Q.keys.slice(Q.idx + 1).join(', ') || 'nenhuma'}.`, `h(k) = k % B = ${k} % ${Q.B} = ?`); }
}
function haClick(j) {
  const k = Q.keys[Q.idx], h = k % Q.B;
  if (j === h) good(Q.L[h].length ? 4 : 2, Q.L[h].length ? `${k} % ${Q.B} = ${h}: colisão com ${Q.L[h].join(', ')}, vai para o fim da lista.` : `${k} % ${Q.B} = ${h}.`);
  else bad(`${k} % ${Q.B} = <b>${h}</b>, não ${j}.`);
  Q.L[h].push(k); Q.last = h; Q.idx++; hl(1, 3, 4);
  if (Q.idx >= Q.keys.length) haQuestion();
  haRender();
}
function haQuestion() {
  const all = Q.L.flat(); let y;
  if (Math.random() < .65) { const long = Q.L.filter(l => l.length > 1).flat(); const pool = long.length ? long : all; y = pool[rnd(0, pool.length - 1)]; }
  else do y = rnd(1, 99); while (all.includes(y));
  const l = Q.L[y % Q.B], p = l.indexOf(y), ans = p >= 0 ? p + 1 : l.length;
  const cand = shuffle([...new Set([ans, ans + 1, Math.max(0, ans - 1), l.length + 1, 1])]).slice(0, 4);
  if (!cand.includes(ans)) cand[0] = ans;
  hl(7, 8, 9);
  setPrompt('Busca no encadeamento', `Tudo inserido. Buscando ${T(y)}: quantas chaves são comparadas até a busca terminar?`, `h(${y}) = ${y} % ${Q.B} = ${y % Q.B}  →  lista: ${l.join(' → ') || 'NULL'}`);
  answer(cand.sort((a, b) => a - b).map(c => ({ t: c + (c === 1 ? ' comparação' : ' comparações'), ok: c === ans })), o => {
    const why = p >= 0 ? `${y} é o ${p + 1}º nó da lista ${y % Q.B}.` : `${y} não está: percorre a lista inteira (${l.length} nó${l.length === 1 ? '' : 's'}) e chega em NULL.`;
    o.ok ? good(5, why) : bad(why);
    Q.done = true; star('ha'); haRender();
  });
}

/* =========================================================
   6. HASH EXTENSÍVEL (dinâmico)
   ========================================================= */
const EXT_CODE = ['b = dir[ primeiros i bits de k ];', 'if (b tem menos de N chaves)  insere k em b;', 'else if (prof(b) < i)  divide b usando 1 bit a mais;', 'else { dobra o diretório (i++); divide b; }', '// repete até k caber'];
const EXT_PY = ['b = dir[int(k[:i], 2)]          # primeiros i bits', 'if len(b.chaves) < N: b.chaves.append(k)', 'elif b.prof < i: dividir(b)       # 1 bit a mais', 'else: dobrar(dir); i += 1; dividir(b)', '# repete até k caber'];
const COLORS = ['#f7b5d9', '#d4b8ff', '#ffcfe7', '#bfa3f5', '#f3c6ff', '#e6d6ff', '#ff9fcf', '#c7b2ff', '#ffd9ef', '#dcc2f7', '#f0a8e0', '#b9c2ff', '#ffc2d9', '#e3b0ff', '#cdb4ff', '#ffb0c8'];
const SLIDE_KEYS = ['0001', '1001', '1100', '1010', '0000', '0111', '1000'];
function extStart() {
  const first = !Q.extPlayed && !(S.stars.ext > 0);
  let keys = SLIDE_KEYS.slice();
  if (!first) { const s = new Set(); while (s.size < 8) s.add(rnd(0, 15).toString(2).padStart(4, '0')); keys = [...s]; }
  let nid = 0; const mk = d => ({ id: nid++, d, keys: [] });
  const A = mk(1), Bk = mk(1);
  Q = { g: 1, N: 2, dir: [A, Bk], bks: [A, Bk], mk, keys, idx: 0, done: false, steps: [], extPlayed: true, slide: first };
  setCode(EXT_CODE, EXT_PY); hl(0);
  setTip(`<p>m = 4 bits, N = 2 chaves por bucket. O diretório usa os <b>i primeiros bits</b> e tem 2<sup>i</sup> entradas.</p><p>Bucket cheio: se <b>prof. local &lt; i</b>, só divide; se <b>prof. local = i</b>, o diretório <b>dobra</b> antes.</p><p>Vantagem: acesso quase constante e a tabela cresce. Desvantagem: gerenciar divisões; prefixos parecidos fazem o diretório crescer à toa.</p>`);
  extRender();
}
const nameOf = b => String.fromCharCode(65 + b.id);
function extClassify(k) { const b = Q.dir[parseInt(k.slice(0, Q.g), 2)]; return b.keys.length < Q.N ? 'direto' : b.d < Q.g ? 'divide' : 'dobra'; }
function extInsert(k) {
  const acts = [];
  for (;;) {
    const b = Q.dir[parseInt(k.slice(0, Q.g), 2)];
    if (b.keys.length < Q.N) { b.keys.push(k); b.keys.sort(); acts.push(`${k} entra no bucket ${nameOf(b)}`); return acts; }
    if (b.d === Q.g) { const nd = []; for (const e of Q.dir) nd.push(e, e); Q.dir = nd; Q.g++; acts.push(`diretório dobra: i = ${Q.g} (${Q.dir.length} entradas)`); }
    const nb = Q.mk(b.d + 1), bit = b.d; b.d++;
    const old = b.keys; b.keys = [];
    for (const key of old) (key[bit] === '0' ? b : nb).keys.push(key);
    for (let i = 0; i < Q.dir.length; i++) if (Q.dir[i] === b && ((i >> (Q.g - 1 - bit)) & 1)) Q.dir[i] = nb;
    Q.bks.push(nb); acts.push(`bucket ${nameOf(b)} divide pelo ${bit + 1}º bit → ${nameOf(b)} e ${nameOf(nb)} (prof. ${b.d})`);
  }
}
function extRender() {
  const b = $('board'); b.className = 'board free';
  const ents = Q.dir.map((e, i) => `<div class="dent" style="background:${COLORS[e.id % COLORS.length]};color:#1a1423"><span>${i.toString(2).padStart(Q.g, '0')}</span><span>→ ${nameOf(e)}</span></div>`).join('');
  const bks = Q.bks.slice().sort((a, c) => a.id - c.id).map(x => `<div class="bk" style="background:${COLORS[x.id % COLORS.length]}"><h4>Bucket ${nameOf(x)} · prof. local ${x.d}</h4><div class="ks">${x.keys.map(k => `<span>${k}</span>`).join('')}${Array(Q.N - x.keys.length).fill('<em>vazio</em>').join('')}</div></div>`).join('');
  b.innerHTML = `<div class="ext"><div class="dir"><div class="gd">i = ${Q.g}</div>${ents}</div><div class="bks">${bks}</div></div>`;
  controls([{ html: `<span class="stat">N = ${Q.N} por bucket · ${Q.bks.length} buckets</span>` }, { label: Q.done ? 'Nova rodada (chaves sorteadas)' : 'Recomeçar com chaves sorteadas', alt: !Q.done, on: () => { Q.extPlayed = true; go('ext'); } }]);
  setLog(Q.steps.length ? Q.steps.map(s => `<p><b>${s[0]}</b>: ${s[1]}</p>`).join('') : '<p>Cada inserção e o que ela provocou aparecem aqui.</p>');
  if (Q.done) { setPrompt('Hash extensível', `Todas as chaves inseridas${Q.slide ? ' (é exatamente o resultado do slide 116)' : ''}. Jogue de novo com chaves sorteadas.`); clearAnswer(); return; }
  const k = Q.keys[Q.idx], pre = k.slice(0, Q.g), tb = Q.dir[parseInt(pre, 2)];
  setPrompt('Hash extensível', `Inserir ${T(k)}${Q.slide && Q.idx === 0 ? ' (sequência dos slides)' : ''}. Olhe os ${Q.g} primeiro(s) bit(s), ache o bucket e decida: <b>o que acontece?</b> Fila: ${Q.keys.slice(Q.idx + 1).join(', ') || 'nenhuma'}.`, `primeiros ${Q.g} bit(s) de ${k} = ${pre}  →  bucket ${nameOf(tb)} (${tb.keys.length}/${Q.N}, prof. local ${tb.d})`);
  const right = extClassify(k);
  answer([
    { t: 'Insere direto (há espaço)', ok: right === 'direto' },
    { t: 'Divide o bucket, sem dobrar o diretório', ok: right === 'divide' },
    { t: 'Dobra o diretório e divide o bucket', ok: right === 'dobra' }
  ], o => {
    const g0 = Q.g, d0 = tb.d, acts = extInsert(k);
    const why = right === 'direto' ? 'o bucket tinha espaço.' : right === 'divide' ? `bucket cheio com prof. local ${d0} < i = ${g0}: basta dividir.` : `bucket cheio e prof. local ${d0} = i = ${g0}: não há bit sobrando, o diretório precisa dobrar.`;
    o.ok ? good(right === 'direto' ? 2 : 5, 'Certo: ' + why) : bad('Não: ' + why);
    hl(right === 'direto' ? 1 : right === 'divide' ? 2 : 3);
    Q.steps.push([k, acts.join('; ')]); Q.idx++;
    if (Q.idx >= Q.keys.length) { Q.done = true; star('ext'); }
    const R = Q; setTimeout(() => { if (Q === R) extRender(); }, 700);
  });
}

/* =========================================================
   7. QUIZ
   ========================================================= */
const QUIZ = [
  ['Qual a complexidade de pior caso da busca binária?', ['O(log n)', 'O(n)', 'O(1)', 'O(n log n)'], 'Cada comparação descarta metade dos candidatos: n/2^k = 1 → k = log₂ n.'],
  ['Para que serve a sentinela na busca sequencial?', ['Eliminar o teste de fim (i < n) dentro do laço', 'Deixar a busca O(log n)', 'Ordenar o vetor', 'Evitar colisões'], 'Com x em A[n] o laço sempre para; sobra só a comparação de chave. Continua O(n).'],
  ['O que a busca binária exige?', ['Vetor ordenado com acesso direto por índice', 'Lista encadeada ordenada', 'Chaves uniformemente distribuídas', 'Uma função hash'], 'Ela salta para o meio em O(1); numa lista encadeada achar o meio custa O(n).'],
  ['Quando a busca por interpolação degenera para O(n)?', ['Quando as chaves não são uniformemente distribuídas', 'Quando o vetor é pequeno', 'Quando a chave está no meio', 'Nunca'], 'A estimativa erra muito com chaves aglomeradas e a faixa encolhe pouco a cada passo.'],
  ['Com chaves uniformes, a interpolação custa em média:', ['O(log log n)', 'O(log n)', 'O(√n)', 'O(1)'], 'É o caso ideal dos slides: raramente precisa de mais comparações.'],
  ['O que é uma colisão?', ['Duas chaves diferentes com o mesmo h(k)', 'Uma chave repetida inserida duas vezes', 'A tabela cheia', 'Uma posição REMOVIDO'], 'As chaves que colidem são chamadas de sinônimos.'],
  ['"Hashing fechado" é o mesmo que:', ['Endereçamento aberto', 'Encadeamento', 'Hashing extensível', 'Hash perfeito'], 'Fechado: os elementos ficam na própria tabela, então o endereço é "aberto" (pode ser outro que não h(k)).'],
  ['Por que a remoção no endereçamento aberto marca REMOVIDO em vez de esvaziar?', ['Para a busca não parar antes de chegar à chave procurada', 'Para economizar memória', 'Para manter a tabela ordenada', 'Para evitar recalcular h(k)'], 'A busca para em posição VAZIA; esvaziar quebraria a cadeia de sondagem.'],
  ['Qual o principal problema da sondagem linear?', ['Agrupamento primário (clusters)', 'Não visitar todas as posições', 'Precisar de ponteiros', 'Exigir B potência de 2'], 'Blocos ocupados crescem e todo mundo que cai neles anda muito.'],
  ['Qual o risco da sondagem quadrática?', ['Pode não visitar todas as posições livres', 'Agrupamento primário pior que o linear', 'Exigir tabela ordenada', 'Tornar a busca O(log n)'], 'Por isso usa-se B primo e tabela no máximo meio cheia.'],
  ['No hash duplo, por que haux(k) = 1 + k % (B − 1)?', ['Para o passo nunca ser 0', 'Para ficar igual à linear', 'Para gerar números negativos', 'Para ordenar as chaves'], 'Com passo 0 a sondagem repetiria sempre a mesma posição.'],
  ['O fator de carga α é:', ['n / m (elementos por posição)', 'm / n', 'o número de colisões', 'o tamanho da maior lista'], 'Com encadeamento, a busca média custa O(1 + α).'],
  ['Principal desvantagem de qualquer hashing:', ['Não mantém os elementos em ordem', 'Busca sempre O(n)', 'Não permite inserção', 'Exige vetor ordenado'], 'Listar ordenado, mínimo/máximo ou buscar por faixa são ruins; árvores são melhores nisso.'],
  ['Lista A B C D E, busca por D com transposição. Resultado?', ['A B D C E', 'D A B C E', 'A B C D E', 'D B C A E'], 'Transposição troca só com o vizinho anterior. Mover-para-frente daria D A B C E.'],
  ['Custo médio da busca sequencial bem sucedida (posições igualmente prováveis):', ['(n + 1) / 2', 'n', 'log₂ n', '1'], 'Soma 1 + 2 + … + n dividida por n.'],
  ['No hashing extensível, quando o diretório dobra?', ['Bucket cheio com profundidade local igual à global (i)', 'Sempre que há colisão', 'Quando α passa de 0,5', 'A cada inserção'], 'Se a profundidade local é menor que i, basta dividir o bucket.'],
  ['Por que B deve ser primo na função h(k) = k % B?', ['Espalha melhor e evita padrões das chaves', 'Deixa a divisão mais rápida', 'Garante zero colisões', 'Mantém as chaves ordenadas'], 'Chaves com fatores comuns a B se concentrariam em poucas posições.'],
  ['A busca sequencial indexada exige:', ['Tabela ordenada e tabela de índices', 'Função hash', 'Chaves uniformes', 'Lista duplamente encadeada'], 'O índice aponta para o trecho onde começar; custa espaço extra.'],
  ['Hash perfeito (sem colisões) é aplicável quando:', ['O conjunto de chaves é estático', 'A tabela é muito grande', 'As chaves são strings', 'Há muitas remoções'], 'Ex.: palavras reservadas de um compilador. Exemplo dos slides: hashing em 2 níveis.'],
  ['Hash universal significa:', ['Sortear a função hash no início da execução', 'Usar a mesma função para todos os tipos', 'Nunca haver colisão', 'Usar duas tabelas'], 'h(k) = ((A·k + B) % P) % m com A e B sorteados: nenhum conjunto de chaves é ruim sempre.']
];
function quizStart() {
  const order = shuffle(QUIZ.map((_, i) => i)).slice(0, 8);
  Q = { order, qi: 0, score: 0, done: false };
  setCode(['// Quiz: 8 perguntas sorteadas', '// do material de busca e hashing.', '// Leia a explicação depois de', '// cada resposta: é ela que cai.'], ['# Quiz: 8 perguntas sorteadas', '# do material de busca e hashing.', '# Leia a explicação depois de', '# cada resposta: é ela que cai.']); hl();
  setTip('<p>Responda sem olhar o guia. Errou? Leia a explicação e refaça o quiz depois: as perguntas mudam a cada rodada.</p>');
  quizShow();
}
function quizShow() {
  $('board').className = 'board free';
  controls([{ html: `<span class="stat">Pergunta ${Math.min(Q.qi + 1, 8)} de 8 · acertos: ${Q.score}</span>` }, { label: 'Recomeçar quiz', alt: true, on: () => go('quiz') }]);
  if (Q.qi >= 8) {
    $('board').innerHTML = `<div class="qcard">Você acertou ${Q.score} de 8.</div>`;
    setPrompt('Quiz concluído', Q.score >= 7 ? 'Excelente, está pronto para a questão teórica.' : Q.score >= 5 ? 'Bom. Refaça para fixar as que errou.' : 'Volte às fases práticas e tente de novo.');
    clearAnswer(); star('quiz'); return;
  }
  const [q, opts, why] = QUIZ[Q.order[Q.qi]];
  setPrompt(`Pergunta ${Q.qi + 1}`, 'Escolha a alternativa correta.');
  $('board').innerHTML = `<div class="qcard">${esc(q)}</div>`;
  setLog(Q.qi ? $('log').innerHTML : '', 'Explicações');
  answer(shuffle(opts.map((t, i) => ({ t, ok: i === 0 }))), o => {
    if (o.ok) { Q.score++; good(5, esc(why)); } else bad('Resposta: <b>' + esc(opts[0]) + '</b>. ' + esc(why));
    $('log').insertAdjacentHTML('afterbegin', `<p><b>${esc(q)}</b><br>${esc(opts[0])}. ${esc(why)}</p>`);
    controls([{ html: `<span class="stat">acertos: ${Q.score}</span>` }, { label: Q.qi === 7 ? 'Ver resultado' : 'Próxima pergunta', on: () => { Q.qi++; clearFb(); clearAnswer(); quizShow(); } }]);
  });
}

/* =========================================================
   8. CORRIDA (laboratório de comparações)
   ========================================================= */
function nextPrime(n) { const ip = x => { if (x < 2) return false; for (let d = 2; d * d <= x; d++) if (x % d === 0) return false; return true; }; while (!ip(n)) n++; return n; }
function labRun() {
  const n = +S.lab.n, arr = []; let v = 0;
  if (S.lab.dist === 'uni') for (let i = 0; i < n; i++) { v += rnd(1, 10); arr.push(v); }
  else { for (let i = 0; i < n - 1; i++) { v += rnd(1, 2); arr.push(v); } arr.push(v + n * 1000); }
  const B = nextPrime(n), cnt = new Map(), cost = new Map();
  for (const k of arr) { const h = k % B, c = (cnt.get(h) || 0) + 1; cnt.set(h, c); cost.set(k, c); }
  const R = { seq: [], bin: [], int: [], hash: [] }, runs = 300;
  for (let r = 0; r < runs; r++) {
    const t = rnd(0, n - 1), x = arr[t];
    R.seq.push(t + 1); R.bin.push(binCount(arr, x));
    let i = 0, s = n - 1, c = 0; while (i <= s && x >= arr[i] && x <= arr[s]) { const p = posOf(arr, x, i, s); c++; if (arr[p] === x) break; if (x < arr[p]) s = p - 1; else i = p + 1; }
    R.int.push(c); R.hash.push(cost.get(x));
  }
  const avg = a => a.reduce((s, x) => s + x, 0) / a.length, mx = a => Math.max(...a);
  return { n, B, runs, lanes: [['Sequencial', 'O(n)', R.seq], ['Binária', 'O(log n)', R.bin], ['Interpolação', S.lab.dist === 'uni' ? 'O(log log n)' : 'degenera', R.int], ['Hash (encadeamento)', 'O(1 + α)', R.hash]].map(([nm, o, a]) => ({ nm, o, avg: avg(a), max: mx(a) })) };
}
function labStart() {
  Q = { done: true };
  setCode(['// Corrida: 300 buscas bem-sucedidas em', '// um vetor ordenado de n chaves.', '// Conta quantas comparações cada', '// método faz e tira a média.', '// Hash: B = primo ≥ n (α ≈ 1).'], ['# Corrida: 300 buscas bem-sucedidas', '# num vetor ordenado de n chaves.', 'from statistics import mean', 'medias = {m: mean(contar(m, x) for x in amostra)', '          for m in metodos}  # hash: B primo ≥ n']); hl();
  setTip('<p>Mude n e veja: a sequencial cresce junto com n, a binária quase não se mexe (só +1 quando n dobra), o hash fica perto de 1.</p><p>Troque para <b>aglomerada</b> e veja a interpolação despencar: a última chave enorme estraga todas as estimativas.</p>');
  labRender();
}
function labRender() {
  const r = labRun(), top = Math.max(...r.lanes.map(l => l.avg));
  $('board').className = 'race';
  $('board').innerHTML = r.lanes.map(l => `<div class="lane"><div class="nm">${l.nm}<small>${l.o}</small></div><div class="track"><div class="bar" style="width:${Math.max(2, 100 * Math.log(1 + l.avg) / Math.log(1 + top))}%"></div></div><div class="n">${fmt(l.avg)}</div></div>`).join('');
  setPrompt('Corrida das buscas', `Média de comparações em ${r.runs} buscas com n = ${r.n.toLocaleString('pt-BR')} chaves (${S.lab.dist === 'uni' ? 'distribuição uniforme' : 'distribuição aglomerada'}). Barras em escala logarítmica.`);
  const opt = (v, t, cur) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${t}</option>`;
  controls([
    { html: `<label for="ln">n</label><select id="ln">${[100, 1000, 10000, 50000].map(v => opt(v, v.toLocaleString('pt-BR'), S.lab.n)).join('')}</select>`, bind: d => d.querySelector('select').onchange = e => { S.lab.n = +e.target.value; save(); labRender(); } },
    { html: `<label for="ld">Chaves</label><select id="ld">${opt('uni', 'uniformes', S.lab.dist)}${opt('agl', 'aglomeradas', S.lab.dist)}</select>`, bind: d => d.querySelector('select').onchange = e => { S.lab.dist = e.target.value; save(); labRender(); } },
    { label: 'Correr de novo', on: labRender }
  ]);
  setLog('<table><tr><th>Método</th><th>Média</th><th>Pior</th></tr>' + r.lanes.map(l => `<tr><td style="text-align:left">${l.nm}</td><td>${fmt(l.avg)}</td><td>${l.max}</td></tr>`).join('') + `</table><p style="margin-top:8px">log₂ ${r.n} ≈ ${fmt(Math.log2(r.n))} · B = ${r.B}</p>`, 'Números da corrida');
}

/* ---------- fases e inicialização ---------- */
const LEVELS = [
  { id: 'seq', name: 'Sequencial', start: seqStart }, { id: 'bin', name: 'Binária', start: binStart },
  { id: 'int', name: 'Interpolação', start: intStart }, { id: 'hf', name: 'Hash fechado', start: hfStart },
  { id: 'ha', name: 'Encadeamento', start: haStart }, { id: 'ext', name: 'Hash extensível', start: extStart },
  { id: 'quiz', name: 'Quiz', start: quizStart }, { id: 'lab', name: 'Corrida', start: labStart }
];
function renderLevels() {
  $('levels').innerHTML = LEVELS.map(l => `<button class="lv" data-id="${l.id}" aria-current="${S.level === l.id}">${l.name}${S.stars[l.id] ? `<span class="stars">★ ${S.stars[l.id]}</span>` : ''}</button>`).join('');
}
function go(id) {
  const L = LEVELS.find(l => l.id === id) || LEVELS[0];
  S.level = L.id; save(); renderLevels(); clearFb(); clearAnswer(); setLog('');
  const keep = Q.extPlayed; Q = { extPlayed: keep };
  L.start();
  const cur = $('levels').querySelector('[aria-current=true]'); if (cur) cur.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
$('levels').onclick = e => { const b = e.target.closest('.lv'); if (b) go(b.dataset.id); };

const start = d => {
  if (d && typeof d.xp === 'number') Object.assign(S, d); else load();
  hud(); go(S.level);
};
window.claude?.hot?.snapshot?.(() => S);
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data ?? {});
}
