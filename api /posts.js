const KEY = 'ramana:nimma-posts:v1';

function getRedisConfig() {
  const url =
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    '';
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    '';
  return { url: url.replace(/\/+$/, ''), token };
}

async function redisCommand(command, ...args) {
  const { url, token } = getRedisConfig();
  if (!url || !token) {
    throw new Error('Missing Upstash Redis REST env variables');
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify([command, ...args]),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    throw new Error(data.error || `Redis request failed (${res.status})`);
  }
  return data.result;
}

function readJsonBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    return req.body.trim() ? JSON.parse(req.body) : {};
  }
  return req.body;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  try {
    if (req.method === 'GET') {
      const raw = await redisCommand('GET', KEY);
      let posts = [];
      if (typeof raw === 'string' && raw.trim()) {
        const parsed = JSON.parse(raw);
        posts = Array.isArray(parsed) ? parsed : [];
      } else if (Array.isArray(raw)) {
        posts = raw;
      }
      return res.status(200).json({ posts });
    }

    if (req.method === 'POST' || req.method === 'PUT') {
      const body = readJsonBody(req);
      const posts = Array.isArray(body?.posts)
        ? body.posts
        : Array.isArray(body)
        ? body
        : null;

      if (!posts) {
        return res.status(400).json({ error: 'Expected { posts: [...] }' });
      }

      await redisCommand('SET', KEY, JSON.stringify(posts));
      return res.status(200).json({ ok: true, count: posts.length });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('api/posts error:', err);
    return res.status(500).json({ error: err.message || 'Server error' });
  }
}
