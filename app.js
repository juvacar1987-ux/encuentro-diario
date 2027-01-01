'use strict';
const ENLACE = 'https://m.egwwritings.org/es/book/174/info';
const PDF_OFICIAL = 'https://media2.egwwritings.org/pdf/es_DTG(DA).pdf';
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const vista = $('#vista'), hoja = $('#hoja'), MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const I = {
  hoy: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M19 5l-1.4 1.4M6.4 17.6 5 19"/>',
  leer: '<path d="M12 6c-3-2-6-2.300-9-2v14c3-.3 6 0 9 2 3-2 6-2.300 9-2V4c-3-.3-6 0-9 2zM12 6v14"/>',
  caps: '<circle cx="5" cy="5" r="2"/><circle cx="5" cy="12" r="2"/><circle cx="5" cy="19" r="2"/><path d="M5 7v3M5 14v3M11 5h10M11 12h10M11 19h10"/>',
  avance: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 2v5M16 2v5M8 15l3 3 5-5"/>',
  frases: '<path d="M6 3h12v18l-6-5-6 5z"/>', conf: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  ok: '<path d="M4 12.500 9.500 18 20 6.500"/>', x: '<path d="M5 5l14 14M19 5 5 19"/>', izq: '<path d="M15 4 7 12l8 8"/>', copiar: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  comp: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.700 10.500 6.600-4M8.700 13.500l6.600 4"/>'
};
const ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;

/* ---------- estado ---------- */
const CLAVE = 'encuentro-v1';
let E = { ini: null, leidos: {}, marcas: [], pos: null, fs: 21, tema: 'claro', hitos: [], nombre: '' };
try { Object.assign(E, JSON.parse(localStorage.getItem(CLAVE) || '{}')); } catch { }
let sinGuardar = false;
function guardar() { try { localStorage.setItem(CLAVE, JSON.stringify(E)); } catch { if (!sinGuardar) { sinGuardar = true; avisar('Este teléfono no deja guardar tu avance. Revisa el espacio o sal del modo incógnito.'); } } }
function aplicar() {
  document.documentElement.style.setProperty('--fs', E.fs + 'px'); document.documentElement.dataset.tema = E.tema;
}
let libro = null, tab = 'hoy', capAct = null, mesAct = null;

/* ---------- fechas y avance ---------- */
const dia0 = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fecha = i => { const d = dia0(E.ini || '2027-01-01'); d.setDate(d.getDate() + i); return d; };
const fch = i => { const d = fecha(i); return d.getDate() + ' de ' + MES[d.getMonth()]; };
const hoyI = () => Math.round((dia0(iso(new Date())) - dia0(E.ini || '2027-01-01')) / 864e5);
const leido = i => !!E.leidos[i];
function cuenta() {
  const h = hoyI(); let n = 0, pend = [], ade = 0;
  for (let i = 0; i < 365; i++) { if (leido(i)) { n++; if (i > h) ade++; } else if (i < h) pend.push(i); }
  return { h, n, pend, ade, pc: n === 365 ? 100 : Math.min(99, Math.round(n / 3.65)), sig: Array.from({ length: 365 }, (_, i) => i).find(i => !leido(i)) };
}
const nomCap = c => c ? 'Capítulo ' + c : 'Prefacio';
const titDia = i => PLAN[i][0].map(c => c ? `Cap. ${c}: ${CAPS[c][0]}` : 'Prefacio').join(' · ');
/* partes: cada capítulo se reparte entre sus días según las páginas del plan */
const PARTES = (() => {
  const P = {}; PLAN.forEach(([cs, pg], i) => { const u = (pg.includes('–') ? 2 : 1) / cs.length; cs.forEach(c => (P[c] = P[c] || []).push({ d: i, u })); });
  for (const c in P) { const T = P[c].reduce((a, x) => a + x.u, 0); let s = 0; P[c].forEach(x => { s += x.u; x.f = s / T; }); } return P;
})();
const cortesDe = {};
function cortes(c) {
  if (cortesDe[c]) return cortesDe[c];
  const ps = libro.caps[c].ps, w = ps.map(p => p.t.length), T = w.reduce((a, b) => a + b, 0), out = []; let s = 0, k = 0, ini = 0;
  for (const x of PARTES[c]) {
    const meta = x.f * T;
    while (k < ps.length && s + w[k] / 2 <= meta + .01) s += w[k++];
    if (x === PARTES[c].at(-1)) k = ps.length;
    out.push({ d: x.d, a: ini, z: k }); ini = k;
  }
  return cortesDe[c] = out;
}

const ANIMO = [
  'No se trata de terminar un libro, sino de pasar tiempo con Jesús.', 'Unos minutos hoy con Jesús valen más que muchos planes para mañana.',
  'Lee despacio. Si una frase te toca el corazón, quédate en ella.', 'Antes de leer, pídele al Señor que te hable.',
  'Comparte hoy con alguien una idea de tu lectura.', 'Cada página es una oportunidad de conocerlo mejor.',
  'Si hoy tienes poco tiempo, lee un solo párrafo. Dios también usa lo poco.', 'Jesús no se cansa de esperarte. Aquí puedes seguir donde quedaste.',
  'Imagina que estás allí, entre la gente, viendo a Jesús.', 'Lo que lees en la mañana puede darte fuerzas en la tarde.',
  '¿Por quién puedes orar después de leer?', 'La constancia se construye un día a la vez.', 'Lee en familia: hoy puede leer otra persona en voz alta.',
  'Guarda una frase hoy. Dentro de unos meses te alegrará volver a leerla.'];

