/* Film Bul — onboarding, taste profile, recommender, optional Gemini. All data stays on the device (localStorage). */
(function () {
'use strict';

/* ================= vocabulary ================= */
const GENRES = {
  aksiyon:['Aksiyon',''], macera:['Macera',''], komedi:['Komedi',''], dram:['Dram',''],
  bilimkurgu:['Bilimkurgu',''], fantastik:['Fantastik',''], gerilim:['Gerilim',''], gizem:['Gizem',''],
  suc:['Suç',''], korku:['Korku',''], romantik:['Romantik',''], animasyon:['Animasyon',''],
  aile:['Aile',''], biyografi:['Gerçek hikâye',''], tarih:['Tarih',''], savas:['Savaş',''],
  muzikal:['Müzik / Müzikal',''], spor:['Spor',''], western:['Western','']
};
// Faces that come to mind for each genre. Photos (img/g/<genre>-1.jpg, -2.jpg) are freely licensed; credits in img/g/credits.js.
const GENRE_ART = {
  aksiyon:['Jason Statham','Keanu Reeves'], macera:['Harrison Ford','Johnny Depp'], komedi:['Cem Yılmaz','Jim Carrey'],
  dram:['Al Pacino','Meryl Streep'], bilimkurgu:['Sigourney Weaver','Timothée Chalamet'], fantastik:['Ian McKellen','Daniel Radcliffe'],
  gerilim:['Anthony Hopkins','Jodie Foster'], gizem:['Daniel Craig','Benedict Cumberbatch'], suc:['Robert De Niro','Leonardo DiCaprio'],
  korku:['Vera Farmiga','Toni Collette'], romantik:['Julia Roberts','Ryan Gosling'], animasyon:['Hayao Miyazaki','Pete Docter'],
  aile:['Tom Hanks','Macaulay Culkin'], biyografi:['Rami Malek','Cillian Murphy'], tarih:['Russell Crowe','Mel Gibson'],
  savas:['Matt Damon','Andrew Garfield'], muzikal:['Hugh Jackman','Emma Stone'], spor:['Sylvester Stallone','Brad Pitt'],
  western:['Clint Eastwood','Jamie Foxx']
};
const MOODS = {
  eglenceli:['Kahkaha',''], duygusal:['Duygulanmak',''], dusundurucu:['Düşünmek',''], gergin:['Heyecan & gerilim',''],
  ilham:['İlham almak',''], romantik:['Romantizm',''], akilbukucu:['Kafa yakan sürprizler',''], rahat:['Huzur & keyif',''],
  epik:['Destansı bir his',''], karanlik:['Karanlık atmosfer',''], tuhaf:['Sıra dışı & tuhaf',''], nostaljik:['Nostalji','']
};
const REGION_OF = { tr:'yerli', en:'hollywood', ja:'asya', ko:'asya', zh:'asya', cmn:'asya', yue:'asya', hi:'asya', te:'asya', ta:'asya', ml:'asya', bn:'asya', th:'asya', id:'asya',
  fr:'avrupa', it:'avrupa', de:'avrupa', es:'avrupa', da:'avrupa', sv:'avrupa', ru:'avrupa', pl:'avrupa', nl:'avrupa', no:'avrupa', nb:'avrupa', fi:'avrupa', cs:'avrupa', hu:'avrupa', el:'avrupa', ro:'avrupa', pt:'dunya', fa:'dunya' };
const REGIONS = { yerli:['Türk filmleri',''], hollywood:['Hollywood / İngilizce',''], asya:['Asya (Kore, Japonya, Hindistan…)',''], avrupa:['Avrupa & Latin Amerika',''], dunya:['Dünya sineması (İran, Brezilya…)',''] };
const LANG = { tr:'Türkçe', en:'İngilizce', ja:'Japonca', ko:'Korece', zh:'Çince', hi:'Hintçe', te:'Telugu', fr:'Fransızca', it:'İtalyanca', de:'Almanca', es:'İspanyolca', da:'Danca', sv:'İsveççe', ru:'Rusça', pl:'Lehçe', pt:'Portekizce', fa:'Farsça' };
const ERAS = { klasik:['Klasikler (1980 öncesi)',''], e8090:["80'ler & 90'lar",''], e2000:["2000'ler",''], yeni:['Yeni filmler (2015+)',''] };
const eraOf = y => y < 1980 ? 'klasik' : y < 2000 ? 'e8090' : y < 2015 ? 'e2000' : 'yeni';
const AVOID = {
  kan:['Aşırı şiddet & kan',''], kork:['Korkutucu sahneler',''], hzn:['Çok hüzünlü filmler',''], uzun:['Uzun filmler (2.5 saat+)',''],
  sb:['Siyah-beyaz filmler',''], muzikal:['Müzikaller',''], animasyon:['Animasyon',''], altyazi:['Altyazı okumak',''], yet:['Yetişkin içerik','']
};

/* ================= storage ================= */
const KEY = 'filmbul.v1';
const blank = () => ({ v:1, profile:null, learned:{g:{},t:{},d:{},r:{},e:{}}, hist:[], settings:{key:'',model:''}, ai:null, created:Date.now() });
let S;
try { S = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || 'null') || {}); } catch (e) { S = blank(); }
S.learned = Object.assign({g:{},t:{},d:{},r:{},e:{}}, S.learned || {});
S.settings = Object.assign({ key:'', model:'', voice:true }, S.settings || {});
S.settings.key = String(S.settings.key || '').replace(/[^\x21-\x7E]|["'`<>]/g, '');
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

/* ================= catalog ================= */
const norm = s => (s || '').toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i').replace(/[^a-z0-9]+/g, ' ').trim();
const mkFilm = (r, id) => ({ id, tr:r[0], o:r[1], y:r[2], min:r[3], dir:r[4], lang:r[5], reg:REGION_OF[r[5]] || 'dunya',
  g:r[6].split(',').filter(Boolean), tags:r[7].split(',').filter(Boolean), pace:r[8], pop:r[9], blurb:r[10] || '', wtr:r[11] || '', wen:r[12] || '', imdb:r[13] || '', sc:r[14] || '',
  key:norm(r[1]) + '|' + r[2], ntr:norm(r[0]), no:norm(r[1]) });
// films.js: hand-written core catalog (ids f0..). films2.js: extended catalog from Wikidata (ids w0..), duplicates of the core skipped.
const CAT = (window.FILMS || []).map((r, i) => mkFilm(r, 'f' + i));
(function () {
  const seen = new Map(); CAT.forEach(f => [f.ntr, f.no].forEach(n => [-1, 0, 1].forEach(d => seen.set(n + '|' + (f.y + d), f))));
  (window.FILMS2 || []).forEach((r, i) => {
    const ks = [norm(r[0]), norm(r[1]), norm((r[12] || '').replace(/\s*\(.*\)$/, ''))].filter(Boolean).map(n => n + '|' + r[2]);
    const dup = ks.map(k => seen.get(k)).find(Boolean);
    // Same film as a hand-written entry: keep that entry, but borrow the Wikipedia titles, IMDb id and scores.
    if (dup) { if (!dup.imdb) Object.assign(dup, { wtr:r[11] || '', wen:r[12] || '', imdb:r[13] || '', sc:r[14] || '' }); return; }
    const f = mkFilm(r, 'w' + i); ks.forEach(k => seen.set(k, f)); CAT.push(f);
  });
})();
const byId = id => CAT.find(f => f.id === id);
function findFilm(q) {
  const n = norm(q); if (!n) return null;
  return CAT.find(f => f.ntr === n || f.no === n) || CAT.find(f => f.ntr.startsWith(n) || f.no.startsWith(n)) || null;
}
function searchFilms(q, lim) {
  const n = norm(q); if (n.length < 2) return [];
  const out = [];
  for (const f of CAT) { const s = (f.ntr.startsWith(n) || f.no.startsWith(n)) ? 2 : (f.ntr.includes(n) || f.no.includes(n)) ? 1 : 0; if (s) out.push([s, f]); }
  return out.sort((a, b) => b[0] - a[0] || b[1].pop - a[1].pop).slice(0, lim || 5).map(x => x[1]);
}

/* ================= helpers ================= */
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove('on'), Math.max(2300, t.length * 60)); }
function listTR(a) { a = a.filter(Boolean); return a.length < 2 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' ve ' + a[a.length - 1]; }
function hm(min) { if (!min) return ''; const h = Math.floor(min / 60), m = min % 60; return h ? (h + ' sa' + (m ? ' ' + m + ' dk' : '')) : m + ' dk'; }
function openExt(url) { const w = window.open(url, '_blank', 'noopener'); if (!w) location.href = url; }

