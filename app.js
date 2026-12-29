'use strict';
/* Meu Universo v1 — núcleo único (Jogos + Livros + Filmes/Séries/Animes).
   Lógica pura primeiro (testável no Node), UI no fim (só navegador).
   Dados locais, sem conta. Capas em store separado no IndexedDB. */

const KINDS = ['jogo', 'livro', 'filme', 'serie', 'anime'];
const KIND_LABEL = { jogo: 'Jogo', livro: 'Livro', filme: 'Filme', serie: 'Série', anime: 'Anime' };
const KIND_PLURAL = { jogo: 'Jogos', livro: 'Livros', filme: 'Filmes', serie: 'Séries', anime: 'Animes' };
const AREA_OF = { jogo: 'jogos', livro: 'livros', filme: 'tela', serie: 'tela', anime: 'tela' };
const STATUSES = {
  jogo: ['jogado', 'jogando', 'quero'],
  livro: ['lido', 'lendo', 'quero', 'pausado', 'abandonei'],
  filme: ['assistido', 'assistindo', 'quero', 'pausado', 'abandonei'],
  serie: ['assistido', 'assistindo', 'quero', 'pausado', 'abandonei'],
  anime: ['assistido', 'assistindo', 'quero', 'pausado', 'abandonei']
};
const STATUS_LABEL = {
  jogado: 'Zerado', jogando: 'Jogando', lido: 'Lido', lendo: 'Lendo',
  assistido: 'Assistido', assistindo: 'Assistindo', quero: 'Quero',
  pausado: 'Pausado', abandonei: 'Abandonei'
};
const STATUS_TAB_LABEL = {
  jogos: { jogado: 'Zerados', jogando: 'Jogando', quero: 'Quero jogar' },
  livros: { lido: 'Lidos', lendo: 'Lendo', quero: 'Quero ler', pausado: 'Pausados', abandonei: 'Abandonei' },
  tela: { assistido: 'Assistidos', assistindo: 'Assistindo', quero: 'Quero assistir', pausado: 'Pausados', abandonei: 'Abandonei' }
};
const SUBSTATUSES = ['zerado', 'cem', 'abandonei', 'pausado', 'infinito', 'rejogando'];
const SUBSTATUS_LABEL = { zerado: 'Zerado', cem: '100%', abandonei: 'Abandonei',
  pausado: 'Pausado', infinito: 'Infinito', rejogando: 'Rejogando' };
const THEMES = ['orbita', 'nebulosa', 'atlas'];
const THEME_LABEL = { orbita: 'Órbita Neon', nebulosa: 'Nebulosa', atlas: 'Atlas Celeste' };
const APP_VERSION = '1.1.3';
const MAX_IMPORT_BYTES = 64 * 1024 * 1024;
const MAX_ITEMS_IMPORT = 6000;

/* ---------- utilidades ---------- */
function escHtml(s){
  return String(s == null ? '' : s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function normalize(s){
  return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}
function cleanText(v, max){
  const s = String(v == null ? '' : v).trim();
  return max && s.length > max ? s.slice(0, max) : s;
}
function parseRating(v){
  if (v == null || v === '') return null;
  const s = String(v).trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return n >= 0 && n <= 10 ? Math.round(n * 10) / 10 : null;
}
function fmtRating(r){
  if (r == null) return 'A avaliar';
  return (Number.isInteger(r) ? String(r) : r.toFixed(1)).replace('.', ',');
}
function parseIntOrNull(v){
  if (v == null || v === '') return null;
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? Math.round(n) : null;
}
function parseNumberOrNull(v){
  if (v == null || v === '') return null;
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
function isValidDateStr(s){
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  if (!m) return false;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 &&
    d.getDate() === Number(m[3]);
}
function cleanDate(s){ return isValidDateStr(s) ? String(s) : ''; }
function localDateStr(d){
  const p = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}
function todayStr(){ return localDateStr(new Date()); }
function dateMs(s){ const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d).getTime(); }
function addDaysStr(s, days){ const d = new Date(dateMs(s)); d.setDate(d.getDate() + days); return localDateStr(d); }
function fmtDateBR(s){ return s ? String(s).split('-').reverse().join('/') : ''; }
function fmtMinutes(min){
  if (min == null || !Number.isFinite(min)) return '';
  min = Math.max(0, Math.round(min));
  const h = Math.floor(min / 60), m = min % 60;
  if (!h) return m + 'min';
  return h + 'h' + (m ? String(m).padStart(2, '0') : '');
}
function plural(n, one, many){ return n + ' ' + (n === 1 ? one : many); }
function newId(){
  return 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}
function cleanId(v){
  const s = String(v == null ? '' : v);
  return /^[A-Za-z0-9_-]{1,80}$/.test(s) ? s : '';
}
function validCoverUrl(u){
  return typeof u === 'string' && /^https:\/\/[^\s"'<>]+$/i.test(u) && u.length <= 2000;
}
function validCoverData(u){
  return typeof u === 'string' && u.length <= 3_500_000 &&
    /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(u);
}
function cleanGenres(list){
  const raw = Array.isArray(list) ? list
    : (typeof list === 'string' ? list.split(',') : []);
  const out = [], seen = new Set();
  for (const g of raw){
    const name = cleanText(typeof g === 'string' ? g : (g && g.name), 60);
    const key = normalize(name);
    if (name && !seen.has(key)){ seen.add(key); out.push(name); }
    if (out.length >= 12) break;
  }
  return out;
}
const GENRE_MAP = {
  action: 'Ação', adventure: 'Aventura', rpg: 'RPG', 'role-playing': 'RPG',
  strategy: 'Estratégia', simulation: 'Simulação', sports: 'Esporte', racing: 'Corrida',
  fighting: 'Luta', platformer: 'Plataforma', platform: 'Plataforma', shooter: 'Tiro/FPS',
  horror: 'Terror', puzzle: 'Quebra-cabeça', roguelike: 'Roguelike', metroidvania: 'Metroidvania',
  'open world': 'Mundo aberto', survival: 'Sobrevivência', 'souls-like': 'Souls-like',
  mmorpg: 'MMORPG', moba: 'MOBA', 'battle royale': 'Battle Royale', rhythm: 'Ritmo/Música',
  card: 'Cartas/Tabuleiro', board: 'Cartas/Tabuleiro', indie: 'Indie',
  romance: 'Romance', fantasy: 'Fantasia', 'science fiction': 'Ficção científica',
  'sci-fi': 'Ficção científica', dystopia: 'Distopia', thriller: 'Suspense', mystery: 'Mistério',
  drama: 'Drama', comedy: 'Comédia', classic: 'Clássico', biography: 'Biografia',
  history: 'História', philosophy: 'Filosofia', psychology: 'Psicologia',
  'self-help': 'Autoajuda', business: 'Negócios', science: 'Ciência', poetry: 'Poesia',
  'short stories': 'Contos', 'young adult': 'Young Adult', manga: 'HQ/Mangá',
  religion: 'Religião', children: 'Infantil', 'non-fiction': 'Não ficção', fiction: 'Ficção',
  crime: 'Crime', war: 'Guerra', western: 'Faroeste', family: 'Família', animation: 'Animação',
  documentary: 'Documentário', music: 'Música', 'slice of life': 'Slice of Life',
  supernatural: 'Sobrenatural', mecha: 'Mecha', 'martial arts': 'Artes marciais',
  school: 'Escolar', shounen: 'Shounen', shoujo: 'Shoujo', seinen: 'Seinen',
  josei: 'Josei', 'super power': 'Superpoderes', vampire: 'Vampiros', space: 'Espaço',
  'post-apocalyptic': 'Pós-apocalíptico', cyberpunk: 'Cyberpunk', steampunk: 'Steampunk',
  'visual novel': 'Visual Novel', 'point & click': 'Point & Click', casual: 'Casual',
  'free to play': 'Grátis', 'early access': 'Acesso antecipado'
};
function mapGenres(list){
  return cleanGenres((Array.isArray(list) ? list : []).map(g => {
    const name = typeof g === 'string' ? g : (g && (g.name || g.description)) || '';
    return GENRE_MAP[normalize(name)] || GENRE_MAP[String(name).toLowerCase()] || name;
  }));
}
function stripHtml(s){
  return cleanText(String(s == null ? '' : s).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '), 4000);
}
function isbnCanonical(s){
  let v = String(s == null ? '' : s).replace(/[^0-9Xx]/g, '').toUpperCase();
  if (v.length === 10 && /^\d{9}[\dX]$/.test(v)){
    const core = '978' + v.slice(0, 9);
    let sum = 0;
    for (let i = 0; i < 12; i++) sum += Number(core[i]) * (i % 2 ? 3 : 1);
    v = core + String((10 - (sum % 10)) % 10);
  }
  return /^\d{13}$/.test(v) ? v : '';
}

/* ---------- sanitização do item unificado ---------- */
function sanitizeEpisode(raw){
  if (!raw || typeof raw !== 'object') return null;
  const number = parseIntOrNull(raw.number);
  if (number == null || number < 0 || number > 10000) return null;
  return {
    number, title: cleanText(raw.title, 300), airDate: cleanDate(raw.airDate),
    runtime: parseIntOrNull(raw.runtime), watched: !!raw.watched,
    watchedAt: cleanDate(raw.watchedAt), rating: parseRating(raw.rating),
    comment: cleanText(raw.comment, 1000)
  };
}
function sanitizeSeasons(list){
  if (!Array.isArray(list)) return [];
  const byNumber = new Map();
  for (const s of list.slice(0, 80)){
    if (!s || typeof s !== 'object') continue;
    const number = parseIntOrNull(s.number);
    if (number == null || number < 0 || number > 200) continue;
    const eps = new Map();
    for (const e of (Array.isArray(s.episodes) ? s.episodes : []).slice(0, 3000)){
      const ep = sanitizeEpisode(e);
      if (ep) eps.set(ep.number, ep);
    }
    byNumber.set(number, { number, episodes: [...eps.values()].sort((a, b) => a.number - b.number) });
  }
  return [...byNumber.values()].sort((a, b) => a.number - b.number);
}
function sanitizeQuotes(list){
  if (!Array.isArray(list)) return [];
  const out = [], seen = new Set();
  for (const q of list.slice(0, 200)){
    if (!q || typeof q !== 'object') continue;
    const text = cleanText(q.text, 2000);
    if (!text) continue;
    const key = normalize(text) + '|' + (q.page || '');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ text, page: parseIntOrNull(q.page), favorite: !!q.favorite,
      createdAt: cleanText(q.createdAt, 40) });
  }
  return out;
}
function sanitizeSessions(list){
  if (!Array.isArray(list)) return [];
  const out = [], seen = new Set();
  for (const s of list.slice(0, 400)){
    if (!s || typeof s !== 'object') continue;
    const seconds = parseIntOrNull(s.seconds);
    if (seconds == null || seconds <= 0 || seconds > 7 * 24 * 3600) continue;
    const item = { date: cleanDate(s.date), startedAt: cleanText(s.startedAt, 40),
      seconds, pages: parseIntOrNull(s.pages),
      fromPage: parseIntOrNull(s.fromPage), toPage: parseIntOrNull(s.toPage) };
    const key = [item.startedAt, item.date, item.seconds, item.fromPage, item.toPage].join('|');
    if (seen.has(key)) continue;
    seen.add(key); out.push(item);
  }
  return out;
}
function sanitizeLog(list, fields){
  if (!Array.isArray(list)) return [];
  const out = [], seen = new Set();
  for (const e of list.slice(0, 2000)){
    if (!e || typeof e !== 'object') continue;
    const item = {};
    for (const f of fields) item[f] = f === 'date' ? cleanDate(e[f])
      : (typeof e[f] === 'number' ? e[f] : cleanText(e[f], 500));
    const key = JSON.stringify(item);
    if (seen.has(key)) continue;
    seen.add(key); out.push(item);
  }
  return out;
}
function normalizeStatus(kind, raw){
  const s = normalize(raw).replace(/ /g, '');
  const aliases = {
    jogado: 'jogado', zerado: 'jogado', jogados: 'jogado', finished: 'jogado', completed: 'jogado',
    jogando: 'jogando', playing: 'jogando',
    lido: 'lido', read: 'lido', lendo: 'lendo', reading: 'lendo',
    assistido: 'assistido', watched: 'assistido', assistindo: 'assistindo', watching: 'assistindo',
    quero: 'quero', querojogar: 'quero', queroler: 'quero', queroassistir: 'quero',
    wishlist: 'quero', toplay: 'quero', toread: 'quero', towatch: 'quero', backlog: 'quero',
    pausado: 'pausado', paused: 'pausado', onhold: 'pausado',
    abandonei: 'abandonei', abandoned: 'abandonei', dropped: 'abandonei', dnf: 'abandonei',
    didnotfinish: 'abandonei'
  };
  const v = aliases[s];
  if (v && STATUSES[kind].includes(v)) return v;
  if (STATUSES[kind].includes(raw)) return raw;
  return null;
}
function normalizeSubstatus(raw){
  const s = normalize(raw).replace(/ /g, '');
  const map = { zerado: 'zerado', cem: 'cem', '100': 'cem', abandonei: 'abandonei',
    dropped: 'abandonei', pausado: 'pausado', paused: 'pausado', infinito: 'infinito',
    endless: 'infinito', rejogando: 'rejogando', replaying: 'rejogando' };
  return map[s] || '';
}
function sanitizeItem(raw){
  if (!raw || typeof raw !== 'object') return null;
  const kind = KINDS.includes(raw.kind) ? raw.kind : null;
  const title = cleanText(raw.title || raw.name, 300);
  if (!kind || !title) return null;
  const status = normalizeStatus(kind, raw.status) ||
    (kind === 'jogo' ? 'jogado' : kind === 'livro' ? 'lido' : 'quero');
  const now = new Date().toISOString();
  const item = {
    id: cleanId(raw.id) || newId(), kind, title,
    originalTitle: cleanText(raw.originalTitle, 300), status,
    rating: status === 'quero' && kind !== 'jogo' ? parseRating(raw.rating) : parseRating(raw.rating),
    genres: cleanGenres(raw.genres), favorite: !!raw.favorite,
    comment: cleanText(raw.comment, 4000), synopsis: cleanText(raw.synopsis, 4000),
    coverData: validCoverData(raw.coverData) ? raw.coverData : '',
    coverUrl: validCoverUrl(raw.coverUrl) ? raw.coverUrl : '',
    releaseDate: cleanDate(raw.releaseDate), releaseLabel: cleanText(raw.releaseLabel, 80),
    year: parseIntOrNull(raw.year), queuePos: parseIntOrNull(raw.queuePos),
    source: raw.source && typeof raw.source === 'object'
      ? { provider: cleanText(raw.source.provider, 30), id: cleanText(raw.source.id, 80) }
      : { provider: '', id: '' },
    manualFields: Array.isArray(raw.manualFields)
      ? [...new Set(raw.manualFields.map(f => cleanText(f, 40)).filter(Boolean))].slice(0, 24) : [],
    startedDate: cleanDate(raw.startedDate), finishedDate: cleanDate(raw.finishedDate),
    createdAt: cleanText(raw.createdAt, 40) || now,
    updatedAt: cleanText(raw.updatedAt, 40) || now
  };
  if (kind === 'jogo'){
    item.minutes = parseIntOrNull(raw.minutes) != null ? parseIntOrNull(raw.minutes)
      : (parseNumberOrNull(raw.hours) != null ? Math.round(parseNumberOrNull(raw.hours) * 60) : null);
    item.platform = cleanText(raw.platform, 80);
    item.substatus = normalizeSubstatus(raw.substatus);
    item.substatusNote = cleanText(raw.substatusNote, 300);
    item.estimatedMinutes = parseIntOrNull(raw.estimatedMinutes) != null
      ? parseIntOrNull(raw.estimatedMinutes)
      : (parseNumberOrNull(raw.estimatedHours) != null
        ? Math.round(parseNumberOrNull(raw.estimatedHours) * 60) : null);
    item.priority = Math.min(3, Math.max(0, parseIntOrNull(
      typeof raw.priority === 'string'
        ? ({ alta: 3, media: 2, média: 2, baixa: 1 })[normalize(raw.priority)] : raw.priority) || 0));
    item.developer = cleanText(raw.developer, 160);
    item.publisher = cleanText(raw.publisher, 160);
    const mc = parseIntOrNull(raw.metacritic);
    item.metacritic = mc != null && mc >= 0 && mc <= 100 ? mc : null;
    item.screenshotUrls = (Array.isArray(raw.screenshotUrls) ? raw.screenshotUrls : [])
      .filter(validCoverUrl).slice(0, 12);
    item.screenshotData = (Array.isArray(raw.screenshotData) ? raw.screenshotData : [])
      .filter(validCoverData).slice(0, 8);
    item.steamAppId = parseIntOrNull(raw.steamAppId) || null;
    if (item.steamAppId && !item.source.provider)
      item.source = { provider: 'steam', id: String(item.steamAppId) };
  }
  if (kind === 'livro'){
    item.author = cleanText(raw.author, 200);
    item.pages = parseIntOrNull(raw.pages);
    item.currentPage = parseIntOrNull(raw.currentPage);
    item.publisher = cleanText(raw.publisher, 160);
    item.isbn = cleanText(raw.isbn, 30);
    item.tags = cleanGenres(raw.tags);
    item.quotes = sanitizeQuotes(raw.quotes);
    item.sessions = sanitizeSessions(raw.sessions);
    item.readingLog = sanitizeLog(raw.readingLog, ['date', 'page', 'delta']);
    item.readings = sanitizeLog(raw.readings, ['started', 'finished'])
      .map(r => ({ started: cleanDate(r.started), finished: cleanDate(r.finished) }));
    item.series = cleanText(raw.series, 200);
    item.seriesVolume = parseNumberOrNull(raw.seriesVolume);
    item.format = ['fisico', 'ebook', 'audiobook'].includes(raw.format) ? raw.format : '';
    item.owned = !!raw.owned;
    item.location = cleanText(raw.location, 160);
    item.loanTo = cleanText(raw.loanTo, 160);
    item.loanSince = cleanDate(raw.loanSince);
    item.olKey = cleanText(raw.olKey, 120);
  }
  if (AREA_OF[kind] === 'tela'){
    item.format = raw.format === 'filme' || kind === 'filme' ? 'filme' : 'serie';
    item.director = cleanText(raw.director, 200);
    item.studio = cleanText(raw.studio, 200);
    item.country = cleanText(raw.country, 120);
    item.language = cleanText(raw.language, 80);
    item.runtime = parseIntOrNull(raw.runtime);
    item.watchedWhere = cleanText(raw.watchedWhere, 120);
    item.rewatchCount = Math.max(0, parseIntOrNull(raw.rewatchCount) || 0);
    item.airing = !!raw.airing;
    item.seasons = sanitizeSeasons(raw.seasons);
    item.hiddenSeasons = sanitizeSeasons(raw.hiddenSeasons);
    item.episodeCount = parseIntOrNull(raw.episodeCount);
    item.events = sanitizeLog(raw.events, ['kind', 'date', 'note']);
    if (item.queuePos == null && parseIntOrNull(raw.priority) != null &&
        parseIntOrNull(raw.priority) > 0)
      item.queuePos = parseIntOrNull(raw.priority);
  }
  return item;
}
function sanitizeSettings(raw){
  const s = raw && typeof raw === 'object' ? raw : {};
  return {
    theme: THEMES.includes(s.theme) ? s.theme : 'orbita',
    telaType: ['todos', 'filme', 'serie', 'anime'].includes(s.telaType) ? s.telaType : 'todos',
    viewModes: s.viewModes && typeof s.viewModes === 'object' ? {
      jogos: ['capas', 'grade', 'planilha'].includes(s.viewModes.jogos) ? s.viewModes.jogos : 'capas',
      livros: ['capas', 'grade', 'planilha'].includes(s.viewModes.livros) ? s.viewModes.livros : 'capas',
      tela: ['capas', 'grade', 'planilha'].includes(s.viewModes.tela) ? s.viewModes.tela : 'capas'
    } : { jogos: 'capas', livros: 'capas', tela: 'capas' },
    sort: ['recentes', 'titulo', 'nota', 'fila'].includes(s.sort) ? s.sort : 'recentes',
    tmdbKey: cleanText(s.tmdbKey, 400),
    goalBooks: parseIntOrNull(s.goalBooks), goalPages: parseIntOrNull(s.goalPages),
    goalTela: parseIntOrNull(s.goalTela),
    queuePaceHours: parseNumberOrNull(s.queuePaceHours) || 7,
    autoBackup: s.autoBackup !== false,
    lastBackupAt: cleanText(s.lastBackupAt, 40),
    lastAutoBackupAt: cleanText(s.lastAutoBackupAt, 40),
    backupSnoozeUntil: cleanText(s.backupSnoozeUntil, 40),
    migrationDone: !!s.migrationDone,
    seedApplied: !!s.seedApplied,
    migrated: s.migrated && typeof s.migrated === 'object' ? {
      jogos: !!s.migrated.jogos, livros: !!s.migrated.livros, filmes: !!s.migrated.filmes
    } : { jogos: false, livros: false, filmes: false },
    scheduledIds: Array.isArray(s.scheduledIds)
      ? s.scheduledIds.map(x => cleanText(x, 120)).filter(Boolean).slice(0, 400) : [],
    activeSession: s.activeSession && typeof s.activeSession === 'object' &&
      cleanId(s.activeSession.bookId)
      ? { bookId: cleanId(s.activeSession.bookId),
          startedAt: parseIntOrNull(s.activeSession.startedAt) || 0,
          pausedMs: parseIntOrNull(s.activeSession.pausedMs) || 0,
          pausedAt: parseIntOrNull(s.activeSession.pausedAt) || 0,
          fromPage: parseIntOrNull(s.activeSession.fromPage) }
      : null
  };
}

/* ---------- merge / dedupe ---------- */
function dedupeKey(item){
  if (item.kind === 'livro'){
    const isbn = isbnCanonical(item.isbn);
    if (isbn) return 'livro:isbn:' + isbn;
    if (item.author) return 'livro:' + normalize(item.title) + '|' + normalize(item.author);
    return '';
  }
  if (AREA_OF[item.kind] === 'tela' && item.source.provider && item.source.id)
    return item.kind + ':src:' + item.source.provider + ':' + item.source.id;
  if (item.kind === 'jogo' && item.steamAppId) return 'jogo:steam:' + item.steamAppId;
  return item.kind + ':' + normalize(item.title) +
    (AREA_OF[item.kind] === 'tela' && item.year ? '|' + item.year : '');
}
const STATUS_RANK = {
  jogo: { quero: 0, jogando: 1, jogado: 2 },
  livro: { quero: 0, pausado: 1, abandonei: 1, lendo: 2, lido: 3 },
  filme: { quero: 0, pausado: 1, abandonei: 1, assistindo: 2, assistido: 3 },
  serie: { quero: 0, pausado: 1, abandonei: 1, assistindo: 2, assistido: 3 },
  anime: { quero: 0, pausado: 1, abandonei: 1, assistindo: 2, assistido: 3 }
};
function isEmptyVal(v){
  return v == null || v === '' || v === false ||
    (Array.isArray(v) && v.length === 0);
}
function unionBy(listA, listB, keyFn){
  const out = [], seen = new Set();
  for (const x of [].concat(listA || [], listB || [])){
    const k = keyFn(x);
    if (seen.has(k)) continue;
    seen.add(k); out.push(x);
  }
  return out;
}
function mergeSeasons(a, b){
  const byNumber = new Map();
  for (const season of [].concat(a || [], b || [])){
    if (!byNumber.has(season.number)) byNumber.set(season.number, new Map());
    const eps = byNumber.get(season.number);
    for (const ep of season.episodes){
      const cur = eps.get(ep.number);
      if (!cur) eps.set(ep.number, { ...ep });
      else {
        cur.watched = cur.watched || ep.watched;
        cur.watchedAt = cur.watchedAt || ep.watchedAt;
        cur.title = cur.title || ep.title;
        cur.airDate = cur.airDate || ep.airDate;
        cur.runtime = cur.runtime || ep.runtime;
        cur.rating = cur.rating != null ? cur.rating : ep.rating;
        cur.comment = cur.comment || ep.comment;
      }
    }
  }
  return [...byNumber.entries()].map(([number, eps]) => ({
    number, episodes: [...eps.values()].sort((x, y) => x.number - y.number)
  })).sort((x, y) => x.number - y.number);
}
/* Mescla incoming em existing sem apagar o que ele já tem:
   campos vazios preenchem, listas unem, status só avança. */
function mergeItem(existing, incoming){
  const out = { ...existing };
  let changed = false;
  const fill = field => {
    if (isEmptyVal(out[field]) && !isEmptyVal(incoming[field])){
      out[field] = incoming[field]; changed = true;
    }
  };
  ['originalTitle', 'rating', 'comment', 'synopsis', 'coverData', 'coverUrl',
   'releaseDate', 'releaseLabel', 'year', 'queuePos', 'startedDate', 'finishedDate',
   'minutes', 'platform', 'substatus', 'substatusNote', 'estimatedMinutes',
   'developer', 'publisher', 'metacritic', 'steamAppId', 'author', 'pages',
   'isbn', 'series', 'seriesVolume', 'format', 'location', 'loanTo', 'loanSince',
   'olKey', 'director', 'studio', 'country', 'language', 'runtime',
   'watchedWhere', 'episodeCount'].forEach(fill);
  if (!out.source.provider && incoming.source.provider){ out.source = incoming.source; changed = true; }
  if (!out.favorite && incoming.favorite){ out.favorite = true; changed = true; }
  if (incoming.owned && !out.owned){ out.owned = true; changed = true; }
  if (incoming.airing && !out.airing){ out.airing = true; changed = true; }
  if ((incoming.priority || 0) > (out.priority || 0)){ out.priority = incoming.priority; changed = true; }
  if ((incoming.rewatchCount || 0) > (out.rewatchCount || 0)){
    out.rewatchCount = incoming.rewatchCount; changed = true;
  }
  if (incoming.currentPage != null &&
      (out.currentPage == null || incoming.currentPage > out.currentPage)){
    out.currentPage = incoming.currentPage; changed = true;
  }
  const rank = STATUS_RANK[out.kind] || {};
  if ((rank[incoming.status] || 0) > (rank[out.status] || 0)){
    out.status = incoming.status; changed = true;
  }
  const unions = [
    ['genres', x => normalize(x)], ['tags', x => normalize(x)],
    ['manualFields', x => x], ['screenshotUrls', x => x],
    ['quotes', x => normalize(x.text) + '|' + (x.page || '')],
    ['sessions', x => [x.startedAt, x.date, x.seconds].join('|')],
    ['readingLog', x => JSON.stringify(x)],
    ['readings', x => JSON.stringify(x)],
    ['events', x => JSON.stringify(x)]
  ];
  for (const [field, keyFn] of unions){
    if (Array.isArray(incoming[field]) && incoming[field].length){
      const merged = unionBy(out[field], incoming[field], keyFn);
      if (merged.length !== (out[field] || []).length){ out[field] = merged; changed = true; }
    }
  }
  if (Array.isArray(incoming.screenshotData) && incoming.screenshotData.length &&
      !(out.screenshotData || []).length){
    out.screenshotData = incoming.screenshotData; changed = true;
  }
  if ((incoming.seasons || []).length){
    const before = JSON.stringify(out.seasons || []);
    out.seasons = mergeSeasons(out.seasons, incoming.seasons);
    if (JSON.stringify(out.seasons) !== before) changed = true;
  }
  if ((incoming.hiddenSeasons || []).length && !(out.hiddenSeasons || []).length){
    out.hiddenSeasons = incoming.hiddenSeasons; changed = true;
  }
  if (changed) out.updatedAt = new Date().toISOString();
  return { item: out, changed };
}
function mergeItems(existing, incomingRaw){
  const items = (existing || []).map(i => ({ ...i }));
  const byId = new Map(items.map(i => [i.id, i]));
  const byKey = new Map();
  for (const i of items){ const k = dedupeKey(i); if (k && !byKey.has(k)) byKey.set(k, i); }
  const report = { added: 0, merged: 0, completed: 0, ignored: 0, byKind: {}, byStatus: {} };
  for (const raw of incomingRaw || []){
    const incoming = sanitizeItem(raw);
    if (!incoming){ report.ignored++; continue; }
    const key = dedupeKey(incoming);
    const found = byId.get(incoming.id) || (key ? byKey.get(key) : null);
    if (found){
      const { item, changed } = mergeItem(found, incoming);
      const idx = items.indexOf(found);
      items[idx] = item;
      byId.set(item.id, item);
      const k2 = dedupeKey(item); if (k2) byKey.set(k2, item);
      report.merged++;
      if (changed) report.completed++;
    } else {
      items.push(incoming);
      byId.set(incoming.id, incoming);
      if (key) byKey.set(key, incoming);
      report.added++;
    }
    report.byKind[incoming.kind] = (report.byKind[incoming.kind] || 0) + 1;
    report.byStatus[incoming.status] = (report.byStatus[incoming.status] || 0) + 1;
  }
  return { items, report };
}

/* ---------- importação dos formatos antigos + Universo ---------- */
function detectImport(data){
  if (Array.isArray(data)) return { source: 'lista', items: data };
  if (!data || typeof data !== 'object') return null;
  if (data.app === 'meu-universo' && Array.isArray(data.items))
    return { source: 'universo', items: data.items, settings: data.settings || null };
  if (Array.isArray(data.games)) return { source: 'jogos', items: data.games };
  if (Array.isArray(data.books))
    return { source: 'livros', items: data.books, goal: data.goal || null };
  if (Array.isArray(data.titles)) return { source: 'filmes', items: data.titles };
  if (Array.isArray(data.items)) return { source: 'universo', items: data.items };
  return null;
}
function convertImported(source, raw){
  if (!raw || typeof raw !== 'object') return null;
  if (source === 'universo') return sanitizeItem(raw);
  if (source === 'jogos'){
    return sanitizeItem({ ...raw, kind: 'jogo',
      coverUrl: validCoverUrl(raw.coverUrl) ? raw.coverUrl : '',
      coverData: raw.coverData || '' });
  }
  if (source === 'livros'){
    return sanitizeItem({ ...raw, kind: 'livro',
      coverData: raw.coverData || '', coverUrl: raw.coverUrl || '' });
  }
  if (source === 'filmes'){
    const kind = ['filme', 'serie', 'anime'].includes(raw.type) ? raw.type : null;
    if (!kind) return null;
    return sanitizeItem({ ...raw, kind,
      coverData: raw.posterData || '', coverUrl: raw.posterUrl || '' });
  }
  /* lista pura: tenta pelo formato dos campos */
  if (raw.kind) return sanitizeItem(raw);
  if (raw.type && ['filme', 'serie', 'anime'].includes(raw.type))
    return convertImported('filmes', raw);
  if (raw.author || raw.pages || raw.isbn) return convertImported('livros', raw);
  return convertImported('jogos', raw);
}
function parseImportData(data, byteSize){
  if (byteSize != null && byteSize > MAX_IMPORT_BYTES)
    return { error: 'Arquivo grande demais (máx. 64 MB). Nada foi alterado.' };
  const detected = detectImport(data);
  if (!detected) return { error: 'Não reconheci este arquivo. Nada foi alterado.' };
  if (!detected.items.length)
    return { error: 'O arquivo está vazio. Nada foi alterado.' };
  if (detected.items.length > MAX_ITEMS_IMPORT)
    return { error: 'Arquivo com itens demais. Nada foi alterado.' };
  const items = [];
  let ignored = 0;
  for (const raw of detected.items){
    const item = convertImported(detected.source, raw);
    if (item) items.push(item); else ignored++;
  }
  if (!items.length)
    return { error: 'Nenhum item válido neste arquivo. Nada foi alterado.' };
  return { source: detected.source, items, ignored,
    goal: detected.goal || null, settings: detected.settings || null };
}
function importReport(items){
  const byKind = {}, byStatus = {};
  let withCover = 0, withRating = 0, inQueue = 0;
  for (const i of items){
    byKind[i.kind] = (byKind[i.kind] || 0) + 1;
    byStatus[i.status] = (byStatus[i.status] || 0) + 1;
    if (i.coverData || i.coverUrl) withCover++;
    if (i.rating != null) withRating++;
    if (i.status === 'quero') inQueue++;
  }
  return { total: items.length, byKind, byStatus, withCover, withRating, inQueue };
}
/* ZIP do backup do Meus Jogos (games.json + covers/ + screenshots/).
   Parser mínimo: diretório central, métodos stored/deflate. */
async function unzipEntries(arrayBuffer){
  const bytes = new Uint8Array(arrayBuffer);
  if (bytes.length > MAX_IMPORT_BYTES) throw new Error('ZIP grande demais (máx. 64 MB).');
  const view = new DataView(arrayBuffer);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65536); i--){
    if (view.getUint32(i, true) === 0x06054b50){ eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Arquivo ZIP inválido.');
  const count = view.getUint16(eocd + 10, true);
  let offset = view.getUint32(eocd + 16, true);
  if (count > 4000) throw new Error('ZIP com arquivos demais.');
  const entries = [];
  const decoder = new TextDecoder();
  let totalUncompressed = 0;
  for (let n = 0; n < count; n++){
    if (view.getUint32(offset, true) !== 0x02014b50) break;
    const method = view.getUint16(offset + 10, true);
    const compSize = view.getUint32(offset + 20, true);
    const uncompSize = view.getUint32(offset + 24, true);
    const nameLen = view.getUint16(offset + 28, true);
    const extraLen = view.getUint16(offset + 30, true);
    const commentLen = view.getUint16(offset + 32, true);
    const localOffset = view.getUint32(offset + 42, true);
    const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLen));
    totalUncompressed += uncompSize;
    if (totalUncompressed > 192 * 1024 * 1024)
      throw new Error('ZIP descompactado grande demais.');
    entries.push({ name, method, compSize, uncompSize, localOffset });
    offset += 46 + nameLen + extraLen + commentLen;
  }
  async function extract(entry){
    const lo = entry.localOffset;
    if (view.getUint32(lo, true) !== 0x04034b50) throw new Error('ZIP corrompido.');
    const nameLen = view.getUint16(lo + 26, true);
    const extraLen = view.getUint16(lo + 28, true);
    const start = lo + 30 + nameLen + extraLen;
    const comp = bytes.subarray(start, start + entry.compSize);
    if (entry.method === 0) return comp.slice();
    if (entry.method === 8){
      if (typeof DecompressionStream === 'undefined')
        throw new Error('Este aparelho não conseguiu descompactar o ZIP.');
      const stream = new Blob([comp]).stream()
        .pipeThrough(new DecompressionStream('deflate-raw'));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    }
    throw new Error('Método de compressão do ZIP não suportado.');
  }
  return { entries, extract };
}
function bytesToBase64(bytes){
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk)
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  return btoa(bin);
}
async function parseJogosZip(arrayBuffer){
  const { entries, extract } = await unzipEntries(arrayBuffer);
  const gamesEntry = entries.find(e => /(^|\/)games\.json$/i.test(e.name));
  if (!gamesEntry) throw new Error('Não achei o games.json dentro do ZIP.');
  if (gamesEntry.uncompSize > 16 * 1024 * 1024)
    throw new Error('games.json grande demais.');
  const gamesJson = JSON.parse(new TextDecoder().decode(await extract(gamesEntry)));
  const parsed = parseImportData(gamesJson, gamesEntry.uncompSize);
  if (parsed.error) throw new Error(parsed.error);
  const byEntryName = new Map(entries.map(e => [e.name, e]));
  const mimeOf = name => /\.png$/i.test(name) ? 'image/png'
    : /\.webp$/i.test(name) ? 'image/webp' : 'image/jpeg';
  for (const item of parsed.items){
    const raw = (gamesJson.games || []).find(g =>
      cleanId(g.id) === item.id || normalize(g.title) === normalize(item.title));
    const coverName = raw && (raw.coverFile ||
      entries.find(e => e.name === 'covers/' + raw.id + '.jpg')?.name);
    const coverEntry = coverName && byEntryName.get(coverName);
    if (coverEntry && coverEntry.uncompSize <= 3_500_000 && !item.coverData){
      const data = 'data:' + mimeOf(coverName) + ';base64,' +
        bytesToBase64(await extract(coverEntry));
      if (validCoverData(data)) item.coverData = data;
    }
    const shotNames = raw && Array.isArray(raw.screenshotFiles) ? raw.screenshotFiles : [];
    const shots = [];
    for (const name of shotNames.slice(0, 8)){
      const e = byEntryName.get(name);
      if (e && e.uncompSize <= 3_500_000){
        const data = 'data:' + mimeOf(name) + ';base64,' + bytesToBase64(await extract(e));
        if (validCoverData(data)) shots.push(data);
      }
    }
    if (shots.length) item.screenshotData = shots;
  }
  return parsed;
}