/* ---------- utilidades ---------- */
let tA; function avisar(t) { const a = $('#aviso'); a.textContent = t; a.classList.add('si'); clearTimeout(tA); tA = setTimeout(() => a.classList.remove('si'), 3200); }
async function copiar(t) {
  try { await navigator.clipboard.writeText(t); } catch { const x = document.createElement('textarea'); x.value = t; (hoja.open ? hoja : document.body).append(x); x.select(); document.execCommand('copy'); x.remove(); }
  avisar('Copiado');
}
async function compartir(t) { if (navigator.share) { try { await navigator.share({ text: t }); } catch (e) { if (e.name !== 'AbortError') copiar(t); } } else window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank'); }
function abrirHoja(tit, html) {
  hoja.innerHTML = `<div class="hj"><div class="tt"><h2>${esc(tit)}</h2><button class="ico" data-a="cerrar" aria-label="Cerrar">${ic('x')}</button></div>${html}</div>`;
  if (!hoja.open) hoja.showModal(); hoja.scrollTop = 0;
}
const cerrarHoja = () => hoja.open && hoja.close();
hoja.addEventListener('click', e => { if (e.target === hoja) cerrarHoja(); });
function refs(t, amplio) { let r = '', i = 0; for (const m of Biblia.buscar(t, amplio)) { r += esc(t.slice(i, m.i)) + `<span class="ref" role="button" tabindex="0" data-r="${esc(m.t)}">${esc(m.t)}</span>`; i = m.f; } return r + esc(t.slice(i)); }
async function verBiblia(txt, intro = '') {
  const ps = Biblia.buscar(txt, true).flatMap(m => m.p);
  let html = intro;
  try {
    const bl = await Biblia.texto(ps);
    html += bl.map(b => `<h3>${esc(b.tit)}</h3><div class="vers">${b.vs.map(([n, t]) => `<p><b>${n}</b>${esc(t)}</p>`).join('')}</div>${b.todo ? '' : `<button class="btn" data-a="capbib" data-r="${esc(Biblia.L[b.b] + ' ' + b.c)}">Leer ${esc(Biblia.L[b.b])} ${b.c} completo</button>`}`).join('');
    if (bl.length) html += '<p class="sv">Reina-Valera 1909</p>'; else if (!intro) html += '<p>No encontré ese pasaje. Búscalo en tu Biblia.</p>';
  } catch { html += '<p>La Biblia aún no se ha guardado en este teléfono. Abre la app una vez con internet.</p>'; }
  abrirHoja('Pasaje bíblico', html);
}

/* ---------- vistas ---------- */
const TABS = [['hoy', 'Hoy'], ['leer', 'Leer'], ['caps', 'Capítulos'], ['avance', 'Avance'], ['frases', 'Frases']];
function menu() { $('#menu').hidden = !E.ini; $('#menu').style.display = E.ini ? '' : 'none'; $('#menu').innerHTML = TABS.map(([k, n]) => `<button data-t="${k}" ${tab === k ? 'aria-current="page"' : ''}>${ic(k)}<span>${n}</span></button>`).join(''); }
function ir(t) {
  tab = t; $('#seleccion').hidden = true; cerrarHoja(); menu(); window.scrollTo(0, 0);
  ({ hoy: vHoy, leer: vLeer, caps: vCaps, avance: vAvance, frases: vFrases })[t]();
}
function vBien() {
  menu();
  vista.innerHTML = `<section class="bien"><img src="icono-192.png" alt=""><h1>Un encuentro diario con Jesús</h1>
  <p>Durante 2027, la iglesia en toda la División Interamericana lee <em>El Deseado de todas las gentes</em>, de Elena G. de White: la vida de Jesús, contada para conocerlo de cerca.</p>
  <p><b>¿Para qué?</b> Para fortalecer tu amistad con él y prepararte para hablar de él a otros en «Una Voz 27».</p>
  <p><b>¿Cómo?</b> Una o dos páginas al día. Aquí marcas lo que lees, guardas tus frases y repasas cada capítulo. Puedes adelantarte o ponerte al día cuando quieras.</p>
  <button class="btn ok" data-a="empezar" data-i="2027-01-01">Seguir las fechas del plan 2027</button>
  <button class="btn" data-a="empezar" data-i="${iso(new Date())}">Empezar hoy, a mi ritmo</button></section>`;
}
function vHoy() {
  const c = cuenta(), h = c.h, d = h < 0 ? 0 : Math.min(h, 364), y = new Date();
  // camino: 12 filas de meses desde la fecha de inicio
  let cam = ''; const f0 = fecha(0);
  if (f0.getDate() === 1 && f0.getMonth() === 0) { let i = 0; for (let m = 0; m < 12; m++) { const n = new Date(f0.getFullYear(), m + 1, 0).getDate(); for (let k = 0; k < 31; k++) { cam += k < n && i < 365 ? `<i class="${leido(i) ? 'l' : ''} ${i === h ? 'h' : ''}"></i>` : '<i class="x"></i>'; if (k < n) i++; } } }
  else for (let i = 0; i < 365; i++) cam += `<i class="${leido(i) ? 'l' : ''} ${i === h ? 'h' : ''}"></i>`;
  let estado;
  if (c.n === 365) estado = '';
  else if (c.pend.length) { const n = c.pend.length, s = Math.min(n, n > 14 ? 2 : 1), t = Math.ceil(n / s); estado = `<div class="tarj"><h2>${n === 1 ? 'Te falta 1 lectura' : `Te faltan ${n} lecturas`}</h2><p>${n === 1 ? 'Léela hoy junto con la del día y quedas al día.' : `Lee ${s === 1 ? 'una' : 'dos'} más por día y en ${t} días estarás al día. Jesús te espera sin afán.`}</p><button class="btn" data-a="dia" data-d="${c.pend[0]}">Leer la primera pendiente</button></div>`; }
  else estado = `<div class="tarj"><h2>${c.ade ? `Vas adelantado ${c.ade} ${c.ade === 1 ? 'día' : 'días'}` : leido(d) ? 'Estás al día' : 'Vas al día'}</h2><p>${c.ade ? 'Sigue disfrutando la lectura a tu ritmo.' : leido(d) ? 'Gracias por dedicarle este tiempo. Si quieres, sigue con la próxima lectura.' : 'Solo te queda la lectura de hoy.'}</p>${leido(d) && c.sig != null ? `<button class="btn" data-a="dia" data-d="${c.sig}">Seguir con la próxima lectura</button>` : ''}</div>`;
  const caps = PLAN[d][0], r = CAPS[caps.at(-1)];
  vista.innerHTML = `<header class="cab"><div class="arriba"><div><p>${y.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })}</p><h1>Un encuentro diario con Jesús</h1></div><button class="ico" data-a="conf" aria-label="Ajustes">${ic('conf')}</button></div>
  <div class="camino" role="img" aria-label="${c.n} de 365 lecturas completas">${cam}</div><div class="num"><b>${c.pc} %</b><span>${c.n} de 365 lecturas</span></div></header>
  <div class="pad">${c.n === 365 ? `<div class="tarj"><h2>¡Terminaste el libro!</h2><p>Un año de encuentros con Jesús. Que lo que conociste de él siga creciendo en ti y llegue a otros.</p><button class="btn ok" data-a="certif">Ver mi certificado</button></div>` : ''}
  <article class="tarj"><p class="sv">${h < 0 ? 'Tu primera lectura' : h > 364 ? 'Última lectura del plan' : 'La lectura de hoy'} · día ${d + 1}</p>
  ${caps.map(k => `<h2>${k ? k + '. ' : ''}${esc(CAPS[k][0])}</h2>`).join('')}<p class="idea">${esc(r[2])}</p>
  <p class="sv">${PARTES[caps[0]].length > 1 && caps.length === 1 ? `Parte ${PARTES[caps[0]].findIndex(x => x.d === d) + 1} de ${PARTES[caps[0]].length} · ` : ''}págs. ${PLAN[d][1]} en la edición del plan</p>
  <button class="btn p" data-a="dia" data-d="${d}">${ic('leer')} ${libro ? 'Leer' : 'Ver la lectura'}</button>
  <button class="btn ${leido(d) ? '' : 'ok'}" data-a="marcar" data-d="${d}">${leido(d) ? ic('ok') + ' Leída. Tocar para desmarcar' : 'Ya la leí'}</button></article>
  ${E.pos && libro ? `<button class="btn" style="margin-bottom:.9rem" data-a="seguir">Continuar donde quedé: ${nomCap(E.pos.c).toLowerCase()}</button>` : ''}
  ${libro ? '' : tarjLibro()}${estado}
  <p class="idea" style="text-align:center;padding:.6rem .5rem 1rem">${ANIMO[((h % ANIMO.length) + ANIMO.length) % ANIMO.length]}</p></div>`;
}
const tarjLibro = () => `<div class="tarj"><h2>Pon el libro en tu app</h2><p>Carga tu copia una sola vez. Después podrás leer, subrayar y seguir donde quedaste, sin internet.</p><button class="btn p" data-a="libro">Cargar el libro</button></div>`;
function hojaLibro() {
  abrirHoja(libro ? 'Tu libro' : 'Cargar el libro', `${libro ? `<p>Ya está en este teléfono: ${libro.total} de 87 capítulos.</p>` : ''}
  <p>Se hace una sola vez, con internet. Después lees sin conexión.</p>
  <button class="btn ok" data-a="bajar">Cargar el libro</button>
  <div id="amano" hidden><a class="btn p" href="${PDF_OFICIAL}" target="_blank" rel="noopener">1. Descargar el libro</a><p style="margin:.6rem 0">Cuando termine la descarga, vuelve aquí y toca el paso 2. Busca en <b>Descargas</b> el archivo <b>es_DTG(DA).pdf</b>.</p><button class="btn p" data-a="elegir">2. Elegir el libro descargado</button></div>
  <p class="sv" id="prog"></p><p class="sv">El libro queda guardado solo en tu teléfono, para tu uso personal. Si el enlace no abre, entra por la <a href="${ENLACE}" target="_blank" rel="noopener">página del libro</a>. También sirve un archivo EPUB.</p><button class="btn" data-a="elegir">Ya tengo el archivo</button>${libro ? '<button class="btn mal" data-a="borrarlibro">Quitar el libro de este teléfono</button>' : ''}`);
}
function vCaps() {
  vista.innerHTML = `<div class="sup"><h1>Capítulos</h1></div><p class="pad sv">Toca un capítulo para ver sus ideas principales.</p><ul class="lista">${CAPS.map((c, i) => { const P = PARTES[i], n = P.filter(x => leido(x.d)).length, ok = n === P.length; return `<li><button data-a="res" data-c="${i}"><span class="nn">${i || '·'}</span><span class="tx">${esc(c[0])}<small>${fch(P[0].d)}${ok ? ' · completo' : n ? ` · ${n} de ${P.length} lecturas` : ''}</small></span><span class="ck ${ok ? 'si' : ''}">${ic('ok')}</span></button></li>`; }).join('')}</ul>`;
}
function resumen(c) {
  const r = CAPS[c];
  abrirHoja((c ? c + '. ' : '') + r[0], `<p class="idea">${esc(r[2])}</p><p>Para leer en la Biblia: ${refs(r[1], true)}</p><h3>Ideas principales</h3><ol class="linea">${r[3].map(x => `<li>${esc(x)}.</li>`).join('')}</ol><h3>Para pensar</h3><p>${esc(r[4])}</p>
  <div class="fila"><button class="btn p" data-a="leercap" data-c="${c}">Leer el capítulo</button><button class="btn" data-a="compres" data-c="${c}">${ic('comp')} Compartir</button></div><p class="sv">Este resumen ayuda a repasar; no reemplaza la lectura.</p>`);
}
function vAvance() {
  const c = cuenta(), h = c.h, grupos = [];
  for (let i = 0; i < 365; i++) { const f = fecha(i), k = f.getFullYear() * 12 + f.getMonth(); let g = grupos.at(-1); if (!g || g.k !== k) grupos.push(g = { k, m: f.getMonth(), ds: [] }); g.ds.push(i); }
  if (mesAct === null || !grupos[mesAct]) mesAct = Math.max(0, grupos.findIndex(g => g.ds.includes(Math.min(Math.max(h, 0), 364))));
  const g = grupos[mesAct];
  vista.innerHTML = `<div class="sup"><h1>Mi avance</h1><button class="ico" data-a="conf" aria-label="Ajustes">${ic('conf')}</button></div><div class="pad" style="padding-bottom:0"><div class="tarj"><div class="tres"><div><b>${c.pc} %</b><span>leído</span></div><div><b>${c.pend.length}</b><span>pendientes</span></div><div><b>${c.ade}</b><span>adelantadas</span></div></div><div class="barra"><i style="width:${c.n / 3.65}%"></i></div>${c.n ? '<button class="btn" data-a="compav">' + ic('comp') + ' Compartir mi avance</button>' : ''}</div></div>
  <div class="meses">${grupos.map((x, i) => `<button data-a="mes" data-m="${i}" aria-pressed="${i === mesAct}">${MES[x.m][0].toUpperCase() + MES[x.m].slice(1)}</button>`).join('')}</div>
  <ul class="lista">${g.ds.map(i => `<li style="display:flex;align-items:center"><button data-a="dia" data-d="${i}" style="padding-right:.2rem"><span class="nn">${fecha(i).getDate()}</span><span class="tx">${esc(titDia(i))}<small>págs. ${PLAN[i][1]}${i === h ? ' · hoy' : !leido(i) && i < h ? ' · pendiente' : ''}</small></span></button><button data-a="marcar" data-d="${i}" aria-pressed="${leido(i)}" aria-label="Lectura del ${fch(i)}: ${leido(i) ? 'leída' : 'sin leer'}" style="width:auto;padding:.8rem 1rem"><span class="ck ${leido(i) ? 'si' : i < h ? 'pe' : ''}">${ic('ok')}</span></button></li>`).join('')}</ul>
  ${c.pend.length > 1 ? `<div class="pad"><button class="btn" data-a="hasta">Ya leí todo hasta ayer</button></div>` : ''}`;
  $('.meses [aria-pressed=true]').scrollIntoView({ inline: 'center', block: 'nearest' });
}
function grupos() { const G = {}; E.marcas.forEach(m => (G[m.g] = G[m.g] || []).push(m)); return Object.values(G).map(v => ({ ...v[0], t: v.map(x => x.t).join('\n') })).sort((a, b) => b.d - a.d); }
function vFrases() {
  const G = grupos();
  vista.innerHTML = `<div class="sup"><h1>Mis frases</h1></div><div class="pad"><button class="btn" style="margin-bottom:.9rem" data-a="nueva">Escribir una frase</button>${G.length ? G.map(m => `<article class="tarj frase ${m.k}"><blockquote>${esc(m.t)}</blockquote><p class="sv">${esc(cita(m))}</p><div class="fila"><button class="btn" data-a="cop" data-g="${m.g}">Copiar</button><button class="btn" data-a="com" data-g="${m.g}">Compartir</button>${m.p != null && libro ? `<button class="btn" data-a="irf" data-g="${m.g}">Ver en el libro</button>` : ''}<button class="btn mal" data-a="quitar" data-g="${m.g}">Quitar</button></div></article>`).join('') : '<div class="tarj"><h2>Aquí se guardan tus frases</h2><p>Cuando leas, mantén el dedo sobre el texto, ajusta la selección y toca un color. La frase aparecerá aquí para copiarla o compartirla.</p></div>'}</div>`;
}
const cita = m => `El Deseado de todas las gentes, ${m.c ? 'cap. ' + m.c : 'prefacio'}${m.pg ? ', p. ' + m.pg : ''}`;
const conCita = m => `«${m.t.replace(/^[«“]|[»”]$/g, '')}»\n— Elena G. de White, ${cita(m)}`;

/* ---------- lector ---------- */
function vLeer() {
  if (!libro) { const c = cuenta(); return vGuia(c.h < 0 ? 0 : !leido(Math.min(c.h, 364)) ? Math.min(c.h, 364) : (c.sig ?? 364)); }
  const c = cuenta(); if (E.pos) abrirCap(E.pos.c, E.pos); else abrirDia(c.sig ?? 0);
}
function vGuia(d) {
  const cs = PLAN[d][0];
  vista.innerHTML = `<div class="sup"><h1>Lectura del ${fch(d)}</h1></div><div class="pad"><div class="tarj"><p class="sv">En tu libro impreso o digital</p>${cs.map(c => `<h2>${c ? c + '. ' : ''}${esc(CAPS[c][0])}</h2><p>${PARTES[c].length > 1 ? `Parte ${PARTES[c].findIndex(x => x.d === d) + 1} de ${PARTES[c].length} del capítulo.` : 'Capítulo completo.'}</p><button class="btn" data-a="res" data-c="${c}">Ideas principales</button>`).join('')}<p class="sv">Págs. ${PLAN[d][1]} en la edición del plan. Si tu edición es otra, guíate por el capítulo.</p><button class="btn ${leido(d) ? '' : 'ok'}" data-a="marcar" data-d="${d}">${leido(d) ? ic('ok') + ' Leída' : 'Ya la leí'}</button></div>${libro ? `<button class="btn p" data-a="dia" data-d="${Math.min(d + 1, 364)}">Ir a la siguiente lectura</button>` : tarjLibro()}</div>`;
  vista.dataset.guia = d;
}
function abrirDia(d) {
  if (!libro) { tab = 'leer'; cerrarHoja(); menu(); window.scrollTo(0, 0); return vGuia(d); }
  const c = PLAN[d][0].find(k => libro.caps[k]); if (c == null) { tab = 'leer'; cerrarHoja(); menu(); window.scrollTo(0, 0); return vGuia(d); }
  const x = cortes(c).find(x => x.d === d); abrirCap(c, { p: x.a, arriba: x.a === 0 });
}
function trozos(p, ms, amplio) {
  // une marcas, referencias bíblicas y notas en un solo párrafo sin cambiar el texto
  const pts = new Set([0, p.t.length]), rf = Biblia.buscar(p.t, amplio); rf.forEach(r => { pts.add(r.i); pts.add(r.f); }); ms.forEach(m => { pts.add(m.s); pts.add(m.e); }); p.n.forEach(n => pts.add(n[0]));
  const o = [...pts].filter(x => x >= 0 && x <= p.t.length).sort((a, b) => a - b); let h = '';
  for (let i = 0; i < o.length; i++) {
    p.n.filter(n => n[0] === o[i]).forEach(n => h += `<sup class="n" role="button" tabindex="0" aria-label="Nota ${n[1]}" data-n="${n[1]}"></sup>`);
    if (i === o.length - 1) break;
    const a = o[i], z = o[i + 1]; if (a === z) continue; let t = esc(p.t.slice(a, z));
    const r = rf.find(r => r.i <= a && r.f >= z); if (r) t = `<span class="ref" role="button" tabindex="0" data-r="${esc(r.t)}">${t}</span>`;
    for (const m of ms) if (m.s <= a && m.e >= z) t = `<mark class="${m.k}" data-g="${m.g}">${t}</mark>`;
    h += t;
  }
  return h;
}
function marcasDe(c, i) {
  const t = libro.caps[c].ps[i].t;
  return E.marcas.filter(m => m.c === c && m.p === i && t.slice(m.s, m.e) === m.t);
}
function reubicar() { // si se carga otra versión del libro, busca de nuevo cada frase
  let cambio = false;
  for (const m of E.marcas) { if (m.p == null || !libro.caps[m.c]) continue; const ps = libro.caps[m.c].ps; if (ps[m.p] && ps[m.p].t.slice(m.s, m.e) === m.t) continue; const i = ps.findIndex(p => p.t.includes(m.t)); if (i >= 0) { m.p = i; m.s = ps[i].t.indexOf(m.t); m.e = m.s + m.t.length; cambio = true; } }
  if (cambio) guardar();
}
function corteHTML(x, c) {
  const cs = PLAN[x.d][0], otro = cs.find(k => k > c);
  if (otro && libro.caps[otro]) return `<div class="corte"><p>La lectura del ${fch(x.d)} sigue en el capítulo ${otro}.</p><button class="btn p" data-a="leercap" data-c="${otro}">Seguir al capítulo ${otro}</button></div>`;
  return `<div class="corte" data-dia="${x.d}"><p><b>Hasta aquí la lectura del ${fch(x.d)}</b></p><button class="btn ${leido(x.d) ? '' : 'ok'}" data-a="marcar" data-d="${x.d}">${leido(x.d) ? ic('ok') + ' Leída' : 'Ya la leí'}</button></div>`;
}
function abrirCap(c, pos) {
  if (!libro) { cerrarHoja(); return hojaLibro(); }
  if (!libro.caps[c]) { avisar('Ese capítulo no está en el archivo que cargaste.'); return; }
  tab = 'leer'; capAct = c; cerrarHoja(); menu();
  const L = libro.caps[c], ct = cortes(c); let h = '';
  ct.forEach(x => { for (let i = x.a; i < x.z; i++) h += `<p class="par" data-i="${i}">${trozos(L.ps[i], marcasDe(c, i), i === 0)}</p>`; h += corteHTML(x, c); });
  const sig = Object.keys(libro.caps).map(Number).find(k => k > c);
  vista.innerHTML = `<div class="sup"><button class="ico" data-t="caps" aria-label="Ver capítulos">${ic('caps')}</button><span class="t">${esc((c ? c + '. ' : '') + CAPS[c][0])}</span><button class="ico" data-a="menos" aria-label="Letra más pequeña" style="font-size:17px">A−</button><button class="ico" data-a="mas" aria-label="Letra más grande" style="font-size:22px">A+</button></div>
  <article class="cap"><p class="kk">${nomCap(c)}</p><h1>${esc(CAPS[c][0])}</h1>${h}<div style="font-family:Interfaz,sans-serif;font-size:1rem;display:grid;gap:.7rem"><button class="btn" data-a="res" data-c="${c}">Repasar las ideas principales</button>${sig != null ? `<button class="btn p" data-a="leercap" data-c="${sig}">Siguiente: ${esc(CAPS[sig][0])}</button>` : ''}</div></article>`;
  const el = pos && !pos.arriba && pos.p ? $(`.par[data-i="${pos.p}"]`) : null;
  if (el) { el.scrollIntoView(); window.scrollBy(0, pos.o || 0); } else window.scrollTo(0, 0);
  anotarPos();
}
function anotarPos() {
  if (tab !== 'leer' || !libro || capAct === null) return; const tope = $('.sup')?.getBoundingClientRect().bottom || 60;
  const el = [...document.querySelectorAll('.par')].find(p => p.getBoundingClientRect().bottom > tope + 8); if (!el) return;
  E.pos = { c: capAct, p: +el.dataset.i, o: 0 }; const r = el.getBoundingClientRect();
  const sp = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0; E.pos.o = Math.round(sp - r.top); guardar();
}
let tS; addEventListener('scroll', () => { clearTimeout(tS); tS = setTimeout(anotarPos, 250); }, { passive: true });
addEventListener('pagehide', anotarPos); document.addEventListener('visibilitychange', () => { if (document.hidden) anotarPos(); else if (E.ini && tab === 'hoy' && !hoja.open) vHoy(); });
function repintar(i) { const p = $(`.par[data-i="${i}"]`); if (p) p.innerHTML = trozos(libro.caps[capAct].ps[i], marcasDe(capAct, i), i === 0); }
function letra(n) {
  const el = tab === 'leer' && E.pos && $(`.par[data-i="${E.pos.p}"]`); E.fs = Math.max(16, Math.min(36, E.fs + n)); aplicar(); guardar(); if (el) el.scrollIntoView(); avisar('Tamaño de letra: ' + E.fs);
}

/* ---------- selección de texto ---------- */
let sel = null; const sb = $('#seleccion');
sb.innerHTML = [['am', 'Resaltar en amarillo'], ['ve', 'Resaltar en verde'], ['az', 'Resaltar en azul'], ['ro', 'Resaltar en rosado']].map(([k, n]) => `<button data-k="${k}" aria-label="${n}"><span class="pt ${k}"></span></button>`).join('') + `<button data-k="su" aria-label="Subrayar"><span class="pt su">S</span></button><button data-k="cop" aria-label="Copiar">${ic('copiar')}</button><button data-k="com" aria-label="Compartir">${ic('comp')}</button>`;
function leerSel() {
  const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return null; const r = s.getRangeAt(0), out = [];
  for (const p of document.querySelectorAll('.cap .par')) {
    if (!r.intersectsNode(p)) continue; const i = +p.dataset.i, T = libro.caps[capAct].ps[i].t, off = (n, o) => { const q = document.createRange(); q.selectNodeContents(p); q.setEnd(n, o); return q.toString().length; };
    let a = p.contains(r.startContainer) ? off(r.startContainer, r.startOffset) : 0, z = p.contains(r.endContainer) ? off(r.endContainer, r.endOffset) : T.length;
    while (a < z && /\s/.test(T[a])) a++; while (z > a && /\s/.test(T[z - 1])) z--; if (z > a) out.push({ p: i, s: a, e: z, t: T.slice(a, z) });
  }
  return out.length ? out : null;
}
document.addEventListener('selectionchange', () => { if (tab !== 'leer' || !libro) return; const x = leerSel(); if (x) { sel = x; sb.hidden = false; } else setTimeout(() => { if (getSelection().isCollapsed) { sb.hidden = true; sel = null; } }, 250); });
sb.addEventListener('pointerdown', e => e.preventDefault());
function pagina(c, i, o) { const L = libro.caps[c]; let g = L.ini; for (let k = 0; k <= i; k++) for (const [x, n] of L.ps[k].g) if (k < i || x <= o) g = n; return g; }
sb.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !sel) return; const k = b.dataset.k, pg = pagina(capAct, sel[0].p, sel[0].s);
  const m = { c: capAct, pg, t: sel.map(x => x.t).join('\n') };
  if (k === 'cop') copiar(conCita(m)); else if (k === 'com') compartir(conCita(m));
  else {
    const g = Date.now().toString(36); // una marca nueva reemplaza a la que esté exactamente debajo
    sel.forEach(x => { E.marcas = E.marcas.filter(y => !(y.c === capAct && y.p === x.p && y.s >= x.s && y.e <= x.e && y.k !== 'su' && k !== 'su')); E.marcas.push({ g, c: capAct, ...x, k, d: Date.now(), pg }); });
    guardar(); const ps = sel.map(x => x.p); getSelection().removeAllRanges(); ps.forEach(repintar); avisar('Guardada en Mis frases');
  }
  sb.hidden = true; sel = null;
});
function hojaMarca(g) {
  const m = grupos().find(x => x.g === g); if (!m) return;
  abrirHoja('Tu frase', `<p class="idea">${esc(m.t)}</p><p class="sv">${esc(cita(m))}</p><div class="fila" role="group" aria-label="Cambiar color">${['am', 've', 'az', 'ro', 'su'].map(k => `<button class="ico" style="background:#10272c" data-a="color" data-g="${g}" data-k="${k}" aria-label="${{ am: 'Amarillo', ve: 'Verde', az: 'Azul', ro: 'Rosado', su: 'Subrayado' }[k]}"><span class="pt ${k}" style="color:#fff">${k === 'su' ? 'S' : ''}</span></button>`).join('')}</div><div class="fila"><button class="btn" data-a="cop" data-g="${g}">Copiar</button><button class="btn" data-a="com" data-g="${g}">Compartir</button></div><button class="btn mal" data-a="quitar" data-g="${g}">Quitar la marca</button>`);
}