/* ================= questions ================= */
const opts = (o) => Object.keys(o).map(k => ({ k, t:o[k][0], e:o[k][1] }));
const Q = [
  { id:'name', type:'text', title:'Adın', ph:'Adını yaz…', ask:'Merhaba! Sana nasıl hitap edelim?', sub:'4 kısa soruyla zevkini öğrenip sana göre filmler bulacağız.',
    bot:() => ['Merhaba! Ben Sine, kişisel film asistanın.', 'Seni biraz tanıyıp zevkine göre filmler bulacağım. Birkaç kısa soru soracağım, söz 2 dakikayı geçmeyecek.', 'Önce şunu sorayım: sana nasıl hitap edeyim?'] },
  { id:'genres', type:'multi', min:1, title:'Sevdiğin türler', q:'Hangi film türlerini seversin?', options:opts(GENRES), ask:'Hangi türleri seversin?', sub:'İstediğin kadar seç. En sevdiklerini önce seçersen daha iyi olur.',
    bot:p => [`Tanıştığıma çok memnun oldum ${p.name}! `, 'Hangi türleri seversin? İstediğin kadar seç; en sevdiklerini ilk seçersen daha iyi anlarım.'],
    react:v => v.includes('korku') ? 'Korku da var, cesursun! ' : v.includes('animasyon') ? 'Animasyon seven biri, zevkine şimdiden güvendim. ' : v.length > 5 ? 'Her şeye açıksın, harika. ' : 'Not aldım. ' },
  { id:'loved', type:'films', title:'Bayıldığın filmler', q:'En çok sevdiğin filmler', ask:'En sevdiğin 1-3 film hangisi?', sub:'Bize en çok bunlar yol gösterir. Aklına gelmezse geçebilirsin.',
    bot:() => ['Şimdi işin en eğlenceli kısmı: bayıldığın 1-3 filmi yazar mısın? ', 'Bana en çok bunlar yol gösterir. Aklına gelmezse geçebilirsin.'],
    react:v => v.length ? `Harika seçimler! "${v[0]}" bana çok şey anlattı. ` : 'Sorun değil, diğer cevaplarından da çıkarırım. ' },
  { id:'moods', type:'multi', min:1, title:'Aradığın his', q:'Film izlerken ne hissetmek istersin?', options:opts(MOODS),
    bot:() => ['Bir film izlerken genelde ne hissetmek istersin?'] },
  { id:'friday', type:'single', title:'Cuma akşamı', q:'Plansız bir cuma akşamı…',
    options:[{k:'cozy',t:'Battaniye, sıcak içecek, sakin bir akşam',e:''},{k:'social',t:'Arkadaşlarla kahkaha ve muhabbet',e:''},{k:'learn',t:'Kitap, belgesel; yeni bir şey öğrenmek',e:''},{k:'thrill',t:'Ani bir macera, hareket!',e:''}],
    bot:() => ['Biraz da kişiliğini tanıyayım. ', 'Plansız bir cuma akşamı… ne yaparsın?'] },
  { id:'ending', type:'single', title:'Film bitince', q:'Bir film bittiğinde en çok ne istersin?',
    options:[{k:'think',t:'Günlerce düşünmek, teoriler kurmak',e:''},{k:'cry',t:'Gözlerimin dolması',e:''},{k:'smile',t:'Yüzümde kocaman bir gülümseme',e:''},{k:'pulse',t:'Kalbimin hâlâ hızlı atması',e:''}],
    bot:() => ['Bir film bittiğinde en çok ne istersin?'] },
  { id:'world', type:'single', title:'Hayalindeki dünya', q:'Bir filmin içinde yaşayabilseydin…',
    options:[{k:'magic',t:'Büyülü, fantastik bir diyarda',e:''},{k:'space',t:'Uzak gelecekte, yıldızların arasında',e:''},{k:'past',t:'Eski zamanlarda, siyah-beyaz bir aşk hikâyesinde',e:''},{k:'now',t:'Bugün, tam da burada, gerçek hayatta',e:''}],
    bot:() => ['Son kişilik sorusu: bir filmin içinde yaşayabilseydin hangisini seçerdin?'] },
  { id:'pace', type:'single', title:'Tempo', q:'Nasıl bir tempo seversin?',
    options:[{k:'1',t:'Yavaş, sindire sindire',e:''},{k:'2',t:'Dengeli',e:''},{k:'3',t:'Hızlı ve sürükleyici',e:''},{k:'0',t:'Fark etmez',e:''}],
    bot:() => ['Güzel. Biraz da pratik sorular. ', 'Nasıl bir tempo seversin?'] },
  { id:'eras', type:'multi', min:0, title:'Dönem', q:'Hangi dönemin filmleri?', none:'Fark etmez', options:opts(ERAS),
    bot:() => ['Hangi dönemin filmlerini seversin? Fark etmiyorsa öyle söyle.'] },
  { id:'regions', type:'multi', min:0, title:'Dil & ülke', q:'Hangi sinemalar?', none:'Hepsi olur', options:opts(REGIONS),
    bot:() => ['Hangi ülkelerin sinemasından hoşlanırsın?'] },
  { id:'company', type:'single', title:'Kiminle izliyorsun', q:'Genelde kiminle izlersin?',
    options:[{k:'alone',t:'Yalnız',e:''},{k:'partner',t:'Sevgilimle / eşimle',e:''},{k:'family',t:'Ailecek, çocuklarla',e:''},{k:'friends',t:'Arkadaşlarla',e:''}],
    bot:() => ['Genelde kiminle izlersin?'] },
  { id:'gems', type:'single', title:'Popüler mi, keşif mi?', q:'Hangi tür önerileri seversin?',
    options:[{k:'pop',t:'Herkesin bildiği sağlam filmler',e:''},{k:'mix',t:'Karışık olsun',e:''},{k:'gem',t:'Az bilinen gizli hazineler',e:''}],
    bot:() => ['Popüler filmler mi, yoksa az bilinen gizli hazineler mi?'] },
  { id:'avoid', type:'multi', min:0, title:'Hoşlanmadıkların', q:'Önermememi istediklerin', none:'Hiçbiri, her şeye açığım', options:opts(AVOID), ask:'Görmek istemediğin bir şey var mı?', sub:'Bunları içeren filmleri hiç önermeyiz.',
    bot:() => ['Ve son olarak: kesinlikle görmek istemediğin şeyler var mı? '] }
];

/* ================= taste model ================= */
const FRIDAY = { cozy:{rahat:1.2,duygusal:.6,romantik:.4}, social:{eglenceli:1.4,gergin:.3}, learn:{dusundurucu:1.4,akilbukucu:.5}, thrill:{gergin:1.2,epik:.8} };
const ENDING = { think:{dusundurucu:1,akilbukucu:1.2}, cry:{duygusal:1.4,hzn:.4}, smile:{rahat:1,eglenceli:.8,ilham:.4}, pulse:{gergin:1.4,epik:.4} };
const WORLD = { magic:{g:{fantastik:1.2,animasyon:.4},t:{tuhaf:.5}}, space:{g:{bilimkurgu:1.3},t:{akilbukucu:.3}}, past:{g:{romantik:.5},t:{nostaljik:1.2,romantik:.4},e:'klasik'}, now:{g:{dram:.8},t:{dusundurucu:.3}} };

function tasteVector() {
  const p = S.profile || {}, L = S.learned;
  const g = {}, t = {};
  (p.genres || []).forEach((k, i) => g[k] = (g[k] || 0) + 3 - Math.min(i, 4) * 0.25);
  (p.moods || []).forEach(k => t[k] = (t[k] || 0) + 2.2);
  const add = (obj, m) => { for (const k in m) obj[k] = (obj[k] || 0) + m[k]; };
  if (FRIDAY[p.friday]) add(t, FRIDAY[p.friday]);
  if (ENDING[p.ending]) add(t, ENDING[p.ending]);
  if (WORLD[p.world]) { add(g, WORLD[p.world].g); add(t, WORLD[p.world].t); }
  for (const k in L.g) g[k] = (g[k] || 0) + L.g[k] * 1.4;
  for (const k in L.t) t[k] = (t[k] || 0) + L.t[k] * 1.2;
  return { g, t };
}

function lovedFilms() { return (S.profile && S.profile.lovedIds || []).map(byId).filter(Boolean); }
function sim(a, b) {
  let s = 0;
  a.g.forEach(x => { if (b.g.includes(x)) s += 1; });
  a.tags.forEach(x => { if (b.tags.includes(x) && !['kan','kork','sb','yet','aile'].includes(x)) s += 0.8; });
  if (a.dir === b.dir) s += 2.5;
  if (Math.abs(a.y - b.y) < 12) s += 0.3;
  return s;
}

function score(f, ctx) {
  const p = S.profile || {}, L = S.learned, why = [];
  let s = 0;
  // genres
  let gs = 0, topG = null, topGv = 0;
  f.g.forEach(k => { const v = ctx.tv.g[k] || 0; gs += v; if (v > topGv) { topGv = v; topG = k; } });
  s += gs / Math.sqrt(f.g.length);
  if (topG && (p.genres || []).includes(topG)) why.push({ w:topGv, k:'genre', v:topG });
  // moods / tags
  let ts = 0, topT = [];
  f.tags.forEach(k => { const v = ctx.tv.t[k] || 0; ts += v; if (v > 1.5 && MOODS[k]) topT.push([v, k]); });
  s += ts * 0.75;
  topT.sort((a, b) => b[0] - a[0]);
  if (topT.length) why.push({ w:topT[0][0], k:'mood', v:topT.slice(0, 2).map(x => x[1]) });
  // pace
  const pp = +p.pace || 0; if (pp) s -= Math.abs(f.pace - pp) * 1.3;
  // era
  const er = eraOf(f.y);
  if ((p.eras || []).length) { if (p.eras.includes(er)) s += 1.2; else s -= 2.2; }
  s += (L.e[er] || 0) * 0.8;
  // region / subtitles
  const av = p.avoid || [];
  if ((p.regions || []).length) { if (p.regions.includes(f.reg)) { s += 1; if (f.reg !== 'hollywood') why.push({ w:1.2, k:'region', v:f.reg }); } else s -= 2.6; }
  if (av.includes('altyazi') && f.lang !== 'tr' && f.lang !== 'en') s -= 7;
  s += (L.r[f.reg] || 0) * 0.9;
  // dislikes
  if (av.includes('kan') && f.tags.includes('kan')) s -= 7;
  if (av.includes('kork') && (f.tags.includes('kork') || f.g.includes('korku'))) s -= 7;
  if (av.includes('hzn') && f.tags.includes('hzn')) s -= 5;
  if (av.includes('uzun') && f.min >= 150) s -= 4;
  if (av.includes('sb') && f.tags.includes('sb')) s -= 6;
  if (av.includes('muzikal') && f.g.includes('muzikal')) s -= 5;
  if (av.includes('animasyon') && f.g.includes('animasyon')) s -= 6;
  if (av.includes('yet') && f.tags.includes('yet')) s -= 8;
  // company
  if (p.company === 'family') { if (f.tags.includes('aile')) { s += 2.5; why.push({ w:1.5, k:'family' }); } if (f.tags.includes('kan') || f.tags.includes('kork') || f.tags.includes('yet') || f.g.includes('korku')) s -= 9; }
  if (p.company === 'partner' && (f.g.includes('romantik') || f.tags.includes('romantik'))) { s += 1; why.push({ w:1.1, k:'partner' }); }
  if (p.company === 'friends' && (f.tags.includes('eglenceli') || f.tags.includes('gergin'))) s += 0.8;
  // popularity preference
  if (p.gems === 'gem') { s += (3 - f.pop) * 1.4; if (f.pop === 1) why.push({ w:1.3, k:'gem' }); }
  else if (p.gems === 'pop') s += (f.pop - 1) * 1.1;
  else s += (f.pop - 2) * 0.2;
  // similarity to loved films and to films liked later
  let best = null, bestS = 0;
  ctx.anchors.forEach(a => { if (a.id === f.id) return; const v = sim(f, a.f) * a.w; if (v > bestS) { bestS = v; best = a; } });
  s += bestS * 0.7;
  if (best && bestS >= 2.4) why.push({ w:bestS, k:'like', v:best.f, same:best.f.dir === f.dir, src:best.src });
  // director learning
  s += (L.d[f.dir] || 0) * 1.2;
  // session mood
  const sm = ctx.mood;
  if (sm) {
    const M = SESSION[sm];
    if (M.len) { if (f.min <= M.len) { s += 3; why.push({ w:9, k:'session', v:sm }); } else s -= 6; }
    else { let hit = 0; (M.g || []).forEach(k => { if (f.g.includes(k)) hit++; }); (M.t || []).forEach(k => { if (f.tags.includes(k)) hit++; }); if (hit) { s += 3.2 + hit; why.push({ w:9, k:'session', v:sm }); } else s -= 4; (M.no || []).forEach(k => { if (f.tags.includes(k) || f.g.includes(k)) s -= 3; }); }
  }
  return { s, why };
}
const SESSION = {
  gul:{ t:['eglenceli'], g:['komedi'], no:['hzn'], label:'Güldür beni', e:'' },
  agla:{ t:['duygusal','hzn'], label:'Biraz duygulanayım', e:'' },
  gerilim:{ t:['gergin'], g:['gerilim'], label:'Gerilim istiyorum', e:'' },
  dusun:{ t:['dusundurucu','akilbukucu'], label:'Düşündürsün', e:'' },
  hafif:{ t:['rahat','eglenceli'], no:['karanlik','kan','hzn'], label:'Hafif bir şey', e:'' },
  ask:{ t:['romantik'], g:['romantik'], label:'Romantik', e:'' },
  kisa:{ len:105, label:'Kısa olsun (≤105 dk)', e:'' }
};