/* ---------- backup único ---------- */
function buildBackup(items, settings, nowIso){
  const { tmdbKey, scheduledIds, activeSession, ...safeSettings } = settings || {};
  return {
    app: 'meu-universo', version: 1, exportedAt: nowIso || new Date().toISOString(),
    settings: safeSettings,
    items: (items || []).map(i => ({ ...i }))
  };
}
function autoBackupDue(lastAutoAt, enabled, nowMs){
  if (!enabled) return false;
  if (!lastAutoAt) return true;
  const last = Date.parse(lastAutoAt);
  return !Number.isFinite(last) || (nowMs || Date.now()) - last >= 7 * 24 * 3600 * 1000;
}

/* ---------- derivados ---------- */
function isInProgress(i){
  return i.status === 'jogando' || i.status === 'lendo' || i.status === 'assistindo';
}
function isFinished(i){
  return i.status === 'jogado' || i.status === 'lido' || i.status === 'assistido';
}
function mainEpisodes(item){
  const out = [];
  for (const s of item.seasons || []){
    if (s.number === 0) continue;
    for (const ep of s.episodes) out.push({ season: s.number, ...ep });
  }
  return out;
}
function episodeProgress(item){
  const eps = mainEpisodes(item);
  const watched = eps.filter(e => e.watched).length;
  return { watched, total: eps.length,
    pct: eps.length ? Math.round(watched / eps.length * 100) : null };
}
function nextEpisode(item, today){
  const t = today || todayStr();
  for (const ep of mainEpisodes(item)){
    if (!ep.watched && (!ep.airDate || ep.airDate <= t)) return ep;
  }
  return null;
}
function nextFutureEpisode(item, today){
  const t = today || todayStr();
  const future = mainEpisodes(item)
    .filter(e => !e.watched && e.airDate && e.airDate > t)
    .sort((a, b) => a.airDate < b.airDate ? -1 : 1);
  return future[0] || null;
}
function progressOf(item){
  if (item.kind === 'livro'){
    if (item.pages && item.currentPage != null)
      return { pct: Math.min(100, Math.round(item.currentPage / item.pages * 100)),
        label: 'p. ' + item.currentPage + ' de ' + item.pages };
    return { pct: null, label: item.currentPage != null ? 'p. ' + item.currentPage : '' };
  }
  if (item.kind === 'jogo'){
    if (item.estimatedMinutes && item.minutes != null)
      return { pct: Math.min(100, Math.round(item.minutes / item.estimatedMinutes * 100)),
        label: fmtMinutes(item.minutes) + ' jogadas' };
    return { pct: null, label: item.minutes != null ? fmtMinutes(item.minutes) + ' jogadas' : '' };
  }
  if (item.format !== 'filme'){
    const p = episodeProgress(item);
    const next = nextEpisode(item);
    return { pct: p.pct,
      label: next ? 'T' + next.season + ' · Ep. ' + next.number +
          (p.total ? '/' + p.total : '')
        : (p.total ? p.watched + '/' + p.total + ' episódios' : '') };
  }
  return { pct: null, label: item.runtime ? fmtMinutes(item.runtime) : '' };
}
/* Prioridade gravada: Normal=0, Baixa=1, Média=2, Alta=3 (legado do
   formulário). O rank corrige a ordem sem migrar dado nenhum:
   Alta > Média > Normal > Baixa. Na v1.0.5 Baixa passava Normal. */
function priorityRank(item){
  return ({ 3: 3, 2: 2, 0: 1, 1: 0 })[item && item.priority || 0] ?? 1;
}
function queueGroupKinds(kind){
  return AREA_OF[kind] === 'tela' ? ['filme', 'serie', 'anime'] : [kind];
}
/* Posição explícita manda (↑/↓ sempre tem efeito visível); prioridade
   desempata posição igual/ausente e é "assada" na posição pela
   normalizeQueues ao carregar/importar/trocar prioridade. */
function queueSort(a, b){
  const pa = a.queuePos == null ? 1e9 : a.queuePos;
  const pb = b.queuePos == null ? 1e9 : b.queuePos;
  if (pa !== pb) return pa - pb;
  if (a.kind === 'jogo' && b.kind === 'jogo' &&
      priorityRank(b) !== priorityRank(a))
    return priorityRank(b) - priorityRank(a);
  return String(a.createdAt).localeCompare(String(b.createdAt));
}
/* Reatribui queuePos 1..n por grupo de área (Tela junta filme/série/
   anime: nada de vários "#1"), ordenando por prioridade (jogos),
   posição atual e antiguidade. Devolve itens novos só onde mudou. */
function normalizeQueues(items){
  let changed = false;
  const posById = new Map();
  for (const kinds of [['jogo'], ['livro'], ['filme', 'serie', 'anime']]){
    const queue = items.filter(i => i.status === 'quero' &&
      kinds.includes(i.kind)).sort((a, b) => {
        if (a.kind === 'jogo' && b.kind === 'jogo' &&
            priorityRank(b) !== priorityRank(a))
          return priorityRank(b) - priorityRank(a);
        return queueSort(a, b);
      });
    queue.forEach((item, idx) => posById.set(item.id, idx + 1));
  }
  const out = items.map(item => {
    if (!posById.has(item.id) || item.queuePos === posById.get(item.id))
      return item;
    changed = true;
    return { ...item, queuePos: posById.get(item.id) };
  });
  return { items: out, changed };
}
/* Posição real (1-based) do item na fila da área dele, para o selo. */
function queueRankOf(items, item){
  if (!item || item.status !== 'quero') return null;
  const queue = queueOf(items, queueGroupKinds(item.kind));
  const idx = queue.findIndex(i => i.id === item.id);
  return idx >= 0 ? idx + 1 : null;
}
function queueOf(items, kinds){
  return items.filter(i => i.status === 'quero' &&
    (!kinds || kinds.includes(i.kind))).sort(queueSort);
}
function readingPacePagesPerHour(items){
  let seconds = 0, pages = 0;
  for (const i of items){
    if (i.kind !== 'livro') continue;
    for (const s of i.sessions || []){
      if (s.pages && s.seconds){ seconds += s.seconds; pages += s.pages; }
    }
  }
  if (seconds >= 1800 && pages >= 20) return pages / (seconds / 3600);
  return 30;
}
/* Coloca o item na fila da área respeitando a faixa de prioridade
   (jogos): entra depois do último de prioridade maior/igual.
   Reatribui posições 1..n da fila. Puro/testável. */
function placeInQueue(items, id){
  const item = items.find(i => i.id === id);
  if (!item || item.status !== 'quero') return items;
  const kinds = queueGroupKinds(item.kind);
  const queue = queueOf(items.filter(i => i.id !== id), kinds);
  let idx = queue.length;
  if (item.kind === 'jogo'){
    const rank = priorityRank(item);
    const firstLower = queue.findIndex(i => priorityRank(i) < rank);
    if (firstLower >= 0) idx = firstLower;
  }
  queue.splice(idx, 0, item);
  const posById = new Map(queue.map((i, n) => [i.id, n + 1]));
  return items.map(i => posById.has(i.id) && i.queuePos !== posById.get(i.id)
    ? { ...i, queuePos: posById.get(i.id) } : i);
}
/* Minutos que a próxima sessão/obra pede; null = sem estimativa honesta. */
function sessionMinutes(item, items){
  if (item.kind === 'jogo'){
    if (item.substatus === 'infinito' || item.status === 'jogando' && !item.estimatedMinutes)
      return 30;
    if (!item.estimatedMinutes) return null;
    const remaining = Math.max(15, item.estimatedMinutes - (item.minutes || 0));
    /* Sessão, não a obra inteira — também na fila (v1.0.6): com
       "1 hora" a roleta sorteia a fila de verdade. */
    return Math.min(remaining, 60);
  }
  if (item.kind === 'livro'){
    if (!item.pages) return null;
    const pace = readingPacePagesPerHour(items || [item]);
    const remainingPages = Math.max(1, item.pages - (item.currentPage || 0));
    const total = Math.round(remainingPages / pace * 60);
    return Math.min(total, 45);
  }
  if (item.format === 'filme') return item.runtime || null;
  const next = nextEpisode(item);
  return (next && next.runtime) || item.runtime ||
    (item.kind === 'anime' ? 24 : 45);
}
function rouletteCandidates(items, opts){
  const o = opts || {};
  const maxMinutes = o.maxMinutes || null;
  const kinds = o.kinds && o.kinds.length ? o.kinds : KINDS;
  const pool = [], unknown = [];
  for (const item of items){
    if (!kinds.includes(item.kind)) continue;
    if (!(item.status === 'quero' || isInProgress(item))) continue;
    if (['pausado', 'abandonei'].includes(item.substatus)) continue;
    if (item.releaseDate && item.releaseDate > todayStr() && item.status === 'quero') continue;
    if (AREA_OF[item.kind] === 'tela' && item.format !== 'filme' &&
        item.status === 'assistindo' && !nextEpisode(item)) continue;
    const minutes = sessionMinutes(item, items);
    const entry = { item, minutes,
      weight: 1 + (item.status === 'quero'
        ? Math.max(0, 6 - (item.queuePos == null ? 6 : item.queuePos)) +
          priorityRank(item) * 2
        : 4) };
    if (maxMinutes && minutes == null) unknown.push(entry);
    else if (!maxMinutes || minutes <= maxMinutes) pool.push(entry);
  }
  return { pool, unknownCount: unknown.length };
}
function pickRoulette(pool, rand){
  if (!pool.length) return null;
  const total = pool.reduce((s, e) => s + e.weight, 0);
  let r = (rand || Math.random)() * total;
  for (const e of pool){ r -= e.weight; if (r <= 0) return e; }
  return pool[pool.length - 1];
}
/* Plano do giro da roleta (v1.0.3): sequência de candidatos que
   cicla rápido e desacelera (intervalos crescentes, ease-out) até
   pousar exatamente no item sorteado. Puro/testável: não sorteia
   nada, só monta a animação em volta do pickRoulette. */
function rouletteSpinPlan(pool, pick, rand){
  if (!pool.length || !pick) return { entries: [], delays: [], totalMs: 0 };
  const random = rand || Math.random;
  const order = pool.slice();
  for (let i = order.length - 1; i > 0; i--){
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const steps = Math.min(30, Math.max(18, pool.length * 4));
  const entries = [];
  for (let i = 0; i < steps; i++) entries.push(order[i % order.length]);
  entries[steps - 1] = pick;
  if (steps > 1 && entries[steps - 2] === pick && order.length > 1)
    entries[steps - 2] = order.find(e => e !== pick) || pick;
  const raw = entries.map((_, i) => 42 * Math.pow(1.14, i));
  const scale = 1800 / raw.reduce((a, b) => a + b, 0);
  const delays = raw.map(d => Math.max(30, Math.round(d * scale)));
  return { entries, delays,
    totalMs: delays.reduce((a, b) => a + b, 0) };
}
function upcomingReleases(items, today, days){
  const t = today || todayStr();
  const limit = addDaysStr(t, days || 90);
  const out = [];
  for (const item of items){
    if (item.releaseDate && item.releaseDate >= t && item.releaseDate <= limit &&
        (item.status === 'quero' || isInProgress(item)))
      out.push({ item, date: item.releaseDate, kind: 'estreia',
        label: item.kind === 'jogo' ? 'Lançamento' : 'Estreia' });
    if (AREA_OF[item.kind] === 'tela' && item.format !== 'filme' &&
        (item.status === 'assistindo' || item.status === 'quero')){
      const ep = nextFutureEpisode(item, t);
      if (ep && ep.airDate <= limit)
        out.push({ item, date: ep.airDate, kind: 'episodio',
          label: 'T' + ep.season + ' · Ep. ' + ep.number });
    }
  }
  return out.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 :
    a.item.title.localeCompare(b.item.title));
}
function countdownLabel(date, today){
  const diff = Math.round((dateMs(date) - dateMs(today || todayStr())) / 86400000);
  if (diff <= 0) return 'hoje';
  if (diff === 1) return 'amanhã';
  if (diff < 7) return 'em ' + diff + ' dias';
  if (diff < 14) return 'em 1 semana';
  if (diff < 30) return 'em ' + Math.round(diff / 7) + ' semanas';
  return fmtDateBR(date);
}
function notificationPlan(items, nowMs){
  const now = nowMs || Date.now();
  const plan = [];
  for (const rel of upcomingReleases(items, todayStr(), 90)){
    const [y, m, d] = rel.date.split('-').map(Number);
    const when = new Date(y, m - 1, d, 9, 0, 0).getTime();
    if (when <= now) continue;
    plan.push({
      id: 'rel-' + rel.item.id + '-' + rel.date + '-' + rel.kind,
      title: rel.item.title,
      body: rel.kind === 'episodio'
        ? 'Episódio novo hoje: ' + rel.label
        : (rel.item.kind === 'jogo' ? 'Lançou hoje no seu Universo'
          : 'Estreia hoje no seu Universo'),
      epochMs: when
    });
    if (plan.length >= 60) break;
  }
  return plan;
}
function itemMinutesTotal(item){
  if (item.kind === 'jogo') return item.minutes || 0;
  if (item.kind === 'livro')
    return Math.round((item.sessions || []).reduce((s, x) => s + (x.seconds || 0), 0) / 60);
  if (item.format === 'filme')
    return item.status === 'assistido'
      ? (item.runtime || 0) * (1 + (item.rewatchCount || 0)) : 0;
  return mainEpisodes(item).filter(e => e.watched)
    .reduce((s, e) => s + (e.runtime || item.runtime ||
      (item.kind === 'anime' ? 24 : 45)), 0);
}
function computeStats(items, year){
  const y = year || new Date().getFullYear();
  const byKind = {}, byArea = { jogos: 0, livros: 0, tela: 0 };
  let finishedYear = 0, ratingSum = 0, ratingCount = 0, totalMinutes = 0;
  const monthly = Array(12).fill(0);
  const genres = new Map();
  for (const i of items){
    byKind[i.kind] = (byKind[i.kind] || 0) + 1;
    byArea[AREA_OF[i.kind]]++;
    totalMinutes += itemMinutesTotal(i);
    if (i.rating != null && isFinished(i)){ ratingSum += i.rating; ratingCount++; }
    if (isFinished(i) && i.finishedDate && i.finishedDate.startsWith(String(y))){
      finishedYear++;
      monthly[Number(i.finishedDate.slice(5, 7)) - 1]++;
    }
    for (const g of i.genres) genres.set(g, (genres.get(g) || 0) + 1);
  }
  return {
    total: items.length, byKind, byArea, finishedYear, monthly, totalMinutes,
    avgRating: ratingCount ? Math.round(ratingSum / ratingCount * 10) / 10 : null,
    topGenres: [...genres.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8),
    inProgress: items.filter(isInProgress).length,
    inQueue: items.filter(i => i.status === 'quero').length
  };
}
/* ---------- estatísticas unificadas + retrospectiva (v1.1) ----------
   Só campos que já existem no modelo; nada de histórico inventado.
   Item sem data/nota/duração fica fora daquela conta e o
   denominador vai junto no resultado para a UI explicar. Tempo por
   área é o tempo REGISTRADO acumulado (jogo: minutos lançados;
   livro: sessões cronometradas; tela: duração de filme/episódios
   assistidos) — não é fatiado por ano porque a maioria dos campos
   não tem data; a retrospectiva usa só evidência datada. */
function finishedYearOf(item){
  return item && isFinished(item) && isValidDateStr(item.finishedDate)
    ? Number(item.finishedDate.slice(0, 4)) : null;
}
function statsYears(items, currentYear){
  const years = new Set([currentYear || new Date().getFullYear()]);
  for (const i of items || []){
    const fy = finishedYearOf(i);
    if (fy) years.add(fy);
    for (const s of i.sessions || [])
      if (isValidDateStr(s.date)) years.add(Number(s.date.slice(0, 4)));
    for (const ep of mainEpisodes(i))
      if (ep.watched && isValidDateStr(ep.watchedAt))
        years.add(Number(ep.watchedAt.slice(0, 4)));
  }
  return [...years].sort((a, b) => b - a);
}
function ratingDistribution(ratedItems){
  const buckets = [
    { label: 'abaixo de 5', count: 0 }, { label: '5', count: 0 },
    { label: '6', count: 0 }, { label: '7', count: 0 },
    { label: '8', count: 0 }, { label: '9', count: 0 },
    { label: '10', count: 0 }
  ];
  for (const i of ratedItems || []){
    if (i.rating == null) continue;
    const idx = i.rating >= 10 ? 6 : i.rating < 5 ? 0
      : Math.floor(i.rating) - 4;
    buckets[idx].count++;
  }
  return buckets;
}
function topRatedOf(list, limit){
  return [...(list || [])].filter(i => i.rating != null)
    .sort((a, b) => b.rating - a.rating ||
      String(b.finishedDate || '').localeCompare(String(a.finishedDate || '')) ||
      a.title.localeCompare(b.title, 'pt-BR'))
    .slice(0, limit || 8);
}
function genreRanking(list, limit){
  const map = new Map();
  for (const i of list || [])
    for (const g of i.genres || []) map.set(g, (map.get(g) || 0) + 1);
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'))
    .slice(0, limit || 8)
    .map(([genre, count]) => ({ genre, count }));
}
/* Duração conhecida que falta para esvaziar um item da fila;
   null = sem estimativa honesta (fora da previsão). */
function queueRemainingMinutes(item, items){
  if (item.kind === 'jogo'){
    if (item.substatus === 'infinito') return null;
    if (!item.estimatedMinutes) return null;
    return Math.max(0, item.estimatedMinutes - (item.minutes || 0));
  }
  if (item.kind === 'livro'){
    if (!item.pages) return null;
    const remaining = Math.max(0, item.pages - (item.currentPage || 0));
    return Math.round(remaining / readingPacePagesPerHour(items || [item]) * 60);
  }
  if (item.format === 'filme') return item.runtime || null;
  const eps = mainEpisodes(item);
  const perEp = item.runtime || (item.kind === 'anime' ? 24 : 45);
  if (eps.length)
    return eps.filter(e => !e.watched)
      .reduce((s, e) => s + (e.runtime || perEp), 0);
  if (item.episodeCount) return item.episodeCount * perEp;
  return null;
}
function queueForecast(items, paceHoursPerWeek, today){
  const pace = Math.max(0.5, paceHoursPerWeek || 7);
  const queue = (items || []).filter(i => i.status === 'quero');
  const byArea = { jogos: 0, livros: 0, tela: 0 };
  let knownMinutes = 0, unknown = 0, endless = 0;
  for (const i of queue){
    byArea[AREA_OF[i.kind]]++;
    if (i.kind === 'jogo' && i.substatus === 'infinito'){ endless++; continue; }
    const mins = queueRemainingMinutes(i, items);
    if (mins == null) unknown++;
    else knownMinutes += mins;
  }
  const weeks = knownMinutes ? knownMinutes / 60 / pace : 0;
  return {
    total: queue.length, byArea, knownMinutes, unknown, endless,
    knownCount: queue.length - unknown - endless, pace,
    weeks: Math.round(weeks * 10) / 10,
    finishDate: knownMinutes
      ? addDaysStr(today || todayStr(), Math.ceil(weeks * 7)) : null
  };
}
function universeStats(items, opts){
  const o = opts || {};
  const list = items || [];
  const currentYear = o.currentYear || new Date().getFullYear();
  const period = o.period === 'tudo' || o.period == null
    ? 'tudo' : Number(o.period);
  const inPeriod = i => period === 'tudo'
    ? isFinished(i) : finishedYearOf(i) === period;
  const finished = list.filter(inPeriod);
  const finishedAll = list.filter(isFinished);
  const rated = finished.filter(i => i.rating != null);
  const byAreaCount = { jogos: 0, livros: 0, tela: 0 };
  const finishedByArea = { jogos: 0, livros: 0, tela: 0 };
  const timeByArea = { jogos: 0, livros: 0, tela: 0 };
  const timeItemsByArea = { jogos: 0, livros: 0, tela: 0 };
  for (const i of list){
    const area = AREA_OF[i.kind];
    byAreaCount[area]++;
    const mins = itemMinutesTotal(i);
    timeByArea[area] += mins;
    if (mins > 0) timeItemsByArea[area]++;
  }
  for (const i of finished) finishedByArea[AREA_OF[i.kind]]++;
  const monthly = Array(12).fill(0);
  const yearlyMap = new Map();
  for (const i of finishedAll){
    const y = finishedYearOf(i);
    if (!y) continue;
    yearlyMap.set(y, (yearlyMap.get(y) || 0) + 1);
    if (period !== 'tudo' && y === period)
      monthly[Number(i.finishedDate.slice(5, 7)) - 1]++;
  }
  const settings = o.settings || {};
  const goalDone = list.filter(i => i.kind === 'livro' &&
    i.status === 'lido' && finishedYearOf(i) === currentYear);
  return {
    period, currentYear, years: statsYears(list, currentYear),
    total: list.length, byAreaCount,
    inProgress: list.filter(isInProgress).length,
    favorites: list.filter(i => i.favorite).length,
    finishedCount: finished.length,
    finishedAllCount: finishedAll.length,
    finishedNoDate: finishedAll.filter(i => !finishedYearOf(i)).length,
    finishedByArea, monthly,
    yearly: [...yearlyMap.entries()].sort((a, b) => a[0] - b[0])
      .map(([year, count]) => ({ year, count })),
    timeByArea, timeItemsByArea,
    totalMinutes: timeByArea.jogos + timeByArea.livros + timeByArea.tela,
    ratedCount: rated.length,
    avgRating: rated.length
      ? Math.round(rated.reduce((s, i) => s + i.rating, 0) /
          rated.length * 10) / 10 : null,
    distribution: ratingDistribution(rated),
    topRated: topRatedOf(finished, 8),
    genresPresent: genreRanking(list, 8),
    genresFinished: genreRanking(finished, 8),
    queue: queueForecast(list, settings.queuePaceHours, o.today),
    goal: {
      year: currentYear,
      books: settings.goalBooks || null,
      pages: settings.goalPages || null,
      doneBooks: goalDone.length,
      donePages: goalDone.reduce((s, i) => s + (i.pages || 0), 0),
      donePagesKnown: goalDone.filter(i => i.pages).length
    }
  };
}
function yearRetrospective(items, year, opts){
  const o = opts || {};
  const y = Number(year) || o.currentYear || new Date().getFullYear();
  const list = items || [];
  const finished = list.filter(i => finishedYearOf(i) === y);
  const byArea = { jogos: 0, livros: 0, tela: 0 };
  const monthly = Array(12).fill(0);
  for (const i of finished){
    byArea[AREA_OF[i.kind]]++;
    monthly[Number(i.finishedDate.slice(5, 7)) - 1]++;
  }
  const bestByArea = {};
  for (const area of ['jogos', 'livros', 'tela'])
    bestByArea[area] = topRatedOf(
      finished.filter(i => AREA_OF[i.kind] === area), 1)[0] || null;
  const mostTime = [...finished]
    .map(i => ({ item: i, minutes: itemMinutesTotal(i) }))
    .filter(x => x.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes ||
      a.item.title.localeCompare(b.item.title, 'pt-BR'))[0] || null;
  const genres = genreRanking(finished, 8);
  /* Evidência datada do ano: sessões de leitura, episódios com
     watchedAt e filmes terminados. Jogo não tem log datado: as
     horas entram como "nos jogos zerados no ano", sem fingir que
     foram todas jogadas nele. */
  let sessionMinutes = 0, sessionPages = 0, episodesInYear = 0,
    episodeMinutes = 0, filmMinutes = 0, watchedEpisodesTotal = 0,
    watchedEpisodesNoDate = 0;
  for (const i of list){
    for (const s of i.sessions || []){
      if (isValidDateStr(s.date) && Number(s.date.slice(0, 4)) === y){
        sessionMinutes += Math.round((s.seconds || 0) / 60);
        sessionPages += s.pages || 0;
      }
    }
    for (const ep of mainEpisodes(i)){
      if (!ep.watched) continue;
      watchedEpisodesTotal++;
      if (isValidDateStr(ep.watchedAt)){
        if (Number(ep.watchedAt.slice(0, 4)) === y){
          episodesInYear++;
          episodeMinutes += ep.runtime || i.runtime ||
            (i.kind === 'anime' ? 24 : 45);
        }
      } else watchedEpisodesNoDate++;
    }
    if (i.format === 'filme' && finishedYearOf(i) === y)
      filmMinutes += i.runtime || 0;
  }
  const gameMinutesFinished = finished.filter(i => i.kind === 'jogo')
    .reduce((s, i) => s + (i.minutes || 0), 0);
  const finishedBookPages = finished.filter(i => i.kind === 'livro')
    .reduce((s, i) => s + (i.pages || 0), 0);
  const datedMinutes = sessionMinutes + episodeMinutes + filmMinutes;
  const retro = {
    year: y, years: statsYears(list, o.currentYear),
    finishedCount: finished.length, byArea, monthly,
    bestByArea, topRated: topRatedOf(finished, 5), mostTime,
    genreOfYear: genres[0] || null, genres,
    ratedCount: finished.filter(i => i.rating != null).length,
    avgRating: (() => {
      const r = finished.filter(i => i.rating != null);
      return r.length ? Math.round(
        r.reduce((s, i) => s + i.rating, 0) / r.length * 10) / 10 : null;
    })(),
    sessionMinutes, sessionPages, episodesInYear, episodeMinutes,
    filmMinutes, datedMinutes, gameMinutesFinished, finishedBookPages,
    watchedEpisodesTotal, watchedEpisodesNoDate
  };
  retro.summary = retrospectiveSummary(retro);
  return retro;
}
function retrospectiveSummary(r){
  const parts = [];
  if (r.finishedCount){
    const bits = [];
    if (r.byArea.jogos) bits.push(plural(r.byArea.jogos, 'jogo zerado', 'jogos zerados'));
    if (r.byArea.livros) bits.push(plural(r.byArea.livros, 'livro lido', 'livros lidos'));
    if (r.byArea.tela) bits.push(plural(r.byArea.tela, 'título assistido', 'títulos assistidos'));
    parts.push('Em ' + r.year + ' você terminou ' +
      plural(r.finishedCount, 'obra', 'obras') +
      (bits.length ? ' (' + bits.join(', ') + ')' : '') + '.');
  } else {
    parts.push('Em ' + r.year + ' nenhuma obra foi marcada como ' +
      'terminada com data — a retrospectiva cresce conforme você ' +
      'termina e registra.');
  }
  if (r.genreOfYear)
    parts.push('O gênero do ano foi ' + r.genreOfYear.genre + ' (' +
      plural(r.genreOfYear.count, 'obra terminada', 'obras terminadas') + ').');
  const extras = [];
  if (r.episodesInYear)
    extras.push(plural(r.episodesInYear, 'episódio assistido', 'episódios assistidos'));
  if (r.sessionPages)
    extras.push(plural(r.sessionPages, 'página', 'páginas') + ' em sessões cronometradas');
  else if (r.finishedBookPages)
    extras.push(plural(r.finishedBookPages, 'página', 'páginas') + ' nos livros terminados');
  if (r.datedMinutes)
    extras.push(fmtMinutes(r.datedMinutes) + ' com registro datado');
  if (extras.length) parts.push('Também foram ' + extras.join(', ') + '.');
  return parts.join(' ');
}
function queuePlanner(items, paceHoursPerWeek, today){
  const t = today || todayStr();
  const pace = Math.max(0.5, paceHoursPerWeek || 7);
  const queue = queueOf(items, ['jogo'])
    .filter(i => !['pausado', 'abandonei', 'infinito'].includes(i.substatus));
  let accMinutes = 0, unknown = 0;
  const entries = queue.map(item => {
    const est = item.estimatedMinutes || null;
    if (est == null){ unknown++; return { item, est: null, predicted: null }; }
    accMinutes += est;
    const weeks = accMinutes / 60 / pace;
    return { item, est, predicted: addDaysStr(t, Math.ceil(weeks * 7)) };
  });
  return { entries, totalMinutes: accMinutes, unknown,
    finishDate: accMinutes ? addDaysStr(t, Math.ceil(accMinutes / 60 / pace * 7)) : null };
}
function matchesSearch(item, query){
  const q = normalize(query);
  if (!q) return true;
  const hay = normalize([item.title, item.originalTitle, item.author, item.director,
    item.studio, item.platform, item.comment, (item.genres || []).join(' '),
    (item.tags || []).join(' ')].join(' '));
  return q.split(' ').every(part => hay.includes(part));
}
function sortItems(items, mode){
  const list = [...items];
  if (mode === 'titulo') list.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
  else if (mode === 'nota') list.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));
  else if (mode === 'fila') list.sort(queueSort);
  else list.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  return list;
}
function filterItems(items, f){
  const o = f || {};
  return items.filter(i =>
    (!o.kinds || o.kinds.includes(i.kind)) &&
    (!o.status || i.status === o.status) &&
    (!o.genres || !o.genres.length ||
      o.genres.every(g => i.genres.includes(g))) &&
    (!o.favorite || i.favorite) &&
    (o.minRating == null || (i.rating != null && i.rating >= o.minRating)) &&
    matchesSearch(i, o.query || ''));
}
function genreCounts(items){
  const map = new Map();
  for (const i of items) for (const g of i.genres) map.set(g, (map.get(g) || 0) + 1);
  return [...map.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
function homeData(items){
  const continuing = sortItems(items.filter(isInProgress), 'recentes');
  const releases = upcomingReleases(items, todayStr(), 90);
  const queueTops = [];
  for (const kinds of [['jogo'], ['livro'], ['filme', 'serie', 'anime']]){
    const q = queueOf(items, kinds);
    if (q.length) queueTops.push(q[0]);
  }
  return { continuing, releases, queueTops,
    releasesThisWeek: releases.filter(r =>
      r.date <= addDaysStr(todayStr(), 7)).length };
}
function areaShelves(items, kinds){
  const pool = items.filter(i => kinds.includes(i.kind));
  const byUpdated = sortItems(pool, 'recentes');
  return [
    { id: 'continuar', title: 'Continuar', items: byUpdated.filter(isInProgress).slice(0, 12) },
    { id: 'fila', title: 'Próximos da fila', items: queueOf(pool).slice(0, 12) },
    { id: 'favoritos', title: 'Favoritos', items: byUpdated.filter(i => i.favorite).slice(0, 12) },
    { id: 'top', title: 'Top notas suas',
      items: pool.filter(i => i.rating != null)
        .sort((a, b) => b.rating - a.rating).slice(0, 12) },
    { id: 'recentes', title: 'Terminados recentes',
      items: byUpdated.filter(isFinished).slice(0, 12) }
  ].filter(s => s.items.length);
}

/* ---------- capa: tamanho-alvo do downscale (A13) ---------- */
const COVER_MAX_PX = 600;
const COVER_SOFT_BYTES = 200 * 1024;
function coverTargetSize(w, h, maxPx){
  const max = maxPx || COVER_MAX_PX;
  if (!w || !h) return { width: w || 0, height: h || 0, scaled: false };
  const scale = Math.min(1, max / Math.max(w, h));
  return { width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)), scaled: scale < 1 };
}
function dataUrlBytes(u){
  if (typeof u !== 'string') return 0;
  const comma = u.indexOf(',');
  const b64 = comma >= 0 ? u.slice(comma + 1) : u;
  return Math.floor(b64.length * 3 / 4);
}
function coverNeedsDownscale(dataUrl, w, h){
  if (!dataUrl) return false;
  if (w && h && Math.max(w, h) > COVER_MAX_PX) return true;
  return dataUrlBytes(dataUrl) > COVER_SOFT_BYTES;
}

/* ---------- persistência: plano de sincronização de capas (A14) ----------
   Compara com o estado conhecido em memória (sem reler o banco).
   coversUnknown=true (leitura das capas falhou na abertura): nunca
   apaga capa — só grava nova/atualizada; remoção fica para a próxima
   abertura sadia. É o que impede a primeira edição pós-falha de
   deletar todas as capas (A1). */
