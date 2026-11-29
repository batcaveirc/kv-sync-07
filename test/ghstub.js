// Fake GitHub API for tests: records variable writes, and fakes Groq as "none".
require('./groqstub');
const orig = global.fetch;
global.__gh = [];
global.fetch = async (url, opts = {}) => {
  if (String(url).includes('api.github.com')) {
    global.__gh.push({ url: String(url), method: opts.method, body: opts.body });
    process.stdout.write(`[GHSTUB] ${opts.method} ${url} ${(opts.body || '').slice(0, 200)}\n`);
    if (process.env.GH_STUB_STATUS) return { ok: false, status: Number(process.env.GH_STUB_STATUS) };
    return { ok: true, status: 204, json: async () => ({}) };
  }
  return orig(url, opts);
};