function anchors() {
  const a = lovedFilms().map(f => ({ id:f.id, f, w:1, src:'loved' }));
  S.hist.forEach(h => { if (h.s === 'seen_like' || h.s === 'want') { const f = byId(h.id); if (f) a.push({ id:f.id, f, w:h.s === 'seen_like' ? 0.9 : 0.6, src:h.s }); } });
  return a;
}
function blocked() {
  const b = new Set(S.profile && S.profile.lovedIds || []);
  const recent = S.hist.filter(h => h.s === 'shown').slice(-80);
  S.hist.forEach(h => { if (h.s !== 'shown') b.add(h.id); });
  recent.forEach(h => b.add(h.id));
  return b;
}
function localPick(mood) {
  const ctx = { tv:tasteVector(), anchors:anchors(), mood };
  let block = blocked();
  let pool = CAT.filter(f => !block.has(f.id));
  if (pool.length < 8) { // ran out: forget the "shown" ones
    S.hist = S.hist.filter(h => h.s !== 'shown'); save(); block = blocked(); pool = CAT.filter(f => !block.has(f.id));
  }
  if (!pool.length) return null;
  const sc = pool.map(f => Object.assign({ f }, score(f, ctx))).sort((a, b) => b.s - a.s);
  const top = sc.slice(0, 10), mx = top[0].s;
  const ws = top.map(x => Math.exp((x.s - mx) / 1.6));
  let r = Math.random() * ws.reduce((a, b) => a + b, 0), ch = top[0];
  for (let i = 0; i < top.length; i++) { r -= ws[i]; if (r <= 0) { ch = top[i]; break; } }
  // a match percentage that feels honest: position of the score between the median and the best film overall
  const med = sc[Math.floor(sc.length / 2)].s;
  const pct = Math.round(clamp(72 + (ch.s - med) / Math.max(1, mx - med) * 26, 60, 98));
  return { f:ch.f, why:ch.why, pct, src:'local' };
}

function reasonText(r) {
  const p = S.profile, f = r.f;
  const parts = [], w = r.why.slice().sort((a, b) => b.w - a.w);
  const used = new Set();
  for (const x of w) {
    if (used.has(x.k) || parts.length >= 2) continue; used.add(x.k);
    if (x.k === 'session') {
      const M = SESSION[x.v];
      parts.push(x.v === 'kisa' ? `Bu akşam kısa bir şey istedin; ${hm(f.min)} ile tam kıvamında.` : pick([`"${M.label}" dedin, bu film tam o modda.`, `Bu akşamki "${M.label.toLowerCase()}" isteğine birebir uyuyor.`]));
    } else if (x.k === 'like') {
      const n = x.v.tr;
      if (x.same) parts.push(x.src === 'loved' ? `"${n}" filmini sevdiğini söylemiştin; bu da aynı yönetmenin (${f.dir}) elinden çıkma.` : `"${n}" filmini beğenmiştin; bu da ${f.dir} imzalı.`);
      else parts.push(x.src === 'loved' ? pick([`"${n}" filmine bayıldıysan, bu da aynı damardan geliyor.`, `"${n}" sevgini hesaba kattım: ruhu çok benzer.`]) : `Son beğendiğin "${n}" ile aynı tadı taşıyor.`);
    } else if (x.k === 'genre') {
      parts.push(pick([`${GENRES[x.v][0]} sevdiğini biliyorum ve bu türün en iyi örneklerinden biri.`, `Favori türlerinden ${GENRES[x.v][0].toLowerCase()} tarafında güçlü bir seçim.`]));
    } else if (x.k === 'mood') {
      const ms = x.v.map(k => MOODS[k][0].toLowerCase());
      parts.push(pick([`Film izlerken ${listTR(ms)} istediğini söylemiştin; bu film tam olarak bunu veriyor.`, `Aradığın ${listTR(ms)} duygusunu fazlasıyla yaşatacak.`]));
    } else if (x.k === 'region') {
      parts.push(`${REGIONS[x.v][0].replace(/ \(.*\)/, '')} sinemasına açık olduğun için listene güzel bir katkı.`);
    } else if (x.k === 'family') {
      parts.push('Ailecek, gönül rahatlığıyla izleyebileceğiniz bir film.');
    } else if (x.k === 'partner') {
      parts.push('Sevdiğinle izlemek için tam bir akşam filmi.');
    } else if (x.k === 'gem') {
      parts.push('Az bilinen bir hazine; keşfetmeyi sevdiğin için seçtim.');
    }
  }
  if (!parts.length) parts.push(pick(['Profilindeki zevk dengesine en çok uyan filmlerden biri.', 'Cevaplarından çıkardığım zevk haritanın tam ortasında duruyor.']));
  return parts.join(' ');
}

/* learning from feedback */
function learn(f, amt) {
  if (!f) return;
  const L = S.learned, c = (o, k, v) => o[k] = clamp((o[k] || 0) + v, -4, 4);
  f.g.forEach(k => c(L.g, k, 0.55 * amt));
  f.tags.forEach(k => { if (MOODS[k]) c(L.t, k, 0.4 * amt); });
  if (f.dir) c(L.d, f.dir, 0.9 * amt);
  if (f.reg) c(L.r, f.reg, 0.25 * amt);
  if (f.y) c(L.e, eraOf(f.y), 0.2 * amt);
}

/* ================= persona ================= */
const TRAITS = [
  { k:'duygu', n:'Duygusallık', e:'', t:{duygusal:1,hzn:1,romantik:.8,ilham:.5}, g:{dram:.6,romantik:.6} },
  { k:'adrenalin', n:'Adrenalin', e:'', t:{gergin:1,epik:.6}, g:{aksiyon:.8,gerilim:.8,korku:.7,savas:.4} },
  { k:'zihin', n:'Merak & zekâ', e:'', t:{dusundurucu:1,akilbukucu:1}, g:{gizem:.8,bilimkurgu:.6,suc:.3} },
  { k:'nese', n:'Neşe', e:'', t:{eglenceli:1,rahat:.8}, g:{komedi:1,aile:.5,animasyon:.3} },
  { k:'hayal', n:'Hayal gücü', e:'', t:{tuhaf:1,epik:.5}, g:{fantastik:1,animasyon:.7,bilimkurgu:.5,macera:.5} },
  { k:'nostalji', n:'Nostalji', e:'', t:{nostaljik:1}, g:{tarih:.5,western:.6,biyografi:.3} }
];
const ARCH = {
  duygu:{ n:'Duygusal Hikâye Avcısı', e:'', d:'Bir filmden en çok, karakterlerle bağ kurmayı ve kalbine dokunan anları istiyorsun. Seni etkileyen sahneler günlerce aklında kalır; iyi bir hikâye senin için her şeyden önce gelir.' },
  adrenalin:{ n:'Adrenalin Tutkunu', e:'', d:'Ekrana yapıştıran tempo, keskin gerilim ve son saniyeye kadar süren heyecan senin dilin. Sıkıcı anlara tahammülün yok; iyi bir film seni koltuğun ucuna oturtmalı.' },
  zihin:{ n:'Bulmaca Çözücü', e:'', d:'Filmleri izlemekle kalmıyor, çözüyorsun. Katmanlı hikâyeler, ters köşeler ve sonrasında saatlerce konuşulacak sorular seni mutlu ediyor.' },
  nese:{ n:'Neşe Kaynağı', e:'', d:'Film senin için keyif, kahkaha ve iyi hissettiren bir kaçış. Sıcak karakterler ve yüzünde gülümsemeyle biten hikâyeler tam sana göre.' },
  hayal:{ n:'Hayalperest Kâşif', e:'', d:'Bilmediğin dünyalara yolculuk etmeyi seviyorsun. Büyü, uzay, sıra dışı fikirler… Ne kadar yaratıcı, o kadar iyi.' },
  nostalji:{ n:'Nostalji Ruhlu Sinefil', e:'', d:'Eski filmlerin büyüsüne, klasiklerin zamansız tadına ve geçmişin hikâyelerine karşı özel bir zaafın var. Sinemayı bir miras gibi seviyorsun.' }
};
const SECOND = {
  duygu:'Bunu derin bir duygusallıkla dengeliyorsun.', adrenalin:'Ama bir dozda heyecan da şart.', zihin:'Yanında da düşündüren, zekice kurgulara bayılıyorsun.',
  nese:'Yine de araya biraz mizah girmeli.', hayal:'Bir de hayal gücünü zorlayan, sıra dışı fikirlere bayılıyorsun.', nostalji:'Eski zamanların büyüsüne de ayrı bir zaafın var.'
};
function persona() {
  const tv = tasteVector(), p = S.profile || {};
  const raw = {};
  TRAITS.forEach(T => { let v = 0; for (const k in T.t) v += (tv.t[k] || 0) * T.t[k]; for (const k in T.g) v += (tv.g[k] || 0) * T.g[k]; raw[T.k] = Math.max(0, v); });
  if ((p.eras || []).includes('klasik')) raw.nostalji += 2.5;
  if ((p.eras || []).includes('e8090')) raw.nostalji += 1.2;
  const mx = Math.max(1, ...Object.values(raw));
  const vals = TRAITS.map(T => ({ T, v:Math.round(18 + raw[T.k] / mx * 80) }));
  const sorted = vals.slice().sort((a, b) => b.v - a.v);
  const a = sorted[0].T.k, b = sorted[1].T.k;
  const A = ARCH[a];
  let d = A.d + ' ' + SECOND[b];
  const ex = [];
  if (p.gems === 'gem') ex.push('Herkesin bildiği filmler yerine gizli hazineleri keşfetmeyi seviyorsun.');
  if (+p.pace === 1) ex.push('Acelesi olmayan, sindirilerek izlenen filmlerden hoşlanıyorsun.');
  if (+p.pace === 3) ex.push('Tempo düşerse ilgin dağılabiliyor.');
  if (ex.length) d += ' ' + ex[0];
  return { name:A.n, e:A.e, desc:d, vals, top:a, second:b };
}