function planCoverSync(persisted, covers, coversUnknown){
  const puts = [], deletes = [];
  for (const [id, data] of Object.entries(covers || {}))
    if (!persisted || persisted[id] !== data) puts.push([id, data]);
  if (!coversUnknown && persisted)
    for (const id of Object.keys(persisted))
      if (!(id in (covers || {}))) deletes.push(id);
  return { puts, deletes };
}

/* ---------- recuperação na abertura (A1–A3): decisão pura ----------
   itemsOk/coversOk: leitura sã. bakCount: itens na cópia .bak (-1 =
   sem cópia utilizável). Modos:
   - 'normal': tudo são.
   - 'sem-capas': itens bons, capas ilegíveis -> usa itens, não apaga
     capa nenhuma ao gravar (coversUnknown).
   - 'bak-somente-leitura': itens ilegíveis, .bak existe -> mostra a
     cópia, gravação normal bloqueada (não sobrescreve o banco com
     estado velho); restauração explícita continua possível.
   - 'bloqueado': nada legível -> bloqueado, mas restaurar backup
     substituindo continua possível (escrita explícita do usuário). */
function recoveryDecision(input){
  const { itemsOk, coversOk, bakCount } = input || {};
  if (itemsOk && coversOk)
    return { mode: 'normal', coversUnknown: false, blockWrites: false };
  if (itemsOk)
    return { mode: 'sem-capas', coversUnknown: true, blockWrites: false };
  if (bakCount > 0)
    return { mode: 'bak-somente-leitura', coversUnknown: !coversOk,
      blockWrites: true };
  return { mode: 'bloqueado', coversUnknown: true, blockWrites: true };
}

/* ---------- fontes externas (candidatos + detalhe) ---------- */
function yearOf(dateStr){
  const m = /^(\d{4})/.exec(String(dateStr || ''));
  return m ? Number(m[1]) : null;
}
function candidateTitleScore(c, query){
  const q = normalize(query);
  const names = [c.title, c.originalTitle, c.englishTitle, c.romajiTitle]
    .map(normalize).filter(Boolean);
  if (names.includes(q)) return 0;
  if (names.some(n => n.startsWith(q))) return 1;
  if (names.some(n => n.includes(q))) return 2;
  /* "Zelda Ocarina of Time remake" x "The Legend of Zelda: Ocarina
     of Time": quase todas as palavras da busca estão no título. */
  const words = q.split(' ').filter(w => w.length > 2 &&
    !['remake', 'remaster', 'remastered', 'jogo', 'game'].includes(w));
  if (words.length >= 2 && names.some(n =>
      words.filter(w => n.includes(w)).length >= words.length - 1))
    return 2;
  return 3;
}
function rankCandidates(candidates, query){
  return [...candidates].map((c, i) => ({ c, i, s: candidateTitleScore(c, query) }))
    .sort((a, b) => a.s - b.s || a.i - b.i).map(x => x.c);
}
function steamCandidate(app){
  return { provider: 'steam', sourceId: String(app.id), title: app.name || '',
    originalTitle: '', year: null, releaseDate: '',
    coverUrl: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/' +
      app.id + '/library_600x900.jpg',
    synopsis: '', meta: 'Steam' };
}
function steamDetailToFields(data, appId){
  const d = data && data[String(appId)] && data[String(appId)].data;
  if (!d) return null;
  const release = d.release_date || {};
  let releaseDate = '';
  const m = /(\d{1,2})\s+de\s+(\w+)\.?\s+de\s+(\d{4})/i.exec(release.date || '') ||
    /(\d{1,2})\s+(\w+),?\s+(\d{4})/.exec(release.date || '');
  const months = { jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7,
    ago: 8, set: 9, out: 10, nov: 11, dez: 12, feb: 2, apr: 4, may: 5,
    aug: 8, sep: 9, oct: 10, dec: 12 };
  if (m){
    const mon = months[normalize(m[2]).slice(0, 3)];
    if (mon) releaseDate = m[3] + '-' + String(mon).padStart(2, '0') + '-' +
      String(m[1]).padStart(2, '0');
  }
  return {
    genres: mapGenres((d.genres || []).map(g => g.description)),
    developer: (d.developers || []).join(', '),
    publisher: (d.publishers || []).join(', '),
    metacritic: d.metacritic ? d.metacritic.score : null,
    synopsis: stripHtml(d.short_description || ''),
    releaseDate, releaseLabel: release.coming_soon && !releaseDate ? (release.date || '') : '',
    screenshotUrls: (d.screenshots || []).map(s => s.path_thumbnail || s.path_full)
      .filter(validCoverUrl).slice(0, 8),
    steamAppId: Number(appId),
    source: { provider: 'steam', id: String(appId) }
  };
}
/* ----- Wikipédia (segunda fonte de jogos, sem chave) -----
   Cobre exclusivo de console e retro que a Steam não tem. Busca
   pt + en em paralelo; a capa é a da infobox (thumb da Wikimedia),
   baixada e guardada no aparelho como as outras. */