/* ---------- marcar lecturas ---------- */
function marcar(d) {
  if (leido(d)) delete E.leidos[d]; else E.leidos[d] = iso(new Date()); guardar();
  const y = window.scrollY;
  if (tab === 'hoy') vHoy(); else if (tab === 'avance') { const s = $('.meses').scrollLeft; vAvance(); $('.meses').scrollLeft = s; } else if (libro && $('.cap')) { const x = $(`.corte[data-dia="${d}"]`); if (x) { const t = document.createElement('div'); t.innerHTML = corteHTML({ d }, capAct); x.replaceWith(t.firstChild); } } else vGuia(d);
  window.scrollTo(0, y);
  if (!leido(d)) return;
  const c = cuenta(), hito = [100, 50, 75, 25].find(p => c.n >= Math.ceil(3.65 * p) && !E.hitos.includes(p));
  if (hito) { [25, 50, 75, 100].filter(p => p <= hito).forEach(p => E.hitos.includes(p) || E.hitos.push(p)); guardar(); return celebrar(hito); }
  const fin = PLAN[d][0].filter(k => PARTES[k].every(x => leido(x.d)));
  avisar(fin.length ? `¡Completaste ${fin.at(-1) ? 'el capítulo ' + fin.at(-1) : 'el prefacio'}! Repásalo en Capítulos.` : c.pend.length ? 'Muy bien. Cada lectura cuenta.' : 'Muy bien, vas al día.');
}
function celebrar(p) {
  const T = { 25: ['Una cuarta parte del camino', 'Ya caminaste con Jesús desde Belén hasta sus primeros años de ministerio. ¿Qué has descubierto de él?'], 50: ['Vas por la mitad', 'Has sido constante. Cuéntale a alguien qué ha significado para ti esta lectura, y anímalo a empezar.'], 75: ['Tres cuartas partes', 'Viene lo más profundo del libro: su entrega por ti. Lee sin afán y con el corazón abierto.'], 100: ['¡Terminaste!', 'Leíste todo el libro. Lo más valioso no es el número, sino el tiempo que pasaste con Jesús. Ahora compártelo: él vuelve pronto.'] }[p];
  abrirHoja(T[0], `<div class="barra"><i style="width:${p}%"></i></div><p class="idea">${T[1]}</p>${p === 100 ? '<button class="btn ok" data-a="certif">Ver mi certificado</button>' : '<button class="btn p" data-a="cerrar">Seguir leyendo</button>'}<button class="btn" data-a="compav">${ic('comp')} Compartir mi avance</button>`);
}
function certif() { abrirHoja('Tu certificado', `<label for="nom">Escribe tu nombre</label><input type="text" id="nom" maxlength="60" autocomplete="name" value="${esc(E.nombre)}"><button class="btn p" data-a="hacercert">Crear el certificado</button><div id="cz"></div>`); }
async function hacerCert() {
  const n = $('#nom').value.trim(); if (!n) { avisar('Escribe tu nombre primero'); return; } E.nombre = n; guardar();
  await Promise.all(['600 60px Lectura', 'italic 400 34px Lectura', '400 34px Interfaz'].map(f => document.fonts.load(f))); const k = document.createElement('canvas'); k.width = 1080; k.height = 1350; const x = k.getContext('2d');
  x.fillStyle = '#0b3f4a'; x.fillRect(0, 0, 1080, 1350); x.fillStyle = '#fff'; x.fillRect(40, 40, 1000, 1270); x.strokeStyle = '#f2b33d'; x.lineWidth = 8; x.strokeRect(64, 64, 952, 1222);
  const im = new Image(); im.src = 'icono-512.png'; await im.decode(); x.drawImage(im, 450, 130, 180, 180); x.textAlign = 'center';
  const ren = (t, y, f, col, an = 840, lh = 1.3) => { x.font = f; x.fillStyle = col; const s = parseInt(f.match(/(\d+)px/)[1]); let l = ''; for (const w of t.split(' ')) { if (x.measureText(l + w).width > an && l) { x.fillText(l.trim(), 540, y); y += s * lh; l = ''; } l += w + ' '; } x.fillText(l.trim(), 540, y); return y + s * lh; };
  let y = ren('Un encuentro diario con Jesús', 400, '600 52px Lectura', '#0b3f4a'); y = ren('Con gratitud a Dios, reconocemos a', y + 40, '400 34px Interfaz', '#4c6267'); y = ren(n, y + 50, '700 68px Lectura', '#16282c', 860, 1.15); y = ren('por completar la lectura de El Deseado de todas las gentes, de Elena G. de White', y + 20, '400 36px Interfaz', '#16282c'); ren('«Venid a mí todos los que estáis trabajados y cargados, que yo os haré descansar».', 1060, 'italic 400 34px Lectura', '#0e7c86', 760); ren('Mateo 11:28', 1170, '600 30px Interfaz', '#0e7c86'); ren(new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' }), 1240, '400 28px Interfaz', '#4c6267');
  k.toBlob(b => { const u = URL.createObjectURL(b); $('#cz').innerHTML = `<img src="${u}" alt="Certificado de ${esc(n)}" style="width:100%;border-radius:10px"><a class="btn" href="${u}" download="Certificado de lectura.png" style="margin-top:.8rem">Guardar la imagen</a>`; const f = new File([b], 'Certificado de lectura.png', { type: 'image/png' }); if (navigator.canShare?.({ files: [f] })) { const s = document.createElement('button'); s.className = 'btn p'; s.style.marginTop = '.8rem'; s.textContent = 'Compartir'; s.onclick = () => navigator.share({ files: [f] }).catch(() => { }); $('#cz').append(s); } });
}

/* ---------- ajustes ---------- */
let promptInst = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); promptInst = e; });
const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
function conf() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  abrirHoja('Ajustes', `<div class="op"><b>Tamaño de letra</b><div class="seg"><button data-a="menos" aria-label="Más pequeña">A−</button><button data-a="mas" aria-label="Más grande">A+</button></div></div>
  <div class="op"><b>Pantalla</b><div class="seg">${[['claro', 'Clara'], ['noche', 'Noche']].map(([k, n]) => `<button data-a="tema" data-k="${k}" aria-pressed="${E.tema === k}">${n}</button>`).join('')}</div></div>
  ${instalada() ? '' : `<h3>Instalar en el teléfono</h3>${promptInst ? '<button class="btn p" data-a="instalar">Instalar la app</button>' : `<p>${ios ? 'En Safari, toca el botón Compartir y luego «Agregar a inicio». Instálala antes de cargar el libro.' : 'En Chrome, toca los tres puntos y luego «Instalar app» o «Agregar a pantalla principal».'}</p>`}`}
  <h3>Libro y copia de seguridad</h3><button class="btn" data-a="libro">${libro ? 'Mi libro' : 'Cargar el libro'}</button><div class="fila"><button class="btn" data-a="sacar">Guardar una copia</button><button class="btn" data-a="meter">Recuperar una copia</button></div><p class="sv">La copia guarda tus lecturas y frases, para pasarlas a otro teléfono. El libro se carga aparte.</p>
  <h3>Fecha de inicio</h3><p>${E.ini === '2027-01-01' ? 'Sigues las fechas del plan 2027.' : 'Empezaste el ' + fch(0) + ' de ' + fecha(0).getFullYear() + '.'}</p><button class="btn" data-a="empezar" data-i="${E.ini === '2027-01-01' ? iso(new Date()) : '2027-01-01'}">${E.ini === '2027-01-01' ? 'Contar los 365 días desde hoy' : 'Usar las fechas del plan 2027'}</button>
  <h3>Sobre esta app</h3><p>Es gratuita y no recoge datos: todo queda en tu teléfono. No es una publicación oficial.</p><p class="sv">Plan de lectura: Ministerio de Publicaciones de la División Interamericana. Textos bíblicos: Reina-Valera 1909. Resúmenes escritos para esta app.</p>`);
}
function sacar() {
  const { ini, leidos, marcas, pos, fs, tema, hitos, nombre } = E, b = new Blob([JSON.stringify({ app: CLAVE, ini, leidos, marcas, pos, fs, tema, hitos, nombre })], { type: 'application/json' }), n = 'Copia Encuentro diario ' + iso(new Date()) + '.json', f = new File([b], n, { type: 'application/json' });
  if (navigator.canShare?.({ files: [f] })) { navigator.share({ files: [f] }).catch(e => { if (e.name !== 'AbortError') bajar(); }); } else bajar();
  function bajar() { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = n; a.click(); avisar('Copia guardada en Descargas'); }
}
$('#copia').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const x = JSON.parse(await f.text()); if (x.app !== CLAVE || !/^\d{4}-\d\d-\d\d$/.test(x.ini)) throw 0;
    const K = ['am', 've', 'az', 'ro', 'su'], ent = v => Number.isInteger(v);
    E.ini = x.ini; E.leidos = {}; for (const k in x.leidos) if (+k >= 0 && +k < 365) E.leidos[+k] = String(x.leidos[k]);
    E.marcas = (x.marcas || []).filter(m => ent(m.c) && m.c >= 0 && m.c < 88 && K.includes(m.k) && typeof m.t === 'string').map(m => ({ g: String(m.g).replace(/\W/g, ''), c: m.c, k: m.k, t: m.t, d: +m.d || 0, pg: ent(m.pg) ? m.pg : null, p: ent(m.p) ? m.p : null, s: +m.s || 0, e: +m.e || 0 }));
    E.pos = x.pos && ent(x.pos.c) && ent(x.pos.p) ? { c: x.pos.c, p: x.pos.p, o: +x.pos.o || 0 } : null; E.fs = Math.max(16, Math.min(36, +x.fs || 21)); E.tema = x.tema === 'noche' ? 'noche' : 'claro'; E.hitos = (x.hitos || []).filter(ent); E.nombre = String(x.nombre || '').slice(0, 60);
    if (libro) reubicar(); guardar(); aplicar(); ir('hoy'); avisar('Copia recuperada');
  } catch { avisar('Ese archivo no es una copia de esta app.'); }
});
$('#archivo').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) cargarArchivo(f); });
async function cargarArchivo(f) {
  const g = $('#prog'); const di = t => { if (g) g.textContent = t; };
  try {
    di('Abriendo el libro…');
    if (!window.pdfjsLib) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'pdf.min.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
    const l = await Libro.leer(f, p => di(`Preparando el libro: ${Math.round(p * 100)} %. No cierres la app.`));
    await Libro.guardar(l); navigator.storage?.persist?.(); libro = l; for (const k in cortesDe) delete cortesDe[k]; reubicar();
    const falta = Array.from({ length: 87 }, (_, i) => i + 1).filter(i => !l.caps[i]);
    abrirHoja('El libro está listo', `<p class="idea">${l.total} de 87 capítulos guardados en tu teléfono.</p>${falta.length ? `<p>No encontré: ${falta.join(', ')}. Prueba con el PDF oficial.</p>` : ''}<p>Para guardar una frase, mantén el dedo sobre el texto y toca un color.</p><button class="btn p" data-a="dia" data-d="${cuenta().sig ?? 0}">Empezar a leer</button>`);
  } catch (x) { di(''); const m = String(x && x.message || x); avisar(m === 'formato' ? 'Ese archivo no es PDF ni EPUB. Elige el que descargaste.' : m.startsWith('capitulos') ? 'Ese archivo no parece ser El Deseado de todas las gentes completo.' : m === 'zip' ? 'El archivo está incompleto. Descárgalo otra vez.' : 'No pude abrir el libro. Descárgalo otra vez e inténtalo de nuevo.'); console.error(x); }
}
/* Un solo toque: el teléfono de cada persona lo descarga del sitio oficial, si el sitio lo permite. */
async function bajarLibro() {
  const g = $('#prog'), b = $('[data-a=bajar]'); b.disabled = true; g.textContent = 'Descargando el libro de la página oficial…';
  try { const r = await fetch(PDF_OFICIAL); if (!r.ok) throw 0; const f = await r.blob(); b.disabled = false; await cargarArchivo(f); }
  catch { b.hidden = true; g.textContent = ''; $('#amano').hidden = false; avisar('La página oficial no dejó cargarlo de una vez. Sigue estos dos pasos.'); }
}

