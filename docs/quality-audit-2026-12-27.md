# Path to Greatness v2 — to‘liq audit holati
Sana: 2026-12-27  
Repo: `EIDARA-marker/-path-to-greatness-v2`  
Branch: `main`  
Supabase: Path to Greatness production project

## 1. Tuzatilgan va yangilangan kamchiliklar

### Full Exam va AI baholash
- IELTS Writing/Speaking rubrika ballarini ajratadigan regex xatolari tuzatildi.
- Writing so‘z sonini hisoblash regexi tuzatildi.
- CEFR Speaking dinamik regexi to‘g‘ri escape qilindi.
- `finish_full_exam` ichidagi IELTS yarim-band regexi tuzatildi: 6.5, 7.5 kabi qiymatlar endi final hisoblashda qabul qilinadi.
- Yangi sertifikat kodlari 12 hex belgidan 32 hex belgiga (128 bit) oshirildi.
- IELTS/CEFR Speaking taymeridagi takroriy interval effektlari olib tashlandi.
- Kechiktirilgan Speaking topshirish oqimi tekshirildi: `awaiting_speaking` holatidan `start_full_exam_speaking` orqali davom ettirish mavjud.
- Full Exam uchun Home → Ko‘nikmalar ichiga mavjud imtihon sahifasiga to‘g‘ridan-to‘g‘ri kirish kartasi qo‘shildi.
- AI baholash Edge Function’i v16 ga deploy qilingan.

### Grammar va o‘quv progressi
- 141 ta Grammar mavzusining har birida 20 tadan savol bor: jami 2 820 ta.
- Savollar tekshiruvida noto‘g‘ri tuzilgan yoki takroriy savol topilmadi; javoblar A/B/C/D pozitsiyalariga teng taqsimlangan.
- Grammar yakunlash uchun DB darajasida kamida 80% ball sharti qo‘yildi.
- `lesson_progress` yozuvlarida user_id, lesson_kind va lesson_id o‘zgartirish taqiqlandi; completed yozuvining balli va vaqti saqlanadi.
- Progress yozuvini bevosita completed holatida INSERT qilish yopildi; avval started yozuvi yaratilishi kerak.
- Foydalanuvchining o‘z progress yozuvlarini o‘chirishi yopildi.

### Battle
- Savollar ketma-ket ochiladi: keyingi javobsiz savoldan sakrab o‘tish yoki keyingi savolga javob yuborish serverda rad etiladi.
- Oldindan yuklash faqat bitta keyingi savol bilan cheklangan.
- Javob kalitlari private jadvalda qoladi; clientga yuborilmaydi.
- Bir savolga qayta javob berib ballni ko‘paytirish unique constraint bilan to‘silgan.

### Auth
- Parolni tiklash UI’sida 6 xonali kod kiritish va `verifyOtp(type: recovery)` oqimi mavjud.
- Signup’da Supabase email confirmation hozir yoqilgan: `signUp` session qaytarmasa UI tasdiqlash kerakligini bildiradi. Oldingi talab bo‘yicha email tasdiqlash o‘chirilishi kerak, lekin mavjud boshqaruv vositalarida Auth sozlamasini o‘zgartirish amali yo‘q. Email shablonining OTP kodi yuborishini ham dashboard’da tekshirish kerak.

### Supabase xavfsizligi va ma’lumotlar yaxlitligi
- Messenger uchun 13 ta RLS siyosatidagi takroriy `auth.uid()` chaqiruvlari optimallashtirildi; shu turdagi qolgan sekin siyosatlar soni 0.
- 8 ta username bo‘sh profilga yagona vaqtinchalik `learner_<hex>` nomi berildi.
- Birinchi haqiqiy nickname o‘zgarishi bepul qolishi uchun trigger tuzatildi; keyingi o‘zgarish 100 DC qoidasiga amal qiladi.
- `user_missions` jadvalidan client INSERT/UPDATE/DELETE huquqlari olib tashlandi. Mukofot faqat serverdagi `mission_claim` orqali beriladi; foydalanuvchi `claimed_at` ni o‘zgartirib mukofotni qayta ololmaydi.
- `user_preferences` ichidagi `telegram_chat_id` va `telegram_last_sent` ustunlarini client yozishi yopildi. Faqat eslatma sozlamalari uchun kerakli ustunlar ochiq qoldi.
- RLS’da write policy bo‘lmagan server-boshqaradigan jadvallardan anon/authenticated INSERT/UPDATE/DELETE huquqlari olib tashlandi.
- Eski `writing_submissions` client yo‘li o‘chirildi; faol Writing Practice alohida `writing_practice_submissions` jadvalidan foydalanadi.
- `user_daily_checkins`, `user_item_stats`, `exam_attempts` jadvallariga client yozishi yopildi.
- Speaking practice javobi kamida 3 ta so‘z bo‘lishi UI va DB triggerida tekshiriladi.
- Leaderboard hisoblashlari client o‘zgartira oladigan raw practice qatorlaridan emas, server boshqaradigan `xp_events` va yakunlangan Battle natijalaridan olinadi.
- `xp_events` jadvaliga client INSERT/UPDATE/DELETE huquqlari olib tashlandi.
- Messenger media bucketiga UI qabul qiladigan MP3 `audio/mpeg` MIME turi qo‘shildi.
- `path-to-greatness-ai` va `admin-user-access` Edge Function manbalari repo ichiga qo‘shildi; barcha 7 Edge Function uchun config bo‘limlari mavjud.

### Messenger bo‘yicha aniqlik
- Dastlab jadval darajasidagi INSERT huquqi yo‘qligi sabab xabar yuborish ishlamaydi degan taxmin tekshirildi. U noto‘g‘ri edi: kerakli ustunlarda alohida INSERT huquqi va to‘g‘ri RLS siyosati bor. Bu kamchilik sifatida hisoblanmadi.
- Haqiqiy MIME nomuvofiqligi — MP3 yuklash — tuzatildi.