function wikiCleanTitle(title){
  return cleanText(String(title || '')
    .replace(/\s*\((?:\d{4}\s+)?(?:video game|jogo eletrônico(?: de \d{4})?|jogo de \d{4})\)\s*$/i, ''), 300);
}
function wikiYearFrom(page){
  const fromTitle = /\((\d{4})\s+(?:video game|jogo)/i.exec(page.title || '') ||
    /\(jogo eletrônico de (\d{4})\)/i.exec(page.title || '');
  if (fromTitle) return Number(fromTitle[1]);
  const text = String(page.description || '') + ' ' + String(page.extract || '');
  const m = /\b(19\d{2}|20\d{2})\b/.exec(text);
  return m ? Number(m[1]) : null;
}
function wikiGameScore(page){
  const cats = (Array.isArray(page.categories) ? page.categories : [])
    .map(c => normalize(c && typeof c === 'object' ? c.title : c))
    .join(' | ');
  const desc = normalize(page.description || '');
  const extract = normalize(page.extract || '');
  let score = 0;
  if (/video games|jogos eletronicos/.test(cats)) score += 3;
  if (/video game|jogo eletronico|jogo de video/.test(desc)) score += 2;
  if (/video game|jogo eletronico|action adventure game|jogo de acao/.test(extract))
    score += 1;
  if (/franchise|franquia|series of|serie de jogos/.test(desc)) score -= 3;
  if (/fictional character|personagem ficticio|film|filme|album|song|cancao/.test(desc) &&
      !/video game|jogo eletronico/.test(desc)) score -= 3;
  return score;
}
function wikiCandidate(page, lang){
  const title = wikiCleanTitle(page.title);
  const thumb = page.thumbnail && page.thumbnail.source;
  const original = page.original && page.original.source;
  return { provider: 'wikipedia', sourceId: lang + ':' + (page.pageid || page.title),
    title, originalTitle: page.title !== title ? page.title : '',
    year: wikiYearFrom(page), releaseDate: '',
    coverUrl: validCoverUrl(thumb) ? thumb
      : validCoverUrl(original) ? original : '',
    synopsis: cleanText(page.extract || '', 1200),
    description: cleanText(page.description || '', 200),
    wikiLang: lang, wikiTitle: page.title || '',
    meta: 'Wikipédia' };
}
function parseWikipediaSearch(data, lang){
  /* Erro da API da Wikipédia NÃO é "zero resultados": antes ele
     virava lista vazia silenciosa e a busca parecia só ter
     falhado na outra fonte. Agora é falha nomeada da Wikipédia. */
  if (data && data.error){
    const err = new Error('Wikipédia respondeu com erro' +
      (data.error.code ? ' (' + data.error.code + ')' : ''));
    err.code = 'API_ERROR';
    err.apiCode = data.error.code || '';
    throw err;
  }
  if (!data || typeof data !== 'object' || !data.query ||
      typeof data.query !== 'object'){
    const err = new Error('resposta inválida da Wikipédia');
    err.code = 'INVALID_RESPONSE';
    throw err;
  }
  const pages = data.query.pages;
  const list = Array.isArray(pages) ? pages
    : pages && typeof pages === 'object' ? Object.values(pages) : [];
  return list.filter(p => p && typeof p.title === 'string' && p.title &&
      wikiGameScore(p) >= 1)
    .sort((a, b) => (a.index || 0) - (b.index || 0))
    .map(p => wikiCandidate(p, lang));
}
function wikiSearchQueries(query){
  const q = String(query || '').trim();
  const out = [q];
  const stripped = q.replace(/\b(remake|remastered|remaster)\b/gi, ' ')
    .replace(/\s+/g, ' ').trim();
  if (stripped && normalize(stripped) !== normalize(q)) out.push(stripped);
  return out;
}
function wikiApiUrl(lang, query){
  const params = new URLSearchParams({
    action: 'query', format: 'json', formatversion: '2',
    generator: 'search', gsrsearch: query, gsrnamespace: '0',
    gsrlimit: '8', prop: 'pageimages|extracts|description|categories',
    piprop: 'thumbnail|original', pithumbsize: '600',
    /* exlimit/cllimit=max: sem isso, extracts e categorias só
       vêm para as primeiras páginas do generator e o filtro de
       "é jogo" fica cego no resto. */
    exintro: '1', explaintext: '1', exsentences: '3', exlimit: 'max',
    cllimit: 'max', clshow: '!hidden', redirects: '1',
    /* origin=* libera CORS no navegador (PWA/iPhone); na ponte
       nativa é inofensivo. */
    origin: '*' });
  return 'https://' + lang + '.wikipedia.org/w/api.php?' + params.toString();
}
function wikiGenresFromText(text){
  const t = normalize(text);
  const genres = [];
  if (/action adventure|acao e aventura|acao aventura/.test(t))
    genres.push('Ação', 'Aventura');
  if (/role playing|rpg/.test(t)) genres.push('RPG');
  if (/platform|plataforma/.test(t)) genres.push('Plataforma');
  if (/first person shooter|tiro em primeira pessoa/.test(t)) genres.push('Tiro/FPS');
  if (/survival horror|terror/.test(t)) genres.push('Terror');
  if (/racing|corrida/.test(t)) genres.push('Corrida');
  if (/fighting|luta/.test(t)) genres.push('Luta');
  if (/strategy|estrategia/.test(t)) genres.push('Estratégia');
  if (/simulation|simulacao/.test(t)) genres.push('Simulação');
  if (/puzzle|quebra cabeca/.test(t)) genres.push('Quebra-cabeça');
  if (/metroidvania/.test(t)) genres.push('Metroidvania');
  return cleanGenres(genres);
}
function wikiPlatformFromText(text){
  const platforms = ['Nintendo Switch 2', 'Nintendo Switch', 'PlayStation 5',
    'PlayStation 4', 'PlayStation 3', 'PlayStation 2', 'PlayStation',
    'Xbox Series X/S', 'Xbox One', 'Xbox 360', 'Nintendo 64',
    'Super Nintendo', 'Nintendo Entertainment System', 'GameCube',
    'Wii U', 'Wii', 'Nintendo 3DS', 'Nintendo DS', 'Game Boy Advance',
    'Game Boy', 'Sega Genesis', 'Mega Drive', 'Dreamcast'];
  const found = platforms.filter(p =>
    normalize(text).includes(normalize(p)));
  /* "Nintendo Switch" está contido em "Nintendo Switch 2": fica o maior. */
  return found.filter(p => !found.some(other =>
    other !== p && normalize(other).includes(normalize(p)))).join(', ');
}
function wikiDetailToFields(candidate, page){
  const synopsis = cleanText((page && page.extract) || candidate.synopsis || '', 2000);
  const text = synopsis + ' ' + (candidate.description || '');
  const thumb = page && page.thumbnail && page.thumbnail.source;
  return {
    year: candidate.year || (page ? wikiYearFrom(page) : null),
    genres: wikiGenresFromText(text),
    synopsis,
    platform: wikiPlatformFromText(text),
    coverUrl: validCoverUrl(thumb) ? thumb : candidate.coverUrl,
    source: { provider: 'wikipedia', id: candidate.sourceId }
  };
}
/* Mescla Steam + Wikipédia: dedupe por título normalizado + ano
   (Steam sem ano casa com o mesmo título, salvo busca por remake,
   onde original e remake são candidatos distintos de propósito).
   Steam preferida no empate: capa retrato e gêneros. */
function mergeGameCandidates(steamList, wikiList, query){
  /* Candidato malformado de uma fonte nunca derruba a mescla
     (nem os candidatos bons da outra fonte). */
  const sane = list => (Array.isArray(list) ? list : [])
    .filter(c => c && typeof c.title === 'string' && c.title.trim())
    .map(c => ({ ...c,
      year: Number.isFinite(Number(c.year)) && c.year ? Number(c.year) : null,
      coverUrl: typeof c.coverUrl === 'string' ? c.coverUrl : '',
      synopsis: typeof c.synopsis === 'string' ? c.synopsis : '' }));
  steamList = sane(steamList);
  wikiList = sane(wikiList);
  const wantsRemake = /\b(remake|remastered|remaster)\b/i.test(query || '');
  const out = [];
  const seen = new Map();
  const add = c => {
    const key = normalize(c.title);
    for (const prev of seen.get(key) || []){
      const sameYear = prev.year && c.year && prev.year === c.year;
      const yearUnknown = !prev.year || !c.year;
      if (sameYear || (yearUnknown && !wantsRemake)){
        if (!prev.coverUrl && c.coverUrl) prev.coverUrl = c.coverUrl;
        if (!prev.synopsis && c.synopsis) prev.synopsis = c.synopsis;
        if (!prev.year && c.year) prev.year = c.year;
        return;
      }
    }
    if (!seen.has(key)) seen.set(key, []);
    seen.get(key).push(c);
    out.push(c);
  };
  (steamList || []).forEach(add);
  (wikiList || []).forEach(add);
  const queryYear = (/\b(19\d{2}|20\d{2})\b/.exec(query || '') || [])[1];
  return out.map((c, i) => ({ c, i,
      s: candidateTitleScore(c, query) -
        (wantsRemake && c.year && c.year >= 2020 ? 1 : 0) -
        (queryYear && c.year === Number(queryYear) ? 1 : 0) }))
    .sort((a, b) => a.s - b.s ||
      (a.c.provider === 'steam' ? 0 : 1) - (b.c.provider === 'steam' ? 0 : 1) ||
      a.i - b.i)
    .map(x => x.c).slice(0, 12);
}
/* Motivo curto e honesto de uma falha de fonte, em pt-BR, para
   a tela dizer QUAL fonte falhou e POR QUÊ (print útil), em vez
   de um "não consegui falar com a steam" genérico. */
function sourceFailureReason(e){
  if (!e) return 'erro desconhecido';
  if (e.code === 'SOURCE_TIMEOUT') return 'demorou demais (timeout)';
  if (e.code === 'API_ERROR')
    return 'respondeu com erro' + (e.apiCode ? ' (' + e.apiCode + ')' : '');
  if (e.code === 'INVALID_RESPONSE' || e instanceof SyntaxError)
    return 'resposta inválida';
  if (e.status === 429) return 'pediu uma pausa (HTTP 429)';
  if (e.status) return 'HTTP ' + e.status;
  if (e.status === 0) return 'sem resposta da rede';
  const msg = cleanText(e.message || '', 90);
  return 'erro inesperado' + (msg ? ': ' + msg : '');
}
/* Mensagem final da busca de jogos quando algo escapa mesmo
   assim: nomeia as duas fontes, nunca só uma, nunca minúscula. */
function gameSearchErrorMessage(e){
  if (e && e.code === 'NO_SOURCES') return e.message;
  return 'Não consegui buscar nas fontes de jogos (Steam e ' +
    'Wikipédia): ' + sourceFailureReason(e) +
    '. Tente de novo ou cadastre manualmente.';
}
/* Busca de jogos nas duas fontes em paralelo. Cada fonte é um
   job isolado: QUALQUER falha dela — rede, timeout, HTTP, JSON
   inválido, erro de API, exceção síncrona ao montar a chamada
   ou ao interpretar a resposta — vira aviso nomeando a fonte e
   o motivo, e os candidatos da outra aparecem. Nada escapa
   genérico para a tela. fetchFn é OBRIGATÓRIO e vem do chamador
   (searchCandidates, dentro da UI, passa o fetchJson real): esta
   função vive na parte pura e NÃO enxerga a IIFE da UI — referenciar
   fetchJson aqui foi o bug da v1.1.1/v1.1.2 no Redmi
   ("fetchJson is not defined", porque os testes sempre injetavam
   fetchFn e o caminho do botão nunca rodou fora do aparelho). */
async function searchGameCandidates(query, fetchFn, opts){
  const doFetch = fetchFn;
  /* No navegador (PWA/iPhone) a Steam não manda CORS e a busca é
     bloqueada: nem tenta, avisa honesto e a Wikipédia cobre. Na
     ponte nativa do Android a Steam funciona normalmente. */
  const steamOff = !!(opts && opts.steamAvailable === false);
  /* Promise.resolve().then(...) de propósito: se doFetch ou a
     montagem da URL lançarem de forma SÍNCRONA, vira rejeição
     capturada aqui — antes escapava direto para a tela como
     erro genérico da Steam (bug da v1.1.1 no Redmi). */
  const job = (source, lang, run) => Promise.resolve()
    .then(run)
    .then(list => ({ source, lang, ok: true, list: list || [] }))
    .catch(error => ({ source, lang, ok: false, list: [], error }));
  const jobs = [];
  if (!steamOff) jobs.push(job('Steam', '', async () => {
    const data = await doFetch(
      'https://store.steampowered.com/api/storesearch/?term=' +
      encodeURIComponent(query) + '&l=portuguese&cc=BR');
    if (!data || typeof data !== 'object' || !Array.isArray(data.items)){
      const err = new Error('resposta inválida da Steam');
      err.code = 'INVALID_RESPONSE';
      throw err;
    }
    return data.items
      .filter(app => app && app.id != null &&
        typeof app.name === 'string' && app.name)
      .map(steamCandidate);
  }));
  for (const lang of ['pt', 'en'])
    for (const q of wikiSearchQueries(query))
      jobs.push(job('Wikipédia', lang, async () =>
        parseWikipediaSearch(
          await doFetch(wikiApiUrl(lang, q), { timeoutMs: 8000 }), lang)));
  const results = await Promise.all(jobs);
  const steamRes = results.find(r => r.source === 'Steam') || null;
  const wikiResults = results.filter(r => r.source === 'Wikipédia');
  const wikiOk = wikiResults.some(r => r.ok);
  const steam = steamRes && steamRes.ok ? steamRes.list : [];
  const wiki = wikiResults.filter(r => r.ok).flatMap(r => r.list);
  const warnings = [];
  let candidates;
  try {
    candidates = mergeGameCandidates(steam, wiki, query);
  } catch(e){
    /* Mescla quebrou: mostra o que as fontes trouxeram, sem
       dedupe, em vez de perder tudo. */
    const seen = new Set();
    candidates = [...steam, ...wiki].filter(c => {
      const key = c.provider + ':' + c.sourceId;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).slice(0, 12);
    warnings.push('Não consegui juntar os resultados das fontes (' +
      sourceFailureReason(e) + '); mostrando a lista simples.');
  }
  const steamFailed = !steamOff && !(steamRes && steamRes.ok);
  const wikiFailed = !wikiOk;
  if ((steamFailed && wikiFailed) || (steamOff && wikiFailed)){
    const parts = [];
    if (!steamOff) parts.push('Steam: ' +
      sourceFailureReason(steamRes && steamRes.error));
    else parts.push('Steam: não libera busca no navegador');
    const wikiErr = (wikiResults.find(r => !r.ok) || {}).error;
    parts.push('Wikipédia: ' + sourceFailureReason(wikiErr));
    const err = new Error('Não consegui buscar agora. ' +
      parts.join('. ') +
      '. Confira a internet e tente de novo ou cadastre manualmente.');
    err.code = 'NO_SOURCES';
    throw err;
  }
  if (steamFailed)
    warnings.push('A Steam não respondeu (' +
      sourceFailureReason(steamRes && steamRes.error) +
      '); mostrando só a Wikipédia.');
  if (wikiFailed){
    const wikiErr = (wikiResults.find(r => !r.ok) || {}).error;
    warnings.push('A Wikipédia não respondeu (' +
      sourceFailureReason(wikiErr) + '); mostrando só a Steam.');
  } else {
    /* Um idioma fora e o outro cobrindo: avisa sem esconder. */
    for (const r of wikiResults.filter(r => !r.ok))
      warnings.push('A Wikipédia (' + r.lang + ') não respondeu (' +
        sourceFailureReason(r.error) +
        '); mostrando o restante.');
  }
  if (steamOff) warnings.push('Neste aparelho a busca de jogos usa ' +
    'só a Wikipédia: a Steam não libera procura pelo navegador. ' +
    'Capa manual/foto continua disponível.');
  return { candidates, warnings };
}
function openLibraryCandidate(doc){
  return { provider: 'openlibrary', sourceId: doc.key || '',
    title: doc.title || '', originalTitle: '',
    author: (doc.author_name || []).join(', '),
    year: doc.first_publish_year || null,
    pages: doc.number_of_pages_median || null,
    isbn: (doc.isbn || [])[0] || '',
    publisher: (doc.publisher || [])[0] || '',
    genres: mapGenres((doc.subject || []).slice(0, 8)),
    coverUrl: doc.cover_i
      ? 'https://covers.openlibrary.org/b/id/' + doc.cover_i + '-L.jpg' : '',
    synopsis: '', olKey: doc.key || '',
    meta: [(doc.author_name || [])[0], doc.first_publish_year].filter(Boolean).join(' · ') };
}
function tmdbCandidate(m){
  return { provider: 'tmdb', sourceId: String(m.id), title: m.title || m.original_title || '',
    originalTitle: m.original_title || '', year: yearOf(m.release_date),
    releaseDate: cleanDate(m.release_date),
    coverUrl: m.poster_path ? 'https://image.tmdb.org/t/p/w500' + m.poster_path : '',
    synopsis: m.overview || '', meta: 'TMDB' };
}
function tmdbDetailToFields(m){
  const crew = (m.credits && m.credits.crew) || [];
  return {
    originalTitle: m.original_title || '', year: yearOf(m.release_date),
    releaseDate: cleanDate(m.release_date), genres: mapGenres(m.genres || []),
    synopsis: m.overview || '',
    director: crew.filter(c => c.job === 'Director').map(c => c.name).join(', '),
    studio: ((m.production_companies || [])[0] || {}).name || '',
    country: (m.production_countries || []).map(c => c.name).join(', '),
    runtime: m.runtime || null,
    coverUrl: m.poster_path ? 'https://image.tmdb.org/t/p/w500' + m.poster_path : '',
    source: { provider: 'tmdb', id: String(m.id) }
  };
}
function tvmazeCandidate(s){
  const show = s.show || s;
  return { provider: 'tvmaze', sourceId: String(show.id), title: show.name || '',
    originalTitle: '', year: yearOf(show.premiered),
    releaseDate: cleanDate(show.premiered),
    coverUrl: (show.image && (show.image.original || show.image.medium)) || '',
    synopsis: stripHtml(show.summary),
    meta: [show.status === 'Running' ? 'em exibição' : '',
      (show.network && show.network.name) ||
      (show.webChannel && show.webChannel.name) || ''].filter(Boolean).join(' · ') };
}
function tvmazeDetailToFields(show, episodes){
  const bySeason = new Map();
  for (const e of episodes || []){
    const sn = e.season == null ? 1 : e.season;
    if (!bySeason.has(sn)) bySeason.set(sn, []);
    bySeason.get(sn).push({ number: e.number == null ? bySeason.get(sn).length + 1 : e.number,
      title: e.name || '', airDate: cleanDate(e.airdate),
      runtime: e.runtime || show.averageRuntime || show.runtime || null,
      watched: false, watchedAt: '', rating: null, comment: '' });
  }
  return {
    year: yearOf(show.premiered), releaseDate: cleanDate(show.premiered),
    genres: mapGenres(show.genres || []), synopsis: stripHtml(show.summary),
    runtime: show.averageRuntime || show.runtime || null,
    airing: show.status === 'Running',
    coverUrl: (show.image && (show.image.original || show.image.medium)) || '',
    source: { provider: 'tvmaze', id: String(show.id) },
    seasons: [...bySeason.entries()].map(([number, eps]) => ({ number, episodes: eps }))
      .sort((a, b) => a.number - b.number)
  };
}
function kitsuTitles(a){
  const t = (a && a.titles) || {};
  return { title: t.pt_br || t.en || t.en_us || a.canonicalTitle || t.en_jp || '',
    englishTitle: t.en || t.en_us || '', romajiTitle: t.en_jp || a.canonicalTitle || '',
    originalTitle: t.ja_jp || t.en_jp || a.canonicalTitle || '' };
}
function kitsuCandidate(resource, included){
  const a = (resource && resource.attributes) || {};
  const names = kitsuTitles(a);
  const poster = a.posterImage || {};
  return { provider: 'kitsu', sourceId: String(resource.id),
    format: String(a.subtype || '').toLowerCase() === 'movie' ? 'filme' : 'serie',
    title: names.title, originalTitle: names.originalTitle,
    englishTitle: names.englishTitle, romajiTitle: names.romajiTitle,
    year: yearOf(a.startDate), releaseDate: cleanDate(a.startDate),
    coverUrl: poster.large || poster.original || poster.medium || '',
    synopsis: a.synopsis || a.description || '',
    meta: [a.subtype, a.episodeCount ? a.episodeCount + ' ep.' : '',
      a.status === 'current' ? 'em exibição' : ''].filter(Boolean).join(' · '),
    raw: resource, included: included || [] };
}
function kitsuDetailToFields(resource, included, episodes){
  const a = (resource && resource.attributes) || {};
  const names = kitsuTitles(a);
  const isMovie = String(a.subtype || '').toLowerCase() === 'movie';
  const index = new Map((included || []).map(x => [x.type + ':' + x.id, x]));
  const rel = name => {
    const data = resource.relationships && resource.relationships[name] &&
      resource.relationships[name].data;
    return (Array.isArray(data) ? data : data ? [data] : [])
      .map(r => index.get(r.type + ':' + r.id)).filter(Boolean);
  };
  const genres = mapGenres(rel('categories')
    .map(c => c.attributes && c.attributes.title).filter(Boolean));
  const studios = rel('productions').map(p => {
    const ref = p.relationships && p.relationships.company &&
      p.relationships.company.data;
    const company = ref && index.get(ref.type + ':' + ref.id);
    return { role: String((p.attributes && p.attributes.role) || '').toLowerCase(),
      name: company && company.attributes && company.attributes.name };
  }).filter(x => x.name);
  const chosen = studios.filter(x => x.role === 'studio');
  let seasons = [];
  if (!isMovie){
    const bySeason = new Map();
    for (const item of episodes || []){
      const e = item.attributes || item;
      const sn = e.seasonNumber == null ? 1 : e.seasonNumber;
      const number = e.relativeNumber || e.number;
      if (number == null) continue;
      if (!bySeason.has(sn)) bySeason.set(sn, new Map());
      bySeason.get(sn).set(number, { number,
        title: e.canonicalTitle || '', airDate: cleanDate(e.airdate),
        runtime: e.length || a.episodeLength || null,
        watched: false, watchedAt: '', rating: null, comment: '' });
    }
    if (a.episodeCount && bySeason.size <= 1){
      if (!bySeason.has(1)) bySeason.set(1, new Map());
      const eps = bySeason.get(1);
      for (let n = 1; n <= a.episodeCount; n++)
        if (!eps.has(n)) eps.set(n, { number: n, title: '', airDate: '',
          runtime: a.episodeLength || null, watched: false, watchedAt: '',
          rating: null, comment: '' });
    }
    seasons = [...bySeason.entries()].map(([number, eps]) => ({
      number, episodes: [...eps.values()].sort((x, y) => x.number - y.number)
    })).sort((x, y) => x.number - y.number);
    if (!seasons.length && a.episodeCount)
      seasons = [{ number: 1, episodes: Array.from({ length: a.episodeCount },
        (_, i) => ({ number: i + 1, title: '', airDate: '',
          runtime: a.episodeLength || null, watched: false, watchedAt: '',
          rating: null, comment: '' })) }];
  }
  const poster = a.posterImage || {};
  return {
    originalTitle: names.originalTitle, year: yearOf(a.startDate),
    releaseDate: cleanDate(a.startDate), genres,
    synopsis: a.synopsis || a.description || '',
    studio: [...new Set((chosen.length ? chosen : studios).map(x => x.name))]
      .slice(0, 3).join(', '),
    country: 'Japão', language: 'Japonês', runtime: a.episodeLength || null,
    airing: a.status === 'current',
    coverUrl: poster.large || poster.original || poster.medium || '',
    source: { provider: 'kitsu', id: String(resource.id) },
    episodeCount: a.episodeCount || null, format: isMovie ? 'filme' : 'serie',
    seasons
  };
}
function anilistCandidate(m){
  const t = m.title || {};
  return { provider: 'anilist', sourceId: String(m.id),
    format: String(m.format || '').toUpperCase() === 'MOVIE' ? 'filme' : 'serie',
    title: t.english || t.romaji || t.native || '',
    originalTitle: t.native || t.romaji || '',
    englishTitle: t.english || '', romajiTitle: t.romaji || '',
    year: (m.startDate && m.startDate.year) || m.seasonYear || null,
    releaseDate: m.startDate && m.startDate.year && m.startDate.month && m.startDate.day
      ? [m.startDate.year, String(m.startDate.month).padStart(2, '0'),
         String(m.startDate.day).padStart(2, '0')].join('-') : '',
    coverUrl: (m.coverImage && (m.coverImage.extraLarge || m.coverImage.large)) || '',
    synopsis: stripHtml(m.description),
    meta: [m.format, m.episodes ? m.episodes + ' ep.' : '',
      m.status === 'RELEASING' ? 'em exibição' : ''].filter(Boolean).join(' · '),
    raw: m };
}
function anilistDetailToFields(m){
  const c = anilistCandidate(m);
  const isMovie = String(m.format || '').toUpperCase() === 'MOVIE';
  let seasons = [];
  if (!isMovie){
    const next = m.nextAiringEpisode;
    const total = m.episodes || (next && next.episode) || 0;
    if (total) seasons = [{ number: 1, episodes: Array.from({ length: total },
      (_, i) => ({ number: i + 1, title: '', airDate: '', runtime: m.duration || null,
        watched: false, watchedAt: '', rating: null, comment: '' })) }];
    if (next && seasons.length && seasons[0].episodes[next.episode - 1] && next.airingAt)
      seasons[0].episodes[next.episode - 1].airDate =
        localDateStr(new Date(next.airingAt * 1000));
  }
  return { originalTitle: c.originalTitle, year: c.year, releaseDate: c.releaseDate,
    genres: mapGenres(m.genres || []), synopsis: c.synopsis,
    studio: (((m.studios && m.studios.nodes) || []).map(s => s.name).join(', ')),
    country: 'Japão', language: 'Japonês', runtime: m.duration || null,
    airing: m.status === 'RELEASING', coverUrl: c.coverUrl,
    source: { provider: 'anilist', id: String(m.id) },
    episodeCount: m.episodes || null, format: isMovie ? 'filme' : 'serie', seasons };
}
function parseJikanDuration(s){
  const str = String(s || '');
  let total = 0, found = false;
  const h = /(\d+)\s*hr/.exec(str), m = /(\d+)\s*min/.exec(str);
  if (h){ total += Number(h[1]) * 60; found = true; }
  if (m){ total += Number(m[1]); found = true; }
  return found && total > 0 ? total : null;
}
function jikanCandidate(a){
  return { provider: 'jikan', sourceId: String(a.mal_id),
    format: String(a.type || '').toLowerCase() === 'movie' ? 'filme' : 'serie',
    title: a.title || a.title_english || '', originalTitle: a.title_japanese || '',
    englishTitle: a.title_english || '',
    year: a.year || yearOf(a.aired && a.aired.from),
    releaseDate: cleanDate(String((a.aired && a.aired.from) || '').slice(0, 10)),
    coverUrl: (a.images && a.images.jpg &&
      (a.images.jpg.large_image_url || a.images.jpg.image_url)) || '',
    synopsis: a.synopsis || '',
    meta: [a.type, a.episodes ? a.episodes + ' ep.' : '',
      a.status === 'Currently Airing' ? 'em exibição' : ''].filter(Boolean).join(' · '),
    raw: a };
}
function jikanDetailToFields(a, episodes){
  const isMovie = String(a.type || '').toLowerCase() === 'movie';
  let seasons = [];
  if (!isMovie){
    if (episodes && episodes.length)
      seasons = [{ number: 1, episodes: episodes.map((e, i) => ({
        number: e.mal_id || i + 1, title: e.title || '',
        airDate: cleanDate(String(e.aired || '').slice(0, 10)),
        runtime: parseJikanDuration(a.duration),
        watched: false, watchedAt: '', rating: null, comment: '' })) }];
    else if (a.episodes)
      seasons = [{ number: 1, episodes: Array.from({ length: a.episodes },
        (_, i) => ({ number: i + 1, title: '', airDate: '',
          runtime: parseJikanDuration(a.duration), watched: false,
          watchedAt: '', rating: null, comment: '' })) }];
  }
  return { originalTitle: a.title_japanese || '',
    year: a.year || yearOf(a.aired && a.aired.from),
    releaseDate: cleanDate(String((a.aired && a.aired.from) || '').slice(0, 10)),
    genres: mapGenres([].concat(a.genres || [], a.themes || [], a.demographics || [])),
    synopsis: a.synopsis || '',
    studio: ((a.studios || []).map(s => s.name).join(', ')),
    country: 'Japão', language: 'Japonês', runtime: parseJikanDuration(a.duration),
    airing: a.status === 'Currently Airing',
    coverUrl: (a.images && a.images.jpg &&
      (a.images.jpg.large_image_url || a.images.jpg.image_url)) || '',
    source: { provider: 'jikan', id: String(a.mal_id) },
    episodeCount: a.episodes || null, format: isMovie ? 'filme' : 'serie', seasons };
}
function sourceErrorMessage(e, label){
  /* label vem com artigo minúsculo + nome próprio ('a Steam');
     no início da frase só o artigo ganha maiúscula — nunca
     'a steam' (bug de texto da v1.1.1). */
  const source = label || 'a fonte';
  const Source = source.charAt(0).toUpperCase() + source.slice(1);
  if (e && e.code === 'SOURCE_TIMEOUT')
    return Source + ' demorou demais e a busca foi cancelada para não travar. Tente de novo ou cadastre manualmente.';
  if (e && (e.status === 401 || e.status === 403))
    return Source + ' recusou a chave (inválida ou sem permissão). Confira em ☰ → Configurações ou cadastre manualmente.';
  if (e && e.status === 429)
    return Source + ' pediu uma pausa (limite de requisições). Espere alguns segundos e tente de novo.';
  if (e && e.status)
    return Source + ' respondeu com erro (HTTP ' + e.status + '). Tente de novo ou cadastre manualmente.';
  return 'Não consegui falar com ' + source + ' (' +
    sourceFailureReason(e) +
    '). Confira a internet e tente de novo ou cadastre manualmente.';
}


/* ---------- armazenamento (fábrica testável, A1–A4/A14) ----------
   Backend escolhido uma vez:
   - IndexedDB presente mas abertura falha/timeout/bloqueio =>
     backend 'blocked': NUNCA cai em silêncio para localStorage vazio
     fingindo biblioteca nova (A3). Escrita recusada com aviso; a
     saída é reabrir o app (banner com botão de tentar de novo).
   - Sem IndexedDB (navegador antigo): localStorage, único caminho.
   commit() grava itens + capas (puts/deletes) + items.bak numa
   ÚNICA transação IndexedDB: ou entra tudo, ou nada (A4). O .bak é
   sempre o estado bom anterior, confirmado na mesma transação —
   nunca "grava .bak sem checar e destrói depois". */
function createStore(env){
  const store = {
    db: null, backend: null, openError: '',
    open(){
      return new Promise(resolve => {
        let idb = null;
        try { idb = env.indexedDB; } catch(e){ idb = null; }
        if (!idb){ store.backend = 'local'; return resolve({ ok: true, backend: 'local' }); }
        let settled = false;
        const done = (ok, why) => {
          if (settled) return;
          settled = true;
          store.backend = ok ? 'idb' : 'blocked';
          store.openError = ok ? '' : (why || 'erro');
          resolve({ ok, backend: store.backend, error: store.openError });
        };
        const timer = setTimeout(() => done(false, 'timeout'), 6000);
        let req;
        try { req = idb.open('meu-universo', 1); }
        catch(e){ clearTimeout(timer); return done(false, 'excecao'); }
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
          if (!db.objectStoreNames.contains('covers')) db.createObjectStore('covers');
        };
        req.onsuccess = () => {
          clearTimeout(timer);
          if (settled){ try { req.result.close(); } catch(e){} return; }
          store.db = req.result; done(true);
        };
        req.onerror = () => { clearTimeout(timer); done(false, 'erro'); };
        req.onblocked = () => { clearTimeout(timer); done(false, 'bloqueado'); };
      });
    },
    localGet(key){
      try {
        const v = env.localStorage.getItem('mu:' + key);
        return { ok: true, value: v ? JSON.parse(v) : null };
      } catch(e){ return { ok: false, value: null }; }
    },
    localSet(key, value){
      try {
        if (value == null) env.localStorage.removeItem('mu:' + key);
        else env.localStorage.setItem('mu:' + key, JSON.stringify(value));
        return true;
      } catch(e){ return false; }
    },
    idbGet(storeName, key){
      if (!store.db) return Promise.resolve({ ok: false, value: null });
      return new Promise(resolve => {
        try {
          const r = store.db.transaction(storeName).objectStore(storeName).get(key);
          r.onsuccess = () => resolve({ ok: true, value: r.result ?? null });
          r.onerror = () => resolve({ ok: false, value: null });
        } catch(e){ resolve({ ok: false, value: null }); }
      });
    },
    idbSet(storeName, key, value){
      if (!store.db) return Promise.resolve(false);
      return new Promise(resolve => {
        try {
          const tx = store.db.transaction(storeName, 'readwrite');
          if (value == null) tx.objectStore(storeName).delete(key);
          else tx.objectStore(storeName).put(value, key);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
          tx.onabort = () => resolve(false);
        } catch(e){ resolve(false); }
      });
    },
    async get(key){
      if (store.backend === 'blocked') return { ok: false, value: null };
      return store.backend === 'idb' ? store.idbGet('kv', key) : store.localGet(key);
    },
    async set(key, value){
      if (store.backend === 'blocked') return false;
      return store.backend === 'idb' ? store.idbSet('kv', key, value) : store.localSet(key, value);
    },
    async getCovers(){
      if (store.backend === 'blocked') return { ok: false, value: {} };
      if (store.backend !== 'idb'){
        const r = store.localGet('covers');
        return { ok: r.ok, value: r.value && typeof r.value === 'object' ? r.value : {} };
      }
      if (!store.db) return { ok: false, value: {} };
      return new Promise(resolve => {
        try {
          const os = store.db.transaction('covers').objectStore('covers');
          const keysReq = os.getAllKeys(), valsReq = os.getAll();
          let keys = null, vals = null, done = false;
          const finish = () => {
            if (done || keys == null || vals == null) return;
            done = true;
            const out = {};
            keys.forEach((k, i) => { out[k] = vals[i]; });
            resolve({ ok: true, value: out });
          };
          const fail = () => { if (!done){ done = true; resolve({ ok: false, value: {} }); } };
          keysReq.onsuccess = () => { keys = keysReq.result; finish(); };
          valsReq.onsuccess = () => { vals = valsReq.result; finish(); };
          keysReq.onerror = valsReq.onerror = fail;
        } catch(e){ resolve({ ok: false, value: {} }); }
      });
    },
    /* Gravação atômica/ordenada com confirmação:
       IDB: transação única kv+covers (itens, .bak anterior, capas).
       local: .bak confirmado -> capas -> itens; se itens falhar,
       tenta restaurar as capas anteriores. */
    async commit(payload){
      const { items, bak, coverPuts, coverDeletes } = payload || {};
      if (store.backend === 'blocked') return false;
      if (store.backend === 'idb'){
        if (!store.db) return false;
        return new Promise(resolve => {
          try {
            const tx = store.db.transaction(['kv', 'covers'], 'readwrite');
            const kv = tx.objectStore('kv');
            const covers = tx.objectStore('covers');
            if (bak !== undefined) kv.put(bak, 'items.bak');
            for (const [id, data] of coverPuts || []) covers.put(data, id);
            for (const id of coverDeletes || []) covers.delete(id);
            kv.put(items, 'items');
            tx.oncomplete = () => resolve(true);
            tx.onerror = () => resolve(false);
            tx.onabort = () => resolve(false);
          } catch(e){ resolve(false); }
        });
      }
      if (bak !== undefined && !store.localSet('items.bak', bak)) return false;
      const prevCovers = store.localGet('covers');
      const nextCovers = { ...(prevCovers.ok && prevCovers.value ? prevCovers.value : {}) };
      for (const [id, data] of coverPuts || []) nextCovers[id] = data;
      for (const id of coverDeletes || []) delete nextCovers[id];
      if (!store.localSet('covers', nextCovers)) return false;
      if (!store.localSet('items', items)){
        if (prevCovers.ok) store.localSet('covers', prevCovers.value || {});
        return false;
      }
      return true;
    }
  };
  return store;
}

/* ================= UI (só navegador) ================= */
if (typeof document !== 'undefined'){ (function(){
const $ = id => document.getElementById(id);
const esc = escHtml;
const state = {
  items: [], settings: sanitizeSettings(null),
  screen: 'inicio', statusTab: { jogos: 'todos', livros: 'todos', tela: 'todos' },
  library: null, searchQuery: '', searchKind: 'todos',
  overlay: null, storageBlocked: false, settingsBlocked: false,
  coversUnknown: false, recoveredMode: '', settingsDraft: null,
  snapshots: [], lastDeleted: null, roulette: { minutes: 60, kinds: [], pick: null, unknown: 0,
    spinning: false, spinItem: null, landed: false, spinToken: 0 },
  migrationReports: {}, scrollPos: {},
  statsPeriod: null, retroYear: null
};
const bridge = () => window.AndroidBridge || null;
/* Sem ponte nativa = navegador/PWA (iPhone): caminhos web honestos
   para compartilhar, salvar e avisar limites do iOS. */
const isWebApp = () => !bridge();
function base64ToBlob(base64, type){
  const bin = atob(base64 || '');
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: type || 'application/octet-stream' });
}
function downloadBlob(blob, name){
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
/* Compartilha arquivo pelo sistema (Safari/iPhone) quando der;
   senão baixa. Devolve 'shared' | 'downloaded' | 'cancelled'. */
async function shareOrDownloadFile(blob, name, title){
  try {
    const file = typeof File !== 'undefined'
      ? new File([blob], name, { type: blob.type }) : null;
    if (file && navigator.share && navigator.canShare &&
        navigator.canShare({ files: [file] })){
      await navigator.share({ files: [file], title: title || name });
      return 'shared';
    }
  } catch(e){
    if (e && e.name === 'AbortError') return 'cancelled';
    /* share falhou: cai para download */
  }
  downloadBlob(blob, name);
  return 'downloaded';
}
/* Insets reais do sistema (status/navigation bar), injetados pela
   casca nativa: env(safe-area-inset-*) vale 0 no WebView Android e
   a barra inferior ficava cortada atrás da navegação do sistema
   (v1.0.3). Valores em px CSS (dp). */
window.__setSystemInsets = (top, bottom, left, right) => {
  const root = document.documentElement;
  if (!root || !root.style || !root.style.setProperty) return;
  const px = v => Math.max(0, Math.round(Number(v) || 0)) + 'px';
  root.style.setProperty('--inset-top', px(top));
  root.style.setProperty('--inset-bottom', px(bottom));
  root.style.setProperty('--inset-left', px(left));
  root.style.setProperty('--inset-right', px(right));
};

/* ----- armazenamento: capas separadas, commit atômico ----- */
const store = createStore({
  get indexedDB(){ try { return window.indexedDB; } catch(e){ return null; } },
  get localStorage(){ return window.localStorage; }
});
let lastGoodStripped = null;   /* último estado de itens confirmado */
let persistedCovers = null;    /* capas como estão no banco (memória) */
function splitCovers(items){
  const covers = {};
  const stripped = items.map(i => {
    const copy = { ...i };
    if (copy.coverData){ covers[copy.id] = copy.coverData; copy.coverData = ''; }
    if (copy.screenshotData && copy.screenshotData.length){
      covers[copy.id + ':shots'] = JSON.stringify(copy.screenshotData);
      copy.screenshotData = [];
    }
    return copy;
  });
  return { stripped, covers };
}
async function persistItems(opts){
  const o = opts || {};
  if (store.backend === 'blocked'){
    toast('Não consegui abrir o armazenamento do aparelho: nada foi ' +
      'gravado. Feche e reabra o app; seu acervo não foi apagado.');
    return false;
  }
  if (state.storageBlocked && !o.restore){
    toast('Acervo em modo de proteção: nada foi gravado por cima. ' +
      'Restaure um backup pelo menu ☰ (Restaurar substituindo tudo) ' +
      'ou reabra o app.');
    return false;
  }
  const { stripped, covers } = splitCovers(state.items);
  const plan = planCoverSync(persistedCovers, covers, state.coversUnknown);
  const ok = await store.commit({
    items: stripped,
    /* .bak = estado bom anterior, na mesma transação (A4) */
    bak: lastGoodStripped || undefined,
    coverPuts: plan.puts, coverDeletes: plan.deletes
  });
  if (ok){
    lastGoodStripped = stripped;
    persistedCovers = state.coversUnknown
      ? { ...(persistedCovers || {}), ...covers }
      : { ...covers };
    if (o.restore && state.storageBlocked){
      state.storageBlocked = false;
      state.recoveredMode = '';
      const banner = $('storage-banner');
      if (banner) banner.hidden = true;
    }
  } else {
    toast('Não consegui gravar no aparelho (espaço cheio?). ' +
      'Nada foi alterado no banco. Exporte um backup agora.');
  }
  return ok;
}
async function persistSettings(){
  if (state.settingsBlocked) return false;
  return store.set('settings', state.settings);
}
async function commitItems(nextItems, opts){
  const prev = state.items;
  state.items = nextItems;
  const ok = await persistItems(opts);
  if (!ok){ state.items = prev; return false; }
  scheduleNotifications();
  return true;
}
async function updateItem(id, mutator){
  const next = state.items.map(i => {
    if (i.id !== id) return i;
    const copy = JSON.parse(JSON.stringify(i));
    mutator(copy);
    copy.updatedAt = new Date().toISOString();
    return sanitizeItem(copy) || i;
  });
  return commitItems(next);
}
async function updateSettings(mutator){
  const prev = state.settings;
  const next = JSON.parse(JSON.stringify(prev));
  mutator(next);
  state.settings = sanitizeSettings(next);
  const ok = await persistSettings();
  if (!ok) state.settings = prev;
  return ok;
}
function byId(id){ return state.items.find(i => i.id === id) || null; }

/* ----- rede: ponte nativa (sem CORS) ou fetch, sempre com timeout ----- */
const pendingFetches = new Map();
window.__onFetch = (id, ok, status, base64, contentType) => {
  const pending = pendingFetches.get(id);
  if (!pending) return;
  pendingFetches.delete(id);
  pending.resolve({ ok: !!ok, status: status || 0, base64: base64 || '',
    contentType: contentType || '' });
};
function base64ToText(b64){
  const bin = atob(b64 || '');
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}
async function netFetch(url, opts){
  const o = opts || {};
  const timeoutMs = o.timeoutMs || 9000;
  const b = bridge();
  if (b && b.fetchUrl){
    const id = 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const result = await Promise.race([
      new Promise(resolve => {
        pendingFetches.set(id, { resolve });
        try {
          b.fetchUrl(id, url, o.method || 'GET', o.body || '',
            JSON.stringify(o.headers || {}));
        } catch(e){
          pendingFetches.delete(id);
          resolve({ ok: false, status: 0, base64: '', contentType: '' });
        }
      }),
      new Promise(resolve => setTimeout(() => {
        pendingFetches.delete(id);
        resolve({ ok: false, status: 0, base64: '', contentType: '', timeout: true });
      }, timeoutMs))
    ]);
    if (result.timeout){
      const err = new Error('timeout'); err.code = 'SOURCE_TIMEOUT'; throw err;
    }
    return result;
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { method: o.method || 'GET', body: o.body || undefined,
      headers: o.headers || {}, signal: ctrl.signal });
    const buf = new Uint8Array(await r.arrayBuffer());
    return { ok: r.ok, status: r.status, base64: bytesToBase64(buf),
      contentType: r.headers.get('content-type') || '' };
  } catch(e){
    if (e && e.name === 'AbortError'){
      const err = new Error('timeout'); err.code = 'SOURCE_TIMEOUT'; throw err;
    }
    throw e;
  } finally { clearTimeout(timer); }
}
async function fetchJson(url, opts){
  const r = await netFetch(url, opts);
  if (!r.ok || r.status < 200 || r.status >= 300){
    const err = new Error('HTTP ' + r.status); err.status = r.status; throw err;
  }
  try {
    return JSON.parse(base64ToText(r.base64));
  } catch(e){
    /* Corpo truncado/HTML de erro com status 200: falha nomeada
       da fonte, não SyntaxError solto virando erro genérico. */
    const err = new Error('resposta inválida (JSON quebrado)');
    err.code = 'INVALID_RESPONSE';
    err.status = r.status;
    throw err;
  }
}
/* Downscale na entrada (A13): capa vira JPEG de no máximo 600px no
   lado maior — hero continua nítido no Redmi e banco/backup/HTML
   caem várias vezes. Se falhar, devolve o original válido. */
function downscaleCoverData(dataUrl, maxPx){
  return new Promise(resolve => {
    if (!validCoverData(dataUrl) || typeof Image === 'undefined' ||
        typeof document === 'undefined' || !document.createElement)
      return resolve(dataUrl || '');
    const img = new Image();
    img.onload = () => {
      try {
        const target = coverTargetSize(img.naturalWidth || img.width,
          img.naturalHeight || img.height, maxPx || COVER_MAX_PX);
        if (!target.scaled &&
            dataUrlBytes(dataUrl) <= COVER_SOFT_BYTES)
          return resolve(dataUrl);
        const canvas = document.createElement('canvas');
        canvas.width = target.width; canvas.height = target.height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#10131f';
        ctx.fillRect(0, 0, target.width, target.height);
        ctx.drawImage(img, 0, 0, target.width, target.height);
        const out = canvas.toDataURL('image/jpeg', 0.82);
        resolve(validCoverData(out) &&
          dataUrlBytes(out) < dataUrlBytes(dataUrl) ? out : dataUrl);
      } catch(e){ resolve(dataUrl); }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
async function downloadCoverData(url){
  if (!validCoverUrl(url)) return '';
  try {
    const r = await netFetch(url, { timeoutMs: 10000 });
    if (!r.ok || !r.base64) return '';
    const type = /image\/(jpeg|png|webp|gif)/.exec(r.contentType || '');
    const data = 'data:' + (type ? type[0] : 'image/jpeg') + ';base64,' + r.base64;
    return validCoverData(data) ? downscaleCoverData(data) : '';
  } catch(e){ return ''; }
}
/* Capas existentes grandes: otimização suave em segundo plano, uma
   por vez com respiro, persistindo em lotes. Não trava a abertura,
   não perde capa (só troca se o resultado for menor e válido) e
   respeita edição feita no meio (só troca se ainda for a original). */
let coverOptimizeRunning = false;
async function optimizeCoversInBackground(){
  if (coverOptimizeRunning || state.storageBlocked ||
      store.backend === 'blocked' || /[?&]demo=1/.test(location.search))
    return;
  const candidates = state.items.filter(i =>
    coverNeedsDownscale(i.coverData) ||
    (i.screenshotData || []).some(d => coverNeedsDownscale(d)));
  if (!candidates.length) return;
  coverOptimizeRunning = true;
  let before = 0, after = 0, changedItems = 0;
  const pending = new Map(); /* id -> {coverFrom, coverTo, shotsFrom, shotsTo} */
  const flush = async () => {
    if (!pending.size) return true;
    const batch = new Map(pending); pending.clear();
    const next = state.items.map(i => {
      const change = batch.get(i.id);
      if (!change) return i;
      const copy = { ...i };
      if (change.coverTo && i.coverData === change.coverFrom)
        copy.coverData = change.coverTo;
      if (change.shotsTo &&
          JSON.stringify(i.screenshotData || []) === change.shotsFrom)
        copy.screenshotData = change.shotsTo;
      return copy;
    });
    return commitItems(next);
  };
  try {
    for (const item of candidates){
      if (state.storageBlocked) break;
      const change = {};
      if (coverNeedsDownscale(item.coverData)){
        const out = await downscaleCoverData(item.coverData);
        if (out && out !== item.coverData){
          change.coverFrom = item.coverData; change.coverTo = out;
          before += dataUrlBytes(item.coverData);
          after += dataUrlBytes(out);
        }
      }
      const shots = item.screenshotData || [];
      if (shots.some(d => coverNeedsDownscale(d))){
        const outShots = [];
        let shotsChanged = false;
        for (const shot of shots){
          const out = coverNeedsDownscale(shot)
            ? await downscaleCoverData(shot, 800) : shot;
          if (out !== shot){
            shotsChanged = true;
            before += dataUrlBytes(shot); after += dataUrlBytes(out);
          }
          outShots.push(out);
        }
        if (shotsChanged){
          change.shotsFrom = JSON.stringify(shots);
          change.shotsTo = outShots;
        }
      }
      if (change.coverTo || change.shotsTo){
        pending.set(item.id, change); changedItems++;
        if (pending.size >= 8 && !(await flush())) break;
      }
      await new Promise(r => setTimeout(r, 30));
    }
    await flush();
    if (changedItems && before - after >= 512 * 1024)
      toast('Capas otimizadas no aparelho: ' +
        (before / 1048576).toFixed(1).replace('.', ',') + ' MB → ' +
        (after / 1048576).toFixed(1).replace('.', ',') + ' MB.');
  } catch(e){ /* otimização é bônus: original fica */ }
  coverOptimizeRunning = false;
}

/* ----- toast ----- */
let toastTimer = null;
function toast(msg, actionLabel, actionFn){
  const root = $('toast-root');
  root.innerHTML = '<div class="toast" role="status"><span>' + esc(msg) + '</span>' +
    (actionLabel ? '<button class="btn small primary" id="toast-action">' +
      esc(actionLabel) + '</button>' : '') + '</div>';
  if (actionLabel && actionFn)
    $('toast-action').onclick = () => { root.innerHTML = ''; actionFn(); };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { root.innerHTML = ''; }, actionLabel ? 7000 : 4200);
}

/* ----- componentes ----- */
const ICONS = {
  home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 L21 20 H3 Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="14" r="2.4" fill="currentColor"/></svg>',
  jogo: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="7" width="19" height="10" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 10.5 V13.5 M6.5 12 H9.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="15.5" cy="10.8" r="1.3" fill="currentColor"/><circle cx="18" cy="13.2" r="1.3" fill="currentColor"/></svg>',
  livro: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4 H19 V20 H5 Z M9 4 V20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  tela: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10.5 9.5 L15.5 12 L10.5 14.5 Z" fill="currentColor"/></svg>',
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5 L21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  stats: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20 V12 M12 20 V5 M19 20 V9" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
  theme: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 3.5 A8.5 8.5 0 0 1 12 20.5 Z" fill="currentColor"/></svg>',
  dice: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="8.2" cy="8.2" r="1.7" fill="currentColor"/><circle cx="15.8" cy="8.2" r="1.7" fill="currentColor"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/><circle cx="8.2" cy="15.8" r="1.7" fill="currentColor"/><circle cx="15.8" cy="15.8" r="1.7" fill="currentColor"/></svg>'
};
function areaColorClass(item){
  return AREA_OF[item.kind] === 'jogos' ? 'jogo'
    : AREA_OF[item.kind] === 'livros' ? 'livro' : 'tela';
}
function coverHue(title){
  let h = 0;
  for (const c of String(title)) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}
function coverHtml(item, opts){
  const o = opts || {};
  const src = item.coverData || item.coverUrl;
  const hue = coverHue(item.title);
  const generated = '<div class="generated" style="background:linear-gradient(160deg,hsl(' +
    hue + ',55%,32%),hsl(' + ((hue + 60) % 360) + ',60%,16%))">' +
    esc(item.title) + '</div>';
  /* Na miniatura da planilha a capa gerada fica atrás da imagem: se a
     imagem falhar e se remover, o placeholder aparece no lugar. */
  const inner = src
    ? (o.thumb ? generated : '') +
      '<img src="' + esc(src) + '" alt="" loading="lazy" decoding="async" ' +
      'onerror="this.remove()">'
    : generated;
  return '<div class="cover' + (o.thumb ? ' thumb' : '') + '">' + inner +
    (o.badge ? '<span class="type-badge"><span class="type-dot dot-' +
      areaColorClass(item) + '"></span>' + KIND_LABEL[item.kind].toUpperCase() + '</span>' : '') +
    (item.airing ? '<span class="airing-badge">EM EXIBIÇÃO</span>' : '') +
    (o.queue && queueRankOf(state.items, item)
      ? '<span class="queue-badge">#' + queueRankOf(state.items, item) +
        ' da fila</span>' : '') +
    '</div>';
}
/* Ícone pequeno da planilha (como nos apps antigos): capinha à
   esquerda da linha, com placeholder gerado quando não há capa. */
function thumbHtml(item){ return coverHtml(item, { thumb: true }); }
function cardMeta(item){
  const p = progressOf(item);
  if (isInProgress(item) && p.label) return p.label;
  if (item.status === 'quero'){
    if (item.releaseDate && item.releaseDate >= todayStr())
      return countdownLabel(item.releaseDate);
    if (item.kind === 'jogo' && item.estimatedMinutes)
      return '≈ ' + fmtMinutes(item.estimatedMinutes);
    if (item.kind === 'livro' && item.pages) return item.pages + ' páginas';
    if (AREA_OF[item.kind] === 'tela'){
      const total = mainEpisodes(item).length || item.episodeCount;
      if (item.format !== 'filme' && total) return total + ' episódios';
      if (item.runtime) return fmtMinutes(item.runtime);
    }
    return STATUS_TAB_LABEL[AREA_OF[item.kind]].quero;
  }
  const parts = [];
  if (item.rating != null) parts.push('★ ' + fmtRating(item.rating));
  if (item.kind === 'jogo' && item.minutes != null) parts.push(fmtMinutes(item.minutes));
  if (item.kind === 'livro' && item.author) parts.push(item.author);
  if (AREA_OF[item.kind] === 'tela' && item.year) parts.push(String(item.year));
  return parts.join(' · ') || STATUS_LABEL[item.status];
}
function cardHtml(item, opts){
  const o = opts || {};
  const p = progressOf(item);
  return '<button class="card" data-action="detail" data-id="' + esc(item.id) + '">' +
    coverHtml(item, o) +
    '<div class="card-title">' + esc(item.title) + '</div>' +
    '<div class="card-meta">' + esc(cardMeta(item)) + '</div>' +
    (o.progress && p.pct != null
      ? '<div class="progress"><i class="p-' + areaColorClass(item) +
        '" style="width:' + p.pct + '%"></i></div>' : '') +
    '</button>';
}
function shelfHtml(title, items, opts){
  const o = opts || {};
  if (!items.length) return '';
  return '<section class="section"><div class="section-head"><h2>' + esc(title) + '</h2>' +
    (o.seeAll ? '<button class="see-all" data-action="see-all" data-shelf="' +
      esc(o.seeAll) + '">Ver tudo</button>' : '') + '</div>' +
    '<div class="shelf' + (o.wide ? ' wide' : '') + '">' +
    items.map(i => cardHtml(i, o)).join('') + '</div></section>';
}

/* ----- telas ----- */
function headerHtml(){
  const titles = { inicio: 'Meu Universo', jogos: 'Jogos', livros: 'Livros',
    tela: 'Tela', biblioteca: state.library ? state.library.title : 'Biblioteca',
    busca: 'Busca', stats: 'Estatísticas', calendario: 'Calendário',
    retrospectiva: 'Retrospectiva' };
  const isMain = ['inicio', 'jogos', 'livros', 'tela'].includes(state.screen);
  let html = '<div class="top-row">' +
    (isMain
      ? '<button class="icon-btn" data-action="drawer" aria-label="Abrir menu">☰</button>'
      : '<button class="icon-btn" data-action="back-screen" aria-label="Voltar">‹</button>') +
    '<h1>' + esc(titles[state.screen] || 'Meu Universo') + '</h1>' +
    '<button class="icon-btn round" data-action="goto" data-screen="stats" aria-label="Estatísticas">' +
      ICONS.stats + '</button>' +
    '<button class="icon-btn round" data-action="theme-cycle" aria-label="Trocar tema">' +
      ICONS.theme + '</button></div>';
  if (state.screen === 'inicio'){
    html += '<div class="search-row"><label class="search">' + ICONS.search +
      '<input id="global-search" type="search" placeholder="Buscar no seu universo…" ' +
      'autocomplete="off" aria-label="Buscar em tudo"></label></div>';
  }
  if (['jogos', 'livros', 'tela'].includes(state.screen)){
    const area = state.screen;
    html += '<div class="search-row"><label class="search">' + ICONS.search +
      '<input id="area-search" type="search" placeholder="Buscar em ' +
      esc(titles[area]) + '…" autocomplete="off"></label>' +
      '<button class="filters-btn" data-action="open-library" data-area="' + area +
      '">Biblioteca</button></div>';
    if (area === 'tela'){
      const types = [['todos', 'Todos'], ['filme', 'Filmes'], ['serie', 'Séries'], ['anime', 'Animes']];
      html += '<div class="seg" role="tablist" aria-label="Tipo">' + types.map(([v, l]) =>
        '<button data-action="tela-type" data-type="' + v + '"' +
        (state.settings.telaType === v ? ' class="on"' : '') + '>' + l + '</button>'
      ).join('') + '</div>';
    }
    const kinds = areaKinds(area);
    const pool = state.items.filter(i => kinds.includes(i.kind));
    const statuses = area === 'jogos' ? STATUSES.jogo
      : area === 'livros' ? STATUSES.livro : STATUSES.filme;
    html += '<nav class="tabs" aria-label="Situação">' +
      '<button data-action="status-tab" data-area="' + area + '" data-status="todos"' +
      (state.statusTab[area] === 'todos' ? ' class="on"' : '') +
      '>Início <span class="count">' + pool.length + '</span></button>' +
      statuses.map(s => '<button data-action="status-tab" data-area="' + area +
        '" data-status="' + s + '"' +
        (state.statusTab[area] === s ? ' class="on"' : '') + '>' +
        STATUS_TAB_LABEL[area][s] + ' <span class="count">' +
        pool.filter(i => i.status === s).length + '</span></button>').join('') +
      '</nav>';
  }
  if (state.screen === 'biblioteca' && state.library){
    const f = state.library.filters;
    const active = (f.genres.length ? 1 : 0) + (f.favorite ? 1 : 0) +
      (f.minRating != null ? 1 : 0) + (f.status ? 1 : 0);
    html += '<div class="search-row"><label class="search">' + ICONS.search +
      '<input id="library-search" type="search" placeholder="Buscar…" value="' +
      esc(state.library.query) + '" autocomplete="off"></label>' +
      '<button class="filters-btn" data-action="filters">Filtros' +
      (active ? '<span class="filters-badge">' + active + '</span>' : '') +
      '</button></div>';
  }
  if (state.screen === 'busca'){
    html += '<div class="search-row"><label class="search">' + ICONS.search +
      '<input id="search-input" type="search" placeholder="Buscar no seu universo…" value="' +
      esc(state.searchQuery) + '" autocomplete="off"></label></div>' +
      '<div class="chips" style="margin-top:10px">' +
      [['todos', 'Tudo'], ['jogo', 'Jogos'], ['livro', 'Livros'], ['filme', 'Filmes'],
       ['serie', 'Séries'], ['anime', 'Animes']].map(([v, l]) =>
        '<button class="chip' + (state.searchKind === v ? ' on' : '') +
        '" data-action="search-kind" data-kind="' + v + '">' + l + '</button>').join('') +
      '</div>';
  }
  return html;
}
function areaKinds(area){
  if (area === 'jogos') return ['jogo'];
  if (area === 'livros') return ['livro'];
  return state.settings.telaType === 'todos'
    ? ['filme', 'serie', 'anime'] : [state.settings.telaType];
}
function emptyStateHtml(){
  return '<div class="empty"><h2>Seu universo está vazio</h2>' +
    '<p>Traga o acervo dos três apps antigos com o assistente de migração, ' +
    'ou adicione o primeiro item no botão +.</p>' +
    '<div class="row"><button class="btn primary" data-action="migration">' +
    'Migrar dos apps antigos</button>' +
    '<button class="btn" data-action="add">Adicionar item</button></div></div>';
}
function renderInicio(){
  if (!state.items.length) return emptyStateHtml();
  const home = homeData(state.items);
  const summary = home.continuing.length
    ? plural(home.continuing.length, 'em andamento', 'em andamento') +
      (home.releasesThisWeek
        ? ' · ' + plural(home.releasesThisWeek, 'lançamento', 'lançamentos') + ' esta semana'
        : '')
    : plural(state.items.length, 'item no seu universo', 'itens no seu universo');
  let html = '<p class="summary-line">' + esc(summary) + '</p>';
  html += shelfHtml('Continuar', home.continuing.slice(0, 9),
    { badge: true, progress: true, seeAll: 'continuar' });
  if (home.releases.length){
    html += '<section class="section"><div class="section-head"><h2>Lançamentos próximos</h2>' +
      '<button class="see-all" data-action="goto" data-screen="calendario">Ver tudo</button></div>' +
      '<div class="shelf">' + home.releases.slice(0, 8).map(r =>
        '<button class="card" data-action="detail" data-id="' + esc(r.item.id) + '">' +
        coverHtml(r.item) + '<div class="card-title">' +
        '<span class="type-dot dot-' + areaColorClass(r.item) +
        '" style="display:inline-block;margin-right:6px"></span>' + esc(r.item.title) +
        '</div><div class="card-meta">' + esc(countdownLabel(r.date)) + ' · ' +
        esc(r.label) + '</div></button>').join('') + '</div></section>';
  }
  if (home.queueTops.length){
    html += '<section class="section"><div class="section-head"><h2>Topo das filas</h2></div>' +
      '<div class="queue-rows">' + home.queueTops.map(i =>
        '<button class="queue-row" data-action="detail" data-id="' + esc(i.id) + '">' +
        '<span class="queue-num qn-' + areaColorClass(i) + '">1</span>' +
        '<span class="grow"><span class="t">' + esc(i.title) + '</span><br>' +
        '<span class="m">' + KIND_LABEL[i.kind] + ' · ' + esc(cardMeta(i)) + '</span></span>' +
        '<span aria-hidden="true">›</span></button>').join('') + '</div></section>';
  }
  const stats = computeStats(state.items);
  html += '<section class="section"><div class="section-head"><h2>Seu universo em números</h2>' +
    '<button class="see-all" data-action="goto" data-screen="stats">Ver tudo</button></div>' +
    '<div class="stat-cards">' +
    '<div class="stat-card"><div class="v">' + stats.total + '</div><div class="l">itens</div></div>' +
    '<div class="stat-card"><div class="v">' + stats.finishedYear + '</div><div class="l">terminados em ' +
      new Date().getFullYear() + '</div></div>' +
    '<div class="stat-card"><div class="v">' +
      (stats.avgRating != null ? fmtRating(stats.avgRating) : '—') +
      '</div><div class="l">nota média</div></div></div></section>';
  html += '<button class="roulette-card" data-action="roulette">' +
    '<span class="dice">' + ICONS.dice + '</span><span><span class="t">' +
    'Não sabe o que fazer agora?</span><br><span class="m">' +
    'Roleta pelo tempo que você tem</span></span></button>';
  return html;
}
function renderArea(area){
  const kinds = areaKinds(area);
  const pool = state.items.filter(i => kinds.includes(i.kind));
  if (!pool.length){
    return '<div class="empty"><h2>Nada por aqui ainda</h2><p>' +
      (area === 'tela' && state.settings.telaType !== 'todos'
        ? 'Nenhum item de ' + KIND_PLURAL[state.settings.telaType] +
          ' ainda. Toque em Todos para ver a Tela inteira, ou adicione no +.'
        : 'Adicione o primeiro item no botão +, ou migre dos apps antigos pelo menu ☰.') +
      '</p><div class="row"><button class="btn primary" data-action="add">Adicionar</button></div></div>';
  }
  const tab = state.statusTab[area];
  if (tab !== 'todos'){
    const list = sortItems(pool.filter(i => i.status === tab),
      tab === 'quero' ? 'fila' : state.settings.sort);
    return listHtml(list, area);
  }
  let html = '';
  for (const shelf of areaShelves(state.items, kinds)){
    html += shelfHtml(shelf.title, shelf.items,
      { progress: shelf.id === 'continuar', queue: shelf.id === 'fila',
        seeAll: area + ':' + shelf.id });
  }
  if (area === 'livros' && (state.settings.goalBooks || state.settings.goalPages)){
    const year = new Date().getFullYear();
    const done = pool.filter(i => i.status === 'lido' &&
      i.finishedDate && i.finishedDate.startsWith(String(year)));
    const pages = done.reduce((s, i) => s + (i.pages || 0), 0);
    html += '<section class="section"><div class="report"><strong>Meta de ' + year +
      '</strong><br>' +
      (state.settings.goalBooks
        ? done.length + ' de ' + state.settings.goalBooks + ' livros' : '') +
      (state.settings.goalBooks && state.settings.goalPages ? ' · ' : '') +
      (state.settings.goalPages
        ? pages + ' de ' + state.settings.goalPages + ' páginas' : '') +
      '</div></section>';
  }
  if (area === 'jogos'){
    const plan = queuePlanner(state.items, state.settings.queuePaceHours);
    if (plan.entries.length){
      html += '<section class="section"><div class="report"><strong>Calculadora da fila</strong><br>' +
        plural(plan.entries.length, 'jogo na fila', 'jogos na fila') +
        (plan.totalMinutes ? ' · ≈ ' + fmtMinutes(plan.totalMinutes) + ' estimadas' : '') +
        (plan.finishDate ? ' · término previsto ' + fmtDateBR(plan.finishDate) +
          ' a ' + state.settings.queuePaceHours + 'h/semana' : '') +
        (plan.unknown ? '<br>' + plural(plan.unknown, 'jogo sem duração estimada',
          'jogos sem duração estimada') + ' (fora da conta)' : '') +
        '<div class="action-row"><button class="btn small" data-action="queue-plan">' +
        'Ver datas por jogo</button></div></div></section>';
    }
  }
  return html || '<div class="empty"><h2>Tudo em dia</h2><p>Nada em andamento nem na fila.</p></div>';
}
function listHtml(list, area){
  const view = state.settings.viewModes[area] || 'capas';
  const limit = state.library && state.screen === 'biblioteca'
    ? state.library.limit : 120;
  const shown = list.slice(0, limit);
  let html = '<div class="seg" aria-label="Modo de visualização">' +
    [['capas', 'Capas'], ['grade', 'Grade'], ['planilha', 'Planilha']].map(([v, l]) =>
      '<button data-action="view-mode" data-area="' + area + '" data-view="' + v + '"' +
      (view === v ? ' class="on"' : '') + '>' + l + '</button>').join('') + '</div>';
  if (!list.length)
    return html + '<div class="empty"><h2>Nada encontrado</h2>' +
      '<p>Ajuste a busca ou os filtros.</p></div>';
  if (view === 'planilha'){
    html += '<div class="sheet-list">' + shown.map(i =>
      '<button class="sheet-row" data-action="detail" data-id="' + esc(i.id) + '">' +
      thumbHtml(i) +
      '<span class="sheet-main"><span class="t">' + esc(i.title) + '</span><span class="m">' +
      KIND_LABEL[i.kind] + ' · ' + STATUS_LABEL[i.status] +
      (i.genres.length ? ' · ' + esc(i.genres.slice(0, 2).join(', ')) : '') +
      '</span></span><span class="m">' + esc(cardMeta(i)) + '</span>' +
      '<span class="rating">' + (i.rating != null ? fmtRating(i.rating) : '') +
      '</span></button>').join('') + '</div>';
  } else {
    html += '<div class="' + (view === 'grade' ? 'grid-grade' : 'grid-capas') + '">' +
      shown.map(i => cardHtml(i, { badge: state.screen === 'busca' ||
        (state.library && state.library.kinds.length > 1), queue: true })).join('') + '</div>';
  }
  if (list.length > shown.length)
    html += '<div class="action-row" style="justify-content:center">' +
      '<button class="btn" data-action="show-more">Mostrar mais (' +
      shown.length + ' de ' + list.length + ')</button></div>';
  return html;
}
function renderLibrary(){
  const lib = state.library;
  const list = sortItems(filterItems(state.items, {
    kinds: lib.kinds, query: lib.query, status: lib.filters.status,
    genres: lib.filters.genres, favorite: lib.filters.favorite,
    minRating: lib.filters.minRating
  }), lib.sort || state.settings.sort);
  return '<p class="summary-line">' + plural(list.length, 'item', 'itens') + '</p>' +
    listHtml(list, lib.area);
}
function renderBusca(){
  const kinds = state.searchKind === 'todos' ? KINDS : [state.searchKind];
  const list = sortItems(filterItems(state.items,
    { kinds, query: state.searchQuery }), 'recentes');
  if (!state.searchQuery)
    return '<div class="empty"><h2>Busque em tudo</h2>' +
      '<p>Título, autor, diretor, estúdio, gênero ou comentário — ' +
      'jogos, livros, filmes, séries e animes de uma vez.</p></div>';
  return '<p class="summary-line">' + plural(list.length, 'resultado', 'resultados') +
    ' para “' + esc(state.searchQuery) + '”</p>' + listHtml(list, 'tela');
}
const AREA_META = [
  ['jogos', 'Jogos', 'jogo'], ['livros', 'Livros', 'livro'],
  ['tela', 'Tela', 'tela']
];
function donutHtml(parts, centerTop, centerBottom){
  const total = parts.reduce((sum, x) => sum + x.value, 0);
  const R = 52, C = 2 * Math.PI * R;
  let acc = 0;
  const circles = total ? parts.filter(x => x.value > 0).map(x => {
    const frac = x.value / total;
    const el = '<circle cx="70" cy="70" r="' + R + '" fill="none" ' +
      'stroke="var(--c-' + x.cls + ')" stroke-width="20" ' +
      'stroke-dasharray="' + (frac * C).toFixed(1) + ' ' + C.toFixed(1) +
      '" stroke-dashoffset="' + (-acc * C).toFixed(1) + '"/>';
    acc += frac;
    return el;
  }).join('') : '<circle cx="70" cy="70" r="' + R + '" fill="none" ' +
    'stroke="var(--surface2)" stroke-width="20"/>';
  return '<div class="donut-wrap"><svg class="donut" viewBox="0 0 140 140" ' +
    'role="img" aria-label="' + esc(centerTop + ' ' + centerBottom) + '">' +
    '<g transform="rotate(-90 70 70)">' + circles + '</g>' +
    '<text x="70" y="68" text-anchor="middle" class="donut-v">' +
    esc(centerTop) + '</text>' +
    '<text x="70" y="88" text-anchor="middle" class="donut-l">' +
    esc(centerBottom) + '</text></svg></div>';
}
function hbarRows(rows){
  const max = Math.max(1, ...rows.map(r => r.value));
  return '<div class="bar-chart">' + rows.map(r =>
    '<div class="bar-row"><span>' + esc(r.label) + '</span>' +
    '<span class="bar-track"><span class="bar-fill' +
    (r.cls ? ' fill-' + r.cls : '') + '" style="display:block;width:' +
    Math.round(r.value / max * 100) + '%"></span></span><span>' +
    esc(r.display != null ? r.display : r.value) + '</span></div>').join('') +
    '</div>';
}
function monthlyBarsHtml(monthly){
  const names = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago',
    'set', 'out', 'nov', 'dez'];
  const max = Math.max(1, ...monthly);
  return '<div class="month-chart" role="img" aria-label="Terminados por mês: ' +
    monthly.map((n, i) => names[i] + ' ' + n).join(', ') + '">' +
    monthly.map((n, i) => '<div class="month-col">' +
      '<span class="month-n">' + (n || '') + '</span>' +
      '<span class="month-track"><span class="month-fill" style="height:' +
      Math.max(n ? 12 : 2, Math.round(n / max * 100)) + '%"></span></span>' +
      '<span class="month-l">' + names[i] + '</span></div>').join('') + '</div>';
}
function periodChipsHtml(stats){
  const current = stats.currentYear;
  const chips = [[String(current), 'Este ano (' + current + ')']];
  for (const y of stats.years)
    if (y !== current) chips.push([String(y), String(y)]);
  chips.push(['tudo', 'Tudo']);
  const selected = stats.period === 'tudo' ? 'tudo' : String(stats.period);
  return '<div class="chips" role="tablist" aria-label="Período">' +
    chips.map(([v, l]) => '<button class="chip' +
      (selected === v ? ' on' : '') + '" data-action="stats-period" ' +
      'data-period="' + v + '">' + l + '</button>').join('') + '</div>';
}
function renderStats(){
  const currentYear = new Date().getFullYear();
  if (state.statsPeriod == null) state.statsPeriod = currentYear;
  const stats = universeStats(state.items, {
    period: state.statsPeriod, settings: state.settings });
  const periodLabel = stats.period === 'tudo'
    ? 'em tudo' : 'em ' + stats.period;
  if (!state.items.length)
    return '<div class="empty"><h2>Sem dados ainda</h2><p>As estatísticas ' +
      'aparecem conforme você adiciona e termina obras no seu universo.</p></div>';
  let html = periodChipsHtml(stats);
  html += '<div class="stat-cards">' +
    '<div class="stat-card"><div class="v">' + stats.finishedCount +
    '</div><div class="l">terminados ' + periodLabel + '</div></div>' +
    '<div class="stat-card"><div class="v">' +
    (stats.avgRating != null ? fmtRating(stats.avgRating) : '—') +
    '</div><div class="l">nota média' +
    (stats.ratedCount ? ' de ' + plural(stats.ratedCount, 'avaliado', 'avaliados')
      : ' (sem notas no período)') + '</div></div>' +
    '<div class="stat-card"><div class="v">' + stats.total +
    '</div><div class="l">itens · ' + stats.inProgress + ' em andamento</div></div></div>';
  if (stats.period !== 'tudo' && stats.finishedNoDate)
    html += '<p class="hint">' + plural(stats.finishedNoDate,
      'terminado sem data fica', 'terminados sem data ficam') +
      ' fora da conta do ano (aparecem em Tudo).</p>';

  /* tempo registrado acumulado, quebra por área */
  html += '<section class="section"><div class="section-head"><h2>' +
    'Tempo registrado</h2></div>';
  if (stats.totalMinutes > 0){
    html += '<div class="donut-row">' + donutHtml(
      AREA_META.map(([area, , cls]) =>
        ({ value: stats.timeByArea[area], cls })),
      fmtMinutes(stats.totalMinutes), 'no total') +
      '<div class="donut-legend">' + AREA_META.map(([area, label, cls]) =>
        '<div class="legend-row"><span class="type-dot dot-' + cls +
        '"></span><span class="grow">' + label + '</span><strong>' +
        fmtMinutes(stats.timeByArea[area]) + '</strong><span class="hint">' +
        Math.round(stats.timeByArea[area] / stats.totalMinutes * 100) +
        '%</span></div>').join('') + '</div></div>' +
      '<p class="hint">Tempo acumulado que o app conhece: horas jogadas ' +
      'lançadas, sessões de leitura cronometradas e duração de filmes/' +
      'episódios assistidos. Sem registro, sem chute.</p>';
  } else {
    html += '<p class="hint">Nenhum tempo registrado ainda. Lance as horas ' +
      'num jogo, cronometre uma sessão de leitura ou marque episódios ' +
      'assistidos para o gráfico nascer.</p>';
  }
  html += '</section>';

  /* terminados no período por área + mês a mês / ano a ano */
  html += '<section class="section"><div class="section-head"><h2>' +
    'Terminados ' + periodLabel + '</h2></div>';
  if (stats.finishedCount){
    html += hbarRows(AREA_META.map(([area, label, cls]) => ({
      label, cls, value: stats.finishedByArea[area] })));
    if (stats.period !== 'tudo') html += monthlyBarsHtml(stats.monthly);
    else if (stats.yearly.length > 1)
      html += hbarRows(stats.yearly.map(y =>
        ({ label: String(y.year), value: y.count })));
  } else {
    html += '<p class="hint">Nenhuma obra terminada ' + periodLabel +
      (stats.finishedAllCount
        ? ' — você tem ' + plural(stats.finishedAllCount,
            'terminado no total', 'terminados no total') +
          (stats.finishedNoDate ? ', ' + stats.finishedNoDate +
            ' sem data registrada' : '') + '.'
        : ' ainda. Termine a primeira e ela aparece aqui.') + '</p>';
  }
  html += '</section>';

  /* notas: distribuição + top com capas */
  html += '<details class="stats-fold" open><summary>Notas ' +
    periodLabel + '</summary>';
  if (stats.ratedCount){
    html += hbarRows(stats.distribution.map(b =>
      ({ label: b.label, value: b.count }))) +
      '<p class="hint">Distribuição das notas dos terminados ' +
      periodLabel + ' (' + plural(stats.ratedCount, 'avaliado', 'avaliados') +
      ').</p>';
  } else {
    html += '<p class="hint">Nenhum terminado avaliado ' + periodLabel +
      '. Dê nota de 0 a 10 ao terminar e a distribuição aparece aqui.</p>';
  }
  if (stats.topRated.length)
    html += '<div class="shelf">' + stats.topRated.map(i =>
      cardHtml(i, { badge: true })).join('') + '</div>';
  html += '</details>';

  /* gêneros */
  html += '<details class="stats-fold"><summary>Gêneros</summary>';
  if (stats.genresPresent.length){
    html += '<p class="hint">Mais presentes no acervo</p>' +
      hbarRows(stats.genresPresent.map(g =>
        ({ label: g.genre, value: g.count })));
    if (stats.genresFinished.length)
      html += '<p class="hint">Mais terminados ' + periodLabel + '</p>' +
        hbarRows(stats.genresFinished.map(g =>
          ({ label: g.genre, value: g.count })));
    else
      html += '<p class="hint">Nenhum gênero terminado ' + periodLabel +
        ' ainda.</p>';
  } else {
    html += '<p class="hint">Nenhum gênero registrado ainda — a busca ' +
      'automática preenche, ou edite o item.</p>';
  }
  html += '</details>';

  /* fila + meta */
  const q = stats.queue;
  html += '<details class="stats-fold"><summary>Filas e meta de leitura</summary>';
  if (q.total){
    html += '<p>' + plural(q.total, 'item nas filas', 'itens nas filas') +
      ' (' + q.byArea.jogos + ' jogos · ' + q.byArea.livros + ' livros · ' +
      q.byArea.tela + ' na Tela).</p>';
    if (q.knownMinutes)
      html += '<p>Duração conhecida restante: ≈ ' +
        fmtMinutes(q.knownMinutes) + ' em ' +
        plural(q.knownCount, 'item', 'itens') +
        (q.unknown ? ' (' + plural(q.unknown, 'sem estimativa fica',
          'sem estimativa ficam') + ' fora)' : '') +
        (q.endless ? ' (' + plural(q.endless, 'jogo infinito fora',
          'jogos infinitos fora') + ' da previsão)' : '') +
        '.<br>Se dedicar seu ritmo de ' +
        String(q.pace).replace('.', ',') + 'h/semana a tudo, esvazia em ≈ ' +
        String(q.weeks).replace('.', ',') + ' semanas — por volta de ' +
        fmtDateBR(q.finishDate) + '.</p>';
    else
      html += '<p class="hint">Sem duração estimada nos itens da fila, ' +
        'não dá para prever o esvaziamento honestamente. Preencha a ' +
        'duração/páginas dos itens e a previsão aparece.</p>';
  } else {
    html += '<p class="hint">Filas vazias — nada esperando.</p>';
  }
  const goal = stats.goal;
  if (goal.books || goal.pages){
    const pctBooks = goal.books
      ? Math.min(100, Math.round(goal.doneBooks / goal.books * 100)) : null;
    const pctPages = goal.pages
      ? Math.min(100, Math.round(goal.donePages / goal.pages * 100)) : null;
    html += '<p><strong>Meta de leitura de ' + goal.year + '</strong><br>' +
      (goal.books ? goal.doneBooks + ' de ' + goal.books + ' livros (' +
        pctBooks + '%)' : '') +
      (goal.books && goal.pages ? ' · ' : '') +
      (goal.pages ? goal.donePages + ' de ' + goal.pages + ' páginas (' +
        pctPages + '%)' : '') + '</p>' +
      '<div class="bar-track"><span class="bar-fill fill-livro" ' +
      'style="display:block;width:' +
      (pctBooks != null ? pctBooks : pctPages) + '%"></span></div>' +
      (goal.doneBooks > goal.donePagesKnown
        ? '<p class="hint">Páginas contam só livros terminados com total ' +
          'de páginas registrado (' + goal.donePagesKnown + ' de ' +
          goal.doneBooks + ').</p>' : '');
  } else {
    html += '<p class="hint">Sem meta de leitura definida para ' +
      goal.year + '.</p><div class="action-row">' +
      '<button class="btn small" data-action="stats-goal">' +
      'Definir meta</button></div>';
  }
  html += '</details>';

  html += '<button class="roulette-card" data-action="open-retro">' +
    '<span class="dice">' + ICONS.stats + '</span><span><span class="t">' +
    'Retrospectiva do ano</span><br><span class="m">' +
    'Destaques, gênero do ano e o resumo para compartilhar</span></span></button>';
  return html;
}
function renderRetrospectiva(){
  const currentYear = new Date().getFullYear();
  if (state.retroYear == null) state.retroYear = currentYear;
  const r = yearRetrospective(state.items, state.retroYear,
    { currentYear });
  let html = '<div class="chips" role="tablist" aria-label="Ano">' +
    r.years.map(y => '<button class="chip' +
      (y === r.year ? ' on' : '') + '" data-action="retro-year" ' +
      'data-year="' + y + '">' + y + '</button>').join('') + '</div>';
  html += '<section class="section"><div class="report retro-head">' +
    '<h2>Seu ' + r.year + ' no Universo</h2><p>' + esc(r.summary) +
    '</p></div></section>';
  html += '<div class="stat-cards">' +
    '<div class="stat-card"><div class="v">' + r.finishedCount +
    '</div><div class="l">obras terminadas</div></div>' +
    '<div class="stat-card"><div class="v">' +
    (r.avgRating != null ? fmtRating(r.avgRating) : '—') +
    '</div><div class="l">nota média' +
    (r.ratedCount ? ' de ' + plural(r.ratedCount, 'avaliado', 'avaliados')
      : ' (sem notas)') + '</div></div>' +
    '<div class="stat-card"><div class="v">' +
    (r.datedMinutes ? fmtMinutes(r.datedMinutes) : '—') +
    '</div><div class="l">tempo com registro datado</div></div></div>';

  const best = AREA_META
    .map(([area, label, cls]) => ({ area, label, cls, item: r.bestByArea[area] }))
    .filter(x => x.item);
  if (best.length){
    html += '<section class="section"><div class="section-head"><h2>' +
      'Melhor nota do ano</h2></div><div class="queue-rows">' +
      best.map(x => '<button class="queue-row" data-action="detail" ' +
        'data-id="' + esc(x.item.id) + '">' + thumbHtml(x.item) +
        '<span class="grow"><span class="t">' + esc(x.item.title) +
        '</span><span class="m">' + x.label + ' · ★ ' +
        fmtRating(x.item.rating) + '</span></span><span>›</span></button>')
        .join('') + '</div></section>';
  }
  if (r.mostTime)
    html += '<section class="section"><div class="section-head"><h2>' +
      'Mais tempo investido</h2></div><div class="queue-rows">' +
      '<button class="queue-row" data-action="detail" data-id="' +
      esc(r.mostTime.item.id) + '">' + thumbHtml(r.mostTime.item) +
      '<span class="grow"><span class="t">' + esc(r.mostTime.item.title) +
      '</span><span class="m">' + fmtMinutes(r.mostTime.minutes) +
      ' registrados entre os terminados em ' + r.year +
      '</span></span><span>›</span></button></div></section>';
  if (r.finishedCount){
    html += '<section class="section"><div class="section-head"><h2>' +
      'Mês a mês</h2></div>' + monthlyBarsHtml(r.monthly) +
      hbarRows(AREA_META.map(([area, label, cls]) =>
        ({ label, cls, value: r.byArea[area] }))) + '</section>';
  }
  const facts = [];
  if (r.genreOfYear)
    facts.push(['Gênero do ano', r.genreOfYear.genre + ' · ' +
      plural(r.genreOfYear.count, 'obra', 'obras')]);
  if (r.episodesInYear)
    facts.push(['Episódios assistidos', String(r.episodesInYear) +
      ' (' + fmtMinutes(r.episodeMinutes) + ')']);
  if (r.sessionPages || r.sessionMinutes)
    facts.push(['Leitura cronometrada',
      [r.sessionPages ? plural(r.sessionPages, 'página', 'páginas') : '',
       r.sessionMinutes ? fmtMinutes(r.sessionMinutes) : '']
        .filter(Boolean).join(' · ')]);
  if (r.finishedBookPages)
    facts.push(['Páginas dos livros terminados', String(r.finishedBookPages)]);
  if (r.gameMinutesFinished)
    facts.push(['Horas nos jogos zerados', fmtMinutes(r.gameMinutesFinished)]);
  if (facts.length)
    html += '<section class="section"><div class="section-head"><h2>' +
      'O ano em números</h2></div><dl class="kv">' +
      facts.map(([k, v]) => '<div><dt>' + esc(k) + '</dt><dd>' + esc(v) +
        '</dd></div>').join('') + '</dl></section>';
  if (r.watchedEpisodesNoDate)
    html += '<p class="hint">' + plural(r.watchedEpisodesNoDate,
      'episódio assistido sem data fica', 'episódios assistidos sem data ficam') +
      ' fora da conta do ano.</p>';
  if (r.topRated.length)
    html += '<section class="section"><div class="section-head"><h2>' +
      'Top notas de ' + r.year + '</h2></div><div class="shelf">' +
      r.topRated.map(i => cardHtml(i, { badge: true })).join('') +
      '</div></section>';
  html += '<div class="action-row" style="justify-content:center">' +
    '<button class="btn primary" data-action="share-retro">' +
    'Compartilhar retrospectiva</button>' +
    '<button class="btn ghost" data-action="goto" data-screen="stats">' +
    'Voltar às estatísticas</button></div>';
  return html;
}
function renderCalendario(){
  const releases = upcomingReleases(state.items, todayStr(), 90);
  const noNotify = isWebApp()
    ? '<p class="hint" style="margin:4px 2px 12px">Neste aparelho não ' +
      'há notificação de lançamento (limite do iPhone/navegador): os ' +
      'próximos 90 dias aparecem aqui quando você abrir o app.</p>'
    : '';
  if (!releases.length)
    return noNotify + '<div class="empty"><h2>Nenhum lançamento próximo</h2>' +
      '<p>Jogos da fila com data, estreias e episódios novos aparecem aqui ' +
      'nos próximos 90 dias' +
      (isWebApp() ? '.' : ', com notificação no dia.') + '</p></div>';
  let html = noNotify, lastDate = '';
  for (const r of releases){
    if (r.date !== lastDate){
      html += '<div class="cal-day">' + fmtDateBR(r.date) + ' · ' +
        esc(countdownLabel(r.date)) + '</div>';
      lastDate = r.date;
    }
    html += '<div class="queue-rows" style="margin-bottom:8px">' +
      '<button class="queue-row" data-action="detail" data-id="' + esc(r.item.id) + '">' +
      '<span class="type-dot dot-' + areaColorClass(r.item) +
      '" style="width:14px;height:14px"></span><span class="grow">' +
      '<span class="t">' + esc(r.item.title) + '</span><br><span class="m">' +
      KIND_LABEL[r.item.kind] + ' · ' + esc(r.label) + '</span></span><span>›</span>' +
      '</button></div>';
  }
  return html;
}
function render(){
  document.documentElement.dataset.theme = state.settings.theme;
  $('top').innerHTML = headerHtml();
  const screen = $('screen');
  screen.innerHTML =
    state.screen === 'inicio' ? renderInicio()
    : state.screen === 'biblioteca' ? renderLibrary()
    : state.screen === 'busca' ? renderBusca()
    : state.screen === 'stats' ? renderStats()
    : state.screen === 'retrospectiva' ? renderRetrospectiva()
    : state.screen === 'calendario' ? renderCalendario()
    : renderArea(state.screen);
  const nav = [['inicio', 'Início', ICONS.home], ['jogos', 'Jogos', ICONS.jogo],
    ['livros', 'Livros', ICONS.livro], ['tela', 'Tela', ICONS.tela]];
  $('bottom-nav').innerHTML = nav.map(([s, label, icon]) =>
    '<button data-action="goto" data-screen="' + s + '"' +
    (state.screen === s ? ' class="on"' : '') + '><span class="bn-pill">' + icon +
    '</span>' + label + '</button>').join('');
  $('fab').hidden = !['inicio', 'jogos', 'livros', 'tela', 'biblioteca'].includes(state.screen);
  bindSearchInputs();
  renderSessionBanner();
  const backupDue = state.items.length > 0 &&
    (!state.settings.lastBackupAt ||
      Date.now() - Date.parse(state.settings.lastBackupAt) > 30 * 86400000) &&
    (!state.settings.backupSnoozeUntil ||
      Date.now() > Date.parse(state.settings.backupSnoozeUntil));
  $('backup-banner').hidden = !backupDue;
}
function bindSearchInputs(){
  const global = $('global-search');
  if (global) global.oninput = () => {
    state.searchQuery = global.value;
    if (global.value.trim()){ state.screen = 'busca'; render();
      const input = $('search-input');
      if (input){ input.focus(); input.setSelectionRange(input.value.length, input.value.length); } }
  };
  const area = $('area-search');
  if (area) area.oninput = () => {
    const a = state.screen;
    state.library = { area: a, kinds: areaKinds(a),
      title: 'Biblioteca · ' + a, query: area.value,
      filters: { status: '', genres: [], favorite: false, minRating: null },
      sort: state.settings.sort, limit: 60 };
    state.screen = 'biblioteca'; render();
    const input = $('library-search');
    if (input){ input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
  };
  const lib = $('library-search');
  if (lib) lib.oninput = () => {
    state.library.query = lib.value; state.library.limit = 60;
    const pos = lib.selectionStart;
    render();
    const input = $('library-search');
    if (input){ input.focus(); input.setSelectionRange(pos, pos); }
  };
  const search = $('search-input');
  if (search) search.oninput = () => {
    state.searchQuery = search.value;
    const pos = search.selectionStart;
    render();
    const input = $('search-input');
    if (input){ input.focus(); input.setSelectionRange(pos, pos); }
  };
}

/* ----- overlays ----- */
let overlayKey = '';
function openOverlay(overlay){
  if (!overlay || overlay.type !== 'roulette') cancelRouletteSpin();
  state.overlay = overlay;
  overlayKey = ''; /* overlay novo nasce no topo, sem rascunho herdado */
  renderOverlay();
}
function closeOverlay(){
  cancelRouletteSpin();
  state.overlay = null;
  overlayKey = '';
  $('overlay-root').innerHTML = '';
  render();
}
/* A5/A6: atualizar a MESMA folha (episódio, chip, seção, tema...)
   preserva rolagem e tudo que foi digitado/marcado — nada de voltar
   ao topo nem perder entrada em silêncio. */
function captureOverlayDraft(root){
  const scrollEl = root.querySelector('.sheet, .drawer');
  const inputs = {};
  for (const el of root.querySelectorAll('input,textarea,select')){
    if (!el.id) continue;
    inputs[el.id] = { value: el.value, checked: !!el.checked };
  }
  const candidates = root.querySelector('#candidates');
  const active = typeof document !== 'undefined' ? document.activeElement : null;
  return { scrollTop: scrollEl ? scrollEl.scrollTop || 0 : 0, inputs,
    candidatesHtml: candidates ? candidates.innerHTML : '',
    activeId: active && active.id && root.querySelector('#' + active.id)
      ? active.id : '' };
}
function restoreOverlayDraft(root, saved){
  const scrollEl = root.querySelector('.sheet, .drawer');
  if (scrollEl) scrollEl.scrollTop = saved.scrollTop;
  for (const el of root.querySelectorAll('input,textarea,select')){
    if (!el.id || !(el.id in saved.inputs)) continue;
    if (el.type === 'checkbox' || el.type === 'radio')
      el.checked = saved.inputs[el.id].checked;
    else if (el.type !== 'file') el.value = saved.inputs[el.id].value;
  }
  const candidates = root.querySelector('#candidates');
  if (candidates && !candidates.innerHTML && saved.candidatesHtml)
    candidates.innerHTML = saved.candidatesHtml;
  if (saved.activeId){
    const el = root.querySelector('#' + saved.activeId);
    if (el && el.focus){
      try {
        el.focus();
        if (el.setSelectionRange && typeof el.value === 'string')
          el.setSelectionRange(el.value.length, el.value.length);
      } catch(e){}
    }
  }
}
window.__closeTopSheet = () => {
  if (state.overlay){ closeOverlay(); return true; }
  if (state.screen !== 'inicio'){
    state.screen = 'inicio'; render(); return true;
  }
  return false;
};
function sheetHtml(title, body, full){
  return '<div class="backdrop" data-action="backdrop"><div class="sheet' +
    (full ? ' full' : '') + '" role="dialog" aria-modal="true" aria-label="' +
    esc(title) + '">' +
    (full ? body
      : '<div class="sheet-grab"></div><div class="sheet-head"><h2>' + esc(title) +
        '</h2><button class="sheet-close" data-action="close-overlay" ' +
        'aria-label="Fechar">×</button></div>' + body) +
    '</div></div>';
}
function renderOverlay(){
  const root = $('overlay-root');
  const o = state.overlay;
  if (!o){ root.innerHTML = ''; overlayKey = ''; return; }
  const key = o.type + ':' + (o.id || '');
  const saved = key === overlayKey && root.innerHTML
    ? captureOverlayDraft(root) : null;
  if (o.type === 'drawer') root.innerHTML = drawerHtml();
  else if (o.type === 'detail') root.innerHTML = detailHtml(byId(o.id));
  else if (o.type === 'form') root.innerHTML = sheetHtml(
    o.id ? 'Editar ' + KIND_LABEL[o.values.kind].toLowerCase()
      : 'Novo ' + KIND_LABEL[o.values.kind].toLowerCase(), formHtml(o));
  else if (o.type === 'add-kind') root.innerHTML = sheetHtml('Adicionar ao universo',
    '<div class="stack">' + KINDS.map(k =>
      '<button class="btn" data-action="add-kind" data-kind="' + k + '">' +
      KIND_LABEL[k] + '</button>').join('') + '</div>');
  else if (o.type === 'filters') root.innerHTML = sheetHtml('Filtros', filtersHtml(o));
  else if (o.type === 'roulette') root.innerHTML = sheetHtml('Roleta do Universo', rouletteHtml());
  else if (o.type === 'migration') root.innerHTML = sheetHtml('Migrar dos apps antigos', migrationHtml());
  else if (o.type === 'report') root.innerHTML = sheetHtml(o.title, o.body +
    '<div class="action-row"><button class="btn primary" data-action="close-overlay">Entendi</button></div>');
  else if (o.type === 'confirm') root.innerHTML = sheetHtml(o.title,
    '<p>' + esc(o.message) + '</p><div class="action-row">' +
    '<button class="btn danger" data-action="confirm-yes">' + esc(o.confirmLabel || 'Confirmar') +
    '</button><button class="btn ghost" data-action="close-overlay">Cancelar</button></div>');
  else if (o.type === 'prompt') root.innerHTML = sheetHtml(o.title,
    '<div class="field"><label>' + esc(o.label) + '</label>' +
    '<input class="input" id="prompt-input" type="' + (o.inputType || 'text') +
    '" value="' + esc(o.value || '') + '"></div>' +
    '<div class="action-row"><button class="btn primary" data-action="prompt-yes">Salvar</button>' +
    '<button class="btn ghost" data-action="close-overlay">Cancelar</button></div>');
  else if (o.type === 'queue-plan') root.innerHTML = sheetHtml('Calculadora da fila', queuePlanHtml());
  else if (o.type === 'session') root.innerHTML = sheetHtml('Sessão de leitura', sessionHtml());
  else if (o.type === 'quote-form') root.innerHTML = sheetHtml('Nova citação', quoteFormHtml(o));
  overlayKey = key;
  if (saved) restoreOverlayDraft(root, saved);
  /* Sem barrar a propagação aqui: as ações vivem por delegação no document
     (closest('[data-action]')), então barrar a propagação na sheet/drawer
     mata TODOS os botões internos (migração, detalhe, menu, filtros...).
     Fechar tocando fora já funciona porque o clique no fundo resolve
     para o próprio backdrop/drawer-wrap, e clique num botão interno
     resolve para o botão. */
}

/* ----- detalhe hero ----- */
function detailHtml(item){
  if (!item) return sheetHtml('Item', '<p>Este item não existe mais.</p>');
  const p = progressOf(item);
  const src = item.coverData || item.coverUrl;
  const hue = coverHue(item.title);
  const meta = [KIND_LABEL[item.kind], STATUS_LABEL[item.status],
    item.year, item.author, item.director, item.studio, item.platform]
    .filter(Boolean).join(' · ');
  const cards = [];
  cards.push([item.rating != null ? fmtRating(item.rating) : 'A avaliar', 'sua nota']);
  if (item.kind === 'jogo'){
    cards.push([item.minutes != null ? fmtMinutes(item.minutes) : 'Não anotado', 'tempo jogado']);
    cards.push(item.metacritic != null ? [String(item.metacritic), 'Metacritic']
      : item.estimatedMinutes ? ['≈ ' + fmtMinutes(item.estimatedMinutes), 'duração estimada']
      : [item.releaseDate ? fmtDateBR(item.releaseDate) : (item.releaseLabel || 'Sem data'), 'lançamento']);
  } else if (item.kind === 'livro'){
    cards.push([item.pages ? String(item.pages) : '—', 'páginas']);
    cards.push([p.pct != null ? p.pct + '%' : (item.currentPage != null ? 'p. ' + item.currentPage : '—'),
      'progresso']);
  } else {
    const prog = episodeProgress(item);
    cards.push(item.format === 'filme'
      ? [item.runtime ? fmtMinutes(item.runtime) : '—', 'duração']
      : [prog.total ? prog.watched + '/' + prog.total : '—', 'episódios']);
    cards.push([item.watchedWhere || 'Não anotado', 'onde assistiu']);
  }
  let body = '<div class="hero">' +
    (src ? '<div class="hero-bg" style="background-image:url(&quot;' + esc(src) + '&quot;)"></div>'
      : '<div class="hero-bg" style="background:linear-gradient(160deg,hsl(' + hue +
        ',55%,30%),hsl(' + ((hue + 60) % 360) + ',60%,14%))"></div>') +
    '<div class="hero-veil"></div><div class="hero-content">' +
    '<div class="hero-top"><button class="icon-btn round" data-action="close-overlay" aria-label="Voltar">‹</button>' +
    '<button class="icon-btn round" data-action="toggle-favorite" data-id="' + esc(item.id) +
    '" aria-label="Favoritar">' + (item.favorite ? '★' : '☆') + '</button></div>' +
    '<div class="hero-main"><div class="hero-cover">' +
    (src ? '<img src="' + esc(src) + '" alt="">'
      : '<div class="generated" style="background:linear-gradient(160deg,hsl(' + hue +
        ',55%,32%),hsl(' + ((hue + 60) % 360) + ',60%,16%))">' + esc(item.title) + '</div>') +
    '</div><div class="hero-info">' +
    '<span class="type-badge" style="position:static"><span class="type-dot dot-' +
    areaColorClass(item) + '"></span>' + KIND_LABEL[item.kind].toUpperCase() + '</span>' +
    '<h2>' + esc(item.title) + '</h2><div class="hero-meta">' + esc(meta) + '</div>' +
    '<div class="hero-rating">' + (item.rating != null ? fmtRating(item.rating) : '—') +
    ' <small>/ 10</small></div></div></div></div></div>';
  body += '<div class="detail-body">';
  if (p.pct != null)
    body += '<div class="progress" style="margin:12px 0 4px"><i class="p-' +
      areaColorClass(item) + '" style="width:' + p.pct + '%"></i></div>' +
      '<div class="hint">' + esc(p.label) + ' · ' + p.pct + '%</div>';
  if (item.genres.length)
    body += '<div class="genre-chips">' + item.genres.map(g =>
      '<span class="genre-chip">' + esc(g) + '</span>').join('') + '</div>';
  body += '<div class="stat-cards">' + cards.map(([v, l]) =>
    '<div class="stat-card"><div class="v">' + esc(v) + '</div><div class="l">' +
    esc(l) + '</div></div>').join('') + '</div>';
  /* status */
  body += '<div class="chips" aria-label="Situação">' + STATUSES[item.kind].map(s =>
    '<button class="chip' + (item.status === s ? ' on' : '') +
    '" data-action="set-status" data-id="' + esc(item.id) + '" data-status="' + s + '">' +
    STATUS_TAB_LABEL[AREA_OF[item.kind]][s] + '</button>').join('') + '</div>';
  if (item.kind === 'jogo'){
    body += '<h3 style="margin:18px 0 8px">Substatus</h3><div class="chips">' +
      SUBSTATUSES.map(s => '<button class="chip' + (item.substatus === s ? ' on' : '') +
        '" data-action="set-substatus" data-id="' + esc(item.id) + '" data-sub="' + s + '">' +
        SUBSTATUS_LABEL[s] + '</button>').join('') + '</div>' +
      (item.substatusNote ? '<p class="hint">' + esc(item.substatusNote) + '</p>' : '');
  }
  body += '<div class="action-row">' +
    '<button class="btn primary" data-action="edit" data-id="' + esc(item.id) + '">Editar</button>' +
    '<button class="btn" data-action="fetch-data" data-id="' + esc(item.id) + '">Buscar dados e capa</button>' +
    (item.status === 'quero'
      ? '<button class="btn" data-action="queue-move" data-id="' + esc(item.id) + '" data-dir="-1">↑ Fila</button>' +
        '<button class="btn" data-action="queue-move" data-id="' + esc(item.id) + '" data-dir="1">↓ Fila</button>'
      : '') +
    '</div>';
  if (item.synopsis)
    body += '<h3 style="margin:16px 0 6px">Sinopse</h3><p>' + esc(item.synopsis) + '</p>';
  if (item.comment)
    body += '<h3 style="margin:16px 0 6px">Seu comentário</h3><p>' + esc(item.comment) + '</p>';
  const kv = [];
  if (item.developer) kv.push(['Desenvolvedora', item.developer]);
  if (item.publisher) kv.push(['Editora', item.publisher]);
  if (item.isbn) kv.push(['ISBN', item.isbn]);
  if (item.series) kv.push(['Série', item.series +
    (item.seriesVolume != null ? ' · vol. ' + item.seriesVolume : '')]);
  if (item.country) kv.push(['País', item.country]);
  if (item.language) kv.push(['Idioma', item.language]);
  if (item.releaseDate) kv.push(['Lançamento', fmtDateBR(item.releaseDate)]);
  else if (item.releaseLabel) kv.push(['Lançamento', item.releaseLabel]);
  if (item.startedDate) kv.push(['Começou em', fmtDateBR(item.startedDate)]);
  if (item.finishedDate) kv.push(['Terminou em', fmtDateBR(item.finishedDate)]);
  if (item.rewatchCount) kv.push(['Reassistidas', String(item.rewatchCount)]);
  if (item.loanTo) kv.push(['Emprestado para', item.loanTo]);
  if (item.location) kv.push(['Onde está', item.location]);
  if (kv.length)
    body += '<dl class="kv">' + kv.map(([k, v]) =>
      '<div><dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd></div>').join('') + '</dl>';
  if (item.kind === 'jogo' && (item.screenshotData || []).length)
    body += '<h3 style="margin:16px 0 8px">Imagens</h3><div class="shots">' +
      item.screenshotData.map(s => '<img src="' + esc(s) + '" alt="">').join('') + '</div>';
  if (item.kind === 'livro') body += bookDetailSections(item);
  if (AREA_OF[item.kind] === 'tela' && item.format !== 'filme')
    body += episodesHtml(item);
  if (AREA_OF[item.kind] === 'tela' && item.status === 'assistido')
    body += '<div class="action-row"><button class="btn" data-action="rewatch" data-id="' +
      esc(item.id) + '">Assisti de novo (+1)</button></div>';
  body += '<div class="action-row" style="margin-top:26px">' +
    '<button class="btn danger" data-action="delete" data-id="' + esc(item.id) +
    '">Excluir</button></div></div>';
  return sheetHtml(item.title, body, true);
}
function bookDetailSections(item){
  let html = '<div class="action-row">' +
    (item.status === 'lendo'
      ? '<button class="btn primary" data-action="session-start" data-id="' + esc(item.id) +
        '">▶ Ler agora</button>' : '') +
    '<button class="btn" data-action="log-page" data-id="' + esc(item.id) +
    '">Registrar página</button></div>';
  const sessions = item.sessions || [];
  if (sessions.length){
    const totalSec = sessions.reduce((s, x) => s + x.seconds, 0);
    html += '<p class="hint">' + plural(sessions.length, 'sessão', 'sessões') +
      ' · ' + fmtMinutes(Math.round(totalSec / 60)) + ' de leitura cronometrada</p>';
  }
  html += '<h3 style="margin:18px 0 4px">Citações</h3>';
  if (!(item.quotes || []).length)
    html += '<p class="hint">Nenhuma citação guardada ainda.</p>';
  html += (item.quotes || []).map((q, idx) =>
    '<div class="quote"><p>“' + esc(q.text) + '”</p><div class="m">' +
    (q.page ? '<span>p. ' + q.page + '</span>' : '') +
    '<button data-action="quote-fav" data-id="' + esc(item.id) + '" data-idx="' + idx + '">' +
    (q.favorite ? '★ favorita' : '☆ favoritar') + '</button>' +
    '<button data-action="quote-share" data-id="' + esc(item.id) + '" data-idx="' + idx +
    '">Compartilhar cartão</button>' +
    '<button data-action="quote-delete" data-id="' + esc(item.id) + '" data-idx="' + idx +
    '">Apagar</button></div></div>').join('');
  html += '<div class="action-row"><button class="btn" data-action="quote-add" data-id="' +
    esc(item.id) + '">+ Guardar citação</button></div>';
  return html;
}
function episodesHtml(item){
  if (!(item.seasons || []).length)
    return '<h3 style="margin:18px 0 6px">Episódios</h3>' +
      '<p class="hint">Sem lista de episódios ainda. Use “Buscar dados e capa” ' +
      'para trazer as temporadas da fonte, ou edite o item.</p>';
  const next = nextEpisode(item);
  let html = '<h3 style="margin:18px 0 4px">Episódios</h3>';
  if (next)
    html += '<div class="action-row"><button class="btn primary" data-action="ep-next" data-id="' +
      esc(item.id) + '">✓ Vi o próximo (T' + next.season + ' · Ep. ' + next.number + ')</button></div>';
  for (const season of item.seasons){
    const watched = season.episodes.filter(e => e.watched).length;
    html += '<div class="season-head"><span style="flex:1">' +
      (season.number === 0 ? 'Especiais' : 'Temporada ' + season.number) +
      ' <span class="hint">' + watched + '/' + season.episodes.length + '</span></span>' +
      '<button class="btn small ghost" data-action="season-mark" data-id="' + esc(item.id) +
      '" data-season="' + season.number + '">Marcar temporada</button></div>';
    html += season.episodes.map(ep =>
      '<button class="ep-row' + (ep.watched ? ' watched' : '') +
      '" data-action="ep-toggle" data-id="' + esc(item.id) + '" data-season="' +
      season.number + '" data-ep="' + ep.number + '">' +
      '<span class="ep-check">' + (ep.watched ? '✓' : '') + '</span>' +
      '<span class="grow"><span class="t">Ep. ' + ep.number +
      (ep.title ? ' · ' + esc(ep.title) : '') + '</span><br><span class="m">' +
      [ep.airDate ? fmtDateBR(ep.airDate) : '',
       ep.airDate && ep.airDate > todayStr() ? 'ainda não saiu' : '',
       ep.runtime ? fmtMinutes(ep.runtime) : '',
       ep.rating != null ? '★ ' + fmtRating(ep.rating) : '']
        .filter(Boolean).join(' · ') + '</span></span></button>').join('');
  }
  return html;
}

/* ----- formulário ----- */
function blankValues(kind){
  return { kind, title: '', status: kind === 'jogo' ? 'quero'
      : kind === 'livro' ? 'quero' : 'quero',
    rating: '', genres: '', favorite: false, comment: '', synopsis: '',
    coverData: '', coverUrl: '', releaseDate: '', year: '',
    minutes: '', platform: '', estimatedHours: '', priority: '0',
    author: '', pages: '', currentPage: '', isbn: '', publisher: '',
    director: '', studio: '', runtime: '', watchedWhere: '',
    format: kind === 'filme' ? 'filme' : 'serie', seasons: null,
    source: { provider: '', id: '' }, extra: {} };
}
function valuesFromItem(item){
  const v = blankValues(item.kind);
  Object.assign(v, {
    title: item.title, status: item.status,
    rating: item.rating != null ? String(item.rating).replace('.', ',') : '',
    genres: item.genres.join(', '), favorite: item.favorite,
    comment: item.comment, synopsis: item.synopsis,
    coverData: item.coverData, coverUrl: item.coverUrl,
    releaseDate: item.releaseDate, year: item.year || '',
    minutes: item.minutes != null ? item.minutes : '',
    platform: item.platform || '',
    estimatedHours: item.estimatedMinutes ? item.estimatedMinutes / 60 : '',
    priority: String(item.priority || 0),
    author: item.author || '', pages: item.pages || '',
    currentPage: item.currentPage != null ? item.currentPage : '',
    isbn: item.isbn || '', publisher: item.publisher || '',
    director: item.director || '', studio: item.studio || '',
    runtime: item.runtime || '', watchedWhere: item.watchedWhere || '',
    format: item.format || v.format, seasons: item.seasons || null,
    source: item.source || { provider: '', id: '' },
    extra: { originalTitle: item.originalTitle || '',
      developer: item.developer || '', publisher: item.publisher || '',
      metacritic: item.metacritic ?? null,
      screenshotUrls: item.screenshotUrls || [],
      steamAppId: item.steamAppId || null, olKey: item.olKey || '',
      country: item.country || '', language: item.language || '',
      airing: !!item.airing, episodeCount: item.episodeCount || null,
      releaseLabel: item.releaseLabel || '' }
  });
  return v;
}
function fieldHtml(label, name, value, opts){
  const o = opts || {};
  return '<div class="field"><label for="f-' + name + '">' + esc(label) + '</label>' +
    '<input class="input" id="f-' + name + '" name="' + name + '" type="' +
    (o.type || 'text') + '" value="' + esc(value == null ? '' : value) + '"' +
    (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : '') +
    (o.step ? ' step="' + o.step + '"' : '') + '>' +
    (o.hint ? '<span class="hint">' + esc(o.hint) + '</span>' : '') + '</div>';
}
function formHtml(o){
  const v = o.values;
  const kind = v.kind;
  let html = '<div id="form-error"></div>';
  html += fieldHtml('Título', 'title', v.title, { placeholder: 'Nome da obra' });
  html += '<div class="field"><label>Situação</label><div class="chips" id="f-status">' +
    STATUSES[kind].map(s => '<button type="button" class="chip' +
      (v.status === s ? ' on' : '') + '" data-action="form-status" data-status="' + s + '">' +
      STATUS_TAB_LABEL[AREA_OF[kind]][s] + '</button>').join('') + '</div></div>';
  html += '<div class="action-row"><button class="btn" data-action="form-search">' +
    'Buscar dados e capa</button>' +
    '<label class="btn" style="cursor:pointer">Foto da galeria' +
    '<input type="file" id="form-cover-file" accept="image/*" hidden></label></div>' +
    '<div id="candidates"></div>';
  if (v.coverData || v.coverUrl)
    html += '<div style="display:flex;gap:12px;align-items:center;margin-bottom:14px">' +
      '<img src="' + esc(v.coverData || v.coverUrl) +
      '" alt="" style="width:64px;aspect-ratio:2/3;object-fit:cover;border-radius:10px">' +
      '<button class="btn small ghost" data-action="form-cover-remove">Remover capa</button></div>';
  html += '<div class="form-grid">' +
    fieldHtml('Sua nota (0–10)', 'rating', v.rating, { placeholder: 'Ex.: 9,5' }) +
    fieldHtml('Ano', 'year', v.year, { type: 'number' }) + '</div>';
  html += fieldHtml('Gêneros (separados por vírgula)', 'genres', v.genres,
    { placeholder: 'RPG, Aventura' });
  if (kind === 'jogo'){
    html += '<div class="form-grid">' +
      fieldHtml('Tempo jogado (min)', 'minutes', v.minutes, { type: 'number' }) +
      fieldHtml('Plataforma', 'platform', v.platform, { placeholder: 'PC, PS5…' }) +
      fieldHtml('Duração estimada (h)', 'estimatedHours', v.estimatedHours,
        { type: 'number', step: '0.5', hint: 'Alimenta a calculadora e a roleta.' }) +
      '<div class="field"><label for="f-priority">Prioridade na fila</label>' +
      '<select class="input" id="f-priority" name="priority">' +
      [['0', 'Normal'], ['1', 'Baixa'], ['2', 'Média'], ['3', 'Alta']].map(([val, l]) =>
        '<option value="' + val + '"' + (String(v.priority) === val ? ' selected' : '') +
        '>' + l + '</option>').join('') + '</select></div></div>';
  }
  if (kind === 'livro'){
    html += '<div class="form-grid">' +
      fieldHtml('Autor', 'author', v.author) +
      fieldHtml('Páginas', 'pages', v.pages, { type: 'number' }) +
      fieldHtml('Página atual', 'currentPage', v.currentPage, { type: 'number' }) +
      fieldHtml('ISBN', 'isbn', v.isbn) +
      fieldHtml('Editora', 'publisher', v.publisher) + '</div>';
  }
  if (AREA_OF[kind] === 'tela'){
    html += '<div class="form-grid">' +
      fieldHtml(kind === 'filme' ? 'Diretor' : 'Estúdio',
        kind === 'filme' ? 'director' : 'studio',
        kind === 'filme' ? v.director : v.studio) +
      fieldHtml(kind === 'filme' ? 'Duração (min)' : 'Min por episódio',
        'runtime', v.runtime, { type: 'number' }) +
      fieldHtml('Onde assistiu', 'watchedWhere', v.watchedWhere,
        { placeholder: 'Netflix, Crunchyroll…' }) + '</div>';
    if (kind === 'anime')
      html += '<div class="field"><label>Formato</label><div class="chips">' +
        [['serie', 'Série'], ['filme', 'Filme de anime']].map(([val, l]) =>
          '<button type="button" class="chip' + (v.format === val ? ' on' : '') +
          '" data-action="form-format" data-format="' + val + '">' + l + '</button>').join('') +
        '</div></div>';
  }
  html += fieldHtml('Data de lançamento/estreia', 'releaseDate', v.releaseDate,
    { type: 'date', hint: 'Alimenta o calendário e a notificação.' });
  html += '<div class="field"><label for="f-comment">Seu comentário</label>' +
    '<textarea class="input" id="f-comment" name="comment">' + esc(v.comment) +
    '</textarea></div>';
  html += '<label class="check-row"><input type="checkbox" id="f-favorite"' +
    (v.favorite ? ' checked' : '') + '> Favorito ★</label>';
  html += '<div class="action-row"><button class="btn primary" data-action="form-save">' +
    (o.id ? 'Salvar alterações' : 'Adicionar') + '</button>' +
    '<button class="btn ghost" data-action="close-overlay">Cancelar</button></div>';
  return html;
}
function readFormValues(){
  const o = state.overlay;
  const v = o.values;
  const get = name => {
    const el = document.querySelector('[name="' + name + '"]');
    return el ? el.value : v[name];
  };
  ['title', 'rating', 'year', 'genres', 'minutes', 'platform', 'estimatedHours',
   'priority', 'author', 'pages', 'currentPage', 'isbn', 'publisher', 'director',
   'studio', 'runtime', 'watchedWhere', 'releaseDate', 'comment']
    .forEach(name => { v[name] = get(name); });
  const fav = $('f-favorite');
  if (fav) v.favorite = fav.checked;
  return v;
}
async function saveForm(){
  const o = state.overlay;
  const v = readFormValues();
  if (!String(v.title).trim()){
    $('form-error').innerHTML = '<div class="report">Dê um título para continuar.</div>';
    return;
  }
  const base = o.id ? { ...byId(o.id) } : {};
  const manual = new Set(base.manualFields || []);
  const markManual = (field, value) => {
    if (value !== '' && value != null) manual.add(field);
  };
  markManual('genres', v.genres); markManual('cover', v.coverData || v.coverUrl);
  markManual('releaseDate', v.releaseDate);
  const raw = {
    ...base, kind: v.kind, title: v.title, status: v.status,
    rating: parseRating(v.rating), genres: cleanGenres(v.genres),
    favorite: v.favorite, comment: v.comment, synopsis: v.synopsis,
    coverData: v.coverData, coverUrl: v.coverUrl,
    releaseDate: v.releaseDate, year: parseIntOrNull(v.year),
    minutes: parseIntOrNull(v.minutes), platform: v.platform,
    estimatedMinutes: parseNumberOrNull(v.estimatedHours) != null
      ? Math.round(parseNumberOrNull(v.estimatedHours) * 60) : null,
    priority: parseIntOrNull(v.priority) || 0,
    author: v.author, pages: parseIntOrNull(v.pages),
    currentPage: parseIntOrNull(v.currentPage), isbn: v.isbn,
    publisher: v.publisher, director: v.director, studio: v.studio,
    runtime: parseIntOrNull(v.runtime), watchedWhere: v.watchedWhere,
    format: v.format, seasons: v.seasons || base.seasons || [],
    source: v.source, manualFields: [...manual],
    ...(v.extra || {})
  };
  if (isFinished(raw) && !raw.finishedDate) raw.finishedDate = todayStr();
  if (isInProgress(raw) && !raw.startedDate) raw.startedDate = todayStr();
  const item = sanitizeItem(raw);
  if (!item){ toast('Não consegui salvar: confira os campos.'); return; }
  let next;
  const prevItem = o.id ? byId(o.id) : null;
  if (o.id) next = state.items.map(i => i.id === o.id ? item : i);
  else next = [...state.items, item];
  if (item.status === 'quero' && (!prevItem ||
      prevItem.status !== 'quero' ||
      (item.kind === 'jogo' &&
       priorityRank(prevItem) !== priorityRank(item))))
    next = placeInQueue(next, item.id);
  if (await commitItems(next)){
    toast(o.id ? 'Alterações salvas.' : KIND_LABEL[item.kind] + ' adicionado ao universo.');
    openOverlay({ type: 'detail', id: item.id });
    render();
  }
}

/* ----- busca nas fontes ----- */
async function searchCandidates(kind, query, values){
  const q = encodeURIComponent(query);
  if (kind === 'jogo'){
    /* Steam + Wikipédia em paralelo (exclusivo de console/retro
       só existe na segunda). Volta {candidates, warnings}. */
    return searchGameCandidates(query, fetchJson,
      { steamAvailable: !isWebApp() });
  }
  if (kind === 'livro'){
    const params = values.isbn
      ? 'isbn=' + encodeURIComponent(values.isbn)
      : 'title=' + q + (values.author
        ? '&author=' + encodeURIComponent(values.author) : '');
    const data = await fetchJson('https://openlibrary.org/search.json?' + params +
      '&limit=10&fields=key,title,author_name,first_publish_year,number_of_pages_median,isbn,publisher,cover_i,subject');
    return rankCandidates((data.docs || []).map(openLibraryCandidate), query).slice(0, 10);
  }
  if (kind === 'filme'){
    const key = state.settings.tmdbKey;
    if (!key){
      const err = new Error('sem chave'); err.code = 'NO_TMDB_KEY'; throw err;
    }
    const isBearer = key.length > 60;
    const url = 'https://api.themoviedb.org/3/search/movie?query=' + q +
      '&language=pt-BR&include_adult=false' +
      (isBearer ? '' : '&api_key=' + encodeURIComponent(key));
    const data = await fetchJson(url, isBearer
      ? { headers: { Authorization: 'Bearer ' + key } } : {});
    return rankCandidates((data.results || []).map(tmdbCandidate), query).slice(0, 10);
  }
  if (kind === 'serie'){
    const data = await fetchJson('https://api.tvmaze.com/search/shows?q=' + q);
    return rankCandidates((data || []).map(tvmazeCandidate), query).slice(0, 10);
  }
  /* anime: Kitsu -> AniList -> Jikan */
  const errors = [];
  try {
    const data = await fetchJson('https://kitsu.io/api/edge/anime?filter[text]=' + q +
      '&include=categories,productions.company&page[limit]=10',
      { headers: { Accept: 'application/vnd.api+json' } });
    const list = rankCandidates((data.data || [])
      .map(r => kitsuCandidate(r, data.included || [])), query);
    if (list.length) return list;
    errors.push('Kitsu sem resultados');
  } catch(e){ errors.push('Kitsu: ' + (e.status || e.code || 'erro')); }
  try {
    const gql = 'query($s:String){Page(perPage:10){media(search:$s,type:ANIME){' +
      'id format episodes duration status seasonYear genres description(asHtml:false) ' +
      'title{english romaji native} startDate{year month day} ' +
      'coverImage{extraLarge large} studios{nodes{name}} ' +
      'nextAiringEpisode{episode airingAt}}}}';
    const data = await fetchJson('https://graphql.anilist.co', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: gql, variables: { s: query } }),
      timeoutMs: 7000 });
    const list = rankCandidates(((data.data && data.data.Page &&
      data.data.Page.media) || []).map(anilistCandidate), query);
    if (list.length) return list;
    errors.push('AniList sem resultados');
  } catch(e){ errors.push('AniList: ' + (e.status || e.code || 'erro')); }
  const data = await fetchJson('https://api.jikan.moe/v4/anime?q=' + q +
    '&limit=10&order_by=members&sort=desc', { timeoutMs: 7000 });
  const list = rankCandidates((data.data || []).map(jikanCandidate), query);
  if (list.length) return list;
  const err = new Error('Nenhuma fonte de anime achou “' + query + '” (' +
    errors.join(', ') + '). Confira o nome ou cadastre manualmente.');
  err.code = 'NO_RESULTS';
  throw err;
}
async function candidateFields(kind, candidate){
  if (kind === 'jogo' && candidate.provider === 'wikipedia'){
    let page = null;
    try {
      const params = new URLSearchParams({
        action: 'query', format: 'json', formatversion: '2',
        titles: candidate.wikiTitle || candidate.title,
        prop: 'pageimages|extracts|description',
        piprop: 'thumbnail|original', pithumbsize: '600',
        exintro: '1', explaintext: '1', exsentences: '4', redirects: '1',
        origin: '*' });
      const data = await fetchJson('https://' + (candidate.wikiLang || 'en') +
        '.wikipedia.org/w/api.php?' + params.toString(), { timeoutMs: 8000 });
      const pages = data && data.query && data.query.pages;
      page = (Array.isArray(pages) ? pages : Object.values(pages || {}))[0] || null;
    } catch(e){ /* candidato já traz capa/sinopse/ano */ }
    return wikiDetailToFields(candidate, page);
  }
  if (kind === 'jogo'){
    let fields = {};
    try {
      const data = await fetchJson('https://store.steampowered.com/api/appdetails?appids=' +
        candidate.sourceId + '&l=portuguese&cc=BR');
      fields = steamDetailToFields(data, candidate.sourceId) || {};
    } catch(e){ /* capa ainda vale */ }
    return { ...fields, coverUrl: candidate.coverUrl,
      source: { provider: 'steam', id: candidate.sourceId },
      steamAppId: Number(candidate.sourceId) };
  }
  if (kind === 'livro'){
    const fields = { author: candidate.author, pages: candidate.pages,
      isbn: candidate.isbn, publisher: candidate.publisher,
      genres: candidate.genres, year: candidate.year,
      coverUrl: candidate.coverUrl, olKey: candidate.olKey,
      source: { provider: 'openlibrary', id: candidate.sourceId } };
    if (candidate.olKey){
      try {
        const work = await fetchJson('https://openlibrary.org' + candidate.olKey + '.json');
        const desc = work.description;
        fields.synopsis = stripHtml(typeof desc === 'string' ? desc
          : (desc && desc.value) || '');
      } catch(e){ /* sinopse é bônus */ }
    }
    return fields;
  }
  if (kind === 'filme'){
    const key = state.settings.tmdbKey;
    const isBearer = key.length > 60;
    const url = 'https://api.themoviedb.org/3/movie/' + candidate.sourceId +
      '?language=pt-BR&append_to_response=credits' +
      (isBearer ? '' : '&api_key=' + encodeURIComponent(key));
    const data = await fetchJson(url, isBearer
      ? { headers: { Authorization: 'Bearer ' + key } } : {});
    return tmdbDetailToFields(data);
  }
  if (kind === 'serie'){
    const show = await fetchJson('https://api.tvmaze.com/shows/' + candidate.sourceId);
    let episodes = [];
    try {
      episodes = await fetchJson('https://api.tvmaze.com/shows/' +
        candidate.sourceId + '/episodes');
    } catch(e){ /* sem episódios, o resto entra */ }
    return tvmazeDetailToFields(show, episodes);
  }
  if (candidate.provider === 'kitsu'){
    let episodes = [];
    try {
      let url = 'https://kitsu.io/api/edge/anime/' + candidate.sourceId +
        '/episodes?page[limit]=20';
      for (let page = 0; page < 25 && url; page++){
        const data = await fetchJson(url,
          { headers: { Accept: 'application/vnd.api+json' } });
        episodes = episodes.concat(data.data || []);
        url = data.links && data.links.next ? data.links.next : '';
      }
    } catch(e){ /* completa pela contagem */ }
    return kitsuDetailToFields(candidate.raw, candidate.included, episodes);
  }
  if (candidate.provider === 'anilist') return anilistDetailToFields(candidate.raw);
  let episodes = [];
  try {
    const data = await fetchJson('https://api.jikan.moe/v4/anime/' +
      candidate.sourceId + '/episodes', { timeoutMs: 7000 });
    episodes = data.data || [];
  } catch(e){ /* completa pela contagem */ }
  return jikanDetailToFields(candidate.raw, episodes);
}
async function runFormSearch(){
  const o = state.overlay;
  const v = readFormValues();
  const box = $('candidates');
  if (!String(v.title).trim()){
    box.innerHTML = '<div class="report">Digite o título primeiro, depois busque.</div>';
    return;
  }
  box.innerHTML = '<div class="report">Buscando candidatos…</div>';
  try {
    const result = await searchCandidates(v.kind, v.title.trim(), v);
    const candidates = Array.isArray(result) ? result : result.candidates;
    const warnings = Array.isArray(result) ? [] : (result.warnings || []);
    o.candidates = candidates;
    const warnHtml = warnings.map(w =>
      '<div class="report">' + esc(w) + '</div>').join('');
    if (!candidates.length){
      box.innerHTML = warnHtml + '<div class="report">Nenhum candidato encontrado. ' +
        'Confira o nome ou cadastre manualmente.</div>';
      return;
    }
    box.innerHTML = warnHtml + '<div class="stack" style="margin-bottom:14px">' +
      candidates.map((c, idx) =>
        '<button class="candidate" data-action="candidate" data-idx="' + idx + '">' +
        (c.coverUrl ? '<img src="' + esc(c.coverUrl) + '" alt="" loading="lazy">'
          : '<span class="ph"></span>') +
        '<span><span class="t">' + esc(c.title) + '</span><br><span class="m">' +
        esc([c.year, c.meta].filter(Boolean).join(' · ')) + '</span></span></button>'
      ).join('') + '</div>';
  } catch(e){
    box.innerHTML = '<div class="report">' + esc(
      e.code === 'NO_TMDB_KEY'
        ? 'Para buscar filmes, cole sua chave do TMDB em ☰ → Configurações. ' +
          'Sem ela, o cadastro manual continua funcionando.'
        : e.code === 'NO_RESULTS' || e.code === 'NO_SOURCES' ? e.message
        : v.kind === 'jogo' ? gameSearchErrorMessage(e)
        : sourceErrorMessage(e, { livro: 'a Open Library',
            filme: 'o TMDB', serie: 'o TVMaze', anime: 'a fonte de anime' }[v.kind])) +
      '</div>';
  }
}
async function applyCandidate(idx){
  const o = state.overlay;
  const candidate = (o.candidates || [])[idx];
  if (!candidate) return;
  const v = readFormValues();
  const box = $('candidates');
  box.innerHTML = '<div class="report">Trazendo dados de “' + esc(candidate.title) + '”…</div>';
  try {
    const fields = await candidateFields(v.kind, candidate);
    const manual = new Set((o.id && byId(o.id) || {}).manualFields || []);
    const fillIfEmpty = (name, value) => {
      if ((v[name] === '' || v[name] == null) && value !== '' && value != null)
        v[name] = value;
    };
    fillIfEmpty('author', fields.author);
    fillIfEmpty('pages', fields.pages);
    fillIfEmpty('isbn', fields.isbn);
    fillIfEmpty('publisher', fields.publisher);
    fillIfEmpty('director', fields.director);
    fillIfEmpty('studio', fields.studio);
    fillIfEmpty('runtime', fields.runtime);
    fillIfEmpty('platform', fields.platform);
    fillIfEmpty('year', fields.year);
    if (!manual.has('releaseDate')) fillIfEmpty('releaseDate', fields.releaseDate);
    if (!manual.has('genres') && fields.genres && fields.genres.length)
      v.genres = cleanGenres([].concat(cleanGenres(v.genres), fields.genres)).join(', ');
    if (fields.synopsis && !v.synopsis) v.synopsis = fields.synopsis;
    if (fields.format) v.format = fields.format;
    if (fields.seasons && fields.seasons.length &&
        !(v.seasons || []).some(s => s.episodes.some(e => e.watched)))
      v.seasons = mergeSeasons(v.seasons || [], fields.seasons);
    v.source = fields.source || v.source;
    /* Buscar dados nunca apaga campo que a fonte não trouxe (A10):
       só sobrescreve extra com valor de verdade. */
    const prevExtra = v.extra || {};
    const keep = (name, value) =>
      value !== '' && value != null &&
      !(Array.isArray(value) && !value.length) ? value : prevExtra[name];
    v.extra = { ...prevExtra,
      originalTitle: keep('originalTitle', fields.originalTitle),
      developer: keep('developer', fields.developer),
      metacritic: keep('metacritic', fields.metacritic),
      screenshotUrls: keep('screenshotUrls', fields.screenshotUrls),
      steamAppId: keep('steamAppId', fields.steamAppId),
      olKey: keep('olKey', fields.olKey),
      country: keep('country', fields.country),
      language: keep('language', fields.language),
      airing: fields.airing != null ? !!fields.airing : prevExtra.airing,
      episodeCount: keep('episodeCount', fields.episodeCount),
      releaseLabel: keep('releaseLabel', fields.releaseLabel) };
    if (fields.publisher && v.kind === 'jogo') v.extra.publisher = fields.publisher;
    const coverUrl = fields.coverUrl || candidate.coverUrl;
    if (coverUrl && !manual.has('cover')){
      v.coverUrl = coverUrl;
      const data = await downloadCoverData(coverUrl);
      if (data) v.coverData = data;
    }
    o.candidates = [];
    renderOverlay();
    toast('Dados aplicados. Confira e salve — seu título foi mantido.');
  } catch(e){
    box.innerHTML = '<div class="report">' +
      esc(sourceErrorMessage(e, 'A fonte')) + '</div>';
  }
}
async function fetchDataForItem(id){
  const item = byId(id);
  if (!item) return;
  openOverlay({ type: 'form', id, values: valuesFromItem(item), candidates: [] });
  await runFormSearch();
}

/* Botão de escolher arquivo: <label> envolvendo o <input type=file hidden>,
   mesmo padrão dos apps antigos — o toque do usuário abre o seletor
   diretamente, sem .click() programático em input escondido solto. */
function fileLabelHtml(mode, text, cls, accept){
  return '<label class="btn file-btn' + (cls ? ' ' + cls : '') + '">' +
    esc(text) + '<input type="file" class="import-file-input" data-mode="' +
    esc(mode) + '" accept="' + esc(accept) + '" hidden></label>';
}

/* ----- drawer / menu ☰ ----- */
function captureSettingsDraft(){
  if (!$('cfg-tmdb')) return;
  state.settingsDraft = {
    tmdbKey: $('cfg-tmdb').value,
    goalBooks: $('cfg-goal-books') ? $('cfg-goal-books').value : '',
    goalPages: $('cfg-goal-pages') ? $('cfg-goal-pages').value : '',
    pace: $('cfg-pace') ? $('cfg-pace').value : '',
    autoBackup: $('cfg-autobackup') ? $('cfg-autobackup').checked : true
  };
}
function drawerHtml(){
  const cfg = state.settingsDraft || {
    tmdbKey: state.settings.tmdbKey,
    goalBooks: state.settings.goalBooks || '',
    goalPages: state.settings.goalPages || '',
    pace: state.settings.queuePaceHours,
    autoBackup: state.settings.autoBackup
  };
  const stats = computeStats(state.items);
  const lastBackup = state.settings.lastBackupAt
    ? 'Último backup: ' + new Date(state.settings.lastBackupAt).toLocaleDateString('pt-BR')
    : 'Nenhum backup exportado ainda';
  return '<div class="drawer-wrap" data-action="backdrop"><aside class="drawer" ' +
    'role="dialog" aria-modal="true" aria-label="Menu">' +
    '<div class="sheet-head"><div><h2>Meu Universo</h2>' +
    '<div class="sub">' + stats.total + ' itens · ' + stats.byArea.jogos + ' jogos · ' +
    stats.byArea.livros + ' livros · ' + stats.byArea.tela + ' na Tela</div></div>' +
    '<button class="sheet-close" data-action="close-overlay" aria-label="Fechar menu">×</button></div>' +
    '<button class="menu-item" data-action="roulette">🎲<span class="grow">Roleta' +
    '<span class="sub">O que fazer agora, pelo tempo que você tem</span></span></button>' +
    '<button class="menu-item" data-action="drawer-goto" data-screen="calendario">🗓' +
    '<span class="grow">Calendário de lançamentos</span></button>' +
    '<button class="menu-item" data-action="drawer-goto" data-screen="stats">▦' +
    '<span class="grow">Estatísticas</span></button>' +
    '<button class="menu-item" data-action="migration">⇪<span class="grow">Migrar dos apps antigos' +
    '<span class="sub">Jogos, Livros e Filmes/Séries</span></span></button>' +
    '<h3 style="margin:18px 10px 8px">Tema</h3><div class="theme-options">' +
    THEMES.map(t => '<button class="theme-option' +
      (state.settings.theme === t ? ' on' : '') + '" data-action="theme-set" data-theme="' + t + '">' +
      '<span class="theme-swatch" style="background:' +
      (t === 'orbita' ? 'linear-gradient(135deg,#05081A,#22D3EE)'
        : t === 'nebulosa' ? 'linear-gradient(135deg,#2C0E3A,#E879F9)'
        : 'linear-gradient(135deg,#F8F2E4,#C49A3C)') + '"></span>' +
      '<span class="grow"><strong>' + THEME_LABEL[t] + '</strong></span>' +
      (state.settings.theme === t ? '<span>✓</span>' : '') + '</button>').join('') +
    '</div>' +
    menuSection('settings', '⚙ Configurações', 'Chave TMDB, metas e ritmo',
      '<div class="field"><label for="cfg-tmdb">Chave do TMDB (filmes)</label>' +
      '<input class="input" id="cfg-tmdb" type="password" autocomplete="off" value="' +
      esc(cfg.tmdbKey) + '" placeholder="Cole sua chave">' +
      '<span class="hint">Fica só neste aparelho e nunca entra no backup.</span></div>' +
      '<div class="form-grid">' +
      '<div class="field"><label for="cfg-goal-books">Meta de livros/ano</label>' +
      '<input class="input" id="cfg-goal-books" type="number" value="' +
      esc(cfg.goalBooks) + '"></div>' +
      '<div class="field"><label for="cfg-goal-pages">Meta de páginas/ano</label>' +
      '<input class="input" id="cfg-goal-pages" type="number" value="' +
      esc(cfg.goalPages) + '"></div>' +
      '<div class="field"><label for="cfg-pace">Ritmo de jogo (h/semana)</label>' +
      '<input class="input" id="cfg-pace" type="number" step="0.5" value="' +
      esc(cfg.pace) + '"></div></div>' +
      (isWebApp()
        ? '<p class="hint">Neste aparelho não há backup automático em ' +
          'pasta (limite do iPhone/navegador): exporte o backup único ' +
          'de vez em quando e guarde o arquivo. Cópias internas ' +
          'automáticas continuam existindo no menu.</p>'
        : '<label class="check-row"><input type="checkbox" id="cfg-autobackup"' +
          (cfg.autoBackup ? ' checked' : '') +
          '> Backup automático semanal em Downloads/MeuUniverso</label>') +
      '<button class="btn primary" data-action="settings-save">Salvar configurações</button>') +
    menuSection('backup', '💾 Backup e importação', lastBackup,
      '<p class="hint">O backup único guarda o Universo inteiro (capas e episódios ' +
      'embutidos), sem a chave do TMDB. Importar juntando soma sem duplicar e sem ' +
      'apagar suas notas.</p>' +
      '<button class="btn primary" data-action="export-backup">Exportar backup único</button>' +
      fileLabelHtml('merge', 'Importar juntando (JSON/ZIP)', '',
        '.json,.zip,application/json,application/zip') +
      fileLabelHtml('replace', 'Restaurar substituindo tudo', 'danger',
        '.json,.zip,application/json,application/zip') +
      (state.snapshots.length
        ? '<p class="hint">Cópias internas automáticas:</p>' + state.snapshots.map((s, i) =>
            '<button class="btn" data-action="snapshot-restore" data-idx="' + i + '">' +
            'Restaurar cópia de ' + new Date(s.at).toLocaleString('pt-BR') +
            ' (' + s.items.length + ' itens)</button>').join('')
        : '<p class="hint">Cópias internas automáticas aparecem aqui com o uso.</p>')) +
    menuSection('diag', '🩺 Diagnóstico', 'Sem títulos nem dados do acervo',
      '<p class="hint" id="diag-text">' + esc(diagnosticText()) + '</p>' +
      '<button class="btn" data-action="diag-copy">Copiar diagnóstico</button>') +
    '<p class="hint" style="margin:18px 10px">Meu Universo v' + APP_VERSION + ' · tudo local, ' +
    'sem conta e sem anúncios. Internet só quando você busca dados/capas.</p>' +
    '</aside></div>';
}
function menuSection(id, title, sub, panel){
  const open = state.overlay && state.overlay.openSection === id;
  return '<div><button class="menu-item" data-action="menu-section" data-section="' + id +
    '" aria-expanded="' + !!open + '"><span class="grow">' + esc(title) +
    '<span class="sub">' + esc(sub) + '</span></span><span>' + (open ? '▾' : '▸') +
    '</span></button>' +
    (open ? '<div class="menu-panel">' + panel + '</div>' : '') + '</div>';
}
function diagnosticText(){
  const stats = computeStats(state.items);
  return 'Meu Universo v' + APP_VERSION + ' · tema ' + THEME_LABEL[state.settings.theme] +
    ' · ' + stats.total + ' itens (' + stats.byArea.jogos + ' jogos, ' +
    stats.byArea.livros + ' livros, ' + stats.byArea.tela + ' tela)' +
    ' · armazenamento ' + (store.backend === 'idb' ? 'IndexedDB' : 'local') +
    ' · último backup ' + (state.settings.lastBackupAt || 'nunca') +
    ' · chave TMDB ' + (state.settings.tmdbKey ? 'configurada' : 'não configurada');
}

/* ----- filtros / roleta / migração / sessão ----- */
function readFilterDraft(){
  if (!state.overlay || state.overlay.type !== 'filters') return;
  const fav = $('filter-favorite');
  if (fav) state.overlay.draft.favorite = fav.checked;
  const sort = $('filter-sort');
  if (sort) state.overlay.sort = sort.value;
}
function filtersHtml(o){
  const lib = state.library;
  const pool = state.items.filter(i => lib.kinds.includes(i.kind));
  const genres = genreCounts(pool).slice(0, 24);
  const statuses = [...new Set(lib.kinds.flatMap(k => STATUSES[k]))];
  return '<div class="field"><label>Situação</label><div class="chips">' +
    '<button class="chip' + (!o.draft.status ? ' on' : '') +
    '" data-action="filter-status" data-status="">Todas</button>' +
    statuses.map(s => '<button class="chip' + (o.draft.status === s ? ' on' : '') +
      '" data-action="filter-status" data-status="' + s + '">' +
      STATUS_LABEL[s] + '</button>').join('') + '</div></div>' +
    (genres.length ? '<div class="field"><label>Gêneros</label><div class="chips">' +
      genres.map(([g, n]) => '<button class="chip' +
        (o.draft.genres.includes(g) ? ' on' : '') +
        '" data-action="filter-genre" data-genre="' + esc(g) + '">' +
        esc(g) + ' · ' + n + '</button>').join('') + '</div></div>' : '') +
    '<div class="field"><label>Nota mínima</label><div class="chips">' +
    [null, 7, 8, 9].map(v => '<button class="chip' +
      (o.draft.minRating === v ? ' on' : '') +
      '" data-action="filter-rating" data-rating="' + (v == null ? '' : v) + '">' +
      (v == null ? 'Qualquer' : v + '+') + '</button>').join('') + '</div></div>' +
    '<label class="check-row"><input type="checkbox" id="filter-favorite"' +
    (o.draft.favorite ? ' checked' : '') + '> Só favoritos ★</label>' +
    '<div class="field"><label for="filter-sort">Ordenar por</label>' +
    '<select class="input" id="filter-sort">' +
    [['recentes', 'Recentes'], ['titulo', 'Título'], ['nota', 'Nota'],
     ['fila', 'Fila']].map(([v, l]) => '<option value="' + v + '"' +
      (o.sort === v ? ' selected' : '') + '>' + l + '</option>').join('') +
    '</select></div>' +
    '<div class="action-row"><button class="btn primary" data-action="filters-apply">Aplicar</button>' +
    '<button class="btn ghost" data-action="filters-clear">Limpar</button></div>';
}
function rouletteHtml(){
  const r = state.roulette;
  const times = [[null, 'Livre'], [30, '30 min'], [60, '1 hora'], [120, '2 horas'], [240, 'Noite']];
  let html = '<p class="hint">Sorteia entre continuar algo ou o topo das filas, ' +
    'respeitando o tempo que você tem.</p>' +
    '<div class="field"><label>Tempo disponível</label><div class="chips">' +
    times.map(([v, l]) => '<button class="chip' + (r.minutes === v ? ' on' : '') +
      '" data-action="roulette-time" data-minutes="' + (v == null ? '' : v) + '">' +
      l + '</button>').join('') + '</div></div>' +
    '<div class="field"><label>Tipo (vazio = tudo)</label><div class="chips">' +
    KINDS.map(k => '<button class="chip' + (r.kinds.includes(k) ? ' on' : '') +
      '" data-action="roulette-kind" data-kind="' + k + '">' +
      KIND_PLURAL[k] + '</button>').join('') + '</div></div>';
  const stageEntry = r.spinning ? r.spinItem : r.pick;
  if (stageEntry) html += rouletteStageHtml(stageEntry, r.spinning, r.landed);
  /* O aviso fica sempre no DOM (oculto quando não há o que avisar) para
     o giro atualizar tudo no lugar, sem reconstruir a folha. */
  html += '<p class="hint" id="roulette-unknown"' + (r.unknown ? '' : ' hidden') +
    '>' + (r.unknown ? esc(rouletteUnknownText(r.unknown)) : '') + '</p>';
  html += '<div class="action-row"><button class="btn primary" id="roulette-spin-btn"' +
    ' data-action="roulette-spin"' + (r.spinning ? ' disabled' : '') + '>' +
    (r.spinning ? 'Girando…' : r.pick ? 'Sortear de novo' : 'Sortear') +
    '</button></div>';
  return html;
}
function rouletteUnknownText(n){
  return plural(n, 'item ficou', 'itens ficaram') +
    ' fora por não ter duração estimada (preencha no editar para entrar).';
}
function rouletteMetaText(entry, spinning){
  if (spinning) return 'Girando…';
  const item = entry.item;
  return KIND_LABEL[item.kind] + ' · ' + cardMeta(item) +
    (entry.minutes ? ' · sessão de ≈ ' + fmtMinutes(entry.minutes) : '');
}
/* Palco da roleta com nós estáveis (ids fixos): durante o giro só estes
   nós mudam no lugar — capa, selo, título, meta e brilho. Reconstruir
   backdrop+folha a cada tick fazia a tela inteira piscar no Redmi
   (v1.0.3, vídeo dele); a v1.0.4 nunca chama renderOverlay() no giro. */
function rouletteStageHtml(entry, spinning, landed){
  const item = entry.item;
  const src = item.coverData || item.coverUrl;
  const hue = coverHue(item.title);
  return '<div class="report roulette-stage glow-' + areaColorClass(item) +
    (spinning ? ' spinning' : '') + (landed ? ' landed roulette-landed' : '') +
    '" id="roulette-stage" data-spinning="' + (spinning ? 'true' : 'false') + '">' +
    '<div style="width:130px;margin:0 auto"><div class="cover">' +
    '<img id="roulette-cover-img" alt="" decoding="async"' +
    (src ? ' src="' + esc(src) + '"' : ' hidden') +
    ' onerror="this.hidden=true;var g=document.getElementById(' +
    "'roulette-cover-generated');if(g)g.hidden=false\">" +
    '<div class="generated" id="roulette-cover-generated"' +
    (src ? ' hidden' : '') +
    ' style="background:linear-gradient(160deg,hsl(' + hue +
    ',55%,32%),hsl(' + ((hue + 60) % 360) + ',60%,16%))">' +
    esc(item.title) + '</div>' +
    '<span class="type-badge"><span class="type-dot dot-' +
    areaColorClass(item) + '" id="roulette-badge-dot"></span>' +
    '<span id="roulette-badge-label">' +
    KIND_LABEL[item.kind].toUpperCase() + '</span></span>' +
    '<span class="airing-badge" id="roulette-airing"' +
    (item.airing ? '' : ' hidden') + '>EM EXIBIÇÃO</span>' +
    '</div></div>' +
    '<h3 id="roulette-title" style="margin:10px 0 2px">' +
    esc(item.title) + '</h3>' +
    '<div class="hint" id="roulette-meta">' +
    esc(rouletteMetaText(entry, spinning)) + '</div>' +
    '<div class="action-row roulette-open-row" id="roulette-open-row"' +
    ' style="justify-content:center;visibility:' +
    (spinning ? 'hidden' : 'visible') + '">' +
    '<button class="btn primary" id="roulette-open-btn" data-action="detail"' +
    ' data-id="' + esc(item.id) + '">Abrir</button></div>' +
    '</div>';
}
/* Atualiza SÓ o palco no lugar. Retorna false se o palco não está no
   DOM (primeiro giro, antes de qualquer sorteio). */
function updateRouletteStage(entry, spinning, landed){
  const stage = $('roulette-stage');
  if (!stage || !entry) return false;
  const item = entry.item;
  const src = item.coverData || item.coverUrl;
  const hue = coverHue(item.title);
  stage.className = 'report roulette-stage glow-' + areaColorClass(item) +
    (spinning ? ' spinning' : '') + (landed ? ' landed roulette-landed' : '');
  stage.setAttribute('data-spinning', spinning ? 'true' : 'false');
  const img = $('roulette-cover-img');
  const generated = $('roulette-cover-generated');
  if (generated){
    generated.textContent = item.title;
    generated.style.background = 'linear-gradient(160deg,hsl(' + hue +
      ',55%,32%),hsl(' + ((hue + 60) % 360) + ',60%,16%))';
    generated.hidden = !!src;
  }
  if (img){
    if (src){
      if (img.getAttribute('src') !== src) img.setAttribute('src', src);
      img.hidden = false;
    } else {
      img.removeAttribute('src');
      img.hidden = true;
    }
  }
  const dot = $('roulette-badge-dot');
  if (dot) dot.className = 'type-dot dot-' + areaColorClass(item);
  const label = $('roulette-badge-label');
  if (label) label.textContent = KIND_LABEL[item.kind].toUpperCase();
  const airing = $('roulette-airing');
  if (airing) airing.hidden = !item.airing;
  const title = $('roulette-title');
  if (title) title.textContent = item.title;
  const meta = $('roulette-meta');
  if (meta) meta.textContent = rouletteMetaText(entry, spinning);
  const openRow = $('roulette-open-row');
  if (openRow) openRow.style.visibility = spinning ? 'hidden' : 'visible';
  const openBtn = $('roulette-open-btn');
  if (openBtn) openBtn.setAttribute('data-id', item.id);
  return true;
}
function updateRouletteChrome(spinning){
  const btn = $('roulette-spin-btn');
  if (btn){
    btn.disabled = !!spinning;
    btn.textContent = spinning ? 'Girando…'
      : state.roulette.pick ? 'Sortear de novo' : 'Sortear';
  }
  const unknown = $('roulette-unknown');
  if (unknown){
    unknown.hidden = !state.roulette.unknown;
    unknown.textContent = state.roulette.unknown
      ? rouletteUnknownText(state.roulette.unknown) : '';
  }
}
/* Pré-carrega/decodifica as capas do plano para a troca a cada tick não
   piscar por carregamento. Referências guardadas até pousar/cancelar. */
let roulettePreloads = [];
function preloadRouletteCovers(plan){
  roulettePreloads = [];
  if (typeof Image === 'undefined') return;
  const seen = new Set();
  for (const entry of plan.entries){
    const src = entry.item.coverData || entry.item.coverUrl;
    if (!src || seen.has(src)) continue;
    seen.add(src);
    try {
      const im = new Image();
      im.src = src;
      if (im.decode) im.decode().catch(() => {});
      roulettePreloads.push(im);
    } catch(e) { /* capa que falhar cai na gerada, sem travar o giro */ }
  }
}
let rouletteTimer = null;
function cancelRouletteSpin(){
  const r = state.roulette;
  r.spinToken++;
  if (rouletteTimer){ clearTimeout(rouletteTimer); rouletteTimer = null; }
  roulettePreloads = [];
  r.spinning = false; r.spinItem = null; r.landed = false;
}
function spinRoulette(){
  const r = state.roulette;
  if (r.spinning) return;
  const { pool, unknownCount } = rouletteCandidates(state.items,
    { maxMinutes: r.minutes, kinds: r.kinds });
  r.unknown = unknownCount;
  const pick = pickRoulette(pool);
  if (!pick){
    r.pick = null; r.landed = false;
    toast('Nada cabe nesse tempo/tipo. Tente “Livre” ou outro tipo.');
    renderOverlay();
    return;
  }
  const reduced = typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || pool.length < 2){
    r.pick = pick; r.spinning = false; r.spinItem = null; r.landed = !reduced;
    renderOverlay();
    return;
  }
  const plan = rouletteSpinPlan(pool, pick);
  const token = ++r.spinToken;
  r.spinning = true; r.landed = false; r.pick = null;
  r.spinItem = plan.entries[0];
  preloadRouletteCovers(plan);
  /* Início do giro: se o palco já existe (sortear de novo), atualiza no
     lugar; só o primeiro giro monta a folha uma vez para o palco
     nascer. Daqui em diante NUNCA renderOverlay() — era isso que fazia
     a tela inteira piscar a cada tick (v1.0.3). */
  if (!updateRouletteStage(r.spinItem, true, false)) renderOverlay();
  else updateRouletteChrome(true);
  let step = 0;
  const advance = () => {
    if (token !== r.spinToken) return; /* cancelado no meio */
    step++;
    if (step >= plan.entries.length){
      rouletteTimer = null;
      roulettePreloads = [];
      r.spinning = false; r.spinItem = null;
      r.pick = pick; r.landed = true;
      try { if (navigator.vibrate) navigator.vibrate(35); } catch(e) {}
      if (state.overlay && state.overlay.type === 'roulette'){
        updateRouletteStage(pick, false, true);
        updateRouletteChrome(false);
      }
      return;
    }
    r.spinItem = plan.entries[step];
    if (state.overlay && state.overlay.type === 'roulette')
      updateRouletteStage(r.spinItem, true, false);
    rouletteTimer = setTimeout(advance, plan.delays[step]);
  };
  rouletteTimer = setTimeout(advance, plan.delays[0]);
}
function migrationHtml(){
  const steps = [
    ['jogos', 'Meus Jogos', 'No app antigo: Estatísticas → Backup e importação → ' +
      'exportar backup (.zip). Depois toque abaixo e escolha o arquivo.'],
    ['livros', 'Meus Livros', 'No app antigo: ☰ → Backup e importação → exportar ' +
      'backup (.json). Depois toque abaixo e escolha o arquivo.'],
    ['filmes', 'Meus Filmes e Séries', 'No app antigo: ☰ → Backup e importação → ' +
      'exportar backup (.json). A chave do TMDB não vem no backup: cole de novo ' +
      'em ☰ → Configurações.']
  ];
  let html = '<p class="hint">Um app por vez, sem pressa. Nada é apagado dos apps ' +
    'antigos, e importar de novo não duplica. Ao fim de cada um, você confere o ' +
    'relatório de contagens.</p>';
  for (const [key, label, instructions] of steps){
    const done = state.settings.migrated[key];
    const report = state.migrationReports[key];
    html += '<div class="migration-step' + (done ? ' done' : '') + '">' +
      '<h3>' + (done ? '✓ ' : '') + label + '</h3><p class="hint">' +
      esc(instructions) + '</p>' +
      (report ? '<p>' + esc(report) + '</p>' : '') +
      '<div class="action-row">' +
      fileLabelHtml('migration-' + key,
        done ? 'Importar de novo' : 'Escolher arquivo do ' + label,
        done ? '' : 'primary',
        key === 'jogos' ? '.zip,application/zip'
          : '.json,application/json') +
      '</div></div>';
  }
  html += '<div class="action-row"><button class="btn primary" data-action="migration-done">' +
    'Concluir</button><button class="btn ghost" data-action="migration-skip">' +
    'Fazer depois</button></div>';
  return html;
}
function queuePlanHtml(){
  const plan = queuePlanner(state.items, state.settings.queuePaceHours);
  if (!plan.entries.length)
    return '<p class="hint">Nenhum jogo na fila Quero jogar.</p>';
  return '<p class="hint">A ' + state.settings.queuePaceHours + 'h por semana ' +
    '(ajuste em ☰ → Configurações), na ordem da fila:</p>' +
    '<div class="sheet-list">' + plan.entries.map(e =>
      '<button class="sheet-row" data-action="detail" data-id="' + esc(e.item.id) + '">' +
      thumbHtml(e.item) +
      '<span class="sheet-main"><span class="t">' + esc(e.item.title) + '</span><span class="m">' +
      (e.est ? '≈ ' + fmtMinutes(e.est) : 'sem duração estimada') + '</span></span>' +
      '<span class="m">' + (e.predicted ? fmtDateBR(e.predicted) : '—') + '</span>' +
      '<span></span></button>').join('') + '</div>' +
    (plan.finishDate ? '<p><strong>Término da fila:</strong> ' +
      fmtDateBR(plan.finishDate) + '</p>' : '') +
    (plan.unknown ? '<p class="hint">' + plural(plan.unknown,
      'jogo sem estimativa fica', 'jogos sem estimativa ficam') +
      ' fora das datas.</p>' : '');
}
function sessionElapsed(session){
  if (!session) return 0;
  const end = session.pausedAt || Date.now();
  return Math.max(0, Math.floor((end - session.startedAt - session.pausedMs) / 1000));
}
function fmtClock(seconds){
  const h = Math.floor(seconds / 3600), m = Math.floor(seconds % 3600 / 60),
    s = seconds % 60;
  const p = n => String(n).padStart(2, '0');
  return (h ? h + ':' : '') + p(m) + ':' + p(s);
}
let sessionTimer = null;
function renderSessionBanner(){
  const banner = $('session-banner');
  const session = state.settings.activeSession;
  clearInterval(sessionTimer);
  if (!session){ banner.hidden = true; banner.innerHTML = ''; return; }
  const book = byId(session.bookId);
  banner.hidden = false;
  banner.innerHTML = '<span>📖 Lendo <strong>' + esc(book ? book.title : '') +
    '</strong> · <span id="session-clock">' + fmtClock(sessionElapsed(session)) +
    '</span>' + (session.pausedAt ? ' (pausado)' : '') + '</span>' +
    '<button class="btn small primary" data-action="session-open">Abrir sessão</button>';
  if (!session.pausedAt)
    sessionTimer = setInterval(() => {
      const el = $('session-clock');
      if (el) el.textContent = fmtClock(sessionElapsed(state.settings.activeSession));
      const big = $('session-big-clock');
      if (big) big.textContent = fmtClock(sessionElapsed(state.settings.activeSession));
    }, 1000);
}
function sessionHtml(){
  const session = state.settings.activeSession;
  if (!session) return '<p class="hint">Nenhuma sessão em andamento.</p>';
  const book = byId(session.bookId);
  return '<p style="text-align:center" class="hint">' + esc(book ? book.title : '') +
    (session.fromPage != null ? ' · começou na p. ' + session.fromPage : '') + '</p>' +
    '<div class="timer-big" id="session-big-clock">' +
    fmtClock(sessionElapsed(session)) + '</div>' +
    '<div class="field"><label for="session-page">Página final</label>' +
    '<input class="input" id="session-page" type="number" value="' +
    esc(book && book.currentPage != null ? book.currentPage : '') + '"></div>' +
    '<div class="action-row" style="justify-content:center">' +
    (session.pausedAt
      ? '<button class="btn" data-action="session-resume">Retomar</button>'
      : '<button class="btn" data-action="session-pause">Pausar</button>') +
    '<button class="btn primary" data-action="session-finish">Encerrar e registrar</button>' +
    '<button class="btn ghost" data-action="session-discard">Descartar</button></div>';
}
function quoteFormHtml(o){
  return '<div class="field"><label for="quote-text">Citação</label>' +
    '<textarea class="input" id="quote-text" placeholder="Trecho que você quer guardar"></textarea></div>' +
    '<div class="field"><label for="quote-page">Página (opcional)</label>' +
    '<input class="input" id="quote-page" type="number"></div>' +
    '<div class="action-row"><button class="btn primary" data-action="quote-save" data-id="' +
    esc(o.id) + '">Guardar</button>' +
    '<button class="btn ghost" data-action="detail" data-id="' + esc(o.id) +
    '">Cancelar</button></div>';
}
async function shareQuoteCard(item, quote){
  const canvas = document.createElement('canvas');
  canvas.width = 1080; canvas.height = 1080;
  const ctx = canvas.getContext('2d');
  const dark = state.settings.theme !== 'atlas';
  ctx.fillStyle = dark ? '#0C1434' : '#F8F2E4';
  ctx.fillRect(0, 0, 1080, 1080);
  ctx.fillStyle = dark ? '#F5B04C' : '#B06A12';
  ctx.font = '900 120px Georgia, serif';
  ctx.fillText('“', 80, 220);
  ctx.fillStyle = dark ? '#F2F5FF' : '#20264A';
  ctx.font = 'italic 52px Georgia, serif';
  const words = quote.text.split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words){
    if (ctx.measureText(line + ' ' + w).width > 900 && line){ lines.push(line); line = w; }
    else line = line ? line + ' ' + w : w;
  }
  if (line) lines.push(line);
  lines.slice(0, 9).forEach((l, i) => ctx.fillText(l, 90, 330 + i * 72));
  ctx.font = '700 40px system-ui, sans-serif';
  ctx.fillStyle = dark ? '#9DABCF' : '#6E6A5C';
  ctx.fillText(item.title + (item.author ? ' · ' + item.author : '') +
    (quote.page ? ' · p. ' + quote.page : ''), 90, 980);
  const base64 = canvas.toDataURL('image/png').split(',')[1];
  const b = bridge();
  if (b && b.shareImage && b.shareImage('citacao-meu-universo.png', base64)) return;
  if (b && b.saveImage && b.saveImage('citacao-meu-universo.png', base64)){
    toast('Cartão salvo em Downloads/MeuUniverso.');
    return;
  }
  await shareOrDownloadFile(base64ToBlob(base64, 'image/png'),
    'citacao-meu-universo.png', 'Citação — Meu Universo');
}