/* ---------- acciones ---------- */
const frase = g => grupos().find(x => x.g === g);
const A = {
  cerrar: cerrarHoja, conf, libro: hojaLibro, certif, hacercert: hacerCert, sacar, nueva() { abrirHoja('Escribir una frase', `<label for="ft">Frase</label><textarea id="ft" rows="4" maxlength="600"></textarea><label for="fc">Capítulo</label><select id="fc">${CAPS.map((c, i) => `<option value="${i}" ${i === (cuenta().h >= 0 ? PLAN[Math.min(cuenta().h, 364)][0][0] : 0) ? 'selected' : ''}>${i ? i + '. ' : ''}${esc(c[0])}</option>`).join('')}</select><button class="btn p" data-a="guardaf">Guardar la frase</button>`); },
  guardaf() { const t = $('#ft').value.trim(); if (!t) return avisar('Escribe la frase primero'); E.marcas.push({ g: Date.now().toString(36), c: +$('#fc').value, t, k: 'am', d: Date.now(), p: null }); guardar(); ir('frases'); avisar('Frase guardada'); },
  meter: () => $('#copia').click(), bajar: bajarLibro, elegir: () => $('#archivo').click(),
  async borrarlibro() { await Libro.borrar(); libro = null; cerrarHoja(); ir('hoy'); avisar('Libro quitado. Tus frases siguen guardadas.'); },
  empezar(b) { E.ini = b.dataset.i; mesAct = null; guardar(); ir('hoy'); },
  dia: b => abrirDia(+b.dataset.d), marcar: b => marcar(+b.dataset.d), seguir: () => abrirCap(E.pos.c, E.pos),
  res: b => resumen(+b.dataset.c), leercap: b => abrirCap(+b.dataset.c),
  compres(b) { const r = CAPS[+b.dataset.c]; compartir(`*${r[0]}*\n${r[2]}\n\n${r[3].map(x => '• ' + x).join('\n')}\n\nPara pensar: ${r[4]}\nBiblia: ${r[1]}\n\nPlan de lectura 2027: El Deseado de todas las gentes`); },
  compav() { const c = cuenta(); compartir(`Voy en el ${c.pc} % de El Deseado de todas las gentes (${c.n} de 365 lecturas). ¿Leemos juntos?\n${location.href.split(/[?#]/)[0]}`); },
  mes(b) { mesAct = +b.dataset.m; vAvance(); }, hasta() { const c = cuenta(); abrirHoja('¿Marcar todo hasta ayer?', `<p>Se marcarán como leídas ${c.pend.length} lecturas pendientes.</p><button class="btn p" data-a="hastasi">Sí, ya las leí</button><button class="btn" data-a="cerrar">Cancelar</button>`); },
  hastasi() { const c = cuenta(); c.pend.forEach(i => E.leidos[i] = iso(new Date())); guardar(); cerrarHoja(); vAvance(); avisar('Listo, quedaste al día'); },
  cop: b => copiar(conCita(frase(b.dataset.g))), com: b => compartir(conCita(frase(b.dataset.g))), irf(b) { const m = frase(b.dataset.g); abrirCap(m.c, { p: m.p }); },
  quitar(b) { const ps = E.marcas.filter(m => m.g === b.dataset.g); E.marcas = E.marcas.filter(m => m.g !== b.dataset.g); guardar(); cerrarHoja(); if (tab === 'frases') vFrases(); else ps.forEach(m => repintar(m.p)); avisar('Frase quitada'); },
  color(b) { E.marcas.forEach(m => { if (m.g === b.dataset.g) { m.k = b.dataset.k; if (m.c === capAct) repintar(m.p); } }); guardar(); cerrarHoja(); },
  mas: () => letra(1), menos: () => letra(-1), tema(b) { E.tema = b.dataset.k; aplicar(); guardar(); conf(); },
  async instalar() { promptInst.prompt(); await promptInst.userChoice; promptInst = null; cerrarHoja(); }, capbib: b => verBiblia(b.dataset.r)
};
function toque(e) {
  const r = e.target.closest('.ref'), s = e.target.closest('sup.n'), b = e.target.closest('[data-a]'), t = e.target.closest('[data-t]'), m = e.target.closest('mark');
  if (getSelection && !getSelection().isCollapsed && (r || s || m)) return;
  if (b) return A[b.dataset.a](b); if (t) return ir(t.dataset.t); if (r) return verBiblia(r.dataset.r);
  if (s) { const n = libro.caps[capAct].notas[s.dataset.n]; return n ? verBiblia(n, `<p class="sv">Nota ${esc(s.dataset.n)}: ${esc(n)}</p>`) : avisar('Esta nota no venía en el archivo.'); }
  if (m) hojaMarca(m.dataset.g);
}
document.addEventListener('click', toque);
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.ref,sup.n')) { e.preventDefault(); toque(e); } });

/* ---------- inicio ---------- */
(async () => {
  aplicar(); try { libro = await Libro.cargar() || null; } catch { }
  if (!E.ini) vBien(); else if (libro && E.pos) { ir('leer'); } else ir('hoy');
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
})();