/* ================= Gemini (optional, user's own free key) ================= */
const API = 'https://generativelanguage.googleapis.com/v1beta/';
// Pasted keys often carry invisible characters (zero-width space, line breaks, quotes). Any of them makes fetch() throw before
// the request leaves the device, which used to be reported as "no internet". Keys only ever contain these characters.
// Keep every visible ASCII character (newer key formats may contain dots etc.); drop spaces, line breaks, invisible and non-ASCII characters and quotes.
const cleanKey = s => String(s || '').replace(/[^\x21-\x7E]|["'`<>]/g, '');
async function gfetch(path, body, ms) {
  const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), ms || 30000);
  try {
    let r;
    try {
      r = await fetch(API + path, { method:body ? 'POST' : 'GET', headers:Object.assign({ 'x-goog-api-key':cleanKey(S.settings.key) }, body ? { 'Content-Type':'application/json' } : {}), body:body ? JSON.stringify(body) : undefined, signal:ctl.signal });
    } catch (e) {
      const err = new Error(ctl.signal.aborted ? 'TIMEOUT' : navigator.onLine === false ? 'OFFLINE' : 'NET ' + (e && e.message || ''));
      err.code = ctl.signal.aborted ? 'timeout' : navigator.onLine === false ? 'offline' : 'net'; throw err;
    }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const err = new Error((j.error && j.error.message) || ('HTTP ' + r.status)); err.status = r.status; throw err; }
    return j;
  } finally { clearTimeout(tm); }
}
// Turkish, human explanation of a Gemini failure.
function aiErr(e) {
  const m = (e && e.message) || '', st = e && e.status;
  if (e && e.saved) return m;
  if (e && e.code === 'offline') return 'Cihaz internete bağlı değil.';
  if (e && e.code === 'timeout') return 'Google çok geç cevap verdi. Biraz sonra tekrar dene.';
  if (e && e.code === 'net') return 'Google\'ın sunucusuna ulaşılamadı. İnternetin varsa bir güvenlik duvarı, VPN ya da reklam engelleyici "generativelanguage.googleapis.com" adresini engelliyor olabilir.';
  if (/key not valid|API_KEY_INVALID|API key/i.test(m) || st === 400 && /key/i.test(m)) return 'Anahtar geçersiz. aistudio.google.com/apikey sayfasından anahtarı yeniden kopyalayıp yapıştır.';
  if (st === 403 || /permission|denied|disabled/i.test(m)) return 'Bu anahtarın Gemini\'yi kullanma izni yok. AI Studio\'da yeni bir anahtar oluşturmayı dene. (' + m.slice(0, 80) + ')';
  if (st === 429 || /quota|exhausted/i.test(m)) return 'Ücretsiz kullanım sınırı doldu. Bir dakika sonra tekrar dene.';
  if (/location|region|country/i.test(m)) return 'Gemini bulunduğun bölgede bu anahtarla kullanılamıyor.';
  if (st >= 500) return 'Google tarafında geçici bir sorun var. Biraz sonra tekrar dene.';
  return m.slice(0, 160) || 'Bilinmeyen hata';
}
async function pickModel() {
  const j = await gfetch('models?pageSize=200');
  const ms = (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace('models/', ''));
  const cand = ms.filter(n => /^gemini-[\d.]+-flash$/.test(n)).sort((a, b) => parseFloat(b.slice(7)) - parseFloat(a.slice(7)));
  const alt = ms.filter(n => /^gemini-.*flash/.test(n) && !/(image|tts|audio|live|thinking|exp|preview|lite)/.test(n));
  const lite = ms.filter(n => /^gemini-[\d.]+-flash-lite$/.test(n)).sort((a, b) => parseFloat(b.slice(7)) - parseFloat(a.slice(7)));
  // Fallback order used when a model is slow or unavailable.
  S.settings.models = [...new Set([...cand, ...alt, ...lite])].slice(0, 5);
  const m = cand[0] || alt[0] || ms.find(n => /^gemini/.test(n));
  if (!m) throw new Error('Uygun model bulunamadı');
  S.settings.model = m; save(); return m;
}
// Low thinking for snappy replies; dropped automatically if the model rejects the setting.
let noThinkCfg = false;
function thinkCfg(m) { if (noThinkCfg) return null; if (/^gemini-2\.5-flash/.test(m)) return { thinkingBudget:0 }; if (/^gemini-[3-9]/.test(m)) return { thinkingLevel:'low' }; return null; }
async function gcall(body, ms) {
  let m = S.settings.model || await pickModel();
  const send = mm => { const b = JSON.parse(JSON.stringify(body)); const tc = thinkCfg(mm); if (tc) b.generationConfig = Object.assign({}, b.generationConfig, { thinkingConfig:tc }); return gfetch('models/' + mm + ':generateContent', b, ms); };
  let j;
  try { j = await send(m); }
  catch (e) {
    if (/not found|not supported/i.test(e.message)) { S.settings.model = ''; m = await pickModel(); j = await send(m); }
    else if (/thinking/i.test(e.message) && !noThinkCfg) { noThinkCfg = true; j = await send(m); }
    else if (e.code === 'timeout' || e.status === 503 || e.status === 500 || e.status === 429) {
      // That model is slow or busy: try the next one and remember it if it answers.
      const next = (S.settings.models || []).find(x => x !== m);
      if (!next) throw e;
      j = await send(next); S.settings.models = [next, ...(S.settings.models || []).filter(x => x !== next)]; S.settings.model = next; save();
    }
    else throw e;
  }
  const txt = (((j.candidates || [])[0] || {}).content || {}).parts ? j.candidates[0].content.parts.filter(x => !x.thought).map(x => x.text || '').join('') : '';
  const s = txt.replace(/^```(json)?/i, '').replace(/```\s*$/, '').trim();
  if (s.indexOf('{') < 0) throw new Error('Boş cevap geldi');
  return JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1));
}
// Save a key only after a real round trip works; the previous key is kept if the new one fails.
async function connectKey(v) {
  const old = { key:S.settings.key, model:S.settings.model };
  S.settings.key = cleanKey(v); S.settings.model = '';
  // 1) The models list proves the key is valid (fast). A wrong key fails here and the old one is kept.
  try { await pickModel(); }
  catch (e) { S.settings.key = old.key; S.settings.model = old.model; save(); throw e; }
  save();
  // 2) Find a model that actually answers quickly; the key stays saved even if all are busy right now.
  let last = null;
  for (const m of (S.settings.models || [S.settings.model]).slice(0, 4)) {
    try {
      const b = { contents:[{ role:'user', parts:[{ text:'Yalnızca şu JSON\'u döndür: {"ok":true}' }] }], generationConfig:{ temperature:0, responseMimeType:'application/json' } };
      const tc = thinkCfg(m); if (tc) b.generationConfig.thinkingConfig = tc;
      await gfetch('models/' + m + ':generateContent', b, 20000);
      S.settings.model = m; S.settings.models = [m, ...S.settings.models.filter(x => x !== m)]; save();
      return m;
    } catch (e) {
      last = e;
      if (/thinking/i.test(e.message) && !noThinkCfg) { noThinkCfg = true; }
      else if (!(e.code === 'timeout' || e.status >= 500 || e.status === 429 || /not found|not supported/i.test(e.message))) break;
    }
  }
  const err = new Error('Anahtarın doğru ve kaydedildi, ama Google şu an cevap vermedi: ' + aiErr(last));
  err.saved = true; throw err;
}
function gemini(prompt, temp) {
  return gcall({ contents:[{ role:'user', parts:[{ text:prompt }] }], generationConfig:{ temperature:temp == null ? 1 : temp, responseMimeType:'application/json' } });
}
function profileText() {
  const p = S.profile, L = S.learned, per = persona();
  const lab = (o, ks) => (ks || []).map(k => o[k] ? o[k][0] : k).join(', ');
  const qa = id => { const q = Q.find(x => x.id === id); const o = (q.options || []).find(x => x.k === p[id]); return o ? o.t : '-'; };
  const top = (o, n, sgn) => Object.entries(o).filter(x => sgn > 0 ? x[1] > 0.5 : x[1] < -0.5).sort((a, b) => sgn * (b[1] - a[1])).slice(0, n).map(x => x[0]);
  return [
    `Adı: ${p.name}`, `Film kişiliği: ${per.name}`,
    `Sevdiği türler: ${lab(GENRES, p.genres)}`, `Bayıldığı filmler: ${(p.loved || []).join(', ') || '-'}`,
    `İzlerken istediği his: ${lab(MOODS, p.moods)}`, `Cuma akşamı: ${qa('friday')}`, `Film bitince: ${qa('ending')}`, `Hayal dünyası: ${qa('world')}`,
    `Tempo: ${qa('pace')}`, `Dönem: ${lab(ERAS, p.eras) || 'fark etmez'}`, `Sinemalar: ${lab(REGIONS, p.regions) || 'hepsi'}`,
    `Kiminle izliyor: ${qa('company')}`, `Popüler/gizli: ${qa('gems')}`, `İstemedikleri: ${lab(AVOID, p.avoid) || 'yok'}`,
    `Sonradan öğrenilen: sevdiği türler ${top(L.g, 4, 1).map(k => GENRES[k] ? GENRES[k][0] : k).join(', ') || '-'}; sevmediği türler ${top(L.g, 4, -1).map(k => GENRES[k] ? GENRES[k][0] : k).join(', ') || '-'}`
  ].join('\n');
}
async function aiPick(mood) {
  const hist = S.hist.slice(-120);
  const t = h => `${h.t} (${h.y || ''})`;
  const liked = hist.filter(h => h.s === 'seen_like' || h.s === 'want').map(t);
  const nope = hist.filter(h => h.s === 'nope' || h.s === 'seen_dislike').map(t);
  const seen = hist.filter(h => h.s === 'seen' ).map(t);
  const shown = hist.filter(h => h.s === 'shown').slice(-30).map(t);
  const prompt = `Sen "Sine" adında, Türkçe konuşan, samimi ve zevkli bir film öneri asistanısın.
Kullanıcının profili:
${profileText()}

Beğendiği / izlemek istediği filmler: ${liked.join('; ') || '-'}
Beğenmediği veya "bana göre değil" dediği filmler: ${nope.join('; ') || '-'}
İzlediği filmler: ${seen.join('; ') || '-'}
Yakın zamanda önerilen filmler: ${shown.join('; ') || '-'}
${mood ? 'Bu akşamki isteği: ' + SESSION[mood].label : ''}

Görev: Bu kişiye TEK bir film öner. Kurallar:
- Gerçekten var olan, bilinen bir uzun metraj film olsun; yukarıdaki listelerdeki hiçbir filmi ve bayıldığı filmleri tekrar önerme.
- "İstemedikleri" maddelerine kesinlikle uy.
- Beğenmediklerinden ders çıkar, beğendiklerine yakın ama her seferinde aynı türü tekrarlama.
- reason: kullanıcıya "sen" diye, adıyla hitap eden, profilindeki somut bir cevaba veya sevdiği bir filme atıf yapan 2 cümle.
- summary: filmin ne anlattığını, kurulumunu ve ana karakterlerini anlatan, sonu, sürprizleri ve büyük gelişmeleri ASLA ele vermeyen 3-4 cümlelik Türkçe özet. Okuyan, izlemeden önce bu filmin kendine uygun olup olmadığını anlayabilmeli.
- feel: filmin temposunu, tonunu ve varsa şiddet/korku/hüzün gibi içerik uyarılarını anlatan tek cümle.
- where: Türkiye'de nerede izlenebileceğine dair kısa ve dürüst bir tahmin (ör. "Netflix'te olabilir"); emin değilsen "Platform bilgisi değişken".
Yalnızca şu JSON'u döndür:
{"title_tr":"Türkçe adı","title_original":"orijinal adı","year":2000,"director":"…","runtime":120,"genres":["…"],"language":"…","summary":"…","feel":"…","reason":"…","where":"…","match":90}`;
  const j = await gemini(prompt, 1.05);
  if (!j || !j.title_original && !j.title_tr) throw new Error('Boş cevap');
  const cat = findFilm(j.title_original) || findFilm(j.title_tr);
  const f = cat && Math.abs(cat.y - (+j.year || cat.y)) <= 1 ? cat : {
    id:'ai:' + norm(j.title_original || j.title_tr) + '|' + (j.year || ''), tr:j.title_tr || j.title_original, o:j.title_original || j.title_tr, y:+j.year || 0,
    min:+j.runtime || 0, dir:j.director || '', lang:'', langName:j.language || '', reg:'', g:mapGenres(j.genres), tags:[], blurb:j.summary || j.blurb || '', pop:2, ai:true
  };
  if (blocked().has(f.id)) throw new Error('tekrar');
  return { f, reason:j.reason, summary:j.summary || '', feel:j.feel || '', where:j.where, pct:clamp(+j.match || 90, 60, 99), src:'ai' };
}
function mapGenres(a) {
  const out = []; (a || []).forEach(x => { const n = norm(x); for (const k in GENRES) { if (n.includes(norm(GENRES[k][0]).split(' ')[0]) || n.includes(k)) { if (!out.includes(k)) out.push(k); } } if (/bilim/.test(n) && !out.includes('bilimkurgu')) out.push('bilimkurgu'); if (/suc|crime/.test(n) && !out.includes('suc')) out.push('suc'); });
  return out.length ? out : ['dram'];
}

