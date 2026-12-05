import { createClient } from "npm:@supabase/supabase-js@2";
import {
  getProjectImagePath,
  matchesImageSignature,
} from "./imageValidation.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-admin-token",
  "Access-Control-Expose-Headers": "Retry-After",
};

const json = (
  body: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      ...extraHeaders,
    },
  });

const supabase = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
);

const ADMIN_USERNAME = Deno.env.get("ADMIN_USERNAME") ?? "";
const ADMIN_PASSWORD_HASH = Deno.env.get("ADMIN_PASSWORD_HASH") ?? "";
const SESSION_SECRET = Deno.env.get("ADMIN_SESSION_SECRET") ?? "";
const SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const MAX_PROJECT_IMAGE_BYTES = 20 * 1024 * 1024;

const enc = new TextEncoder();

// ---------- crypto helpers ----------
const b64 = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf)));
const b64url = (buf: ArrayBuffer | Uint8Array) =>
  b64(buf).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

const safeEqual = (a: string, b: string) => {
  const x = enc.encode(a), y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  }
  return diff === 0;
};

async function verifyPassword(password: string): Promise<boolean> {
  const [algo, iterStr, saltB64, hashB64] = ADMIN_PASSWORD_HASH.split("$");
  if (algo !== "pbkdf2_sha256" || !iterStr || !saltB64 || !hashB64) {
    return false;
  }
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: fromB64(saltB64),
      iterations: Number(iterStr),
    },
    key,
    256,
  );
  return safeEqual(b64(bits), hashB64);
}

const hasValidPasswordHash = () => {
  try {
    const [algo, iterStr, saltB64, hashB64, extra] = ADMIN_PASSWORD_HASH.split(
      "$",
    );
    const iterations = Number(iterStr);
    if (
      extra !== undefined || algo !== "pbkdf2_sha256" ||
      !Number.isInteger(iterations) || iterations < 100000 ||
      iterations > 1000000
    ) return false;
    return fromB64(saltB64).length >= 16 && fromB64(hashB64).length === 32;
  } catch {
    return false;
  }
};

