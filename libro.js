/* Lectura del libro que cada persona carga en su teléfono (PDF o EPUB).
   El libro se queda en el dispositivo: nunca se envía a ningún lado. */
const Libro = (() => {
  const DB = 'encuentro-libro';
  const abrir = () => new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('libro');
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  async function op(modo, f) {
    const db = await abrir();
    return new Promise((ok, no) => {
      const t = db.transaction('libro', modo), q = f(t.objectStore('libro'));
      t.oncomplete = () => { ok(q.result); db.close(); };
      t.onerror = t.onabort = () => { no(t.error); db.close(); };
    });
  }
  const guardar = l => op('readwrite', s => s.put(l, 'dtg'));
  const cargar = () => op('readonly', s => s.get('dtg'));
  const borrar = () => op('readwrite', s => s.delete('dtg'));

  const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const CAP = /^cap[ií]tulo\s+(\d{1,2})\s*(?:[—–\-:.]\s*(.*))?$/i;
  const LIDER = /(\.\s*){4,}/;

  /* ---------- armado común ---------- */
  function nuevo() {
    const caps = {}; let c = null;
    return {
      caps,
      get actual() { return c; },
      abre(n) { c = n; if (!caps[n] || caps[n].ps.length < 3) caps[n] = { ps: [], notas: {} }; else c = null; },
      cierra() { c = null; },
      parrafo(p) { if (c !== null && p.t.trim()) caps[c].ps.push(p); },
      nota(n, t) { if (c !== null && t) { const k = caps[c].notas; k[n] = k[n] && k[n] !== t ? k[n] + ' ' + t : t; } }
    };
  }
  function limpiar(p) {
    // quita las marcas [N] de página y guarda dónde empieza cada página impresa
    let t = '', n = [], g = [], i = 0;
    const pend = (p.n || []).slice();
    const re = /\s?\[(\d{1,3})\]\s?/g; let m; const cortes = [];
    while ((m = re.exec(p.t))) cortes.push([m.index, m.index + m[0].length, +m[1]]);
    const mapa = x => { let d = 0; for (const [a, b] of cortes) { if (x >= b) d += (b - a) - 1; else if (x > a) d += x - a; } return x - d; };
    for (const [a, b, pag] of cortes) { t += p.t.slice(i, a) + ' '; g.push([t.length, pag]); i = b; }
    t += p.t.slice(i);
    n = pend.map(([o, k]) => [Math.min(mapa(o), t.length), k]);
    const iz = t.length - t.trimStart().length;
    t = t.trim();
    return { t, n: n.map(([o, k]) => [Math.max(0, Math.min(o - iz, t.length)), k]), g: g.concat((p.g || []).map(([o, k]) => [mapa(o), k])).sort((a, c) => a[0] - c[0]).map(([o, k]) => [Math.max(0, Math.min(o - iz, t.length)), k]) };
  }
  function terminar(b, origen) {
    const caps = {}; let pag = null;
    for (let i = 0; i < 88; i++) {
      const c = b.caps[i]; if (!c) continue;
      const ps = c.ps.map(limpiar).filter(p => p.t);
      if (!ps.length) continue;
      const prim = ps.flatMap(p => p.g)[0];
      const ini = pag || (prim ? prim[1] - 1 : null);
      const ult = ps.flatMap(p => p.g).pop(); if (ult) pag = ult[1];
      caps[i] = { ps, notas: c.notas, ini };
    }
    const total = Object.keys(caps).filter(k => +k > 0).length;
    const palabras = Object.values(caps).reduce((a, c) => a + c.ps.reduce((x, p) => x + p.t.split(' ').length, 0), 0);
    return { v: 1, origen, caps, total, palabras };
  }

  /* ---------- PDF ---------- */
  async function dePDF(buf, avance) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js';
    const doc = await pdfjsLib.getDocument({ data: buf, isEvalSupported: false }).promise;
    const pags = []; const alt = {};
    for (let i = 1; i <= doc.numPages; i++) {
      const pg = await doc.getPage(i), tc = await pg.getTextContent();
      const its = tc.items.filter(x => x.str && x.str.trim() !== '' || x.str === ' ')
        .map(x => ({ s: x.str, x: x.transform[4], y: x.transform[5], h: Math.hypot(x.transform[2], x.transform[3]) || x.height, w: x.width }));
      for (const t of its) { const k = Math.round(t.h * 2) / 2; if (i > 5) alt[k] = (alt[k] || 0) + t.s.length; }
      pags.push(its); pg.cleanup();
      if (i % 10 === 0) { avance(i / doc.numPages * .9); }
    }
    await doc.destroy();
    const H = +(Object.entries(alt).sort((a, b) => b[1] - a[1])[0] || [12])[0];
    const b = nuevo(); let par = null, notaN = null, tituloAbierto = false, tit = '', prev = null, prefacioVisto = false;
    const cerrar = () => { if (par) { b.parrafo(par); par = null; } };
    for (const its of pags) {
      // líneas: agrupa por altura en la página; los superíndices se unen a su línea
      const ls = [];
      for (const t of its.filter(t => t.s.trim()).sort((a, c) => c.y - a.y)) {
        const l = ls.find(l => Math.abs(l.y - t.y) < H * .5);
        if (l) { l.its.push(t); if (t.h >= l.h) { l.h = t.h; l.y = t.y; } } else ls.push({ y: t.y, h: t.h, its: [t] });
      }
      ls.sort((a, c) => c.y - a.y);
      for (const l of ls) {
        l.its.sort((a, c) => a.x - c.x);
        const mk = l.its.filter(t => /^\s*\[\d{1,3}\]\s*$/.test(t.s)); if (mk.length && mk.length < l.its.length) { l.pg = mk.map(t => +t.s.replace(/\D/g, '')); l.its = l.its.filter(t => !mk.includes(t)); }
        l.t = ''; l.n = []; let fin = null;
        for (const t of l.its) {
          const esSup = t.h < l.h * .82 && /^\s*\d{1,3}\s*$/.test(t.s);
          if (esSup && l.t) { l.n.push([l.t.trimEnd().length, +t.s]); fin = t.x + t.w; continue; }
          if (esSup) { l.ini = +t.s; fin = null; continue; }
          if (fin !== null && t.x - fin > t.h * .12 && !/\s$/.test(l.t) && !/^\s/.test(t.s)) l.t += ' ';
          l.t += t.s; fin = t.x + t.w;
        }
        l.t = l.t.replace(/\u00ad/g, '-'); l.x = l.its[0].x; l.x2 = Math.max(...l.its.map(t => t.x + t.w));
      }
      const cuerpo = ls.filter(l => Math.abs(l.h - H) < H * .08 && l.t.length > 25);
      const cta = {}; cuerpo.forEach(l => { const k = Math.round(l.x); cta[k] = (cta[k] || 0) + 1; });
      const mg = +(Object.entries(cta).sort((a, c) => c[1] - a[1])[0] || [0])[0];
      const der = Math.max(0, ...cuerpo.map(l => l.x2));
      ls.forEach((l, k) => {
        const t = l.t.trim(); if (!t) return;
        if (/^(\d{1,4}|[ivxl\s]{1,9})$/i.test(t) && l.h <= H * 1.1) return;              // número de página suelto
        if ((k === 0 || k === ls.length - 1) && t.length < 90 && /^(\d{1,4}|[ivxl]+)\s+\D|\D\s+(\d{1,4}|[ivxl]+)$/i.test(t) && !CAP.test(t)) {
          const sep = ls[k ? k - 1 : k + 1], nt = norm(t.replace(/^\d+\s+|\s+\d+$/g, ''));
          if (/deseado de todas las gentes/.test(nt) || (tit && norm(tit).includes(nt)) || (nt && tit && nt.includes(norm(tit).slice(0, 14))) || (l.ini == null && l.h >= H * .93 && sep && Math.abs(sep.y - l.y) > H * 1.75)) return;  // encabezado de página
        }
        const m = t.match(CAP);
        if (m && !LIDER.test(t) && !/\s\d{1,3}$/.test(t) && l.h >= H * .98 && +m[1] >= 1 && +m[1] <= 87) {
          cerrar(); b.abre(+m[1]); tit = m[2] || ''; tituloAbierto = true; l.tit = true; prev = l; notaN = null; return;
        }
        if (l.h > H * 1.12) {
          if (tituloAbierto) { tit += ' ' + t; return; }
          cerrar();
          if (/^prefacio$/i.test(t) && !prefacioVisto) { b.abre(0); prefacioVisto = true; tit = 'Prefacio'; tituloAbierto = true; return; }
          if (/^(ap[eé]ndice|[ií]ndice|contenido|notas)/i.test(t)) { b.cierra(); return; }
          return;
        }
        if (/^(ap[eé]ndice|nota)s?$/i.test(t) && b.actual === 87) { cerrar(); b.cierra(); return; }
        if (LIDER.test(t)) { if (b.actual === 0) { cerrar(); b.cierra(); } return; }
        tituloAbierto = false;
        if (b.actual === null) return;
        if (l.h < H * .93) {                                                              // nota al pie
          const k2 = l.ini ?? (t.match(/^(\d{1,3})\s+(?=[A-ZÁÉÍÓÚ1-3])/) || [])[1];
          const tx = l.ini != null ? t : t.replace(/^\d{1,3}\s+(?=[A-ZÁÉÍÓÚ1-3])/, '');
          if (k2 != null) { notaN = +k2; b.nota(notaN, tx); } else if (notaN != null) b.nota(notaN, tx);
          return;
        }
        const sangria = l.x > mg + 5 && l.x < mg + 70;
        const corta = prev && !prev.tit && prev.der && prev.x2 < prev.der - 30 && /[.”»!?)]\s*$/.test(prev.t + '');
        if (!par || sangria || corta) { cerrar(); par = { t: '', n: [] }; }
        let base = par.t;
        if (base) { if (/[a-záéíóúñü]-$/i.test(base) && /^[a-záéíóúñü]/.test(t)) base = base.slice(0, -1); else if (!/—$/.test(base)) base += ' '; }
        const des = l.t.length - l.t.trimStart().length;
        l.n.forEach(([o, n]) => par.n.push([base.length + Math.max(0, o - des), n]));
        if (l.ini != null) par.n.push([par.t.length, l.ini]);
        if (l.pg) { par.g = par.g || []; l.pg.forEach(n => par.g.push([base.length, n])); }
        par.t = base + t; l.der = der; prev = l;
      });
    }
    cerrar(); avance(1);
    return terminar(b, 'pdf');
  }

  /* ---------- EPUB (un .epub es un .zip con páginas web) ---------- */
  async function zip(buf) {
    const d = new DataView(buf), u = new Uint8Array(buf), tx = new TextDecoder(); let e = buf.byteLength - 22;
    while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw Error('zip');
    let p = d.getUint32(e + 16, true); const n = d.getUint16(e + 10, true), f = {};
    for (let i = 0; i < n; i++) {
      const met = d.getUint16(p + 10, true), tam = d.getUint32(p + 20, true), ln = d.getUint16(p + 28, true), le = d.getUint16(p + 30, true), lc = d.getUint16(p + 32, true), o = d.getUint32(p + 42, true);
      f[tx.decode(u.subarray(p + 46, p + 46 + ln))] = async () => {
        const s = o + 30 + d.getUint16(o + 26, true) + d.getUint16(o + 28, true), raw = u.slice(s, s + tam);
        if (met === 0) return tx.decode(raw);
        return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      };
      p += 46 + ln + le + lc;
    }
    return f;
  }
  async function deEPUB(buf, avance) {
    const z = await zip(buf), px = (s, t) => new DOMParser().parseFromString(s, t);
    const rootf = px(await z['META-INF/container.xml'](), 'text/xml').querySelector('rootfile').getAttribute('full-path');
    const opf = px(await z[rootf](), 'text/xml'), dir = rootf.includes('/') ? rootf.replace(/[^/]+$/, '') : '';
    const man = {}; opf.querySelectorAll('manifest > item').forEach(i => man[i.getAttribute('id')] = decodeURIComponent(i.getAttribute('href')));
    const esp = [...opf.querySelectorAll('spine > itemref')].map(i => man[i.getAttribute('idref')]).filter(Boolean);
    const b = nuevo(); let k = 0;
    for (const h of esp) {
      const f = z[dir + h]; avance(++k / esp.length); if (!f) continue;
      const doc = px(await f(), 'text/html');
      for (const el of doc.body.querySelectorAll('h1,h2,h3,h4,p,blockquote,li')) {
        if (el.matches('li,blockquote') && el.querySelector('p')) continue;
        const t0 = el.textContent.replace(/\s+/g, ' ').trim(); if (!t0) continue;
        const m = t0.match(CAP);
        if (m && t0.length < 120 && !el.closest('nav,li') && !(el.querySelector('a[href]') && !/^H/.test(el.tagName))) { b.abre(+m[1]); continue; }
        if (/^H/.test(el.tagName)) { if (/^prefacio$/i.test(t0)) b.abre(0); else if (/^(ap[eé]ndice|[ií]ndice|notas)/i.test(t0)) b.cierra(); continue; }
        if (b.actual === null) continue;
        const nota = t0.match(/^\[?(\d{1,3})\]?[.\s]+(?=(?:[1-3]\s)?[A-ZÁÉÍÓÚ])/);
        if (nota && t0.length < 200 && b.caps[b.actual].ps.length) { b.nota(+nota[1], t0.slice(nota[0].length)); continue; }
        const p = { t: '', n: [] };
        const rec = nd => nd.childNodes.forEach(c => {
          if (c.nodeType === 3) p.t += c.nodeValue.replace(/\s+/g, ' ');
          else if (c.nodeType === 1) { const s = c.textContent.trim(); if ((c.tagName === 'SUP' || c.tagName === 'A') && /^\[?\d{1,3}\]?$/.test(s) && !/^\[\d+\]$/.test(s)) p.n.push([p.t.trimEnd().length, +s.replace(/\D/g, '')]); else if (c.tagName === 'BR') p.t += ' '; else rec(c); }
        });
        rec(el); p.t = p.t.replace(/\s*\{?\bDTG \d+\.\d+\}?\s*$/, ''); b.parrafo(p);
      }
    }
    return terminar(b, 'epub');
  }

  async function leer(file, avance) {
    const buf = await file.arrayBuffer(), u = new Uint8Array(buf, 0, 5), c = String.fromCharCode(...u);
    let l;
    if (c.startsWith('%PDF')) l = await dePDF(buf, avance);
    else if (c.startsWith('PK')) l = await deEPUB(buf, avance);
    else throw Error('formato');
    if (l.total < 60) throw Error('capitulos:' + l.total);
    return l;
  }
  return { leer, guardar, cargar, borrar };
})();
