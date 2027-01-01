import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

async function deriveWebhookSecret(secret: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  try {
    const cronSecret = Deno.env.get("TELEGRAM_CRON_SECRET") || "";
    const provided = req.headers.get("x-cron-secret") || "";
    if (!cronSecret || provided !== cronSecret) return new Response("forbidden", { status: 403 });
    const token = Deno.env.get("TELEGRAM_BOT_TOKEN") || "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    if (!token || !supabaseUrl || !serviceKey) return new Response("configuration unavailable", { status: 503 });

    const supabase = createClient(supabaseUrl, serviceKey);
    const webhookSecret = await deriveWebhookSecret(cronSecret);
    const secretDigest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(webhookSecret));
    const configHash = Array.from(new Uint8Array(secretDigest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
    const { data: webhookConfig, error: configReadError } = await supabase
      .from("telegram_webhook_config")
      .select("config_hash")
      .eq("id", true)
      .maybeSingle();
    if (configReadError) return new Response("webhook config read failed", { status: 500 });

    if (webhookConfig?.config_hash !== configHash) {
      const webhookUrl = `${supabaseUrl.replace(/\/$/, "")}/functions/v1/telegram-webhook`;
      const webhookResponse = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: webhookUrl, secret_token: webhookSecret, allowed_updates: ["message"] }),
      });
      const webhookResult = await webhookResponse.json().catch(() => ({}));
      if (!webhookResponse.ok || !webhookResult?.ok) {
        console.error("Telegram webhook security configuration failed", webhookResponse.status, webhookResult);
        return new Response("telegram webhook configuration failed", { status: 502 });
      }
      const { error: configWriteError } = await supabase.from("telegram_webhook_config").upsert({
        id: true, config_hash: configHash, configured_at: new Date().toISOString()
      });
      if (configWriteError) return new Response("webhook config save failed", { status: 500 });
    }
    const rows: Array<{user_id:string;reminder_time:string|null;telegram_chat_id:string;telegram_last_sent:string|null;reminder_tz_offset:number|null}> = [];
    const pageSize = 500;
    for (let from = 0; ; from += pageSize) {
      const { data, error } = await supabase
        .from("user_preferences")
        .select("user_id,reminder_time,telegram_chat_id,telegram_last_sent,reminder_tz_offset")
        .eq("reminder_enabled", true)
        .not("telegram_chat_id", "is", null)
        .order("user_id", { ascending: true })
        .range(from, from + pageSize - 1);
      if (error) return new Response("db error: " + error.message, { status: 500 });
      rows.push(...(data ?? []));
      if ((data?.length ?? 0) < pageSize) break;
    }
    const now = new Date();
    let sent = 0;
    let failed = 0;
    let updated = 0;
    for (const row of rows) {
      const offset = (row.reminder_tz_offset ?? 0);
      const local = new Date(now.getTime() - offset * 60000);
      const today = local.toISOString().slice(0, 10);
      if (row.telegram_last_sent === today) continue;
      const [h, m] = (row.reminder_time || "19:00").split(":").map((x: string) => Number(x) || 0);
      if (local.getUTCHours() !== h || local.getUTCMinutes() !== m) continue;
      const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: row.telegram_chat_id,
          text: "⏰ LVLUP — mashq vaqti keldi! Bugungi missiyalarni bajaring va streakni saqlang 🔥",
        }),
      });
      const telegramResult = await res.json().catch(() => ({}));
      if (res.ok && telegramResult?.ok === true) {
        const { error: updateError } = await supabase.from("user_preferences").update({ telegram_last_sent: today }).eq("user_id", row.user_id);
        if (updateError) failed++;
        else { sent++; updated++; }
      } else {
        failed++;
        console.error("Telegram reminder delivery failed", { user_id: row.user_id, status: res.status, description: telegramResult?.description });
      }
    }
    return new Response(JSON.stringify({ scanned: rows.length, sent, failed, last_sent_updated: updated }), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    console.error("Telegram reminder error", e);
    return new Response("error", { status: 500 });
  }
});