// 공개 데이터 한 번에: 설정·종류·물건·이야기·프로젝트 (숨김·비공개 제외)
import { ensure, parseRow } from '../../src/db.js';
import { json } from '../../src/http.js';

export async function onRequestGet({ env }) {
  await ensure(env);
  const q = (sql) => env.DB.prepare(sql).all().then((r) => r.results);
  const [settings, categories, products, stories, projects] = await Promise.all([
    q('SELECT key, value FROM settings'),
    q('SELECT id, name FROM categories ORDER BY sort, id'),
    q("SELECT id, name, category_id, price, status, summary, description, size, care, shipping, exchange, images, story_id FROM products WHERE status != 'hidden' ORDER BY sort, id DESC"),
    q('SELECT id, kind, title, date, author, photographer, cover, intro, quote, steps, product_id, featured FROM stories WHERE published = 1 ORDER BY sort, id DESC'),
    q('SELECT id, type, title, period, place, image, body FROM projects WHERE published = 1 ORDER BY sort, id DESC'),
  ]);
  const s = {};
  for (const r of settings) s[r.key] = r.value;
  return json({
    settings: s, categories,
    products: products.map((r) => parseRow('products', r)),
    stories: stories.map((r) => parseRow('stories', r)),
    projects: projects.map((r) => parseRow('projects', r)),
  }, 200, { 'cache-control': 'public, max-age=30' });
}