/* Cartão da retrospectiva (v1.1): mesma ponte shareImage do cartão
   de citação. Capas entram se carregarem (data URI sempre; URL só se
   o CORS deixar) — se não, o cartão sai só com texto e números. */
function loadCardImage(src){
  return new Promise(resolve => {
    if (!src || typeof Image === 'undefined') return resolve(null);
    const img = new Image();
    const timer = setTimeout(() => resolve(null), 1800);
    img.onload = () => { clearTimeout(timer); resolve(img); };
    img.onerror = () => { clearTimeout(timer); resolve(null); };
    if (/^https:/.test(src)) img.crossOrigin = 'anonymous';
    img.src = src;
  });
}
async function shareRetrospectiveCard(year){
  const r = yearRetrospective(state.items, year || new Date().getFullYear());
  const canvas = document.createElement('canvas');
  canvas.width = 1080; canvas.height = 1350;
  const ctx = canvas.getContext && canvas.getContext('2d');
  if (!ctx){ toast('Não consegui gerar o cartão neste aparelho.'); return; }
  const theme = state.settings.theme;
  const pal = theme === 'atlas'
    ? { bg: '#F8F2E4', text: '#20264A', muted: '#6E6A5C', accent: '#B06A12' }
    : theme === 'nebulosa'
      ? { bg: '#1D0B30', text: '#FFF3FA', muted: '#C9A9CE', accent: '#E879F9' }
      : { bg: '#0C1434', text: '#F2F5FF', muted: '#9DABCF', accent: '#22D3EE' };
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, 1080, 1350);
  ctx.fillStyle = pal.accent;
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.fillText('MEU UNIVERSO', 80, 110);
  ctx.fillStyle = pal.text;
  ctx.font = '900 96px system-ui, sans-serif';
  ctx.fillText('Retrospectiva ' + r.year, 80, 220);
  const wrap = (text, x, y, maxWidth, lineHeight, maxLines) => {
    const words = String(text).split(/\s+/);
    let line = '', lines = 0;
    for (const w of words){
      if (ctx.measureText(line + ' ' + w).width > maxWidth && line){
        ctx.fillText(line, x, y + lines * lineHeight);
        line = w; lines++;
        if (lines >= maxLines) return y + lines * lineHeight;
      } else line = line ? line + ' ' + w : w;
    }
    if (line && lines < maxLines){
      ctx.fillText(line, x, y + lines * lineHeight); lines++;
    }
    return y + lines * lineHeight;
  };
  ctx.font = '500 44px system-ui, sans-serif';
  let y = wrap(r.summary, 80, 310, 920, 60, 6) + 50;
  const lines = [
    [String(r.finishedCount), 'obras terminadas'],
    [r.avgRating != null ? fmtRating(r.avgRating) : '—',
     'nota média' + (r.ratedCount
       ? ' de ' + plural(r.ratedCount, 'avaliado', 'avaliados') : '')],
    [r.genreOfYear ? r.genreOfYear.genre : '—', 'gênero do ano'],
    [r.datedMinutes ? fmtMinutes(r.datedMinutes) : '—',
     'tempo com registro datado']
  ];
  for (const [v, l] of lines){
    ctx.fillStyle = pal.accent;
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.fillText(v, 80, y);
    ctx.fillStyle = pal.muted;
    ctx.font = '600 36px system-ui, sans-serif';
    ctx.fillText(l, 80, y + 48);
    y += 130;
  }
  const coverItems = [];
  const seen = new Set();
  for (const item of [...r.topRated,
      ...Object.values(r.bestByArea).filter(Boolean)]){
    if (seen.has(item.id)) continue;
    seen.add(item.id); coverItems.push(item);
    if (coverItems.length >= 3) break;
  }
  const imgs = await Promise.all(coverItems.map(i =>
    loadCardImage(i.coverData || i.coverUrl)));
  let x = 80;
  const coverY = Math.min(y + 10, 980);
  imgs.forEach((img, idx) => {
    if (img){
      try { ctx.drawImage(img, x, coverY, 200, 300); } catch(e) {}
    } else {
      ctx.fillStyle = pal.accent;
      ctx.globalAlpha = 0.35;
      ctx.fillRect(x, coverY, 200, 300);
      ctx.globalAlpha = 1;
      ctx.fillStyle = pal.text;
      ctx.font = '700 30px system-ui, sans-serif';
      wrap(coverItems[idx].title, x + 16, coverY + 50, 168, 38, 6);
    }
    x += 230;
  });
  let base64;
  try { base64 = canvas.toDataURL('image/png').split(',')[1]; }
  catch(e){ toast('Não consegui gerar o cartão neste aparelho.'); return; }
  const name = 'retrospectiva-' + r.year + '-meu-universo.png';
  const b = bridge();
  if (b && b.shareImage && b.shareImage(name, base64)) return;
  if (b && b.saveImage && b.saveImage(name, base64)){
    toast('Cartão salvo em Downloads/MeuUniverso.');
    return;
  }
  await shareOrDownloadFile(base64ToBlob(base64, 'image/png'), name,
    'Retrospectiva ' + r.year + ' — Meu Universo');
}