/* ================= posters ================= */
// The film's own Wikipedia page image (its poster), looked up at runtime and shown from Wikimedia's servers; cached per device.
const PKEY = 'filmbul.posters';
let PC = {}; try { PC = JSON.parse(localStorage.getItem(PKEY) || '{}') || {}; } catch (e) { PC = {}; }
const pkey = f => norm(f.o || f.tr) + '|' + (f.y || '');
function savePC() { try { const k = Object.keys(PC); k.slice(0, Math.max(0, k.length - 1000)).forEach(x => delete PC[x]); localStorage.setItem(PKEY, JSON.stringify(PC)); } catch (e) {} }
async function wikiPages(host, params) {
  const r = await fetch('https://' + host + '/w/api.php?action=query&format=json&formatversion=2&origin=*&redirects=1&prop=pageimages|description&piprop=thumbnail&pithumbsize=500&pilicense=any&' + params);
  if (!r.ok) throw new Error('wiki ' + r.status);
  const j = await r.json(); return ((j.query && j.query.pages) || []).filter(p => !p.missing && p.thumbnail).sort((a, b) => (a.index || 0) - (b.index || 0));
}
function filmPage(p, f) {
  const d = (p.description || '').toLowerCase(), t = (p.title || '').toLowerCase();
  const filmy = /film|movie|sinema|animasyon/.test(d) || /\((\d{4} )?film\)/.test(t);
  if (!filmy) return false;
  if (!f.y) return true;
  const ys = (d + ' ' + t).match(/\b(19|20)\d\d\b/g);
  return !ys || ys.some(y => Math.abs(+y - f.y) <= 1);
}
const posterJobs = {};
function posterFor(f) {
  const k = pkey(f);
  if (k in PC) return Promise.resolve(PC[k]);
  if (posterJobs[k]) return posterJobs[k];
  const o = f.o || f.tr, y = f.y, enc = encodeURIComponent;
  const pickFrom = ps => { const p = ps.find(x => filmPage(x, f)); return p ? p.thumbnail.source : ''; };
  return posterJobs[k] = (async () => {
    let u = '';
    try {
      if (f.wen) u = pickFrom((await wikiPages('en.wikipedia.org', 'titles=' + enc(f.wen))).map(p => Object.assign(p, { description:(p.description || '') + ' film' })));
      if (!u && f.wtr) u = pickFrom((await wikiPages('tr.wikipedia.org', 'titles=' + enc(f.wtr))).map(p => Object.assign(p, { description:(p.description || '') + ' film' })));
      if (!u) u = pickFrom(await wikiPages('en.wikipedia.org', 'titles=' + enc([`${o} (${y} film)`, `${o} (film)`, o].join('|'))));
      if (!u) u = pickFrom(await wikiPages('en.wikipedia.org', 'generator=search&gsrlimit=4&gsrsearch=' + enc(`${o} ${y || ''} film`)));
      if (!u && (f.lang === 'tr' || f.tr !== o)) u = pickFrom(await wikiPages('tr.wikipedia.org', 'generator=search&gsrlimit=4&gsrsearch=' + enc(`${f.tr || o} ${y || ''} film`)));
      PC[k] = u; savePC();
    } catch (e) { /* offline: try again next time */ }
    delete posterJobs[k];
    return u;
  })();
}
function preload(url, ms) { return new Promise(res => { if (!url) return res(''); const i = new Image(); const t = setTimeout(() => res(url), ms || 2500); i.onload = () => { clearTimeout(t); res(url); }; i.onerror = () => { clearTimeout(t); res(''); }; i.src = url; }); }
function posterInner(f, url) {
  return url ? `<div class="pbg" style="background-image:url('${esc(url)}')"></div><img class="pimg" src="${esc(url)}" alt="${esc(f.tr)} afişi" referrerpolicy="no-referrer">`
    : `<span class="em serif">${esc((f.tr || '').charAt(0))}</span>`;
}

/* ================= summaries for the extended catalog ================= */
// The opening paragraph of the film's Wikipedia article (Turkish when it exists). Intros describe the premise, not the ending.
const SKEY = 'filmbul.sum';
let SC = {}; try { SC = JSON.parse(localStorage.getItem(SKEY) || '{}') || {}; } catch (e) { SC = {}; }
function langName(f) {
  if (!f.lang) return f.langName || '';
  if (LANG[f.lang]) return LANG[f.lang];
  try { const n = new Intl.DisplayNames(['tr'], { type:'language' }).of(f.lang); return n && n !== f.lang ? n.charAt(0).toLocaleUpperCase('tr') + n.slice(1) : ''; } catch (e) { return ''; }
}
const sumJobs = {};
function summaryFor(f) {
  if (f.blurb) return Promise.resolve(f.blurb);
  const k = f.id; if (k in SC) return Promise.resolve(SC[k]);
  if (sumJobs[k]) return sumJobs[k];
  const one = async (host, title) => {
    const r = await fetch('https://' + host + '/w/api.php?action=query&format=json&formatversion=2&origin=*&redirects=1&prop=extracts&exintro=1&explaintext=1&exsentences=4&titles=' + encodeURIComponent(title));
    const j = await r.json(); const p = ((j.query || {}).pages || [])[0];
    return p && p.extract ? p.extract.replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').trim() : '';
  };
  return sumJobs[k] = (async () => {
    let s = '';
    try {
      if (f.wtr) s = await one('tr.wikipedia.org', f.wtr);
      if (!s && f.wen) { s = await one('en.wikipedia.org', f.wen); if (s) s += ' (İngilizce Vikipedi özetinden)'; }
      SC[k] = s;
      try { const ks = Object.keys(SC); ks.slice(0, Math.max(0, ks.length - 400)).forEach(x => delete SC[x]); localStorage.setItem(SKEY, JSON.stringify(SC)); } catch (e) {}
    } catch (e) {}
    delete sumJobs[k];
    return s;
  })();
}

/* ================= onboarding ================= */
// A short, plain 4-question setup: one question per screen, no chat persona.
let ans = {}, step = 0;
const QS = () => Q.filter(q => ['name', 'genres', 'loved', 'avoid'].includes(q.id));
const chat = () => $('#chat');
function scrollChat() {}
function startOnboarding(prefill) {
  ans = prefill ? JSON.parse(JSON.stringify(prefill)) : {};
  step = 0; chat().innerHTML = ''; $('#dock').innerHTML = ''; $('#dock').classList.remove('tall');
  show('onb'); runStep();
}
function runStep() {
  const qs = QS();
  $('#progbar').style.width = Math.round(step / qs.length * 100) + '%';
  $('#qnum').textContent = step < qs.length ? `Soru ${step + 1} / ${qs.length}` : '';
  if (step >= qs.length) return finishOnboarding();
  const q = qs[step];
  chat().innerHTML = `<div class="qhead"><h2>${esc(q.ask)}</h2>${q.sub ? `<p>${esc(q.sub)}</p>` : ''}</div>`;
  $('#dock').innerHTML = '';
  renderDock(q);
  if (step > 0) { const b = document.createElement('button'); b.className = 'lnk qback'; b.textContent = '‹ Geri'; b.onclick = () => { step--; runStep(); }; chat().appendChild(b); }
}

function renderDock(q) {
  const d = $('#dock');
  if (q.type === 'text') {
    d.innerHTML = `<form class="row" id="f"><input class="inp" id="ti" maxlength="30" placeholder="${esc(q.ph)}" autocomplete="off" value="${esc(ans.name || '')}"><button class="btn pri" style="padding:13px 18px">Devam</button></form>`;
    const i = $('#ti'); setTimeout(() => i.focus(), 50);
    $('#f').onsubmit = e => { e.preventDefault(); const v = i.value.trim(); if (!v) { i.focus(); return; } answer(q, v.replace(/^./, c => c.toLocaleUpperCase('tr')), v); };
  } else if (q.type === 'single') {
    d.innerHTML = `<div class="col">${q.options.map(o => `<button class="chip big" data-k="${o.k}">${esc(o.t)}</button>`).join('')}</div>`;
    d.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const o = q.options.find(x => x.k === b.dataset.k); answer(q, o.k, o.t); });
  } else if (q.type === 'multi') {
    const sel = new Set(ans[q.id] || []);
    const grid = q.id === 'genres'
      ? `<div class="gcards">${q.options.map(o => genreCard(o.k, sel.has(o.k))).join('')}</div>`
      : `<div class="chips">${q.options.map(o => `<button class="chip${sel.has(o.k) ? ' on' : ''}" data-k="${o.k}">${esc(o.t)}</button>`).join('')}</div>`;
    if (q.id === 'genres') d.classList.add('tall'); else d.classList.remove('tall');
    d.innerHTML = `<p class="hint">Birden fazla seçebilirsin</p>${grid}
      <div class="dockfoot">${q.none ? `<button class="btn" id="none">${esc(q.none)}</button>` : ''}<button class="btn pri" id="go">Devam</button></div>`;
    const upd = () => { $('#go').disabled = sel.size < (q.min || 0) || (q.min === 0 && sel.size === 0 && !!q.none); };
    d.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const k = b.dataset.k; sel.has(k) ? sel.delete(k) : sel.add(k); b.classList.toggle('on'); upd(); });
    upd();
    $('#go').onclick = () => { const v = [...sel]; answer(q, v, v.map(k => q.options.find(o => o.k === k)).map(o => o.t).join(', ')); };
    if (q.none) $('#none').onclick = () => answer(q, [], q.none);
  } else if (q.type === 'films') {
    const list = (ans.loved || []).slice();
    const draw = () => {
      d.innerHTML = `<div class="chips" id="fl" style="margin-bottom:${list.length ? 10 : 0}px">${list.map((t, i) => `<button class="chip on" data-i="${i}">${esc(t)} ✕</button>`).join('')}</div>
        <form class="row" id="f"><input class="inp" id="ti" placeholder="${list.length >= 3 ? 'Yeterli, harika!' : 'Film adı yaz… (ör. Başlangıç)'}" autocomplete="off" ${list.length >= 3 ? 'disabled' : ''}><button class="btn" ${list.length >= 3 ? 'disabled' : ''}>Ekle</button></form>
        <div id="sg"></div>
        <div class="dockfoot"><button class="btn" id="skip">${list.length ? 'Bu kadar' : 'Geç'}</button>${list.length ? '<button class="btn pri" id="go">Devam</button>' : ''}</div>`;
      d.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { list.splice(+b.dataset.i, 1); draw(); });
      const i = $('#ti'), sg = $('#sg');
      if (list.length < 3) setTimeout(() => i.focus(), 50);
      const addT = t => { t = t.trim(); if (t && !list.includes(t)) list.push(t); draw(); };
      i.oninput = () => { const r = searchFilms(i.value, 4); sg.innerHTML = r.length ? `<div class="sugg">${r.map(f => `<button type="button" data-t="${esc(f.tr)}">${esc(f.tr)} <small>· ${f.y}${f.o !== f.tr ? ' · ' + esc(f.o) : ''}</small></button>`).join('')}</div>` : ''; sg.querySelectorAll('[data-t]').forEach(b => b.onclick = () => addT(b.dataset.t)); };
      $('#f').onsubmit = e => { e.preventDefault(); if (i.value.trim()) { const m = findFilm(i.value); addT(m ? m.tr : i.value); } };
      const fin = () => answer(q, list.slice(), list.length ? list.join(', ') : 'Şimdilik geçiyorum');
      $('#skip').onclick = fin; if ($('#go')) $('#go').onclick = fin;
    };
    draw();
  }
  scrollChat();
}
function genreCard(k, on) {
  const ppl = GENRE_ART[k] || [];
  return `<button class="gcard${on ? ' on' : ''}" data-k="${k}">
    <span class="gimgs">${ppl.map((n, i) => `<img src="img/g/${k}-${i + 1}.jpg" alt="${esc(n)}" loading="lazy" onerror="this.remove()">`).join('')}<span class="gmono">${esc(GENRES[k][0].charAt(0))}</span></span>
    <span class="gtx"><b>${esc(GENRES[k][0])}</b><small>${esc(ppl.join(', '))}</small></span><i class="gck"></i></button>`;
}
function answer(q, v) {
  ans[q.id] = v; $('#dock').classList.remove('tall');
  step++; runStep();
}
async function finishOnboarding() {
  ans.lovedIds = (ans.loved || []).map(t => { const f = findFilm(t); return f && f.id; }).filter(Boolean);
  const first = !S.profile;
  chat().innerHTML = ''; $('#dock').innerHTML = ''; $('#dock').classList.remove('tall');
  S.profile = ans; S.ai = null; save();
  await analyzing();
  show('app'); tab('prof', true);
  if (first) toast('Profilin hazır!');
}
async function analyzing() {
  const steps = ['Türlerini tartıyorum', 'Sevdiğin filmleri inceliyorum', `${CAT.length} filmi senin için puanlıyorum`, 'Film kişiliğini çıkarıyorum'];
  const ul = $('#anlist'); ul.innerHTML = steps.map(s => `<li>${s}</li>`).join('');
  $('#analyze').classList.remove('hide');
  const li = ul.querySelectorAll('li');
  for (let i = 0; i < li.length; i++) { li[i].className = 'on'; await sleep(450); li[i].className = 'done'; }
  await sleep(250); $('#analyze').classList.add('hide');
}

