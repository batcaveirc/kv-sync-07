// Fake Cloudflare / Groq voice / Litterbox for tests; Groq chat answers "none".
require('./groqstub');
const orig = global.fetch;
global.fetch = async (url, o = {}) => {
  const u = String(url);
  if (u.includes('api.cloudflare.com')) return { ok: true, status: 200, json: async () => ({ result: { image: Buffer.from('JPG').toString('base64') } }) };
  if (u.includes('/audio/speech')) return { ok: true, status: 200, arrayBuffer: async () => new Uint8Array(400).buffer };
  // The room's file service (tus): never upload test bytes to the real one.
  if (u.includes('kiwiirc.hybridirc.com/files')) return (o.method === 'POST')
    ? { ok: true, status: 201, headers: new Headers({ location: 'https://kiwiirc.hybridirc.com/files/abc123' }) }
    : { ok: true, status: 204, headers: new Headers() };
  if (u.includes('litterbox')) return { ok: true, status: 200, text: async () => 'https://litter.catbox.moe/zz9.jpg' };
  return orig(url, o);
};
