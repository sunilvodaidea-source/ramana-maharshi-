(() => {
  async function loadPostsFromRedis() {
    const res = await fetch("/api/posts", { cache: "no-store" });
    if (!res.ok) {
      throw new Error("GET /api/posts failed: " + res.status);
    }
    const data = await res.json();
    const posts = Array.isArray(data) ? data : (Array.isArray(data.posts) ? data.posts : []);
    window.cachedPosts = posts;
    try { localStorage.setItem("posts", JSON.stringify(posts)); } catch (_) {}
    console.log("✅ [REDIS LOAD] count:", posts.length);
    return posts;
  }

  async function savePostsToRedis(posts) {
    const list = Array.isArray(posts) ? posts : (window.cachedPosts || []);
    const res = await fetch("/api/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ posts: list }),
      cache: "no-store"
    });
    const text = await res.text();
    if (!res.ok) {
      throw new Error("POST /api/posts failed: " + res.status + " - " + text);
    }
    console.log("✅ [REDIS SAVE] count:", list.length, text);
    return true;
  }

  window.loadPostsFromRedis = loadPostsFromRedis;
  window.savePostsToRedis = savePostsToRedis;
  window.hydratePostsFromApi = loadPostsFromRedis;
  window.savePostsToApi = savePostsToRedis;
})(); 