/* ================= main app ================= */
function show(id) { ['onb', 'app'].forEach(x => $('#' + x).classList.toggle('hide', x !== id)); }
let curTab = 'home';
function tab(t, force) {
  curTab = t;
  document.querySelectorAll('.nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('on', p.id === 'p-' + t));
  ({ home:renderHome, list:renderList, prof:renderProfile, set:renderSettings })[t](force);
  $('#p-' + t).scrollTop = 0;
}
document.querySelectorAll('.nav button').forEach(b => b.onclick = () => tab(b.dataset.tab));

let mood = null, current = null, busy = false;
function greet() { const h = new Date().getHours(); return h < 6 ? 'İyi geceler' : h < 12 ? 'Günaydın' : h < 18 ? 'İyi günler' : 'İyi akşamlar'; }
function renderHome() {
  const p = S.profile, per = persona(), ai = S.ai;
  $('#p-home').innerHTML = `
    <div class="hello"><img class="av" src="icons/icon-192.png" alt=""><div class="who"><small>${greet()},</small><b>${esc(p.name)}</b></div>
      <button class="badge" id="pb">${esc(per.name)}</button></div>
    <div class="lbl">Bu akşam nasıl bir şey?</div>
    <div class="moodrow"><button class="chip${!mood ? ' on' : ''}" data-m="">Fark etmez</button>${Object.keys(SESSION).map(k => `<button class="chip${mood === k ? ' on' : ''}" data-m="${k}">${SESSION[k].label}</button>`).join('')}</div>
    <button class="find" id="find">Bana bir film bul<small>${current ? 'Bir tane daha bulayım' : 'Zevkine göre tek, isabetli bir öneri'}</small></button>
    <p class="srcnote">${CAT.length} film arasından sana göre seçiliyor</p>
    <div id="recbox">${current ? recHTML(current) : emptyHome()}</div>`;
  $('#pb').onclick = () => tab('prof');
  document.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mood = b.dataset.m || null; document.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('on', x === b)); });
  $('#find').onclick = findOne;
  if (current) {
    bindRec();
    const f = current.f;
    if (!(pkey(f) in PC)) posterFor(f).then(u => { const el = $('#rposter'); if (u && el && current && current.f === f) { el.classList.add('has'); el.querySelector('.em') && el.querySelector('.em').remove(); el.insertAdjacentHTML('afterbegin', posterInner(f, u)); } });
    if (!current.summary && !f.blurb) summaryFor(f).then(s => { const el = $('#rsum'); if (el && current && current.f === f) el.textContent = s || 'Bu film için kısa özet bulunamadı. Fragmana göz atabilirsin.'; });
  }
}
function emptyHome() {
  const n = S.hist.filter(h => h.s !== 'shown').length;
  return `<div class="empty"><div class="e"></div>${n ? 'Hazır olduğunda butona bas, sana yeni bir film bulayım.' : 'Butona bas, sana özel ilk filmini bulayım.'}<br><small>Her cevabından öğreniyorum: beğen, geç ya da "izledim" de.</small></div>`;
}
async function findOne() {
  if (busy) return; busy = true;
  const btn = $('#find'); btn.classList.add('busy'); btn.firstChild.textContent = 'Senin için arıyorum…';
  const box = $('#recbox'); box.style.opacity = .35;
  let r = null;
  const t0 = Date.now();
  if (S.settings.key && navigator.onLine !== false) {
    let err = null;
    for (let i = 0; i < 2 && !r; i++) { try { r = await aiPick(mood); } catch (e) { err = e; console.warn('AI', e); if (e.status === 400 || e.status === 403 || e.code === 'offline') break; } }
    if (!r) console.warn('remote pick failed', aiErr(err));
  }
  if (!r) { r = localPick(mood); if (r) r.reason = reasonText(r); }
  if (r) await Promise.race([Promise.all([posterFor(r.f).then(u => preload(u, 2000)), r.summary ? 0 : summaryFor(r.f)]), sleep(3000)]);
  await sleep(Math.max(0, 700 - (Date.now() - t0)));
  busy = false; btn.classList.remove('busy');
  if (!r) { box.style.opacity = 1; box.innerHTML = `<div class="empty"><div class="e"></div>Katalogdaki bütün filmleri görmüşsün! Ayarlardan öneri geçmişini temizleyebilirsin.</div>`; btn.firstChild.textContent = 'Bana bir film bul'; return; }
  current = r;
  S.hist.push({ id:r.f.id, t:r.f.tr, o:r.f.o, y:r.f.y, g:r.f.g, dir:r.f.dir, s:'shown', src:r.src, at:Date.now(), why:r.reason, where:r.where || '' });
  if (S.hist.length > 600) S.hist = S.hist.slice(-600);
  save();
  renderHome();
  setTimeout(() => { const el = $('#recbox'); if (el) el.scrollIntoView({ behavior:'smooth', block:'start' }); }, 60);
}
// "What kind of film is it?" — tone, pace, length and content notes, so the viewer can judge before watching.
const FEEL = { gergin:'gerilimli', akilbukucu:'kafa yakan', dusundurucu:'düşündürücü', duygusal:'duygusal', eglenceli:'eğlenceli', rahat:'içi ısıtan',
  romantik:'romantik', karanlik:'karanlık', epik:'destansı', ilham:'ilham verici', nostaljik:'nostaljik', tuhaf:'sıra dışı' };
