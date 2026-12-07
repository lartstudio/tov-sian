// 토브 사이트 — DB 구조, 첫 실행 시 표 만들기와 첫 데이터 넣기
import { SEED } from './seed.js';

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL DEFAULT '')`,
  `CREATE TABLE IF NOT EXISTS categories (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, sort INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS products (
     id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, category_id INTEGER,
     price INTEGER, status TEXT NOT NULL DEFAULT 'on', stock INTEGER,
     summary TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '',
     size TEXT NOT NULL DEFAULT '', care TEXT NOT NULL DEFAULT '', shipping TEXT NOT NULL DEFAULT '', exchange TEXT NOT NULL DEFAULT '',
     images TEXT NOT NULL DEFAULT '[]', story_id INTEGER, sort INTEGER NOT NULL DEFAULT 0,
     created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS stories (
     id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL DEFAULT '제작 이야기', title TEXT NOT NULL,
     date TEXT NOT NULL DEFAULT '', author TEXT NOT NULL DEFAULT '', photographer TEXT NOT NULL DEFAULT '',
     cover TEXT NOT NULL DEFAULT '{}', intro TEXT NOT NULL DEFAULT '', quote TEXT NOT NULL DEFAULT '',
     steps TEXT NOT NULL DEFAULT '[]', product_id INTEGER, featured INTEGER NOT NULL DEFAULT 0,
     published INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0,
     created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS projects (
     id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT NOT NULL, title TEXT NOT NULL,
     period TEXT NOT NULL DEFAULT '', place TEXT NOT NULL DEFAULT '', image TEXT NOT NULL DEFAULT '{}',
     body TEXT NOT NULL DEFAULT '', published INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0,
     created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS login_fail (ip TEXT NOT NULL, at INTEGER NOT NULL)`,
];

// 표별로 저장할 수 있는 칸과 형식 (관리자 화면이 보내는 값은 이것만 받는다)
export const TABLES = {
  categories: { name: 'text!', sort: 'int' },
  products: { name: 'text!', category_id: 'int', price: 'int', status: 'status', stock: 'int', summary: 'text', description: 'text',
    size: 'text', care: 'text', shipping: 'text', exchange: 'text', images: 'json[]', story_id: 'int', sort: 'int' },
  stories: { kind: 'text', title: 'text!', date: 'text', author: 'text', photographer: 'text', cover: 'json{}', intro: 'text',
    quote: 'text', steps: 'json[]', product_id: 'int', featured: 'bool', published: 'bool', sort: 'int' },
  projects: { type: 'ptype', title: 'text!', period: 'text', place: 'text', image: 'json{}', body: 'text', published: 'bool', sort: 'int' },
};
const LABEL = { name: '이름', title: '제목', price: '가격', stock: '재고', sort: '순서', category_id: '종류', story_id: '연결할 이야기', product_id: '이 이야기의 물건', images: '사진', steps: '단계', kind: '종류' };
const L = (c) => LABEL[c] || c;

export const JSON_COLS = { products: ['images'], stories: ['cover', 'steps'], projects: ['image'] };

let ready = false;
export async function ensure(env) {
  if (ready) return;
  await env.DB.batch(SCHEMA.map((s) => env.DB.prepare(s)));
  const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM settings').first();
  if (!row || !row.n) await seed(env);
  else {
    // 새 버전에서 생긴 설정 칸만 채운다 (이미 있는 값은 건드리지 않음)
    const have = new Set(((await env.DB.prepare('SELECT key FROM settings').all()).results || []).map((r) => r.key));
    const add = Object.entries(SEED.settings).filter(([k]) => !have.has(k));
    if (add.length) await env.DB.batch(add.map(([k, v]) => env.DB.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)').bind(k, v)));
  }
  ready = true;
}

async function seed(env) {
  const st = [];
  for (const [k, v] of Object.entries(SEED.settings)) st.push(env.DB.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)').bind(k, v));
  SEED.categories.forEach((name, i) => st.push(env.DB.prepare('INSERT INTO categories (id, name, sort) VALUES (?, ?, ?)').bind(i + 1, name, i)));
  for (const t of ['products', 'stories', 'projects']) {
    for (const r of SEED[t]) {
      const cols = Object.keys(r);
      const vals = cols.map((c) => (r[c] !== null && typeof r[c] === 'object' ? JSON.stringify(r[c]) : r[c]));
      st.push(env.DB.prepare(`INSERT INTO ${t} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`).bind(...vals));
    }
  }
  await env.DB.batch(st);
}

export function parseRow(table, r) {
  for (const c of JSON_COLS[table] || []) {
    try { r[c] = JSON.parse(r[c] || 'null'); } catch { r[c] = null; }
  }
  return r;
}

// 관리자가 보낸 한 줄을 표 규칙에 맞게 정리한다. 틀리면 Error
export function cleanRow(table, input) {
  const spec = TABLES[table];
  if (!spec) throw new Error('알 수 없는 표');
  const out = {};
  for (const [col, type] of Object.entries(spec)) {
    if (!(col in input)) continue;
    let v = input[col];
    if (type === 'text' || type === 'text!') {
      v = v == null ? '' : String(v).slice(0, 20000);
      if (type === 'text!' && !v.trim()) throw new Error(L(col) + ' 칸을 채워 주세요');
    } else if (type === 'int') {
      if (v === '' || v == null) v = null;
      else { v = Number(v); if (!Number.isInteger(v) || v < 0) throw new Error(L(col) + ' 칸은 0 이상의 정수여야 합니다'); }
    } else if (type === 'bool') v = v ? 1 : 0;
    else if (type === 'status') { if (!['on', 'soldout', 'hidden'].includes(v)) throw new Error('판매 상태 값이 틀렸습니다'); }
    else if (type === 'ptype') { if (!['exhibit', 'edu', 'plan'].includes(v)) throw new Error('프로젝트 종류 값이 틀렸습니다'); }
    else if (type === 'json[]') { if (!Array.isArray(v)) throw new Error(L(col) + ' 형식이 틀렸습니다'); v = JSON.stringify(v); }
    else if (type === 'json{}') { if (!v || typeof v !== 'object' || Array.isArray(v)) v = {}; v = JSON.stringify(v); }
    out[col] = v;
  }
  return out;
}
