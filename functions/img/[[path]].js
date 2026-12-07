// 관리자가 올린 사진을 R2에서 꺼내 준다. 키는 올릴 때마다 새로 만들어지므로 오래 캐시해도 된다.
export async function onRequestGet({ env, params }) {
  const key = (params.path || []).join('/');
  if (!/^u\/[\w-]+\/[\w-]+\.(jpg|png|webp)$/.test(key)) return new Response('Not found', { status: 404 });
  const obj = await env.IMG.get(key);
  if (!obj) return new Response('Not found', { status: 404 });
  const h = new Headers();
  obj.writeHttpMetadata(h);
  h.set('cache-control', 'public, max-age=31536000, immutable');
  h.set('etag', obj.httpEtag);
  return new Response(obj.body, { headers: h });
}