/* ----- importação / exportação / snapshots / notificações ----- */
async function handleImportFile(file, fileMode){
  if (!file) return;
  if (file.size > MAX_IMPORT_BYTES){
    toast('Arquivo grande demais (máx. 64 MB). Nada foi alterado.');
    return;
  }
  let parsed;
  try {
    const buffer = await file.arrayBuffer();
    const head = new Uint8Array(buffer.slice(0, 2));
    if (head[0] === 0x50 && head[1] === 0x4B) parsed = await parseJogosZip(buffer);
    else parsed = parseImportData(
      JSON.parse(new TextDecoder().decode(buffer)), file.size);
  } catch(e){
    toast('Não consegui ler este arquivo: ' + e.message + ' Nada foi alterado.');
    return;
  }
  if (parsed.error){ toast(parsed.error); return; }
  const isMigration = fileMode.startsWith('migration-');
  const migrationKey = isMigration ? fileMode.slice('migration-'.length) : '';
  if (fileMode === 'replace'){
    openOverlay({ type: 'confirm', title: 'Restaurar substituindo tudo?',
      message: 'Seu acervo atual (' + state.items.length + ' itens) será trocado ' +
        'pelos ' + parsed.items.length + ' itens deste arquivo. Uma cópia interna ' +
        'do estado atual fica guardada no menu ☰.',
      confirmLabel: 'Substituir tudo',
      onConfirm: async () => {
        await maybeSnapshot(true);
        if (await commitItems(normalizeQueues(parsed.items).items,
            { destructive: true, restore: true })){
          toast('Backup restaurado: ' + parsed.items.length + ' itens.');
          state.screen = 'inicio'; closeOverlay();
          optimizeCoversInBackground();
        }
      } });
    return;
  }
  const merged = mergeItems(state.items, parsed.items);
  const items = normalizeQueues(merged.items).items;
  const report = merged.report;
  if (!(await commitItems(items))) return;
  if (parsed.goal){
    await updateSettings(s => {
      if (parsed.goal.books) s.goalBooks = parsed.goal.books;
      if (parsed.goal.pages) s.goalPages = parsed.goal.pages;
    });
  }
  const summary = report.added + ' novos, ' + report.merged + ' já existiam' +
    (report.completed ? ' (' + report.completed + ' completados)' : '') +
    (parsed.ignored ? ', ' + parsed.ignored + ' ignorados' : '') + '.';
  const detail = importReport(parsed.items);
  const byKindText = Object.entries(detail.byKind)
    .map(([k, n]) => n + ' ' + KIND_PLURAL[k].toLowerCase()).join(', ');
  if (isMigration){
    await updateSettings(s => { s.migrated[migrationKey] = true; });
    state.migrationReports[migrationKey] =
      'Conferência: ' + detail.total + ' itens no arquivo (' + byKindText + '), ' +
      detail.withCover + ' com capa, ' + detail.withRating + ' com nota, ' +
      detail.inQueue + ' na fila. Resultado: ' + summary;
    openOverlay({ type: 'migration' });
    render();
  } else {
    openOverlay({ type: 'report', title: 'Importação concluída',
      body: '<div class="report">Arquivo: ' + detail.total + ' itens (' +
        esc(byKindText) + '), ' + detail.withCover + ' com capa, ' +
        detail.withRating + ' com nota, ' + detail.inQueue + ' na fila.<br>' +
        esc(summary) + '</div>' });
    render();
  }
  optimizeCoversInBackground();
}
function backupFileName(){
  return 'meu-universo-backup-' + todayStr() + '.json';
}
window.__onSaveResult = ok => {
  if (ok){
    updateSettings(s => { s.lastBackupAt = new Date().toISOString(); })
      .then(() => render());
    toast('Backup salvo.');
  } else toast('Backup não foi salvo.');
};
async function exportBackup(){
  const content = JSON.stringify(buildBackup(state.items, state.settings), null, 2);
  const b = bridge();
  if (b && b.saveFile){ b.saveFile(backupFileName(), content); return; }
  const blob = new Blob([content], { type: 'application/json' });
  const result = await shareOrDownloadFile(blob, backupFileName(),
    'Backup do Meu Universo');
  if (result === 'cancelled'){ toast('Backup não foi salvo.'); return; }
  await updateSettings(s => { s.lastBackupAt = new Date().toISOString(); });
  toast(result === 'shared'
    ? 'Backup compartilhado. Guarde o arquivo num lugar seguro.'
    : 'Backup baixado. Guarde o arquivo num lugar seguro.');
  render();
}
async function maybeAutoBackup(){
  if (!state.items.length || state.storageBlocked ||
      store.backend === 'blocked') return;
  if (!autoBackupDue(state.settings.lastAutoBackupAt, state.settings.autoBackup))
    return;
  const b = bridge();
  if (!b || !b.saveAutoBackup) return;
  const name = 'meu-universo-auto-backup-' + todayStr() + '.json';
  const ok = b.saveAutoBackup(name,
    JSON.stringify(buildBackup(state.items, state.settings)));
  if (ok) await updateSettings(s => {
    s.lastAutoBackupAt = new Date().toISOString();
    s.lastBackupAt = s.lastAutoBackupAt;
  });
}
async function maybeSnapshot(force){
  if (!state.items.length || state.storageBlocked ||
      store.backend === 'blocked') return;
  const fingerprint = state.items.length + ':' +
    state.items.reduce((s, i) => s + String(i.updatedAt).length, 0) + ':' +
    (state.items[0] ? state.items[0].updatedAt : '');
  const last = state.snapshots[0];
  if (!force && last &&
      (Date.now() - Date.parse(last.at) < 24 * 3600 * 1000 ||
       last.fingerprint === fingerprint)) return;
  const snapshot = { at: new Date().toISOString(), fingerprint,
    items: state.items.map(i => ({ ...i, coverData: '', screenshotData: [] })) };
  state.snapshots = [snapshot, ...state.snapshots].slice(0, 3);
  await store.set('snapshots', state.snapshots);
}
let lastNotificationSignature = '';
function scheduleNotifications(){
  const b = bridge();
  if (!b || !b.scheduleNotification) return;
  const plan = notificationPlan(state.items);
  const signature = JSON.stringify(plan);
  if (signature === lastNotificationSignature) return;
  lastNotificationSignature = signature;
  const planIds = new Set(plan.map(p => p.id));
  for (const id of state.settings.scheduledIds)
    if (!planIds.has(id) && b.cancelNotification) b.cancelNotification(id);
  const scheduled = [];
  for (const p of plan)
    if (b.scheduleNotification(p.id, p.title, p.body, p.epochMs)) scheduled.push(p.id);
  if (JSON.stringify(scheduled) !== JSON.stringify(state.settings.scheduledIds))
    updateSettings(s => { s.scheduledIds = scheduled; });
}