function feel(f) {
  const tones = (f.tags || []).filter(k => FEEL[k]).slice(0, 2).map(k => FEEL[k]);
  const pace = { 1:'Sakin ve ağır ilerleyen', 2:'Dengeli tempolu', 3:'Hızlı ve sürükleyici' }[f.pace];
  let s = '';
  if (pace || tones.length) s = (pace ? pace + (tones.length ? ', ' : '') : '') + listTR(tones) + ' bir film';
  if (f.min) s += (s ? ', ' : '') + hm(f.min) + ' sürüyor';
  s = s ? s.charAt(0).toLocaleUpperCase('tr') + s.slice(1) + '.' : '';
  const warn = [];
  if ((f.tags || []).includes('kan')) warn.push('yoğun şiddet');
  if ((f.tags || []).includes('kork') || (f.g || []).includes('korku')) warn.push('korkutucu sahneler');
  if ((f.tags || []).includes('hzn')) warn.push('hüzünlü anlar');
  if ((f.tags || []).includes('yet')) warn.push('yetişkin içerik');
  if (warn.length) s += ' İçerik: ' + listTR(warn) + '.';
  if ((f.tags || []).includes('sb')) s += ' Siyah-beyaz.';
  if ((f.tags || []).includes('aile')) s += ' Ailecek izlemeye uygun.';
  return s.trim();
}
// Legal places to watch: JustWatch lists every Turkish platform (free ones included); Turkish films are often free on
// TRT's tabii or on the producers' own YouTube channels; old films are often public domain on the Internet Archive.
function watchLinks(f) {
  const t = f.o || f.tr, enc = encodeURIComponent, L = [];
  L.push(['Hangi platformda? (JustWatch)', 'https://www.justwatch.com/tr/arama?q=' + enc(t)]);
  if (f.lang === 'tr') {
    L.push(['tabii (TRT, ücretsiz)', 'https://www.google.com/search?q=' + enc(`site:tabii.com "${f.tr}"`)]);
    L.push(['YouTube\'da tam film', 'https://www.youtube.com/results?search_query=' + enc(`${f.tr} ${f.y || ''} tek parça full film`)]);
  }
  if (f.y && f.y < 1965) L.push(['Internet Archive (telifsiz)', 'https://archive.org/search?query=' + enc(t) + '&and%5B%5D=mediatype%3A%22movies%22']);
  L.push(['Fragman', 'https://www.youtube.com/results?search_query=' + enc(`${t} ${f.y || ''} ${f.lang === 'tr' ? 'fragman' : 'trailer'}`)]);
  return L;
}
// Critics' scores recorded on Wikidata, and a direct way to IMDb's own rating and user reviews.
function scoresHTML(f) {
  const nm = { RT:'Rotten Tomatoes', MC:'Metacritic', IMDb:'IMDb' };
  const parts = (f.sc || '').split('|').filter(Boolean).map(x => { const i = x.indexOf(' '); return [x.slice(0, i), x.slice(i + 1)]; });
  const imdbUrl = f.imdb ? 'https://www.imdb.com/title/' + f.imdb + '/' : 'https://www.imdb.com/find/?q=' + encodeURIComponent((f.o || f.tr) + ' ' + (f.y || ''));
  return parts.map(p => `<span class="sc"><b>${esc(p[1])}</b>${esc(nm[p[0]] || p[0])}</span>`).join('')
    + `<a class="sc imdb" href="${imdbUrl}" data-ext><b>IMDb</b>puanı</a>`
    + (f.imdb ? `<a class="sc imdb" href="${imdbUrl}reviews/" data-ext><b>Yorumlar</b>IMDb'de oku</a>` : '');
}
function recHTML(r) {
  const f = r.f;
  const meta = [f.y, hm(f.min), langName(f), ...f.g.slice(0, 3).map(k => GENRES[k] ? GENRES[k][0] : k)].filter(Boolean);
  const q = encodeURIComponent(f.o || f.tr);
  return `<article class="rec">
    <div class="poster${PC[pkey(f)] ? ' has' : ''}" id="rposter">
      ${posterInner(f, PC[pkey(f)])}
      <span class="match">%${r.pct} uyum</span>
      <div class="ptx"><h3 class="pt serif">${esc(f.tr)}</h3>
      <div class="po">${f.o && f.o !== f.tr ? esc(f.o) + ' · ' : ''}${f.dir ? esc(f.dir) : ''}</div></div>
    </div>
    <div class="rb">
      <div class="meta">${meta.map(m => `<span>${esc(m)}</span>`).join('')}</div>
      <div class="scores">${scoresHTML(f)}</div>
      <div class="sum"><b>Film ne anlatıyor?</b><span class="nos">Spoiler yok</span>
        <p id="rsum">${esc(r.summary || f.blurb || SC[f.id] || 'Özet yükleniyor…')}</p>
        <p class="feel">${esc(r.feel || feel(f))}</p></div>
      <div class="why"><b>Neden sana göre?</b><p>${esc(r.reason)}</p></div>
      <div class="where"><p class="wtxt">Nerede izlenir?${r.where ? ' ' + esc(r.where) + '.' : ''} Ücretsiz ve yasal seçenekler:</p>
        ${watchLinks(f).map(l => `<a href="${esc(l[1])}" data-ext>${esc(l[0])}</a>`).join('')}</div>
      <div id="fbz"><div class="acts">
        <button class="btn pri" data-a="want">İzleyeceğim</button>
        <button class="btn" data-a="seen">İzledim</button>
        <button class="btn" data-a="nope">Bana göre değil</button>
        <button class="btn" data-a="next">Başka öner</button>
      </div></div>
    </div></article>`;
}
function setStatus(id, s) {
  for (let i = S.hist.length - 1; i >= 0; i--) if (S.hist[i].id === id) { S.hist[i].s = s; S.hist[i].at = Date.now(); break; }
  save();
}
function filmFromHist(h) { return byId(h.id) || { g:h.g || [], tags:[], dir:h.dir || '', reg:'', y:h.y }; }
function bindRec() {
  document.querySelectorAll('[data-ext]').forEach(a => a.onclick = e => { e.preventDefault(); openExt(a.href); });
  const f = current.f, z = $('#fbz');
  z.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
    const a = b.dataset.a;
    if (a === 'next') return findOne();
    if (a === 'want') { setStatus(f.id, 'want'); learn(f, 0.8); save(); toast('Listene eklendi '); z.innerHTML = `<div class="fb"><p>"${esc(f.tr)}" izleme listende. Keyifli seyirler! </p><button class="btn pri w" id="nx">Bir tane daha bul</button></div>`; $('#nx').onclick = findOne; }
    if (a === 'seen') {
      z.innerHTML = `<div class="fb"><p>Nasıldı? Cevabın sonraki önerilerimi şekillendirecek.</p><div class="acts" style="grid-template-columns:1fr 1fr 1fr"><button class="btn" data-r="1">Sevdim</button><button class="btn" data-r="0">Fena değil</button><button class="btn" data-r="-1">Sevmedim</button></div></div>`;
      z.querySelectorAll('[data-r]').forEach(x => x.onclick = () => { const r = +x.dataset.r; setStatus(f.id, r > 0 ? 'seen_like' : r < 0 ? 'seen_dislike' : 'seen'); learn(f, r > 0 ? 1 : r < 0 ? -0.8 : 0.1); save(); toast(r > 0 ? 'Harika, benzerlerini bulacağım! ' : r < 0 ? 'Not aldım, buna benzer önermeyeceğim.' : 'Tamamdır '); findOne(); });
    }
    if (a === 'nope') {
      setStatus(f.id, 'nope'); learn(f, -0.7); save();
      z.innerHTML = `<div class="fb"><p>Anladım. Neyi sevmedin? (isteğe bağlı, beni daha iyi eğitir)</p><div class="chips">
        <button class="chip" data-w="genre">Türü</button><button class="chip" data-w="old">Çok eski</button><button class="chip" data-w="long">Çok uzun</button><button class="chip" data-w="dark">Fazla karanlık</button><button class="chip" data-w="lang">Dili / ülkesi</button><button class="chip" data-w="dir">Yönetmeni</button></div>
        <div class="dockfoot"><button class="btn pri w" id="nx">Başka öner</button></div></div>`;
      z.querySelectorAll('[data-w]').forEach(x => x.onclick = () => {
        x.classList.toggle('on'); const on = x.classList.contains('on') ? 1 : -1, L = S.learned, c = (o, k, v) => o[k] = clamp((o[k] || 0) + v * on, -4, 4);
        const w = x.dataset.w;
        if (w === 'genre') f.g.forEach(k => c(L.g, k, -0.7));
        if (w === 'old' && f.y) c(L.e, eraOf(f.y), -0.9);
        if (w === 'long' && f.min >= 130) { S.profile.avoid = S.profile.avoid || []; if (on > 0 && !S.profile.avoid.includes('uzun')) S.profile.avoid.push('uzun'); }
        if (w === 'dark') ['karanlik', 'hzn'].forEach(k => c(L.t, k, -0.8));
        if (w === 'lang' && f.reg) c(L.r, f.reg, -1);
        if (w === 'dir' && f.dir) c(L.d, f.dir, -2);
        save();
      });
      $('#nx').onclick = findOne;
    }
  });
}

/* ---------- list ---------- */
let listSeg = 'want';
function renderList() {
  const segs = { want:'İzleyeceklerim', seen:'İzlediklerim', all:'Öneri geçmişi' };
  const H = S.hist.slice().reverse();
  const items = listSeg === 'want' ? H.filter(h => h.s === 'want') : listSeg === 'seen' ? H.filter(h => /^seen/.test(h.s)) : H;
  const stIcon = { want:'', seen_like:'', seen:'', seen_dislike:'', nope:'', shown:'' };
  $('#p-list').innerHTML = `<h2 class="t">Listem</h2><p class="sub">Kaydettiklerin, izlediklerin ve sana önerdiğim her şey.</p>
    <div class="seg">${Object.keys(segs).map(k => `<button class="${k === listSeg ? 'on' : ''}" data-s="${k}">${segs[k]}</button>`).join('')}</div>
    ${items.length ? '<div class="ilist">' + items.map(h => {
      const pf = { o:h.o, tr:h.t, y:h.y, lang:(byId(h.id) || {}).lang }, pu = PC[pkey(pf)];
      return `<div class="item"><div class="th${pu ? ' has' : ''}" data-pk="${esc(h.id)}"${pu ? ` style="background-image:url('${esc(pu)}')"` : ''}><span class="serif">${esc((h.t || '').charAt(0))}</span></div>
        <div class="ix"><b>${esc(h.t)}</b><small>${h.y || ''}${h.dir ? ' · ' + esc(h.dir) : ''}${listSeg === 'all' ? ' · ' + stIcon[h.s] : ''}</small></div>
        <div class="ia">${h.s === 'want' ? `<button class="ib" title="İzledim, sevdim" data-act="like" data-id="${esc(h.id)}"></button><button class="ib" title="İzledim, sevmedim" data-act="dis" data-id="${esc(h.id)}"></button>` : ''}
        ${h.s === 'shown' ? `<button class="ib" title="Listeye ekle" data-act="want" data-id="${esc(h.id)}"></button>` : ''}
        <button class="ib" title="JustWatch'ta ara" data-act="jw" data-id="${esc(h.id)}"></button>
        ${h.s !== 'shown' ? `<button class="ib" title="Kaldır" data-act="del" data-id="${esc(h.id)}">✕</button>` : ''}</div></div>`;
    }).join('') + '</div>' : `<div class="empty"><div class="e">${listSeg === 'want' ? '' : listSeg === 'seen' ? '' : ''}</div>${listSeg === 'want' ? 'Henüz listene film eklemedin.<br>Keşfet sekmesinde "İzleyeceğim" de.' : listSeg === 'seen' ? 'İzlediğin filmler burada görünecek.' : 'Henüz öneri yok.'}</div>`}`;
  document.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { listSeg = b.dataset.s; renderList(); });
  document.querySelectorAll('[data-act]').forEach(b => b.onclick = () => {
    const id = b.dataset.id, h = S.hist.slice().reverse().find(x => x.id === id); if (!h) return;
    const f = filmFromHist(h), a = b.dataset.act;
    if (a === 'jw') return openExt('https://www.justwatch.com/tr/arama?q=' + encodeURIComponent(h.o || h.t));
    if (a === 'like') { h.s = 'seen_like'; learn(f, 0.6); toast('Harika! Benzerlerini bulacağım '); }
    if (a === 'dis') { h.s = 'seen_dislike'; learn(f, -1.2); toast('Not aldım '); }
    if (a === 'want') { h.s = 'want'; learn(f, 0.8); toast('Listene eklendi '); }
    if (a === 'del') { h.s = 'shown'; h.at = 0; }
    save(); renderList();
  });
  fillThumbs(items.slice(0, 40));
}
// Load missing list posters one by one so Wikipedia is not flooded.
let thumbRun = 0;
async function fillThumbs(items) {
  const run = ++thumbRun;
  for (const h of items) {
    const pf = { o:h.o, tr:h.t, y:h.y, lang:(byId(h.id) || {}).lang };
    if (pkey(pf) in PC) continue;
    const u = await posterFor(pf);
    if (run !== thumbRun) return;
    if (u) document.querySelectorAll(`.th[data-pk="${CSS.escape(h.id)}"]`).forEach(el => { el.classList.add('has'); el.style.backgroundImage = `url('${u}')`; });
  }
}

