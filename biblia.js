/* Referencias bíblicas: las encuentra en el texto y abre el pasaje (RV1909, dominio público). */
const Biblia = (() => {
  const L = ['Génesis','Éxodo','Levítico','Números','Deuteronomio','Josué','Jueces','Rut','1 Samuel','2 Samuel','1 Reyes','2 Reyes','1 Crónicas','2 Crónicas','Esdras','Nehemías','Ester','Job','Salmos','Proverbios','Eclesiastés','Cantares','Isaías','Jeremías','Lamentaciones','Ezequiel','Daniel','Oseas','Joel','Amós','Abdías','Jonás','Miqueas','Nahúm','Habacuc','Sofonías','Hageo','Zacarías','Malaquías','Mateo','Marcos','Lucas','Juan','Hechos','Romanos','1 Corintios','2 Corintios','Gálatas','Efesios','Filipenses','Colosenses','1 Tesalonicenses','2 Tesalonicenses','1 Timoteo','2 Timoteo','Tito','Filemón','Hebreos','Santiago','1 Pedro','2 Pedro','1 Juan','2 Juan','3 Juan','Judas','Apocalipsis'];
  const na = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ');
  const IX = {}; L.forEach((n, i) => IX[na(n)] = i);
  Object.assign(IX, { salmo: 18, cantar: 21, 'cantar de los cantares': 21, 'hechos de los apostoles': 43, ruth: 7, ageo: 36, aggeo: 36, habacuc: 34, abacuc: 34, nahum: 33, 'lamentaciones de jeremias': 24 });
  const UNO = new Set([30, 56, 62, 63, 64]);
  const nom = Object.keys(IX).sort((a, b) => b.length - a.length);
  // acepta tildes opcionales
  const ac = s => s.replace(/[aeiou]/g, v => ({ a: '[aá]', e: '[eé]', i: '[ií]', o: '[oó]', u: '[uú]' })[v]).replace(/ /g, '\\s+');
  const V = '\\d{1,3}(?:\\s*[-–]\\s*\\d{1,3}(?::\\d{1,3})?)?', VS = V + '(?:\\s*,\\s*' + V + '(?![\\d:])(?!\\s*:))*';
  const CV = '\\d{1,3}:' + VS, FIN = '(?![\\d:])';
  const conV = new RegExp('(?<![A-Za-zÁÉÍÓÚáéíóúñ\\d])(' + nom.map(ac).join('|') + ')\\s+(' + CV + '(?:\\s*;\\s*(?:' + CV + '|\\d{1,3}' + FIN + '(?!\\s*[A-Za-zÁ])))*)', 'gi');
  const libre = new RegExp('(?<![A-Za-zÁÉÍÓÚáéíóúñ\\d])(' + nom.map(ac).join('|') + ')\\s+((?:' + CV + '|' + V + ')(?:\\s*[;,y]\\s*(?:' + CV + '|' + V + FIN + '(?!\\s*[A-Za-zÁ])))*)', 'gi');

  function partes(libro, resto) {
    const b = IX[na(libro)], out = [];
    for (const seg of resto.split(/\s*;\s*|\s+y\s+/)) {
      let m = seg.match(/^(\d+):(.+)$/s);
      if (m) {
        let c = +m[1];
        for (const r of m[2].split(',')) {
          let x = r.trim().match(/^(\d+)\s*[-–]\s*(\d+):(\d+)$/);
          if (x) { out.push({ b, c, a: +x[1], c2: +x[2], z: +x[3] }); continue; }
          x = r.trim().match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/); if (x) out.push({ b, c, a: +x[1], z: +(x[2] || x[1]) });
        }
      } else for (const r of seg.split(',')) {
        const x = r.trim().match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/); if (!x) continue;
        if (UNO.has(b)) out.push({ b, c: 1, a: +x[1], z: +(x[2] || x[1]) });
        else for (let c = +x[1]; c <= Math.min(+(x[2] || x[1]), +x[1] + 4); c++) out.push({ b, c, a: 1, z: 999 });
      }
    }
    return out;
  }
  function buscar(t, amplio) {
    const re = amplio ? libre : conV, r = []; let m; re.lastIndex = 0;
    while ((m = re.exec(t))) r.push({ i: m.index, f: m.index + m[0].length, t: m[0], p: partes(m[1], m[2]) });
    return r;
  }
  let datos = null;
  const cargar = async () => datos || (datos = await (await fetch('biblia.json')).json());
  async function texto(ps) {
    const B = await cargar(), out = [];
    for (const p of ps) {
      const cs = []; for (let c = p.c; c <= (p.c2 || p.c); c++) cs.push(c);
      for (const c of cs) {
        const vs = B[p.b] && B[p.b][c - 1]; if (!vs) continue;
        const a = c === p.c ? p.a : 1, z = c === (p.c2 || p.c) ? p.z : 999, todo = a === 1 && z >= vs.length;
        const sel = vs.map((x, i) => [i + 1, x]).filter(([n]) => n >= a && n <= z); if (!sel.length) continue;
        out.push({ b: p.b, c, tit: L[p.b] + ' ' + c + (todo ? '' : ':' + a + (Math.min(z, vs.length) > a ? '-' + Math.min(z, vs.length) : '')), vs: sel, todo });
      }
    }
    return out;
  }
  return { buscar, texto, L };
})();
