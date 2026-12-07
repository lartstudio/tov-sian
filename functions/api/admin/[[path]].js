// 관리자 API — 로그인 · 전체 읽기 · 저장 · 삭제 · 설정 · 사진 올리기
import { ensure, cleanRow, parseRow, TABLES } from '../../../src/db.js';
import { json, same, makeSession, clearSession, isAdmin } from '../../../src/http.js';

const MAX_FAILS = 5, FAIL_WINDOW = 10 * 60 * 1000;
const MAX_UPLOAD = 8 * 1024 * 1024;
const IMG_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export async function onRequest(ctx) {
  const { request, env, params } = ctx;
  const route = (params.path || []).join('/');
  const method = request.method;
  try {
    if (!env.ADMIN_PASSWORD || !env.SESSION_SECRET) return json({ error: '관리자 비밀번호가 아직 설정되지 않았습니다' }, 503);
    await ensure(env);

    // 다른 사이트에서 보내는 요청을 막는다: 쓰기 요청은 우리 화면이 붙이는 머리말이 있어야 한다
    if (method !== 'GET' && request.headers.get('x-tov') !== '1') return json({ error: '잘못된 요청' }, 400);

    if (route === 'login' && method === 'POST') return await login(request, env);
    if (route === 'logout' && method === 'POST') return json({ ok: true }, 200, { 'set-cookie': clearSession() });
    if (!(await isAdmin(request, env))) return json({ error: '로그인이 필요합니다' }, 401);

    if (route === 'me' && method === 'GET') return json({ ok: true });
    if (route === 'all' && method === 'GET') return await all(env);
    if (route === 'save' && method === 'POST') return await save(request, env);
    if (route === 'delete' && method === 'POST') return await remove(request, env);
    if (route === 'settings' && method === 'POST') return await settings(request, env);
    if (route === 'upload' && method === 'POST') return await upload(request, env);
    if (route === 'usage' && method === 'GET') return await usage(env);
    return json({ error: '없는 주소' }, 404);
  } catch (e) {
    return json({ error: e.message || '처리하지 못했습니다' }, 400);
  }
}

async function login(request, env) {
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  const since = Date.now() - FAIL_WINDOW;
  await env.DB.prepare('DELETE FROM login_fail WHERE at < ?').bind(since).run();
  const fails = await env.DB.prepare('SELECT COUNT(*) AS n FROM login_fail WHERE ip = ?').bind(ip).first();
  if (fails.n >= MAX_FAILS) return json({ error: '잠시 후 다시 시도해 주세요 (10분)' }, 429);
  const body = await request.json().catch(() => ({}));
  if (!(await same(body.password || '', env.ADMIN_PASSWORD))) {
    await env.DB.prepare('INSERT INTO login_fail (ip, at) VALUES (?, ?)').bind(ip, Date.now()).run();
    return json({ error: '비밀번호가 맞지 않습니다' }, 401);
  }
  await env.DB.prepare('DELETE FROM login_fail WHERE ip = ?').bind(ip).run();
  return json({ ok: true }, 200, { 'set-cookie': await makeSession(env) });
}

async function all(env) {
  const out = {};
  const s = await env.DB.prepare('SELECT key, value FROM settings').all();
  out.settings = Object.fromEntries(s.results.map((r) => [r.key, r.value]));
  for (const t of Object.keys(TABLES)) {
    const r = await env.DB.prepare(`SELECT * FROM ${t} ORDER BY sort, id DESC`).all();
    out[t] = r.results.map((x) => parseRow(t, x));
  }
  return json(out);
}

async function save(request, env) {
  const { table, row } = await request.json();
  const clean = cleanRow(table, row || {});
  const cols = Object.keys(clean);
  if (!cols.length) throw new Error('저장할 내용이 없습니다');
  const id = row.id == null ? null : Number(row.id);
  if (id) {
    const r = await env.DB.prepare(`UPDATE ${table} SET ${cols.map((c) => c + ' = ?').join(', ')} WHERE id = ?`).bind(...cols.map((c) => clean[c]), id).run();
    if (!r.meta.changes) throw new Error('이미 지워졌거나 없는 항목입니다');
    return json({ ok: true, id });
  }
  const r = await env.DB.prepare(`INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`).bind(...cols.map((c) => clean[c])).run();
  return json({ ok: true, id: r.meta.last_row_id });
}

async function remove(request, env) {
  const { table, id } = await request.json();
  if (!TABLES[table]) throw new Error('알 수 없는 표');
  const n = Number(id);
  if (!Number.isInteger(n)) throw new Error('잘못된 번호');
  if (table === 'categories') {
    const used = await env.DB.prepare('SELECT COUNT(*) AS n FROM products WHERE category_id = ?').bind(n).first();
    if (used.n) throw new Error(`이 종류를 쓰는 물건이 ${used.n}개 있습니다. 물건의 종류를 먼저 바꿔 주세요`);
  }
  const st = [env.DB.prepare(`DELETE FROM ${table} WHERE id = ?`).bind(n)];
  // 지운 항목을 가리키던 연결은 끊는다 (화면에 빈 링크가 남지 않게)
  if (table === 'stories') st.push(env.DB.prepare('UPDATE products SET story_id = NULL WHERE story_id = ?').bind(n));
  if (table === 'products') st.push(env.DB.prepare('UPDATE stories SET product_id = NULL WHERE product_id = ?').bind(n));
  await env.DB.batch(st);
  return json({ ok: true });
}

async function settings(request, env) {
  const { values } = await request.json();
  if (!values || typeof values !== 'object') throw new Error('저장할 내용이 없습니다');
  const known = await env.DB.prepare('SELECT key FROM settings').all();
  const keys = new Set(known.results.map((r) => r.key));
  const st = [];
  for (const [k, v] of Object.entries(values)) {
    if (!keys.has(k)) throw new Error('알 수 없는 설정: ' + k);
    st.push(env.DB.prepare('UPDATE settings SET value = ? WHERE key = ?').bind(String(v ?? '').slice(0, 20000), k));
  }
  if (st.length) await env.DB.batch(st);
  return json({ ok: true });
}

async function upload(request, env) {
  const form = await request.formData();
  const file = form.get('file');
  if (!file || typeof file === 'string') throw new Error('사진 파일이 없습니다');
  const ext = IMG_TYPES[file.type];
  if (!ext) throw new Error('jpg · png · webp 사진만 올릴 수 있습니다');
  if (file.size > MAX_UPLOAD) throw new Error('사진이 너무 큽니다 (8MB 이하)');
  const d = new Date(Date.now() + 9 * 3600e3); // 한국 시간 기준 달 폴더
  const key = `u/${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}/${crypto.randomUUID()}.${ext}`;
  await env.IMG.put(key, file.stream(), { httpMetadata: { contentType: file.type } });
  return json({ ok: true, key });
}

async function usage(env) {
  const out = {};
  for (const t of Object.keys(TABLES)) out[t] = (await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${t}`).first()).n;
  return json(out);
}
