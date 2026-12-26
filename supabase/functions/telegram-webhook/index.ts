import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

async function deriveWebhookSecret(secret: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function sendBotMessage(token: string, chatId: number | string, text: string) {
  return await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text }),
  });
}

Deno.serve(async (req) => {
  try {
    const cronSecret = Deno.env.get("TELEGRAM_CRON_SECRET") || "";
    if (!cronSecret) return new Response("webhook secret unavailable", { status: 503 });
    const digest = await deriveWebhookSecret(cronSecret);
    const provided = req.headers.get("x-telegram-bot-api-secret-token") || "";
    if (provided !== digest) return new Response("forbidden", { status: 403 });

    const body = await req.json().catch(() => ({}));
    const msg = body?.message;
    if (!msg || !msg.chat) return new Response("ok");

    const chatId = msg.chat.id;
    const text = String(msg.text || "");
    const token = Deno.env.get("TELEGRAM_BOT_TOKEN") || "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    if (!token || !supabaseUrl || !serviceKey) return new Response("bot configuration unavailable", { status: 503 });
    const supabase = createClient(supabaseUrl, serviceKey);

    if (text.startsWith("/start")) {
      const parts = text.trim().split(/\s+/);
      const userId = String(parts[1] || "");
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
        await sendBotMessage(token, chatId, "LVLUP akkauntini bog‘lash uchun ilova ichidagi xavfsiz ulash jarayonidan foydalaning.");
        return new Response("ok");
      }

      const { data: existing, error } = await supabase
        .from("user_preferences")
        .select("telegram_chat_id")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw error;
      if (!existing?.telegram_chat_id) {
        await sendBotMessage(token, chatId, "Bu akkaunt uchun Telegram ulanishi oldindan tasdiqlanmagan. Xavfsiz ulash jarayoni kerak.");
      } else if (String(existing.telegram_chat_id) !== String(chatId)) {
        await sendBotMessage(token, chatId, "Bu LVLUP akkaunti boshqa Telegram chatiga ulangan. Ulanishni o‘zgartirish uchun akkaunt egasi murojaat qilishi kerak.");
      } else {
        await sendBotMessage(token, chatId, "✅ Telegram eslatmalari ulangan. LVLUP ilovasiga qayting.");
      }
    } else {
      await sendBotMessage(token, chatId, "LVLUP eslatma boti. Eslatmalarni boshqarish uchun ilovadan foydalaning.");
    }
    return new Response("ok");
  } catch (e) {
    console.error("Telegram webhook error", e);
    return new Response("error", { status: 500 });
  }
});