/* ----- ações ----- */
async function handleAction(action, el, event){
  const id = el.dataset.id;
  switch (action){
    case 'backdrop':
      /* Só fecha tocando no próprio fundo. Clique em texto, input ou
         label dentro da sheet/drawer também resolve (closest) para o
         backdrop — sem esta checagem, tocar num campo fecharia tudo. */
      if (event && event.target === el) closeOverlay();
      break;
    case 'close-overlay': closeOverlay(); break;
    case 'drawer': openOverlay({ type: 'drawer', openSection: '' }); break;
    case 'menu-section': {
      captureSettingsDraft();
      const section = el.dataset.section;
      state.overlay.openSection =
        state.overlay.openSection === section ? '' : section;
      renderOverlay();
      break;
    }
    case 'goto':
      state.screen = el.dataset.screen;
      closeOverlay();
      window.scrollTo(0, 0);
      break;
    case 'drawer-goto':
      state.screen = el.dataset.screen;
      closeOverlay();
      window.scrollTo(0, 0);
      break;
    case 'back-screen':
      state.screen = state.screen === 'retrospectiva' ? 'stats'
        : state.library && state.screen === 'biblioteca'
          ? state.library.area : 'inicio';
      render();
      break;
    case 'theme-cycle': {
      const idx = THEMES.indexOf(state.settings.theme);
      await updateSettings(s => { s.theme = THEMES[(idx + 1) % THEMES.length]; });
      render();
      toast('Tema: ' + THEME_LABEL[state.settings.theme]);
      break;
    }
    case 'theme-set':
      captureSettingsDraft();
      await updateSettings(s => { s.theme = el.dataset.theme; });
      render(); renderOverlay();
      break;
    case 'stats-period': {
      const y = window.scrollY || 0;
      state.statsPeriod = el.dataset.period === 'tudo'
        ? 'tudo' : Number(el.dataset.period);
      render();
      window.scrollTo(0, y);
      break;
    }
    case 'open-retro':
      state.screen = 'retrospectiva';
      render();
      window.scrollTo(0, 0);
      break;
    case 'retro-year': {
      const y = window.scrollY || 0;
      state.retroYear = Number(el.dataset.year);
      render();
      window.scrollTo(0, y);
      break;
    }
    case 'share-retro':
      await shareRetrospectiveCard(state.retroYear);
      break;
    case 'stats-goal':
      openOverlay({ type: 'drawer', openSection: 'settings' });
      break;
    case 'tela-type':
      await updateSettings(s => { s.telaType = el.dataset.type; });
      render();
      break;
    case 'status-tab':
      state.statusTab[el.dataset.area] = el.dataset.status;
      render();
      break;
    case 'view-mode':
      await updateSettings(s => { s.viewModes[el.dataset.area] = el.dataset.view; });
      render();
      break;
    case 'open-library': {
      const area = el.dataset.area;
      state.library = { area, kinds: areaKinds(area),
        title: 'Biblioteca · ' + area, query: '',
        filters: { status: '', genres: [], favorite: false, minRating: null },
        sort: state.settings.sort, limit: 60 };
      state.screen = 'biblioteca';
      render();
      break;
    }
    case 'see-all': {
      const shelf = el.dataset.shelf;
      if (shelf === 'continuar'){
        state.library = { area: 'tela', kinds: KINDS, title: 'Continuar',
          query: '', filters: { status: '', genres: [], favorite: false, minRating: null },
          sort: 'recentes', limit: 60, onlyInProgress: true };
        /* filtro especial aplicado via busca de status não cobre 3 status;
           usa lista direta */
        state.screen = 'biblioteca';
        const list = sortItems(state.items.filter(isInProgress), 'recentes');
        render();
        $('screen').innerHTML = '<p class="summary-line">' +
          plural(list.length, 'item em andamento', 'itens em andamento') + '</p>' +
          listHtml(list, 'tela');
        break;
      }
      const [area, shelfId] = shelf.split(':');
      const kinds = areaKinds(area);
      state.library = { area, kinds, title: 'Biblioteca · ' + area, query: '',
        filters: { status: shelfId === 'fila' ? 'quero' : '', genres: [],
          favorite: shelfId === 'favoritos', minRating: null },
        sort: shelfId === 'fila' ? 'fila' : shelfId === 'top' ? 'nota' : 'recentes',
        limit: 60 };
      state.screen = 'biblioteca';
      render();
      break;
    }
    case 'show-more':
      if (state.library) state.library.limit += 60;
      render();
      break;
    case 'search-kind':
      state.searchKind = el.dataset.kind;
      render();
      break;
    case 'detail':
      openOverlay({ type: 'detail', id });
      break;
    case 'add': openOverlay({ type: 'add-kind' }); break;
    case 'add-kind':
      openOverlay({ type: 'form', id: null,
        values: blankValues(el.dataset.kind), candidates: [] });
      break;
    case 'edit': {
      const item = byId(id);
      if (item) openOverlay({ type: 'form', id, values: valuesFromItem(item), candidates: [] });
      break;
    }
    case 'form-status':
      readFormValues();
      state.overlay.values.status = el.dataset.status;
      renderOverlay();
      break;
    case 'form-format':
      readFormValues();
      state.overlay.values.format = el.dataset.format;
      renderOverlay();
      break;
    case 'form-search': await runFormSearch(); break;
    case 'candidate': await applyCandidate(Number(el.dataset.idx)); break;
    case 'form-cover-remove': {
      const v = readFormValues();
      v.coverData = ''; v.coverUrl = '';
      renderOverlay();
      break;
    }
    case 'form-save': await saveForm(); break;
    case 'fetch-data': await fetchDataForItem(id); break;
    case 'toggle-favorite':
      await updateItem(id, i => { i.favorite = !i.favorite; });
      renderOverlay(); render();
      break;
    case 'set-status':
      await updateItem(id, i => {
        i.status = el.dataset.status;
        if (isFinished(i) && !i.finishedDate) i.finishedDate = todayStr();
        if (isInProgress(i) && !i.startedDate) i.startedDate = todayStr();
        if (i.status === 'quero' && i.queuePos == null){
          const q = queueOf(state.items, queueGroupKinds(i.kind));
          i.queuePos = q.length ? Math.max(...q.map(x => x.queuePos || 0)) + 1 : 1;
        }
      });
      renderOverlay(); render();
      break;
    case 'set-substatus':
      await updateItem(id, i => {
        i.substatus = i.substatus === el.dataset.sub ? '' : el.dataset.sub;
      });
      renderOverlay(); render();
      break;
    case 'queue-move': {
      const item = byId(id);
      if (item){
        const queue = queueOf(state.items, queueGroupKinds(item.kind));
        const idx = queue.findIndex(i => i.id === id);
        const swapIdx = idx + Number(el.dataset.dir);
        if (idx >= 0 && swapIdx >= 0 && swapIdx < queue.length){
          [queue[idx], queue[swapIdx]] = [queue[swapIdx], queue[idx]];
          const posById = new Map(queue.map((i, n) => [i.id, n + 1]));
          await commitItems(state.items.map(i =>
            posById.has(i.id) ? { ...i, queuePos: posById.get(i.id) } : i));
        }
      }
      renderOverlay(); render();
      break;
    }
    case 'delete': {
      const item = byId(id);
      openOverlay({ type: 'confirm', title: 'Excluir “' + item.title + '”?',
        message: 'Ele sai do seu universo. Você pode desfazer logo em seguida.',
        confirmLabel: 'Excluir',
        onConfirm: async () => {
          state.lastDeleted = item;
          await commitItems(state.items.filter(i => i.id !== id));
          closeOverlay();
          toast('“' + item.title + '” excluído.', 'Desfazer', async () => {
            await commitItems([...state.items, state.lastDeleted]);
            render();
          });
        } });
      break;
    }
    case 'rewatch':
      await updateItem(id, i => {
        i.rewatchCount = (i.rewatchCount || 0) + 1;
        i.finishedDate = todayStr();
        i.events = [...(i.events || []),
          { kind: 'concluiu', date: todayStr(), note: 'reassistida' }];
      });
      renderOverlay(); render();
      toast('Reassistida registrada.');
      break;
    case 'ep-toggle':
      await updateItem(id, i => {
        for (const s of i.seasons || [])
          if (s.number === Number(el.dataset.season))
            for (const ep of s.episodes)
              if (ep.number === Number(el.dataset.ep)){
                ep.watched = !ep.watched;
                ep.watchedAt = ep.watched ? todayStr() : '';
              }
        const prog = episodeProgress(i);
        if (prog.total && prog.watched === prog.total){
          i.status = 'assistido'; i.finishedDate = todayStr();
        } else if (prog.watched > 0 && i.status === 'quero'){
          i.status = 'assistindo'; i.startedDate = i.startedDate || todayStr();
        }
      });
      renderOverlay(); render();
      break;
    case 'ep-next': {
      const item = byId(id);
      const next = nextEpisode(item);
      if (next){
        el.dataset.season = next.season;
        el.dataset.ep = next.number;
        await handleAction('ep-toggle', el);
        toast('T' + next.season + ' · Ep. ' + next.number + ' marcado como visto.');
      }
      break;
    }
    case 'season-mark':
      await updateItem(id, i => {
        for (const s of i.seasons || [])
          if (s.number === Number(el.dataset.season))
            for (const ep of s.episodes)
              if (!ep.airDate || ep.airDate <= todayStr()){
                ep.watched = true;
                ep.watchedAt = ep.watchedAt || todayStr();
              }
        const prog = episodeProgress(i);
        if (prog.total && prog.watched === prog.total){
          i.status = 'assistido'; i.finishedDate = todayStr();
        } else if (i.status === 'quero') i.status = 'assistindo';
      });
      renderOverlay(); render();
      break;
    case 'log-page': {
      const item = byId(id);
      openOverlay({ type: 'prompt', title: 'Registrar página',
        label: 'Página atual' + (item.pages ? ' (de ' + item.pages + ')' : ''),
        inputType: 'number', value: item.currentPage || '',
        onConfirm: async value => {
          const page = parseIntOrNull(value);
          if (page == null) return;
          await updateItem(id, i => {
            const delta = page - (i.currentPage || 0);
            i.currentPage = page;
            i.readingLog = [...(i.readingLog || []),
              { date: todayStr(), page, delta }];
            if (i.pages && page >= i.pages){
              i.status = 'lido'; i.finishedDate = todayStr();
            } else if (i.status === 'quero') i.status = 'lendo';
          });
          openOverlay({ type: 'detail', id });
          render();
        } });
      break;
    }
    case 'session-start': {
      const item = byId(id);
      await updateSettings(s => {
        s.activeSession = { bookId: id, startedAt: Date.now(),
          pausedMs: 0, pausedAt: 0, fromPage: item.currentPage };
      });
      openOverlay({ type: 'session' });
      render();
      break;
    }
    case 'session-open': openOverlay({ type: 'session' }); break;
    case 'session-pause':
      await updateSettings(s => { s.activeSession.pausedAt = Date.now(); });
      renderOverlay(); render();
      break;
    case 'session-resume':
      await updateSettings(s => {
        s.activeSession.pausedMs += Date.now() - s.activeSession.pausedAt;
        s.activeSession.pausedAt = 0;
      });
      renderOverlay(); render();
      break;
    case 'session-discard':
      await updateSettings(s => { s.activeSession = null; });
      closeOverlay();
      toast('Sessão descartada.');
      break;
    case 'session-finish': {
      const session = state.settings.activeSession;
      if (!session) break;
      const seconds = sessionElapsed(session);
      const pageInput = $('session-page');
      const finalPage = pageInput ? parseIntOrNull(pageInput.value) : null;
      const bookId = session.bookId;
      await updateItem(bookId, i => {
        const from = session.fromPage != null ? session.fromPage : i.currentPage;
        i.sessions = [...(i.sessions || []), {
          date: todayStr(), startedAt: new Date(session.startedAt).toISOString(),
          seconds, pages: finalPage != null && from != null
            ? Math.max(0, finalPage - from) : null,
          fromPage: from, toPage: finalPage }];
        if (finalPage != null){
          i.readingLog = [...(i.readingLog || []),
            { date: todayStr(), page: finalPage,
              delta: finalPage - (i.currentPage || 0) }];
          i.currentPage = finalPage;
          if (i.pages && finalPage >= i.pages){
            i.status = 'lido'; i.finishedDate = todayStr();
          }
        }
      });
      await updateSettings(s => { s.activeSession = null; });
      openOverlay({ type: 'detail', id: bookId });
      render();
      toast('Sessão registrada: ' + fmtClock(seconds) + ' de leitura.');
      break;
    }
    case 'quote-add': openOverlay({ type: 'quote-form', id }); break;
    case 'quote-save': {
      const text = $('quote-text').value.trim();
      const page = parseIntOrNull($('quote-page').value);
      if (!text){ toast('Escreva a citação primeiro.'); break; }
      await updateItem(id, i => {
        i.quotes = [...(i.quotes || []),
          { text, page, favorite: false, createdAt: new Date().toISOString() }];
      });
      openOverlay({ type: 'detail', id });
      render();
      break;
    }
    case 'quote-fav':
      await updateItem(id, i => {
        const q = i.quotes[Number(el.dataset.idx)];
        if (q) q.favorite = !q.favorite;
      });
      renderOverlay();
      break;
    case 'quote-delete':
      await updateItem(id, i => { i.quotes.splice(Number(el.dataset.idx), 1); });
      renderOverlay(); render();
      break;
    case 'quote-share': {
      const item = byId(id);
      const quote = item.quotes[Number(el.dataset.idx)];
      if (quote) await shareQuoteCard(item, quote);
      break;
    }
    case 'filters':
      openOverlay({ type: 'filters',
        draft: JSON.parse(JSON.stringify(state.library.filters)),
        sort: state.library.sort });
      break;
    case 'filter-status':
      readFilterDraft();
      state.overlay.draft.status = el.dataset.status;
      renderOverlay();
      break;
    case 'filter-genre': {
      readFilterDraft();
      const g = el.dataset.genre;
      const list = state.overlay.draft.genres;
      state.overlay.draft.genres = list.includes(g)
        ? list.filter(x => x !== g) : [...list, g];
      renderOverlay();
      break;
    }
    case 'filter-rating':
      readFilterDraft();
      state.overlay.draft.minRating =
        el.dataset.rating ? Number(el.dataset.rating) : null;
      renderOverlay();
      break;
    case 'filters-apply': {
      const fav = $('filter-favorite');
      state.overlay.draft.favorite = fav ? fav.checked : false;
      state.library.filters = state.overlay.draft;
      state.library.sort = $('filter-sort').value;
      state.library.limit = 60;
      await updateSettings(s => { s.sort = state.library.sort; });
      closeOverlay();
      break;
    }
    case 'filters-clear':
      state.library.filters = { status: '', genres: [], favorite: false, minRating: null };
      state.library.query = '';
      closeOverlay();
      break;
    case 'roulette': openOverlay({ type: 'roulette' }); break;
    case 'roulette-time':
      cancelRouletteSpin();
      state.roulette.minutes = el.dataset.minutes ? Number(el.dataset.minutes) : null;
      state.roulette.pick = null;
      renderOverlay();
      break;
    case 'roulette-kind': {
      cancelRouletteSpin();
      const k = el.dataset.kind;
      state.roulette.kinds = state.roulette.kinds.includes(k)
        ? state.roulette.kinds.filter(x => x !== k) : [...state.roulette.kinds, k];
      state.roulette.pick = null;
      renderOverlay();
      break;
    }
    case 'roulette-spin': spinRoulette(); break;
    case 'migration': openOverlay({ type: 'migration' }); break;
    case 'migration-done':
      await updateSettings(s => { s.migrationDone = true; });
      closeOverlay();
      toast(state.items.length
        ? 'Universo pronto: ' + state.items.length + ' itens. Confira o Início!'
        : 'Quando quiser, o assistente fica no menu ☰.');
      break;
    case 'migration-skip': closeOverlay(); break;
    case 'export-backup': await exportBackup(); break;
    case 'snapshot-restore': {
      const snapshot = state.snapshots[Number(el.dataset.idx)];
      if (!snapshot) break;
      openOverlay({ type: 'confirm', title: 'Restaurar cópia interna?',
        message: 'O acervo volta ao estado de ' +
          new Date(snapshot.at).toLocaleString('pt-BR') + ' (' +
          snapshot.items.length + ' itens). As capas atuais são mantidas.',
        confirmLabel: 'Restaurar',
        onConfirm: async () => {
          const coversById = new Map(state.items.map(i => [i.id, i.coverData]));
          const restored = snapshot.items.map(i => ({
            ...i, coverData: coversById.get(i.id) || '' }));
          await maybeSnapshot(true);
          if (await commitItems(normalizeQueues(restored).items,
              { destructive: true, restore: true })){
            toast('Cópia restaurada.');
            state.screen = 'inicio';
            closeOverlay();
          }
        } });
      break;
    }
    case 'settings-save': {
      captureSettingsDraft();
      await updateSettings(s => {
        s.tmdbKey = $('cfg-tmdb').value.trim();
        s.goalBooks = parseIntOrNull($('cfg-goal-books').value);
        s.goalPages = parseIntOrNull($('cfg-goal-pages').value);
        s.queuePaceHours = parseNumberOrNull($('cfg-pace').value) || 7;
        if ($('cfg-autobackup')) s.autoBackup = $('cfg-autobackup').checked;
      });
      state.settingsDraft = null;
      toast('Configurações salvas.');
      render(); renderOverlay();
      break;
    }
    case 'diag-copy': {
      const text = diagnosticText();
      try { await navigator.clipboard.writeText(text); toast('Diagnóstico copiado.'); }
      catch(e){ toast(text); }
      break;
    }
    case 'queue-plan': openOverlay({ type: 'queue-plan' }); break;
    case 'confirm-yes': {
      const fn = state.overlay && state.overlay.onConfirm;
      if (fn) await fn();
      break;
    }
    case 'prompt-yes': {
      const fn = state.overlay && state.overlay.onConfirm;
      const value = $('prompt-input') ? $('prompt-input').value : '';
      if (fn) await fn(value);
      break;
    }
    case 'storage-retry':
      try { location.reload(); } catch(e){}
      break;
    case 'banner-backup':
      openOverlay({ type: 'drawer', openSection: 'backup' });
      break;
    case 'banner-snooze':
      await updateSettings(s => {
        s.backupSnoozeUntil = new Date(Date.now() + 7 * 86400000).toISOString();
      });
      render();
      break;
  }
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  handleAction(el.dataset.action, el, e).catch(err => {
    console.error(err);
    toast('Algo deu errado: ' + err.message);
  });
});
document.addEventListener('change', async e => {
  if (e.target.classList && e.target.classList.contains('import-file-input')){
    const file = e.target.files && e.target.files[0];
    const mode = e.target.dataset.mode || 'merge';
    e.target.value = '';
    await handleImportFile(file, mode);
  }
  if (e.target.id === 'form-cover-file'){
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (file.size > 12 * 1024 * 1024){
      toast('Imagem grande demais (máx. 12 MB).');
      return;
    }
    const formOverlay = state.overlay;
    const v = readFormValues();
    const reader = new FileReader();
    reader.onload = async () => {
      if (!validCoverData(reader.result)){
        toast('Formato de imagem não suportado.');
        return;
      }
      v.coverData = await downscaleCoverData(reader.result);
      if (state.overlay === formOverlay) renderOverlay();
    };
    reader.readAsDataURL(file);
  }
});

