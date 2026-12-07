// Cloudflare Pages Function: single entry point for /api/*.
import { ApiError, errorResponse, type Env } from "../../server/core";
import { ROUTES } from "../../server/routes";

export const onRequest: PagesFunction<Env> = async (context) => {
  const url = new URL(context.request.url);
  const path = url.pathname.replace(/^\/api\/?/, "").replace(/\/+$/, "");
  const method = context.request.method.toUpperCase();
  if (method === "OPTIONS") {
    return new Response(null, { status: 204, headers: { allow: "GET, POST, DELETE, OPTIONS" } });
  }
  try {
    const route = ROUTES[path];
    if (!route) throw new ApiError(404, "not_found", `Unknown API route /api/${path}`);
    const handler = route[method as "GET" | "POST" | "DELETE"];
    if (!handler) throw new ApiError(405, "method_not_allowed", `Method ${method} is not allowed for /api/${path}`);
    // Same-origin guard for state-changing requests (no cookies are used, but this blocks cross-site abuse of AI quota).
    if (method !== "GET") {
      const origin = context.request.headers.get("origin");
      if (origin && new URL(origin).host !== url.host) throw new ApiError(403, "forbidden_origin", "Cross-origin requests are not allowed.");
    }
    return await handler({ env: context.env, request: context.request, url, waitUntil: (p) => context.waitUntil(p) });
  } catch (err) {
    return errorResponse(err);
  }
};


