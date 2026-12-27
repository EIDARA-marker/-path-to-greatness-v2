import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "POST required" }), { status: 405, headers: cors });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authHeader = req.headers.get("Authorization") ?? "";
  if (!supabaseUrl || !anonKey || !serviceKey || !authHeader.startsWith("Bearer ")) {
    return new Response(JSON.stringify({ error: "Server configuration or login is missing." }), { status: 500, headers: cors });
  }

  const token = authHeader.slice(7);
  const caller = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: callerData, error: callerError } = await caller.auth.getUser(token);
  if (callerError || !callerData.user) {
    return new Response(JSON.stringify({ error: "Session is invalid. Sign in again." }), { status: 401, headers: cors });
  }
  const { data: allowed, error: roleError } = await caller.rpc("current_user_is_admin");
  if (roleError || allowed !== true) {
    return new Response(JSON.stringify({ error: "Admin permission required." }), { status: 403, headers: cors });
  }

  let body: any;
  try { body = await req.json(); } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON." }), { status: 400, headers: cors });
  }
  const targetId = typeof body?.user_id === "string" ? body.user_id : "";
  const action = body?.action;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(targetId)) {
    return new Response(JSON.stringify({ error: "Valid user_id is required." }), { status: 400, headers: cors });
  }
  if (targetId === callerData.user.id && action !== "status") {
    return new Response(JSON.stringify({ error: "You cannot block your own account." }), { status: 400, headers: cors });
  }

  const { data: protectedAdmin, error: protectedError } = await admin
    .from("admin_users").select("user_id").eq("user_id", targetId).maybeSingle();
  if (protectedError) {
    return new Response(JSON.stringify({ error: "Could not verify target account permissions." }), { status: 500, headers: cors });
  }
  if (protectedAdmin) {
    return new Response(JSON.stringify({ error: "Admin accounts are protected from this action." }), { status: 403, headers: cors });
  }

  if (action === "status") {
    const { data, error } = await admin.auth.admin.getUserById(targetId);
    if (error || !data.user) return new Response(JSON.stringify({ error: "User not found." }), { status: 404, headers: cors });
    const bannedUntil = (data.user as any).banned_until ?? null;
    const blocked = Boolean(bannedUntil && new Date(bannedUntil).getTime() > Date.now());
    return new Response(JSON.stringify({ blocked, banned_until: bannedUntil }), { status: 200, headers: cors });
  }

  if (action !== "ban" && action !== "unban") {
    return new Response(JSON.stringify({ error: "Action must be status, ban, or unban." }), { status: 400, headers: cors });
  }

  const { data, error } = await admin.auth.admin.updateUserById(targetId, {
    ban_duration: action === "ban" ? "876000h" : "none",
  });
  if (error || !data.user) {
    console.error("Admin account access update failed", error?.message);
    return new Response(JSON.stringify({ error: error?.message ?? "Account access could not be updated." }), { status: 500, headers: cors });
  }
  const bannedUntil = (data.user as any).banned_until ?? null;
  const blocked = Boolean(bannedUntil && new Date(bannedUntil).getTime() > Date.now());
  return new Response(JSON.stringify({ success: true, blocked, banned_until: bannedUntil }), { status: 200, headers: cors });
});