/* ----- abertura ----- */
function demoSeed(){
  const mk = (kind, title, status, extra) => sanitizeItem(
    { kind, title, status, ...extra });
  return [
    mk('jogo', 'Reino de Cinzas', 'jogando',
      { minutes: 750, estimatedMinutes: 1800, genres: ['RPG'], rating: 9.2 }),
    mk('livro', 'O Mapa das Marés', 'lendo',
      { author: 'Autor Fictício', pages: 380, currentPage: 214, genres: ['Fantasia'] }),
    mk('anime', 'Estrelas de Neon', 'assistindo',
      { genres: ['Ficção científica'], runtime: 24, airing: true,
        seasons: [{ number: 1, episodes: Array.from({ length: 12 }, (_, i) => ({
          number: i + 1, title: '', airDate: '', runtime: 24,
          watched: i < 8, watchedAt: '', rating: null, comment: '' })) }] }),
    mk('jogo', 'Orbital Drift', 'quero',
      { releaseDate: addDaysStr(todayStr(), 3), estimatedMinutes: 1200, queuePos: 1 }),
    mk('livro', 'Cartas do Farol', 'quero', { pages: 320, queuePos: 1 }),
    mk('anime', 'Céu de Papel', 'quero', { episodeCount: 12, queuePos: 1 }),
    mk('filme', 'Noite Sem Lua', 'assistido', { rating: 8.7, runtime: 118, year: 2024 })
  ];
}
/* PWA (iPhone/navegador): service worker p/ abrir offline e pedido
   de armazenamento persistente p/ o Safari não limpar o acervo.
   No Android (ponte nativa) nada disso roda. */
function setupWebApp(){
  if (!isWebApp()) return;
  try {
    if (navigator.storage && navigator.storage.persist)
      navigator.storage.persist().catch(() => {});
  } catch(e){}
  try {
    if ('serviceWorker' in navigator &&
        /^https:$/.test(location.protocol))
      navigator.serviceWorker.register('sw.js').catch(() => {});
  } catch(e){}
}
(async function init(){
  setupWebApp();
  const showStorageBanner = html => {
    const banner = $('storage-banner');
    if (banner){ banner.innerHTML = html; banner.hidden = false; }
  };
  const openRes = await store.open();
  if (!openRes.ok){
    /* A3: banco não abriu. Nada de fingir biblioteca vazia nem gravar
       em outro lugar: acervo intacto no banco, app em proteção. */
    state.storageBlocked = true;
    state.recoveredMode = 'banco-fechado';
    showStorageBanner('<span>Não consegui abrir o armazenamento ' +
      'deste aparelho. Seu acervo continua guardado e nada será ' +
      'gravado por cima. Feche e reabra o app; se persistir, ' +
      'reinicie o aparelho.</span>' +
      '<button class="btn small primary" data-action="storage-retry">' +
      'Tentar de novo</button>');
    render();
    return;
  }
  /* Leitura com uma repetição: falha transitória não vira recuperação. */
  const readRetry = async fn => {
    let r = await fn();
    if (!r.ok) r = await fn();
    return r;
  };
  const [itemsRes, settingsRes, snapshotsRes, coversRes] = await Promise.all([
    readRetry(() => store.get('items')), store.get('settings'),
    store.get('snapshots'), readRetry(() => store.getCovers())
  ]);
  if (!settingsRes.ok) state.settingsBlocked = true;
  state.settings = sanitizeSettings(settingsRes.value);
  const itemsOk = itemsRes.ok &&
    (itemsRes.value == null || Array.isArray(itemsRes.value));
  let bakItems = null;
  if (!itemsOk){
    const bak = await store.get('items.bak');
    if (bak.ok && Array.isArray(bak.value) && bak.value.length)
      bakItems = bak.value;
  }
  const decision = recoveryDecision({ itemsOk, coversOk: coversRes.ok,
    bakCount: bakItems ? bakItems.length : -1 });
  state.recoveredMode = decision.mode;
  state.coversUnknown = decision.coversUnknown;
  const attachCovers = rawItems => {
    const covers = coversRes.ok ? (coversRes.value || {}) : {};
    return rawItems.map(raw => {
      const item = sanitizeItem(raw);
      if (item && covers[item.id]) item.coverData = covers[item.id];
      if (item && covers[item.id + ':shots']){
        try { item.screenshotData = JSON.parse(covers[item.id + ':shots']); }
        catch(e){ /* ignora */ }
      }
      return item;
    }).filter(Boolean);
  };
  if (decision.mode === 'normal' || decision.mode === 'sem-capas'){
    const raw = Array.isArray(itemsRes.value) ? itemsRes.value : [];
    state.items = attachCovers(raw);
    lastGoodStripped = raw;
    persistedCovers = coversRes.ok ? { ...(coversRes.value || {}) } : null;
    if (decision.mode === 'sem-capas')
      showStorageBanner('<span>Não consegui ler as capas guardadas, ' +
        'mas seus itens estão intactos. Editar é seguro: nenhuma capa ' +
        'será apagada. Reabra o app para tentar ler as capas de novo.' +
        '</span><button class="btn small primary" ' +
        'data-action="storage-retry">Tentar de novo</button>');
  } else if (decision.mode === 'bak-somente-leitura'){
    /* Mostra a cópia interna, mas NÃO grava por cima do banco com
       estado velho: só restauração explícita escreve (A1/A2). */
    state.items = attachCovers(bakItems);
    state.storageBlocked = true;
    persistedCovers = coversRes.ok ? { ...(coversRes.value || {}) } : null;
    showStorageBanner('<span>Não consegui ler o acervo principal; ' +
      'estou mostrando a cópia interna de segurança, sem gravar nada ' +
      'por cima. Reabra o app; se persistir, restaure um backup pelo ' +
      'menu ☰ em “Restaurar substituindo tudo”.</span>' +
      '<button class="btn small primary" data-action="storage-retry">' +
      'Tentar de novo</button>');
  } else {
    state.items = [];
    state.storageBlocked = true;
    showStorageBanner('<span>Não consegui ler o armazenamento deste ' +
      'aparelho e não há cópia interna utilizável. Nada será gravado ' +
      'por cima. Reabra o app ou restaure um backup pelo menu ☰ em ' +
      '“Restaurar substituindo tudo” — essa restauração funciona ' +
      'mesmo neste estado.</span>' +
      '<button class="btn small primary" data-action="storage-retry">' +
      'Tentar de novo</button>');
  }
  state.snapshots = Array.isArray(snapshotsRes.value) ? snapshotsRes.value : [];
  if (!state.items.length && /[?&]demo=1/.test(location.search))
    state.items = demoSeed();
  const params = new URLSearchParams(location.search);
  if (THEMES.includes(params.get('theme'))) state.settings.theme = params.get('theme');
  if (['inicio', 'jogos', 'livros', 'tela', 'stats', 'calendario', 'retrospectiva']
      .includes(params.get('screen'))) state.screen = params.get('screen');
  /* Fila: posições 1..n por área, prioridade assada (A8). Persiste
     em silêncio só se mudou e a gravação está liberada. */
  const normalized = normalizeQueues(state.items);
  if (normalized.changed){
    state.items = normalized.items;
    if (!state.storageBlocked) persistItems();
  }
  render();
  /* Instalação limpa (sem seed desde a v1.0.3): assistente de
     migração. Quem já tem acervo — inclusive quem veio do seed da
     v1.0.2, com seedApplied/migrationDone persistidos — abre direto
     na home, sem reimportar nada. Em recuperação, nada de assistente
     fingindo biblioteca nova. */
  if (!state.items.length && !state.settings.migrationDone &&
      decision.mode === 'normal' &&
      !/[?&]demo=1/.test(location.search))
    openOverlay({ type: 'migration' });
  scheduleNotifications();
  maybeSnapshot(false);
  maybeAutoBackup();
  optimizeCoversInBackground();
})();
})(); }

if (typeof module !== 'undefined' && module.exports){
  module.exports = {
    KINDS, STATUSES, STATUS_LABEL, sanitizeItem, sanitizeSettings,
    normalize, parseRating, dedupeKey, mergeItem, mergeItems,
    detectImport, convertImported, parseImportData, importReport,
    unzipEntries, parseJogosZip, buildBackup, autoBackupDue,
    episodeProgress, nextEpisode, progressOf, queueOf, sessionMinutes,
    priorityRank, queueGroupKinds, normalizeQueues, queueRankOf, placeInQueue,
    coverTargetSize, dataUrlBytes, coverNeedsDownscale, COVER_MAX_PX,
    planCoverSync, recoveryDecision, createStore,
    rouletteCandidates, pickRoulette, rouletteSpinPlan,
    upcomingReleases, countdownLabel,
    notificationPlan, computeStats, universeStats, yearRetrospective,
    retrospectiveSummary, statsYears, ratingDistribution, genreRanking,
    topRatedOf, queueForecast, queueRemainingMinutes, finishedYearOf,
    queuePlanner, matchesSearch,
    filterItems, sortItems, homeData, areaShelves, readingPacePagesPerHour,
    steamCandidate, steamDetailToFields, openLibraryCandidate,
    wikiCandidate, wikiDetailToFields, parseWikipediaSearch,
    wikiSearchQueries, wikiApiUrl, mergeGameCandidates,
    searchGameCandidates, candidateTitleScore,
    sourceFailureReason, gameSearchErrorMessage, sourceErrorMessage,
    tmdbCandidate, tmdbDetailToFields, tvmazeCandidate, tvmazeDetailToFields,
    kitsuCandidate, kitsuDetailToFields, anilistCandidate, anilistDetailToFields,
    jikanCandidate, jikanDetailToFields, rankCandidates, mapGenres,
    isbnCanonical, validCoverData, validCoverUrl
  };
}
