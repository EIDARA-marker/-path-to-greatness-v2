export type Topic = "Sayohat" | "Ish" | "O‘qish" | "Kundalik hayot";

export const TOPICS: Topic[] = ["Sayohat", "Ish", "O‘qish", "Kundalik hayot"];

export type Line = { text: string; uz: string; focus: string; tip: string; level: string; topic: Topic };

export const LINES: Line[] = [
  // Sayohat
  {
    text: "Could you tell me how to get to the railway station?",
    uz: "Poyezd vokzaliga qanday borishni ayta olasizmi?",
    focus: "Savol ohangi",
    tip: "Savol oxirida ohang ko‘tariladi. “Could you” bir blok bo‘lib, “kudju”ga yaqin aytiladi.",
    level: "A2",
    topic: "Sayohat"
  },
  {
    text: "I’ve booked a window seat on the early flight to London.",
    uz: "Londonga erta reysga deraza yonidagi o‘rinni band qildim.",
    focus: "Bog‘lanish (linking)",
    tip: "“booked a” → “book-da”, “flight to” → “fligh-tu”. So‘zlar orasida to‘xtamang.",
    level: "B1",
    topic: "Sayohat"
  },
  {
    text: "Is there a direct train, or do I have to change in Manchester?",
    uz: "To‘g‘ridan-to‘g‘ri poyezd bormi, yoki Manchesterda almashishim kerakmi?",
    focus: "Savol intonatsiyasi",
    tip: "Ikki qismli savolda “or”dan keyin qisqa pauza qiling, oxirida ohang ko‘tariladi.",
    level: "B1",
    topic: "Sayohat"
  },
  {
    text: "We’d like a double room with a view of the sea, please.",
    uz: "Bizga dengiz manzarali ikki kishilik xona kerak, iltimos.",
    focus: "W va V",
    tip: "“view” — “v” bilan boshlanadi (tish labga tegadi), “we’d” esa lablar dumaloq “w”.",
    level: "A2",
    topic: "Sayohat"
  },
  {
    text: "My luggage hasn’t arrived yet, and my passport is in it.",
    uz: "Yukim hali kelmadi, pasportim esa uning ichida.",
    focus: "Qisqartma va bog‘lanish",
    tip: "“hasn’t arrived” → “hazn-tarrived”. “is in it” → “i-zi-nit”, uchta so‘z bir bo‘lib eshitiladi.",
    level: "B1",
    topic: "Sayohat"
  },
  {
    text: "The guide recommended a small restaurant just around the corner.",
    uz: "Gid burchak ortidagi kichik restoranni tavsiya qildi.",
    focus: "–ed oxiri",
    tip: "“recommended” uch bo‘g‘in: re-co-MEN-did. Oxirgi “-ed” alohida bo‘g‘in bo‘lib aytiladi.",
    level: "B1",
    topic: "Sayohat"
  },
  {
    text: "Excuse me, does this bus stop at the museum?",
    uz: "Kechirasiz, bu avtobus muzeyda to‘xtaydimi?",
    focus: "Kundalik ohang",
    tip: "“Excuse me” → “ik-SKYOOZ-mi”. Muloyim savolda ohang yumshoq ko‘tariladi.",
    level: "A2",
    topic: "Sayohat"
  },
  {
    text: "I’d rather travel by train than sit in a crowded airport.",
    uz: "Men gavjum aeroportda o‘tirgandan ko‘ra poyezdda yurishni afzal ko‘raman.",
    focus: "R (britan) va urg‘u",
    tip: "“rather” va “airport”da “r” aytilmaydi (Britan). “CROWD-ed”da urg‘u birinchi bo‘g‘inda.",
    level: "B2",
    topic: "Sayohat"
  },
  {
    text: "How much does a return ticket to Edinburgh cost?",
    uz: "Edinburgga borish-qaytish chiptasi qancha turadi?",
    focus: "So‘z urg‘usi",
    tip: "Savolda asosiy so‘zlar urg‘ulanadi: HOW MUCH … RETURN TICKET … COST.",
    level: "A2",
    topic: "Sayohat"
  },
  {
    text: "We got lost, asked a local, and finally found the beach.",
    uz: "Adashdik, bir mahalliy kishidan so‘radik va nihoyat plyajni topdik.",
    focus: "–ed va bog‘lanish",
    tip: "“asked a local” → “ask-ta-loukl”. Ro‘yxat ohangi: har bo‘lakdan keyin ozgina ko‘tarilish.",
    level: "B1",
    topic: "Sayohat"
  },

  // Ish
  {
    text: "Could we move the meeting to Thursday afternoon?",
    uz: "Uchrashuvni payshanba kunduzga ko‘chirsak bo‘ladimi?",
    focus: "Muloyim so‘rov",
    tip: "“Could we” → “kud-wi”. Muloyim so‘rovda ohang yumshoq, oxirida ko‘tariladi.",
    level: "B1",
    topic: "Ish"
  },
  {
    text: "I’m responsible for three projects and a small team.",
    uz: "Men uchta loyiha va kichik jamoaga javobgarman.",
    focus: "Urg‘u (stress)",
    tip: "“re-SPON-si-ble” — urg‘u ikkinchi bo‘g‘inda. “projects”da ham ikkinchi bo‘g‘in kuchli.",
    level: "B1",
    topic: "Ish"
  },
  {
    text: "She has worked in marketing for almost seven years.",
    uz: "U marketingda deyarli yetti yil ishlagan.",
    focus: "–ed va bog‘lanish",
    tip: "“worked in” → “work-din”. “for almost” → “fo-romost”.",
    level: "B1",
    topic: "Ish"
  },
  {
    text: "Let me send you the report by the end of the day.",
    uz: "Hisobotni kun oxirigacha yuboraman.",
    focus: "Bog‘lanish (linking)",
    tip: "“end of the” → “en-do-vthe”. “by the end” bir nafasda aytiladi.",
    level: "B1",
    topic: "Ish"
  },
  {
    text: "What exactly does this position involve?",
    uz: "Bu lavozim aynan nimani o‘z ichiga oladi?",
    focus: "Talaffuz aniqligi",
    tip: "“exactly” → “ig-ZAKT-li”. “involve” oxirida “v” aniq eshitiladi.",
    level: "B2",
    topic: "Ish"
  },
  {
    text: "We need to finish the presentation before the client arrives.",
    uz: "Mijoz kelishidan oldin taqdimotni tugatishimiz kerak.",
    focus: "Undosh to‘plamlari",
    tip: "“presentation” → “pre-zen-TEY-shn”. “clients”da oxirgi “ts” yumshoq aytiladi.",
    level: "B1",
    topic: "Ish"
  },
  {
    text: "I’d like to discuss my salary at the next review.",
    uz: "Keyingi ko‘rikda maoshimni muhokama qilmoqchiman.",
    focus: "R va urg‘u",
    tip: "“salary”da urg‘u birinchi bo‘g‘inda: SA-la-ri. “review”da ikkinchi: ri-VYOO.",
    level: "B2",
    topic: "Ish"
  },
  {
    text: "The deadline was extended, so we had a little more time.",
    uz: "Muddat cho‘zildi, shuning uchun biroz ko‘proq vaqtimiz bo‘ldi.",
    focus: "–ed oxirlari",
    tip: "“extended” → “ik-STEN-did” (alohida bo‘g‘in), “was” esa kuchsiz “waz”.",
    level: "B1",
    topic: "Ish"
  },
  {
    text: "He apologised for the delay and promised to call back.",
    uz: "U kechikish uchun uzr so‘radi va qayta qo‘ng‘iroq qilishga va’da berdi.",
    focus: "So‘z bo‘g‘inlari",
    tip: "“apologised” → “a-PO-lo-jaizd”. “promised” → “PROM-ist” (oxirgi “-ed” qo‘shilmaydi).",
    level: "B2",
    topic: "Ish"
  },
  {
    text: "Working from home saves me two hours a day.",
    uz: "Uydan ishlash menga kuniga ikki soat tejaydi.",
    focus: "Bog‘lanish va ohang",
    tip: "“from home” → “frum-oum”, “hours a day” → “au-er-za-dey”.",
    level: "A2",
    topic: "Ish"
  },
  {
    text: "I’d rather work harder than worry about the whole world.",
    uz: "Men butun dunyo haqida xavotirlangandan ko‘ra ko‘proq ishlashni afzal ko‘raman.",
    focus: "R va bog‘lanish",
    tip: "Britan variantida “harder” oxiridagi “r” aytilmaydi. “I’d rather” bir nafasda, bog‘lab aytiladi.",
    level: "B2",
    topic: "Ish"
  },

  // O‘qish
  {
    text: "I’m studying economics at university, and I also learn English.",
    uz: "Universitetda iqtisod o‘qiyman, ingliz tilini ham o‘rganaman.",
    focus: "Uzun so‘zlar",
    tip: "“economics” → “ee-ko-NOM-iks”, “university” → “yoo-ni-VER-si-ti”.",
    level: "B1",
    topic: "O‘qish"
  },
  {
    text: "The lecture was difficult, but the seminar helped a lot.",
    uz: "Ma’ruza qiyin edi, lekin seminar ko‘p yordam berdi.",
    focus: "–ed va bog‘lanish",
    tip: "“helped a lot” → “help-ta-lot”. “but the” → “bu-ththe”.",
    level: "B1",
    topic: "O‘qish"
  },
  {
    text: "Could you explain this paragraph again more slowly?",
    uz: "Bu paragrafni yana sekinroq tushuntira olasizmi?",
    focus: "Undosh to‘plami va ohang",
    tip: "“explain”da “ks” aniq: ik-SPLeyn. “paragraph” → “PA-ra-graf”.",
    level: "A2",
    topic: "O‘qish"
  },
  {
    text: "I have to hand in my essay by Friday at noon.",
    uz: "Inshemni juma kuni tushgacha topshirishim kerak.",
    focus: "Bog‘lanish",
    tip: "“hand in” → “han-din”, “at noon” → “at-noon”, bir nafasda.",
    level: "B1",
    topic: "O‘qish"
  },
  {
    text: "My tutor suggested reading two articles before the exam.",
    uz: "Ustozim imtihondan oldin ikkita maqola o‘qishni taklif qildi.",
    focus: "–ed + bog‘lanish",
    tip: "“suggested” → “sa-JES-tid”. “articles” → “AR-ti-klz”.",
    level: "B2",
    topic: "O‘qish"
  },
  {
    text: "I missed the first class, so I borrowed my friend’s notes.",
    uz: "Birinchi darsni qoldirib qo‘ydim, shuning uchun do‘stimning yozuvlarini oldim.",
    focus: "Undosh to‘plamlari",
    tip: "“missed the” → “miss-the”. “friend’s notes” → “frendz-nots”.",
    level: "A2",
    topic: "O‘qish"
  },
  {
    text: "The library closes at ten, so we should leave soon.",
    uz: "Kutubxona o‘nda yopiladi, shuning uchun tez chiqishimiz kerak.",
    focus: "S va Z",
    tip: "“closes” → “KLOU-ziz” (s → z), “should” → “shud” (l aytilmaydi).",
    level: "A2",
    topic: "O‘qish"
  },
  {
    text: "She passed the test with a much better score than last time.",
    uz: "U testni o‘tgan safargidan ancha yaxshi natija bilan topshirdi.",
    focus: "TH va bog‘lanish",
    tip: "“passed the” → “pass-the”, “better score” → “be-ter-skor”.",
    level: "B1",
    topic: "O‘qish"
  },
  {
    text: "Do you think it’s better to study alone or in a group?",
    uz: "Sizningcha, yolg‘iz o‘qigan yaxshimi yoki guruhda?",
    focus: "Savol ohangi",
    tip: "“it’s better” → “its-be-ter”. Savolda “or”dan keyin qisqa pauza.",
    level: "A2",
    topic: "O‘qish"
  },
  {
    text: "I’m preparing for IELTS because I want to study abroad.",
    uz: "IELTSga tayyorlanmoqdaman, chunki chet elda o‘qimoqchiman.",
    focus: "Bog‘lanish va qisqartma",
    tip: "“because I” → “bi-koz-ai”. “want to” → “wanna” (tabiiy nutqda).",
    level: "B1",
    topic: "O‘qish"
  },
  {
    text: "I’m going to apply for a scholarship next autumn.",
    uz: "Kelasi kuzda stipendiyaga hujjat topshiraman.",
    focus: "Ohang (intonatsiya)",
    tip: "“I’m going to” bir blok bo‘lib aytiladi. Gap oxirida ohang tushadi, chunki bu xabar.",
    level: "B1",
    topic: "O‘qish"
  },

  // Kundalik hayot
  {
    text: "I think this weather is rather wonderful.",
    uz: "Menimcha, bu ob-havo juda ajoyib.",
    focus: "TH tovushi",
    tip: "“th” da til uchlari tish orasidan biroz chiqadi. “t” yoki “s” demang — havo til ustidan chiqadi.",
    level: "B1",
    topic: "Kundalik hayot"
  },
  {
    text: "The three brothers thanked their mother for the birthday cake.",
    uz: "Uch aka onalariga tug‘ilgan kun torti uchun rahmat aytdi.",
    focus: "TH · uchtasi ketma-ket",
    tip: "Bir gapda bir nechta “th” bor. Sekin ayting: the — three — brothers — thanked — their — mother.",
    level: "A2",
    topic: "Kundalik hayot"
  },
  {
    text: "We were very worried about the weather in the west.",
    uz: "Biz g‘arbdagi ob-havodan juda xavotirda edik.",
    focus: "V va W farqi",
    tip: "“v” da yuqori tish pastki labga tegadi. “w” da lablar dumaloq, tish tegilmaydi: very ≠ worry.",
    level: "B1",
    topic: "Kundalik hayot"
  },
  {
    text: "She watched the film, laughed a lot and talked about it all evening.",
    uz: "U filmni ko‘rdi, ko‘p kuldi va butun oqshom bu haqda gapirdi.",
    focus: "–ed oxirlari",
    tip: "watched → /t/, laughed → /t/, talked → /t/. “watched”da oxirgi bo‘g‘in qo‘shilmaydi.",
    level: "B1",
    topic: "Kundalik hayot"
  },
  {
    text: "Could you pass me a bottle of water, please?",
    uz: "Menga bir shisha suv uzata olasizmi?",
    focus: "T · kundalik ohang",
    tip: "Amerika variantida “water” → “wodder”. Savol oxirida ohang ko‘tariladi.",
    level: "A2",
    topic: "Kundalik hayot"
  },
  {
    text: "Please sit on this seat and keep the sheet clean.",
    uz: "Iltimos, shu o‘rindiqqa o‘tiring va choyshabni toza saqlang.",
    focus: "Uzun va qisqa I",
    tip: "seat — uzun /iː/, sit — qisqa /ɪ/. “sheet” va “seat”da lablar biroz yoyiladi.",
    level: "A2",
    topic: "Kundalik hayot"
  },
  {
    text: "What are you going to do about it?",
    uz: "Bu haqda nima qilmoqchisiz?",
    focus: "Tabiiy tezlik",
    tip: "Tabiiy nutqda “what are you” → “whatcha”, “going to” → “gonna”. Avval aniq, keyin tez ayting.",
    level: "A2",
    topic: "Kundalik hayot"
  },
  {
    text: "I usually wake up at seven and make a cup of tea.",
    uz: "Odatda yettida uyg‘onib, bir piyola choy qilaman.",
    focus: "Bog‘lanish",
    tip: "“wake up at” → “wey-ka-pat”, “cup of tea” → “ca-po-tee”.",
    level: "A2",
    topic: "Kundalik hayot"
  },
  {
    text: "Could you turn the music down a little, please?",
    uz: "Musiqani biroz pasaytira olasizmi, iltimos?",
    focus: "Muloyim ohang",
    tip: "“turn the” → “turn-the”. “little”da “t” yumshoq, deyarli “lil” bo‘lib eshitiladi.",
    level: "A2",
    topic: "Kundalik hayot"
  },
  {
    text: "We’re having dinner with my parents on Sunday.",
    uz: "Yakshanba kuni ota-onam bilan kechki ovqat qilamiz.",
    focus: "TH va bog‘lanish",
    tip: "“with my” → “with-my”, “on Sunday” → “on-SUNDey”.",
    level: "A2",
    topic: "Kundalik hayot"
  },
  {
    text: "I’ve been trying to cook more at home this month.",
    uz: "Bu oy uyda ko‘proq ovqat pishirishga harakat qilyapman.",
    focus: "Bog‘lanish va urg‘u",
    tip: "“trying to” → “try-ng-ta”. “at home” bir bo‘lib: “at-oum”.",
    level: "B1",
    topic: "Kundalik hayot"
  },
  {
    text: "The shop was closed, so I ordered everything online.",
    uz: "Do‘kon yopiq edi, shuning uchun hammasini onlayn buyurtma qildim.",
    focus: "–ed va bog‘lanish",
    tip: "“closed” → “klouzd”, “ordered” → “OR-ded”. “was closed” → “waz-klouzd”.",
    level: "B1",
    topic: "Kundalik hayot"
  },
  {
    text: "My neighbour’s dog barks every time the postman arrives.",
    uz: "Qo‘shnimning iti har safar pochtachi kelganda huradi.",
    focus: "Qo‘shni undoshlar",
    tip: "“neighbour’s dog” → “ney-baz-dog”, “barks” oxirida “ks” aniq.",
    level: "B1",
    topic: "Kundalik hayot"
  },
  {
    text: "Do you fancy going for a walk after dinner?",
    uz: "Kechki ovqatdan keyin sayrga chiqishni xohlaysizmi?",
    focus: "Bog‘lanish",
    tip: "“going for a” → “gou-ing-fo-ra”, “after dinner” → “af-ter-di-ner”.",
    level: "B2",
    topic: "Kundalik hayot"
  },
  {
    text: "I forgot my keys, so I waited outside for an hour.",
    uz: "Kalitlarimni unutdim, shuning uchun bir soat tashqarida kutdim.",
    focus: "R (britan) va –ed",
    tip: "“forgot” → “fo-GOT”, “waited” → “WEY-tid”. “for an hour” → “fo-ra-nau-er”.",
    level: "B1",
    topic: "Kundalik hayot"
  },
  {
    text: "She always listens to podcasts while she cleans the flat.",
    uz: "U har doim kvartirani tozalaganda podkast tinglaydi.",
    focus: "S va Z",
    tip: "“listens” → “LI-snz”, “cleans” → “kleenz”. Ko‘plik va fe’l oxirlari “z” bo‘lib aytiladi.",
    level: "B1",
    topic: "Kundalik hayot"
  },
  {
    text: "Let’s meet at half past six outside the cinema.",
    uz: "Kino oldida olti yarimda uchrashamiz.",
    focus: "Bog‘lanish va vaqt",
    tip: "“half past six” → “haf-past-siks”. “at” kuchsiz, deyarli “et”.",
    level: "A2",
    topic: "Kundalik hayot"
  },
  {
    text: "He lives in a small village near the river.",
    uz: "U daryo yaqinidagi kichik qishloqda yashaydi.",
    focus: "V va W",
    tip: "“village” — “v” bilan boshlanadi. “lives” oxirida ham “v” eshitiladi, “f” emas.",
    level: "A2",
    topic: "Kundalik hayot"
  },
  {
    text: "I would have finished it if I had had more time.",
    uz: "Agar vaqtim ko‘proq bo‘lganida, buni tugatgan bo‘lardim.",
    focus: "Qisqartmalar",
    tip: "“I would have” → “I would’ve”. Tabiiy nutqda “have” deyarli “v” bo‘lib qoladi.",
    level: "B2",
    topic: "Kundalik hayot"
  },
  {
    text: "Not everybody can understand the difference between these two sounds.",
    uz: "Har kim ham bu ikki tovush orasidagi farqni tushuna olmaydi.",
    focus: "Bog‘lanish (linking)",
    tip: "“Not everybody” → “no-tevrybody”. So‘zlar orasida to‘xtamang, bir-biriga ulang.",
    level: "B2",
    topic: "Kundalik hayot"
  },
  {
    text: "The results were surprising, but the researchers were not surprised.",
    uz: "Natijalar hayratlanarli edi, lekin tadqiqotchilar hayratlanmadi.",
    focus: "Urg‘u (stress)",
    tip: "“surprising”da urg‘u ikkinchi bo‘g‘inda: sur-PRI-sing. “surprised” qisqaroq aytiladi.",
    level: "C1",
    topic: "Kundalik hayot"
  },
  {
    text: "Honestly, I’d never thought about it in that way before.",
    uz: "Rostini aytsam, avval bu haqda hech shunday o‘ylamagan edim.",
    focus: "Ohang va pauza",
    tip: "“Honestly”dan keyin qisqa pauza qiling. Qolgan gap bir tekis, oxiriga tomon pasayadi.",
    level: "B2",
    topic: "Kundalik hayot"
  }
];
