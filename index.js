import { AwsClient } from "aws4fetch";

const allowedTypes = new Set(["video/mp4", "video/webm", "video/quicktime"]);
const corsHeaders = (origin, env) => ({
  "Access-Control-Allow-Origin": origin === env.ALLOWED_ORIGIN ? origin : "null",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
  "Vary": "Origin"
});

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const cors = corsHeaders(origin, env);
    if (request.method === "OPTIONS") return new Response(null, {status: 204, headers: cors});
    const url = new URL(request.url);
    if (origin !== env.ALLOWED_ORIGIN) return Response.json({error: "Origin مجاز نیست."}, {status: 403, headers: cors});
    if (url.pathname !== "/api/upload-url" || request.method !== "POST") {
      return Response.json({error: "مسیر پیدا نشد."}, {status: 404, headers: cors});
    }
    try {
      const body = await request.json();
      const filename = String(body.filename || "video").slice(0, 180);
      const contentType = String(body.contentType || "");
      const size = Number(body.size);
      const maxBytes = Number(env.MAX_UPLOAD_BYTES || 524288000);
      if (!allowedTypes.has(contentType)) return Response.json({error: "فرمت فایل مجاز نیست."}, {status: 400, headers: cors});
      if (!Number.isFinite(size) || size <= 0 || size > maxBytes) return Response.json({error: "حجم فایل مجاز نیست."}, {status: 400, headers: cors});

      const safeName = filename.normalize("NFKC").replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100) || "video";
      const key = `${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}-${safeName}`;
      const accountId = env.R2_ACCOUNT_ID;
      const bucket = env.R2_BUCKET_NAME || "atinama-videos";
      const endpoint = `https://${accountId}.r2.cloudflarestorage.com/${bucket}/${key.split("/").map(encodeURIComponent).join("/")}`;
      const client = new AwsClient({
        accessKeyId: env.R2_ACCESS_KEY_ID,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY,
        service: "s3",
        region: "auto"
      });
      const signed = await client.sign(endpoint, {
        method: "PUT",
        aws: {signQuery: true, expires: 600},
        headers: {"Content-Type": contentType}
      });
      const publicBase = env.PUBLIC_BASE_URL.replace(/\/+$/, "");
      return Response.json({
        uploadUrl: signed.url,
        publicUrl: `${publicBase}/${key.split("/").map(encodeURIComponent).join("/")}`
      }, {headers: {...cors, "Cache-Control": "no-store"}});
    } catch (error) {
      return Response.json({error: "خطا در ساخت لینک آپلود."}, {status: 500, headers: cors});
    }
  }
};