## 2. Hozirgi ma’lumotlar va kontent holati

| Bo‘lim | Hozirgi son |
|---|---:|
| Vocabulary words | 1 057 |
| Phrases | 34 |
| Grammar topics | 141 |
| Reading materials | 14 |
| Listening materials | 10 |
| Writing tasks | 14 |
| Speaking prompts | 11 |

Vocabulary’dagi 1 057 so‘zning tarjima, talaffuz va misol maydonlari bo‘sh emas.

Eng yangi e’lon qilingan Full Exam to‘plamlari:
- CEFR Multilevel v64
- IELTS Academic v59
- IELTS General Training v61

Uchala to‘plamda Listening/Reading savollarining javob kalitlari mavjud. IELTS General Training v61 Reading bo‘limidagi 40 savolning `scoring_rubric.evidence` maydoni esa bo‘sh; javob kaliti bor, lekin passage’dan dalil bilan tahririy tekshiruv tugallanmagan.

## 3. Hali qolgan tasdiqlangan yoki ochiq masalalar

1. **Signup email confirmation yoqilgan.** Oldingi talab bo‘yicha yangi akkaunt email tasdiqlashni kutmasligi kerak; Supabase Auth Dashboard’da Confirm email o‘chirilishi kerak.
2. **Supabase Leaked Password Protection o‘chiq.** Bu xavfsizlik sozlamasi. Ulanib turgan vositalarimda Auth password-security sozlamasini o‘zgartirish amali yo‘q; Supabase Dashboard’da qo‘lda yoqish kerak.
3. **Reading Practice score client’dan keladi.** `reading_attempts.score` serverda javoblar bilan qayta hisoblanmaydi. Foydalanuvchi o‘z practice natijasini API orqali soxtalashtirishi mumkin. Leaderboard endi bu jadvaldan ball olmaydi, ammo practice natijasi serverda to‘liq ishonchli emas. To‘liq tuzatish uchun Reading javob kalitlarini private server jadvaliga ko‘chirib, client javoblarini serverda baholash kerak.
4. **Grammar score ham to‘liq serverda qayta hisoblanmaydi.** DB endi 80% dan past natijani qabul qilmaydi, lekin client 100 yuborganini server savollarga berilgan javoblar bilan mustaqil tekshirmaydi. Buning uchun Grammar answer key’larini client bundle’dan ajratib, serverda baholash kerak.
5. **IELTS General Training v61 Reading evidence** — 40 savol uchun passage dalillari kiritilmagan.
6. **Vocabulary kontent hajmi** — 1 057 so‘z va 34 phrase. Oldingi maqsaddagi 20 000 so‘z va 1 000 phrase hajmiga hali yetmagan. Bu kod xatosi emas, kontent tugallanmagan.
7. **Telegram self-service linking** — bazada 3 ta Telegram chat bog‘langan, ammo ilovada yangi foydalanuvchi o‘z chatini ulashi uchun self-service token/link interfeysi yo‘q. Webhook allaqachon saqlangan chat ID’ni tasdiqlaydi, lekin o‘zi yangi chat ID yaratmaydi.
8. **Messenger audio/video qo‘ng‘iroqlari** — UI’da o‘chirilgan; WebRTC media server sozlanmagan. Bu hozircha ishlamaydigan, lekin foydalanuvchiga disabled holatda ko‘rsatilgan imkoniyat.
9. **Real qurilma E2E sinovi** — Android’da mikrofon yozuvi/yuklanishi, kechiktirilgan Speaking, TTS, AI baholash, natija saqlanishi va sertifikatni oxirigacha haqiqiy foydalanuvchi oqimida sinash qolgan. Build muvaffaqiyati bu sinov o‘rnini bosmaydi.

## 4. Supabase advisor ogohlantirishlari — defect deb noto‘g‘ri hisoblanmasin

- SECURITY DEFINER bo‘yicha 96 authenticated va 4 public/anon advisor ogohlantirishi bor. Bu son 100 ta tasdiqlangan zaiflik degani emas: ko‘pi auth.uid/admin guard bilan himoyalangan RPC, qolgan ochiqlari esa leaderboard/certificate kabi read-only yoki admin guard’ga delegatsiya qiluvchi funksiyalar. Shunga qaramay, to‘liq function-by-function auditni yakunlangan deb belgilamayman.
- RLS yoqilgan, lekin policy yo‘q ayrim jadvallar admin/service-only ichki jadvallar; ularga client write huquqlari ham olib tashlangan.
- 85 ta unused-index ogohlantirishi bor. Ish yuklamasi dalilisiz indekslarni o‘chirish xavfli, shuning uchun o‘chirilmagan.
- `pg_net` extension public schema’da va relocatable emas; uni oddiy ALTER EXTENSION bilan ko‘chirish mumkin emas. Hozircha advisor ogohlantirishi sifatida qoldi.

## 5. Yakuniy tekshiruv chegarasi

- Supabase’dagi 13 RLS auth-call optimizatsiyasi: 0 ta shu turdagi sekin policy qoldi.
- `user_missions`, `user_preferences.telegram_chat_id`, `xp_events` va legacy writing client-write ruxsatlari tekshirildi.
- Full Exam AI finalizer regexi va 32-hex sertifikat kodi DB’da tekshirildi.
- Battle ketma-ket savol oqimi DB funksiyalarida mavjud.
- CI build/static validatorlar va Vercel Production deploy holati oxirgi commit bo‘yicha alohida qayd qilinadi; bu real qurilma E2E sinovi deb talqin qilinmaydi.