/* ---------- profile ---------- */
function renderProfile(animate) {
  const p = S.profile, per = persona(), ai = S.ai, L = S.learned;
  const top = (o, sgn) => Object.entries(o).filter(x => sgn > 0 ? x[1] >= 0.8 : x[1] <= -0.8).sort((a, b) => sgn * (b[1] - a[1])).slice(0, 6);
  const nm = (type, k) => type === 'g' ? (GENRES[k] ? GENRES[k][0] : k) : type === 't' ? (MOODS[k] ? MOODS[k][0] : k) : type === 'r' ? (REGIONS[k] ? REGIONS[k][0].replace(/ \(.*\)/, '') : k) : type === 'e' ? (ERAS[k] ? ERAS[k][0] : k) : '' + k;
  const pos = [], neg = [];
  ['g', 't', 'd', 'r', 'e'].forEach(t => { top(L[t], 1).forEach(x => pos.push(nm(t, x[0]))); top(L[t], -1).forEach(x => neg.push(nm(t, x[0]))); });
  const nSeen = S.hist.filter(h => /^seen/.test(h.s)).length, nWant = S.hist.filter(h => h.s === 'want').length, nRec = S.hist.length;
  const edit = Q.filter(q => q.id !== 'name');
  $('#p-prof').innerHTML = `<h2 class="t">Film kişiliğin</h2><p class="sub">Cevaplarına ve geri bildirimlerine göre çıkardığım profil. İstediğin zaman düzenleyebilirsin.</p>
    <div class="pcard"><div class="k">${esc(p.name)} için analiz</div><h3 class="serif">${esc(per.name)}</h3>
      <p>${esc(per.desc)}</p>
      <div class="traits">${per.vals.map(x => `<div class="tr"><span>${x.T.n}</span><div class="bar"><i data-w="${x.v}"></i></div><em>${x.v}</em></div>`).join('')}</div>
    </div>
    <div class="stat"><div><b>${nRec}</b><small>öneri</small></div><div><b>${nWant}</b><small>listede</small></div><div><b>${nSeen}</b><small>izlendi</small></div></div>
    <button class="btn pri w" style="margin-top:12px" id="gofind">Bana bir film bul</button>
    <div class="sec"><h4>Senden öğrendiklerim</h4><p class="q">Beğendiğin ve geçtiğin filmlerden çıkardıklarım.</p>
      ${pos.length || neg.length ? `<div class="learned">${pos.map(x => `<span class="p">+ ${esc(x)}</span>`).join('')}${neg.map(x => `<span class="n">− ${esc(x)}</span>`).join('')}</div>` : '<p class="q" style="margin:0">Henüz bir şey öğrenmedim. Önerilere tepki verdikçe burası dolacak.</p>'}
    </div>
    <div class="sec"><h4>Adın</h4><p class="q">Sana böyle hitap ediyorum.</p><form class="row" id="nf"><input class="inp" id="nm" value="${esc(p.name)}" maxlength="30"><button class="btn">Kaydet</button></form></div>
    ${edit.map(q => editSection(q)).join('')}
    <button class="btn w" style="margin-top:16px" id="redo">Sine ile yeniden tanış</button>`;
  requestAnimationFrame(() => setTimeout(() => document.querySelectorAll('.bar i').forEach(i => i.style.width = i.dataset.w + '%'), animate ? 250 : 30));
  $('#nf').onsubmit = e => { e.preventDefault(); const v = $('#nm').value.trim(); if (v) { S.profile.name = v; save(); toast('Kaydedildi'); } };
  $('#redo').onclick = () => startOnboarding(S.profile);
  $('#gofind').onclick = () => { tab('home'); findOne(); };
  bindEdit();
}
function editSection(q) {
  const p = S.profile;
  let body = '';
  if (q.type === 'multi' || q.type === 'single') {
    const v = p[q.id];
    body = `<div class="chips">${q.options.map(o => { const on = q.type === 'multi' ? (v || []).includes(o.k) : v === o.k; return `<button class="chip${on ? ' on' : ''}" data-q="${q.id}" data-k="${o.k}">${esc(o.t)}</button>`; }).join('')}</div>`;
  } else if (q.type === 'films') {
    body = `<div class="chips" style="margin-bottom:10px">${(p.loved || []).map((t, i) => `<button class="chip on" data-lf="${i}">${esc(t)} ✕</button>`).join('') || '<span class="q" style="margin:0">Henüz film eklemedin.</span>'}</div>
      <form class="row" id="lf"><input class="inp" id="lfi" placeholder="Film ekle…" autocomplete="off"><button class="btn">Ekle</button></form><div id="lfs"></div>`;
  }
  return `<div class="sec"><h4>${esc(q.title)}</h4><p class="q">${esc(q.q || '')}${q.type === 'multi' ? ' · birden fazla seçebilirsin' : ''}</p>${body}</div>`;
}
function bindEdit() {
  document.querySelectorAll('[data-q]').forEach(b => b.onclick = () => {
    const q = Q.find(x => x.id === b.dataset.q), k = b.dataset.k, p = S.profile;
    if (q.type === 'multi') { const a = p[q.id] = p[q.id] || []; const i = a.indexOf(k); if (i >= 0) { if (q.min && a.length <= q.min) { toast('En az bir seçim kalmalı'); return; } a.splice(i, 1); } else a.push(k); b.classList.toggle('on'); }
    else { p[q.id] = k; b.parentNode.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === b)); }
    S.ai = null; save(); refreshPersona();
  });
  document.querySelectorAll('[data-lf]').forEach(b => b.onclick = () => { const p = S.profile; p.loved.splice(+b.dataset.lf, 1); p.lovedIds = p.loved.map(t => { const f = findFilm(t); return f && f.id; }).filter(Boolean); save(); renderProfile(); });
  const lf = $('#lf'); if (!lf) return;
  const i = $('#lfi'), sg = $('#lfs');
  const add = t => { const p = S.profile; p.loved = p.loved || []; if (t && !p.loved.includes(t)) p.loved.push(t); p.lovedIds = p.loved.map(x => { const f = findFilm(x); return f && f.id; }).filter(Boolean); S.ai = null; save(); renderProfile(); };
  i.oninput = () => { const r = searchFilms(i.value, 4); sg.innerHTML = r.length ? `<div class="sugg">${r.map(f => `<button type="button" data-t="${esc(f.tr)}">${esc(f.tr)} <small>· ${f.y}</small></button>`).join('')}</div>` : ''; sg.querySelectorAll('[data-t]').forEach(b => b.onclick = () => add(b.dataset.t)); };
  lf.onsubmit = e => { e.preventDefault(); const v = i.value.trim(); if (v) { const m = findFilm(v); add(m ? m.tr : v); } };
}
function refreshPersona() {
  const per = persona(), card = document.querySelector('.pcard'); if (!card) return;
  card.querySelector('h3').textContent = per.name; card.querySelector('p').textContent = per.desc;
  card.querySelector('.k').textContent = S.profile.name + ' için analiz';
  card.querySelectorAll('.bar i').forEach((b, ix) => b.style.width = per.vals[ix].v + '%');
  card.querySelectorAll('.tr em').forEach((b, ix) => b.textContent = per.vals[ix].v);
}

/* ---------- settings ---------- */
function renderSettings() {
  const k = S.settings.key;
  $('#p-set').innerHTML = `<h2 class="t">Ayarlar</h2><p class="sub">Profilin ve listen yalnızca bu cihazda saklanır.</p>
    <div class="sec set"><h4>Gelişmiş öneriler <small style="color:var(--tx3);font-weight:500">(isteğe bağlı, ücretsiz)</small></h4>
      <p>Film Bul kendi öneri motoruyla çalışır. Ücretsiz bir Google Gemini anahtarı eklersen öneriler katalogla sınırlı kalmaz, dünyadaki bütün filmlerden seçilir.</p>
      <p style="font-size:13.5px">1. <a href="https://aistudio.google.com/apikey" data-ext>aistudio.google.com/apikey</a> adresine Google hesabınla gir.<br>2. "Create API key" ile ücretsiz anahtarını oluştur.<br>3. Anahtarı aşağıya yapıştır. Anahtar yalnızca bu cihazda saklanır.<br><small style="color:var(--tx3)">Anahtar eklenince, öneri için film zevkin ve listen Google'a gönderilir.</small></p>
      <div class="row"><input class="inp" id="key" type="password" placeholder="API anahtarı (AIza…)" value="${esc(k)}" autocomplete="off" spellcheck="false"><button class="btn" id="eye" title="Göster"></button></div>
      <div class="dockfoot"><button class="btn pri" id="ks">Kaydet ve test et</button>${k ? '<button class="btn" id="kd">Bağlantıyı kaldır</button>' : ''}</div>
      <p id="kst" style="margin:10px 0 0;font-size:14px">${k ? `<span class="ok">● Bağlı</span>${S.settings.model ? ' · model: ' + esc(S.settings.model) : ''}` : '<span style="color:var(--tx3)">● Anahtar yok, kendi öneri motoru kullanılıyor</span>'}</p>
    </div>
    <div class="sec set"><h4>Verilerin</h4><p>Profilin, listen ve öğrendiklerim bu cihazda saklanıyor.</p>
      <div class="col"><button class="btn w" id="clh">Öneri geçmişini temizle (listen kalır)</button><button class="btn w" id="cll">Öğrendiklerimi sıfırla</button><button class="btn w" id="rst" style="color:var(--bad)">Her şeyi sil ve baştan başla</button></div></div>
    <div class="sec set"><h4>Hakkında</h4><p>Film Bul 1.3 · Katalogda ${CAT.length} film. "Nerede izlenir?" bilgisi için JustWatch'a yönlendirilirsin; platformlar sık değiştiği için en güncel bilgi oradadır.</p>
      <p class="credits"><b>Tür kartlarındaki fotoğraflar</b> Wikimedia Commons'tan, serbest lisanslarla kullanılmıştır:<br>${(window.GENRE_CREDITS || []).map(c => `${esc(c[1])}: ${esc(c[2])}, <a href="${esc(c[4])}" data-ext>${esc(c[3])}</a>`).join(' · ')}</p>
      <p class="credits">Yazı tipi: Inter, The Inter Project Authors, SIL Open Font License 1.1.</p>
      <p class="credits">Film afişleri, filmlerin Vikipedi sayfalarından (Wikimedia sunucularından) gösterilir; hakları film yapımcılarına aittir.</p></div>`;
  document.querySelectorAll('#p-set [data-ext]').forEach(a => a.onclick = e => { e.preventDefault(); openExt(a.href); });
  $('#eye').onclick = () => { const i = $('#key'); i.type = i.type === 'password' ? 'text' : 'password'; };
  $('#ks').onclick = async () => {
    const v = cleanKey($('#key').value), st = $('#kst');
    if (!v) { st.innerHTML = '<span class="err">Önce anahtarı yapıştır.</span>'; return; }
    $('#key').value = v;
    st.innerHTML = 'Test ediliyor…';
    try { const m = await connectKey(v); st.innerHTML = `<span class="ok">● Bağlandı!</span> · model: ${esc(m)}`; toast('Bağlandı'); setTimeout(renderSettings, 1500); }
    catch (e) { st.innerHTML = `<span class="err">Bağlanamadı: ${esc(aiErr(e))}</span>`; }
  };
  if ($('#kd')) $('#kd').onclick = () => { S.settings.key = ''; S.settings.model = ''; S.ai = null; save(); renderSettings(); toast('Bağlantı kaldırıldı'); };
  $('#clh').onclick = () => { if (confirm('Öneri geçmişi silinsin mi? İzleme listen ve izlediklerin kalacak.')) { S.hist = S.hist.filter(h => h.s !== 'shown' && h.s !== 'nope'); current = null; save(); toast('Temizlendi'); } };
  $('#cll').onclick = () => { if (confirm('Geri bildirimlerden öğrendiklerim sıfırlansın mı?')) { S.learned = { g:{}, t:{}, d:{}, r:{}, e:{} }; save(); toast('Sıfırlandı'); } };
  $('#rst').onclick = () => { if (confirm('Profilin, listen ve tüm verilerin silinecek. Emin misin?')) { localStorage.removeItem(KEY); S = blank(); current = null; mood = null; startOnboarding(); } };
}

/* ================= boot ================= */
function boot() {
  const sp = $('#splash');
  setTimeout(() => { sp.style.opacity = 0; setTimeout(() => sp.remove(), 500); }, 700);
  if (!S.profile) startOnboarding(); else { show('app'); tab('home'); }
}
boot();
if ('serviceWorker' in navigator && /^https:$/.test(location.protocol) && !/filmbul\.app$/.test(location.hostname)) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
window.__filmbul = { S, CAT, localPick, persona, posterFor, back() {
  if (!$('#onb').classList.contains('hide')) return false;
  if (curTab !== 'home') { tab('home'); return true; }
  return false;
} };
})();
