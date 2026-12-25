export default async function handler(req, res) {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  const key = "ramana:nimma-posts";

  if (!url || !token) {
    return res.status(500).json({ error: "Missing Upstash env vars" });
  }

  try {
    if (req.method === "GET") {
      const r = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(["GET", key]),
      });

      const rawText = await r.text();
      if (!r.ok) {
        return res.status(502).json({ error: "Upstash HTTP error", status: r.status, detail: rawText.slice(0, 200) });
      }

      const data = JSON.parse(rawText);
      let posts = [];
      if (Array.isArray(data.result)) {
        posts = data.result;
      } else if (typeof data.result === "string" && data.result) {
        try {
          posts = JSON.parse(data.result);
        } catch {
          posts = [];
        }
      }
      return res.status(200).json({ posts });
    }

    if (req.method === "POST") {
      const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
      const posts = Array.isArray(body.posts) ? body.posts : [];

      const r = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(["SET", key, JSON.stringify(posts)]),
      });

      const rawText = await r.text();
      if (!r.ok) {
        return res.status(502).json({ error: "Upstash SET failed", status: r.status, detail: rawText.slice(0, 200) });
      }

      const data = JSON.parse(rawText);
      return res.status(200).json({ ok: data?.result === "OK", count: posts.length });
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    return res.status(500).json({ error: "Redis proxy error", detail: String(err?.message || err) });
  }
}
