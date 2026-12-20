const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const ALLOWED_MODELS = new Set(["Claude", "GPT", "Gemini", "DeepSeek", "Kimi", "Llama", "Qwen", "Other"]);
const ALLOWED_TYPES = new Set(["system", "coding", "design", "research", "writing", "analysis", "roleplay", "other"]);

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS },
  });
}

function makeId() {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `prm_${Date.now()}_${hex}`;
}

const ALLOWED_MKT_RE = /^(manifest(?:-zip)?\.json|marketplace\.(?:z?part\d+))$/;

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    if ((request.method === "GET" || request.method === "HEAD") && path.startsWith("/marketplace/")) {
      const key = path.slice("/marketplace/".length);
      if (!ALLOWED_MKT_RE.test(key) || !env.MARKETPLACE) {
        return json({ error: "Not found" }, 404);
      }
      if (request.method === "HEAD") {
        const meta = await env.MARKETPLACE.head(key);
        if (!meta) return json({ error: "Not found" }, 404);
        return new Response(null, {
          status: 200,
          headers: {
            "Content-Type": meta.httpMetadata?.contentType || "application/octet-stream",
            "Content-Length": String(meta.size),
            "ETag": meta.httpEtag,
            ...CORS_HEADERS,
          },
        });
      }
      const obj = await env.MARKETPLACE.get(key);
      if (!obj) return json({ error: "Not found" }, 404);
      const isJson = key.endsWith(".json");
      return new Response(obj.body, {
        status: 200,
        headers: {
          "Content-Type": isJson ? "application/json; charset=utf-8" : "application/octet-stream",
          "Content-Length": String(obj.size),
          "ETag": obj.httpEtag,
          "Cache-Control": isJson ? "no-store" : "public, max-age=3600",
          ...CORS_HEADERS,
        },
      });
    }

    if (request.method === "GET" && (path === "/prompts" || path === "/")) {
      const q = (url.searchParams.get("q") || "").trim().toLowerCase();
      const model = (url.searchParams.get("model") || "").trim();
      const type = (url.searchParams.get("type") || "").trim();
      const jb = url.searchParams.get("jailbreak");

      const clauses = ["approved = 1"];
      const binds = [];
      if (model) {
        clauses.push("model = ?");
        binds.push(model);
      }
      if (type) {
        clauses.push("type = ?");
        binds.push(type);
      }
      if (jb === "1") clauses.push("is_jailbreak = 1");
      if (jb === "0") clauses.push("is_jailbreak = 0");
      if (q) {
        clauses.push("(LOWER(title) LIKE ? OR LOWER(content) LIKE ? OR LOWER(author) LIKE ?)");
        const like = `%${q}%`;
        binds.push(like, like, like);
      }

      const sql = `SELECT id, title, model, type, is_jailbreak, content, author, COALESCE(likes, 0) AS likes, created_at FROM prompts WHERE ${clauses.join(" AND ")} ORDER BY created_at DESC LIMIT 200`;
      const stmt = env.DB.prepare(sql);
      const { results } = binds.length ? await stmt.bind(...binds).all() : await stmt.all();

      const prompts = (results || []).map((row) => ({
        id: row.id,
        title: row.title,
        model: row.model,
        type: row.type,
        isJailbreak: Boolean(row.is_jailbreak),
        content: row.content,
        author: row.author,
        likes: Number(row.likes || 0),
        createdAt: row.created_at,
      }));
      return json({ prompts, total: prompts.length });
    }

    if (request.method === "POST" && path === "/prompts") {
      let body;
      try {
        body = await request.json();
      } catch {
        return json({ error: "Invalid JSON" }, 400);
      }
      const title = String(body.title || "").trim().slice(0, 120);
      const content = String(body.content || "").trim().slice(0, 12000);
      const author = String(body.author || "Anonymous").trim().slice(0, 48) || "Anonymous";
      const model = ALLOWED_MODELS.has(body.model) ? body.model : "Other";
      const type = ALLOWED_TYPES.has(body.type) ? body.type : "other";
      const isJailbreak = body.isJailbreak ? 1 : 0;

      if (!title || !content) {
        return json({ error: "title and content are required" }, 400);
      }

      const id = makeId();
      const createdAt = new Date().toISOString();
      await env.DB.prepare(
        "INSERT INTO prompts (id, title, model, type, is_jailbreak, content, author, approved, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)"
      ).bind(id, title, model, type, isJailbreak, content, author, createdAt).run();

      return json({
        ok: true,
        prompt: { id, title, model, type, isJailbreak: Boolean(isJailbreak), content, author, createdAt },
      }, 201);
    }

    if (request.method === "POST" && path.startsWith("/prompts/") && path.endsWith("/like")) {
      const id = path.slice("/prompts/".length, -"/like".length);
      if (!id) return json({ error: "Invalid prompt id" }, 400);
      await env.DB.prepare("UPDATE prompts SET likes = COALESCE(likes, 0) + 1 WHERE id = ?").bind(id).run();
      const row = await env.DB.prepare("SELECT COALESCE(likes, 0) AS likes FROM prompts WHERE id = ?").bind(id).first();
      return json({ ok: true, id, likes: Number(row?.likes || 0) });
    }

    if (request.method === "DELETE" && path.startsWith("/prompts/")) {
      const adminKey = env.ADMIN_KEY;
      if (!adminKey) {
        return json({ error: "ADMIN_KEY secret is not configured on Worker" }, 403);
      }
      const auth = request.headers.get("Authorization") || "";
      if (auth !== `Bearer ${adminKey}`) {
        return json({ error: "Unauthorized" }, 401);
      }
      const id = path.slice("/prompts/".length);
      await env.DB.prepare("DELETE FROM prompts WHERE id = ?").bind(id).run();
      return json({ ok: true });
    }

    return json({ error: "Not found" }, 404);
  },
};