async function hmac(data: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(SESSION_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return b64url(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}

async function issueToken() {
  const payload = b64url(
    enc.encode(
      JSON.stringify({ sub: "admin", exp: Date.now() + SESSION_TTL_MS }),
    ),
  );
  return `${payload}.${await hmac(payload)}`;
}

async function verifyToken(token: string | null) {
  if (!token || !SESSION_SECRET) return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;
  if (!safeEqual(await hmac(payload), sig)) return false;
  try {
    const data = JSON.parse(
      atob(payload.replace(/-/g, "+").replace(/_/g, "/")),
    );
    return data.sub === "admin" && typeof data.exp === "number" &&
      data.exp > Date.now();
  } catch {
    return false;
  }
}

// ---------- persistent rate limiting (shared across function instances) ----------
const clientIp = (req: Request) =>
  (req.headers.get("cf-connecting-ip") ?? req.headers.get("x-real-ip") ??
    req.headers.get("x-forwarded-for") ?? "")
    .split(",")[0].trim().slice(0, 64) || "unknown";

async function enforceRateLimit(
  scope: string,
  subject: string,
  maxRequests: number,
  windowSeconds: number,
) {
  const bucketKey = await hmac(`rate-limit:${scope}:${subject}`);
  const { data, error } = await supabase.rpc("consume_edge_rate_limit", {
    p_bucket_key: bucketKey,
    p_limit_count: maxRequests,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error("Rate limit check failed", error);
    return fail(
      "Rate limiting is temporarily unavailable. Please try again shortly.",
      503,
    );
  }

  const result = Array.isArray(data) ? data[0] : data;
  if (!result || typeof result.allowed !== "boolean") {
    console.error("Rate limit check returned an invalid result");
    return fail(
      "Rate limiting is temporarily unavailable. Please try again shortly.",
      503,
    );
  }
  if (!result.allowed) {
    const retryAfter = Math.max(
      1,
      Number(result.retry_after_seconds) || windowSeconds,
    );
    return json({ error: "Too many requests. Please try again later." }, 429, {
      "Retry-After": String(retryAfter),
    });
  }
  return null;
}

// ---------- input helpers ----------
const str = (
  v: unknown,
  max = 5000,
) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const int = (v: unknown, min: number, max: number, def: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};
const strArr = (v: unknown, maxItems: number, maxLen: number) =>
  Array.isArray(v)
    ? v.filter((t) => typeof t === "string" && t.trim()).slice(0, maxItems).map(
      (t: string) => t.trim().slice(0, maxLen),
    )
    : [];
type HomeFaqInput = { question?: unknown; answer?: unknown };
const isSafeUrl = (u: string) => !u || /^https?:\/\//i.test(u);
const isSafeResumeUrl = (u: string) =>
  isSafeUrl(u) || /^\/[a-z0-9/_-]+\.pdf(?:[?#][^\s]*)?$/i.test(u);
const isSafeColor = (c: string) =>
  /^(hsl\(\s*\d{1,3}(\.\d+)?\s+\d{1,3}%\s+\d{1,3}%\s*\)|#[0-9a-f]{3,8})$/i.test(
    c,
  );
const isProjectImagePath = (path: string) =>
  /^\d+-[0-9a-f-]{36}\.(png|jpg|webp|gif|avif)$/i.test(path);
const isStagedUploadPath = (path: string) =>
  /^\d+-[0-9a-f-]{36}\.(png|jpg|webp|gif|avif|pdf)$/i.test(path);
const isImageContentType = (contentType: string) =>
  /^image\/(png|jpe?g|webp|gif|avif)$/.test(contentType);
const isAllowedUploadType = (contentType: string) =>
  isImageContentType(contentType) || contentType === "application/pdf";
const matchesUploadSignature = (bytes: Uint8Array, contentType: string) =>
  isImageContentType(contentType)
    ? matchesImageSignature(bytes, contentType)
    : contentType === "application/pdf" &&
      new TextDecoder().decode(bytes.subarray(0, 5)) === "%PDF-";
const matchesUploadExtension = (path: string, contentType: string) => {
  const extension = path.split(".").pop()?.toLowerCase();
  return contentType === "application/pdf"
    ? extension === "pdf"
    : isImageContentType(contentType) && extension === contentType.split("/")[1].replace("jpeg", "jpg");
};

async function cleanupExpiredStagedImages() {
  const bucket = supabase.storage.from("project-image-staging");
  const expiredBefore = Date.now() - 24 * 60 * 60 * 1000;
  const expired: string[] = [];
  for (let offset = 0;; offset += 100) {
    const { data, error } = await bucket.list("", {
      limit: 100,
      offset,
      sortBy: { column: "name", order: "asc" },
    });
    if (error) throw error;
    for (const item of data ?? []) {
      const match = /^(\d+)-[0-9a-f-]{36}\.(png|jpg|webp|gif|avif|pdf)$/i.exec(
        item.name,
      );
      if (match && Number(match[1]) < expiredBefore) expired.push(item.name);
    }
    if (!data || data.length < 100) break;
  }
  for (let i = 0; i < expired.length; i += 100) {
    const { error } = await bucket.remove(expired.slice(i, i + 100));
    if (error) throw error;
  }
}

const fail = (msg: string, status = 500, err?: unknown) => {
  if (err) console.error(msg, err);
  return json({ error: msg }, status);
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== "POST") return fail("Method not allowed", 405);

  try {
    const contentType = req.headers.get("content-type") ?? "";

    // ---------- login ----------
    if (contentType.includes("application/json")) {
      const peek = await req.clone().json().catch(() => ({}));
      if (peek?.action === "login_status") {
        return json({
          ready: ADMIN_USERNAME.length > 0 && hasValidPasswordHash() &&
            SESSION_SECRET.length >= 32,
        });
      }
      if (peek?.action === "login") {
        const ip = clientIp(req);
        const username = str(peek.username, 100);
        const ipLimit = await enforceRateLimit(
          "admin-login-ip",
          ip,
          40,
          15 * 60,
        );
        if (ipLimit) return ipLimit;
        const accountLimit = await enforceRateLimit(
          "admin-login-account",
          username.toLowerCase() || "empty",
          8,
          15 * 60,
        );
        if (accountLimit) return accountLimit;

        const password = typeof peek.password === "string"
          ? peek.password.slice(0, 200)
          : "";
        const ok = ADMIN_USERNAME.length > 0 &&
          safeEqual(username, ADMIN_USERNAME) &&
          (await verifyPassword(password));

        if (!ok) {
          await new Promise((r) => setTimeout(r, 800));
          return fail("Invalid credentials", 401);
        }
        return json({ token: await issueToken(), expiresIn: SESSION_TTL_MS });
      }
    }

    // ---------- everything else requires a valid session ----------
    if (!(await verifyToken(req.headers.get("x-admin-token")))) {
      return fail("Unauthorized", 401);
    }
    const sessionLimit = await enforceRateLimit(
      "admin-session",
      "admin",
      300,
      10 * 60,
    );
    if (sessionLimit) return sessionLimit;

    if (contentType.includes("multipart/form-data")) {
      const uploadLimit = await enforceRateLimit(
        "admin-image-upload",
        "admin",
        60,
        60 * 60,
      );
      if (uploadLimit) return uploadLimit;
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) return fail("No file provided", 400);
      if (file.size > 5 * 1024 * 1024) {
        return fail("File too large (max 5MB)", 400);
      }
      if (!isImageContentType(file.type)) {
        return fail("Only PNG, JPG, WEBP, GIF or AVIF images are allowed", 400);
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (!matchesImageSignature(bytes, file.type)) {
        return fail(
          "The file contents do not match an allowed image type",
          400,
        );
      }

      const ext = file.type.split("/")[1].replace("jpeg", "jpg");
      const fileName = `${Date.now()}-${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage
        .from("project-images")
        .upload(fileName, bytes, { contentType: file.type });
      if (error) return fail("Upload failed", 500, error);
      const { data } = supabase.storage.from("project-images").getPublicUrl(
        fileName,
      );
      return json({ url: data.publicUrl });
    }

    const body = await req.json();
    const action = str(body?.action, 30);

    switch (action) {
      case "verify":
        return json({ success: true });

      case "create_image_upload": {
        const uploadLimit = await enforceRateLimit(
          "admin-image-upload",
          "admin",
          60,
          60 * 60,
        );
        if (uploadLimit) return uploadLimit;

        const contentType = str(body?.contentType, 100);
        const isResume = contentType === "application/pdf";
        const fileSize = Number(body?.fileSize);
        if (
          !Number.isInteger(fileSize) || fileSize < 1 ||
          fileSize > (isResume ? 10 * 1024 * 1024 : MAX_PROJECT_IMAGE_BYTES)
        ) {
          return fail(isResume ? "Resume is too large or empty (maximum 10 MB)" : "Image is too large or empty (maximum 20 MB)", 400);
        }
        if (!isAllowedUploadType(contentType)) {
          return fail(
            "Only PDF resumes and PNG, JPG, WEBP, GIF or AVIF images are allowed",
            400,
          );
        }

        try {
          await cleanupExpiredStagedImages();
        } catch (cleanupError) {
          console.error(
            "Could not clean up expired staged project images",
            cleanupError,
          );
        }

        const extension = isResume ? "pdf" : contentType.split("/")[1].replace("jpeg", "jpg");
        const path = `${Date.now()}-${crypto.randomUUID()}.${extension}`;
        const { data, error } = await supabase.storage.from(
          "project-image-staging",
        ).createSignedUploadUrl(path);
        if (error || !data) {
          return fail("Could not prepare image upload", 500, error);
        }
        return json({ path: data.path, token: data.token });
      }

      case "cancel_image_upload": {
        const path = str(body?.path, 120);
        if (!isStagedUploadPath(path)) {
          return fail("Invalid upload path", 400);
        }
        const { error } = await supabase.storage.from("project-image-staging")
          .remove([path]);
        if (error) {
          return fail("Could not cancel the staged image upload", 500, error);
        }
        return json({ success: true });
      }

      case "finalize_image_upload": {
        const finalizeLimit = await enforceRateLimit(
          "admin-image-finalize",
          "admin",
          60,
          60 * 60,
        );
        if (finalizeLimit) return finalizeLimit;
        const path = str(body?.path, 120);
        const contentType = str(body?.contentType, 100);
        if (!isStagedUploadPath(path) || !isAllowedUploadType(contentType) || !matchesUploadExtension(path, contentType)) {
          return fail("Invalid file upload", 400);
        }
        const isResume = contentType === "application/pdf";
        const maxFileBytes = isResume ? 10 * 1024 * 1024 : MAX_PROJECT_IMAGE_BYTES;

        const staging = supabase.storage.from("project-image-staging");
        const { data: stagedFile, error: downloadError } = await staging
          .download(path);
        if (!stagedFile || downloadError) {
          // Make finalization safe to retry if the public copy succeeded but its response was lost.
          const { data: existingFile } = await supabase.storage.from(
            "project-images",
          ).download(path);
          if (existingFile && existingFile.size <= maxFileBytes) {
            const existingBytes = new Uint8Array(
              await existingFile.arrayBuffer(),
            );
            if (matchesUploadSignature(existingBytes, contentType)) {
              const { data } = supabase.storage.from("project-images")
                .getPublicUrl(path);
              return json({ url: data.publicUrl });
            }
          }
          return fail(
            "Uploaded image could not be found. Please upload it again.",
            400,
          );
        }

        if (stagedFile.size < 1 || stagedFile.size > maxFileBytes) {
          await staging.remove([path]);
          return fail(isResume ? "Resume is empty or exceeds the 10 MB limit" : "Image is empty or exceeds the 20 MB limit", 400);
        }

        const bytes = new Uint8Array(await stagedFile.arrayBuffer());
        if (!matchesUploadSignature(bytes, contentType)) {
          await staging.remove([path]);
          return fail(
            "The file contents do not match the selected file type",
            400,
          );
        }

        const { error: publicUploadError } = await supabase.storage.from(
          "project-images",
        ).upload(path, bytes, {
          contentType,
          cacheControl: "3600",
          upsert: false,
        });
        if (publicUploadError) {
          return fail(
            "Could not publish the validated image",
            500,
            publicUploadError,
          );
        }

        const { error: cleanupError } = await staging.remove([path]);
        if (cleanupError) {
          console.error("Could not remove staged project image", cleanupError);
        }
        const { data } = supabase.storage.from("project-images").getPublicUrl(
          path,
        );
        return json({ url: data.publicUrl });
      }

      case "project_images_cleanup": {
        const paths = strArr(body?.paths, 30, 120);
        if (
          paths.length === 0 || paths.some((path) => !isProjectImagePath(path))
        ) {
          return fail("Invalid project image paths", 400);
        }
        const { error } = await supabase.storage.from("project-images").remove(
          paths,
        );
        if (error) {
          return fail("Could not clean up uploaded images", 500, error);
        }
        return json({ success: true });
      }

      // ----- projects -----
      case "project_create":
      case "project_update": {
        const p = body?.project ?? {};
        const title = str(p.title, 200);
        const description = str(p.description, 2000);
        if (!title || !description) {
          return fail("Title and description are required", 400);
        }
        const live_url = str(p.live_url, 500);
        const github_url = str(p.github_url, 500);
        const video_url = str(p.video_url, 1500);
        if (
          !isSafeUrl(live_url) || !isSafeUrl(github_url) ||
          !isSafeUrl(video_url)
        ) return fail("Links must start with http:// or https://", 400);
        const slug = (str(p.slug, 200) || title).toLowerCase().replace(
          /[^a-z0-9]+/g,
          "-",
        ).replace(/(^-|-$)/g, "");
        if (!slug) return fail("Invalid slug", 400);
        const detail_content = p.detail_content ?? {};
        if (
          !detail_content || typeof detail_content !== "object" ||
          Array.isArray(detail_content) ||
          JSON.stringify(detail_content).length > 60000
        ) {
          return fail(
            "Project detail content must be a JSON object under 60 KB",
            400,
          );
        }

        const payload = {
          title,
          description,
          slug,
          detailed_description: str(p.detailed_description, 20000) || null,
          detail_content,
          live_url: live_url || null,
          github_url: github_url || null,
          video_url: video_url || null,
          tech_stack: strArr(p.tech_stack, 40, 60),
          images: strArr(p.images, 30, 1000).filter(isSafeUrl),
          sort_order: int(p.sort_order, -100000, 100000, 0),
        };

        let previousImages: string[] = [];
        if (action === "project_update") {
          const projectId = str(body?.id, 100);
          if (!projectId) return fail("Invalid project", 400);
          const { data: previousProject, error: previousError } = await supabase
            .from("projects")
            .select("images")
            .eq("id", projectId)
            .maybeSingle();
          if (previousError) {
            return fail(
              "Could not verify the existing project",
              500,
              previousError,
            );
          }
          if (!previousProject) {
            return fail(
              "Project no longer exists. Refresh the list and try again.",
              404,
            );
          }
          previousImages = strArr(previousProject.images, 30, 1000);
        }

        const result = action === "project_create"
          ? await supabase.from("projects").insert(payload)
          : await supabase.from("projects").update(payload).eq(
            "id",
            str(body?.id, 100),
          ).select("id").maybeSingle();
        const { error } = result;
        if (error) {
          if (
            (error as { code?: string }).code === "42703" &&
            /video_url/i.test(error.message)
          ) {
            return fail(
              "The Supabase projects table is missing video_url. Apply supabase/migrations/20261029103000_add_project_video_url.sql before saving projects.",
              500,
            );
          }
          if ((error as { code?: string }).code === "23505") {
            return fail(
              "That URL slug is already used by another project",
              400,
            );
          }
          return fail("Could not save project", 500, error);
        }
        if (action === "project_update" && !result.data) {
          return fail(
            "Project no longer exists. Refresh the list and try again.",
            404,
          );
        }

        const retainedImageUrls = new Set(payload.images);
        const removedPaths = Array.from(
          new Set(
            previousImages
              .filter((url) => !retainedImageUrls.has(url))
              .map(getProjectImagePath)
              .filter((path): path is string => Boolean(path)),
          ),
        );
        if (removedPaths.length > 0) {
          const { error: removeError } = await supabase.storage.from(
            "project-images",
          ).remove(removedPaths);
          if (removeError) {
            console.error(
              "Could not remove replaced project images",
              removeError,
            );
            return json({
              success: true,
              warning:
                "Project saved, but one or more removed images could not be deleted from storage.",
              removedPaths,
            });
          }
        }
        return json({ success: true });
      }
      case "project_delete": {
        const projectId = str(body?.id, 100);
        if (!projectId) return fail("Invalid project", 400);
        const { data: previousProject, error: previousError } = await supabase
          .from("projects")
          .select("images")
          .eq("id", projectId)
          .maybeSingle();
        if (previousError) {
          return fail(
            "Could not verify the existing project",
            500,
            previousError,
          );
        }
        if (!previousProject) {
          return fail(
            "Project no longer exists. Refresh the list and try again.",
            404,
          );
        }

        const { data, error } = await supabase.from("projects").delete().eq(
          "id",
          projectId,
        ).select("id").maybeSingle();
        if (error) return fail("Delete failed", 500, error);
        if (!data) {
          return fail(
            "Project no longer exists. Refresh the list and try again.",
            404,
          );
        }

        const removedPaths = Array.from(
          new Set(
            strArr(previousProject.images, 30, 1000)
              .map(getProjectImagePath)
              .filter((path): path is string => Boolean(path)),
          ),
        );
        if (removedPaths.length > 0) {
          const { error: removeError } = await supabase.storage.from(
            "project-images",
          ).remove(removedPaths);
          if (removeError) {
            console.error(
              "Could not remove project images after project deletion",
              removeError,
            );
            return json({
              success: true,
              warning:
                "Project deleted, but one or more associated images could not be deleted from storage.",
              removedPaths,
            });
          }
        }
        return json({ success: true });
      }

      // ----- skills -----
      case "skill_category_create": {
        const name = str(body?.name, 80).trim();
        if (!name) return fail("Category name is required", 400);
        const { data, error } = await supabase.from("skill_categories").insert({
          name,
          sort_order: int(body?.sort_order, -100000, 100000, 0),
        }).select("id, name, sort_order").single();
        if ((error as { code?: string } | null)?.code === "23505") {
          return fail("That category already exists", 400);
        }
        if (error) return fail("Could not create category", 500, error);
        return json({ success: true, category: data });
      }
      case "skill_create":
      case "skill_update": {
        const s = body?.skill ?? {};
        const name = str(s.name, 80);
        if (!name) return fail("Skill name is required", 400);
        const color = str(s.color, 60) || "hsl(174 72% 56%)";
        if (!isSafeColor(color)) return fail("Invalid color", 400);
        const payload = {
          name,
          percentage: int(s.percentage, 0, 100, 80),
          color,
          category: str(s.category, 80) || "Frontend Development",
          featured: Boolean(s.featured),
          sort_order: int(s.sort_order, -100000, 100000, 0),
        };
        const result = action === "skill_create"
          ? await supabase.from("skills").insert(payload)
          : await supabase.from("skills").update(payload).eq(
            "id",
            str(body?.id, 100),
          ).select("id").maybeSingle();
        const { error } = result;
        if (error) return fail("Could not save skill", 500, error);
        if (action === "skill_update" && !result.data) {
          return fail(
            "Skill no longer exists. Refresh the list and try again.",
            404,
          );
        }
        return json({ success: true });
      }
      case "skill_delete": {
        const { data, error } = await supabase.from("skills").delete().eq(
          "id",
          str(body?.id, 100),
        ).select("id").maybeSingle();
        if (error) return fail("Delete failed", 500, error);
        if (!data) {
          return fail(
            "Skill no longer exists. Refresh the list and try again.",
            404,
          );
        }
        return json({ success: true });
      }

      // ----- homepage & about settings -----
      case "settings_update": {
        const s = body?.settings ?? {};
        const name = str(s.name, 100);
        if (!name) return fail("Name is required", 400);
        const github_url = str(s.github_url, 500);
        const linkedin_url = str(s.linkedin_url, 500);
        const linkedin_banner_url = str(s.linkedin_banner_url, 1000);
        const profile_image = str(s.profile_image, 1000);
        const resume_url = typeof s.resume_url === "string"
          ? str(s.resume_url, 1000)
          : undefined;
        if (
          !isSafeUrl(github_url) || !isSafeUrl(linkedin_url) ||
          !isSafeUrl(profile_image) || !isSafeUrl(linkedin_banner_url) ||
          (resume_url !== undefined && !isSafeResumeUrl(resume_url))
        ) {
          return fail("Links must start with http:// or https://", 400);
        }

        // ----- about page content (optional; only validate/update when provided) -----
        let about_payload: Record<string, unknown> | undefined;
        if (s.about && typeof s.about === "object") {
          const a = s.about as Record<string, unknown>;
          const strList = (v: unknown, maxItems: number, maxLen: number) =>
            Array.isArray(v)
              ? v.filter((t) => typeof t === "string" && t.trim()).slice(
                0,
                maxItems,
              ).map((t: string) => t.trim().slice(0, maxLen))
              : [];
          const education = Array.isArray(a.education)
            ? (a.education as Record<string, unknown>[])
              .filter((e) => str(e?.title, 200))
              .slice(0, 20)
              .map((e) => ({
                title: str(e?.title, 200),
                school: str(e?.school, 200),
                period: str(e?.period, 100),
              }))
            : [];
          about_payload = {
            heading: str(a.heading, 100) || "About Me",
            subtitle: str(a.subtitle, 200),
            whoTitle: str(a.whoTitle, 100) || "Who I Am",
            paragraphs: strList(a.paragraphs, 10, 2000),
            location: str(a.location, 200),
            email: str(a.email, 200),
            phone: str(a.phone, 60),
            educationTitle: str(a.educationTitle, 100) || "Education",
            education,
            goalsTitle: str(a.goalsTitle, 100) || "My Goals",
            goals: strList(a.goals, 20, 300),
            languagesTitle: str(a.languagesTitle, 100) || "Languages",
            languages: strList(a.languages, 12, 60),
          };
        }

        const update: Record<string, unknown> = {
          name,
          badge: str(s.badge, 100),
          tagline: str(s.tagline, 200),
          intro: str(s.intro, 2000),
          github_url,
          linkedin_url,
          linkedin_banner_url: linkedin_banner_url || null,
          profile_image: profile_image || null,
          updated_at: new Date().toISOString(),
        };
        if (resume_url !== undefined) update.resume_url = resume_url || "/Daniyal_Asif_CV.pdf";
        if (Array.isArray(s.social_profiles)) {
          if (s.social_profiles.length > 20 || JSON.stringify(s.social_profiles).length > 50000) {
            return fail("Profile list is too large", 400);
          }
          const socialProfiles = s.social_profiles as Record<string, unknown>[];
          if (socialProfiles.some((item) =>
            !item || typeof item.id !== "string" || typeof item.platform !== "string" ||
            typeof item.name !== "string" || typeof item.url !== "string" ||
            typeof item.description !== "string" || typeof item.image_url !== "string"
          )) return fail("Each profile needs valid text fields", 400);
          const safeProfiles = socialProfiles.map((item) => ({
            id: str(item.id, 100),
            platform: str(item.platform, 60),
            name: str(item.name, 100),
            url: str(item.url, 500),
            description: str(item.description, 300),
            image_url: str(item.image_url, 1000),
          }));
          if (safeProfiles.some((item) =>
            !item.id || !item.platform || !item.name || !item.url ||
            !isSafeUrl(item.url) || !isSafeUrl(item.image_url)
          )) return fail("Profile links must use http:// or https://", 400);
          update.social_profiles = safeProfiles;
        }
        if (Array.isArray(s.home_faqs)) {
          if (JSON.stringify(s.home_faqs).length > 30000) {
            return fail("FAQ content is too large", 400);
          }
          const homeFaqs = s.home_faqs as HomeFaqInput[];
          if (
            s.home_faqs.length > 40 ||
            homeFaqs.some((item: HomeFaqInput) =>
              !item || typeof item.question !== "string" ||
              typeof item.answer !== "string"
            )
          ) return fail("Each FAQ needs a question and answer", 400);
          update.home_faqs = homeFaqs.map((item: HomeFaqInput) => ({
            question: str(item.question, 500),
            answer: str(item.answer, 4000),
          })).filter((item) => item.question && item.answer);
        }
        if (typeof s.home_faqs_heading === "string") {
          update.home_faqs_heading = str(s.home_faqs_heading, 200);
        }
        if (typeof s.home_faqs_title === "string") {
          update.home_faqs_title = str(s.home_faqs_title, 200);
        }
        if (typeof s.home_contact_heading === "string") {
          update.home_contact_heading = str(s.home_contact_heading, 200);
        }
        if (typeof s.home_contact_description === "string") {
          update.home_contact_description = str(
            s.home_contact_description,
            600,
          );
        }
        if (about_payload) update.about_content = about_payload;

        const { data, error } = await supabase.from("site_settings").update(
          update,
        ).eq("id", 1).select("id").maybeSingle();
        if (error) return fail("Could not save settings", 500, error);
        if (!data) {
          return fail(
            "Site settings row is missing. Contact support to restore it.",
            404,
          );
        }
        return json({ success: true });
      }

      default:
        return fail("Unknown action", 400);
    }
  } catch (e) {
    return fail("Unexpected error", 500, e);
  }
});
