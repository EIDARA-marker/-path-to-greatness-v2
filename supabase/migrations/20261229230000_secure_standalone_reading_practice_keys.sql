-- Move standalone Reading Practice answer keys and explanations to server-only storage.
alter table public.reading_answer_keys
  add column if not exists explanation_uz text not null default '';

insert into private.reading_task_catalog(task_id,active)
values ('read-a2-02', true),
('read-b1-02', true),
('read-b2-02', true),
('read-c1-02', true),
('read-c1-03', true),
('read-db-2', true),
('read-db-3', true),
('read-db-8', true)
on conflict(task_id) do update set active=excluded.active;

insert into public.reading_answer_keys(task_id,part_number,question_number,accepted_answers,explanation_uz)
values
('read-a2-02', 1, 1, ARRAY['form']::text[], 'Matnda ''simple online form'' deyiladi.'),
('read-a2-02', 1, 2, ARRAY['volunteers']::text[], 'Kitoblarni ko‘ngillilar yetkazib beradi.'),
('read-a2-02', 1, 3, ARRAY['bicycles']::text[], 'Matnda electric bicycles deb yozilgan.'),
('read-a2-02', 1, 4, ARRAY['weeks']::text[], 'Kitobni uch hafta saqlash mumkin.'),
('read-a2-02', 1, 5, ARRAY['Saturday']::text[], 'Mashg‘ulotlar Saturday kuni o‘tkaziladi.'),
('read-a2-02', 1, 6, ARRAY['languages']::text[], 'Kutubxona boshqa tillardagi kitoblarni qo‘shmoqchi.'),
('read-b1-02', 1, 1, ARRAY['D']::text[], 'Town Heritage Walks tarixiy ko‘chalar va binolarni o‘rganishga yordam beradi.'),
('read-b1-02', 1, 2, ARRAY['A']::text[], 'Language Café ish yoki o‘qishdan keyin til mashq qilish uchun uchrashadi.'),
('read-b1-02', 1, 3, ARRAY['B']::text[], 'Bike Repair Corner velosiped ta’miri bo‘yicha arzon yordam beradi.'),
('read-b1-02', 1, 4, ARRAY['E']::text[], 'First Steps Walking Club yangi sayr qiluvchilar uchun oson yo‘nalishlarni tanlaydi.'),
('read-b1-02', 1, 5, ARRAY['C']::text[], 'Reading Buddies boshlang‘ich sinf bolalariga kitob o‘qib beradigan ko‘ngillilarni qidiradi.'),
('read-b1-02', 1, 6, ARRAY['G']::text[], 'Healthy Kitchen Sessions foydali va hamyonbop ovqat tayyorlashni o‘rgatadi.'),
('read-b1-02', 1, 7, ARRAY['F']::text[], 'Book Swap Saturday o‘qilgan kitoblarni boshqalariga almashtirish imkonini beradi.'),
('read-b1-02', 1, 8, ARRAY['H']::text[], 'Photography for Everyone yangi boshlovchilarga suratga olishni o‘rgatadi.'),
('read-b2-02', 1, 1, ARRAY['C']::text[], 'Birinchi paragraf tashqi ko‘rinishdan kundalik foydalilikka o‘tishni tushuntiradi.'),
('read-b2-02', 1, 2, ARRAY['F']::text[], 'Ikkinchi paragraf turli yosh va imkoniyatdagi odamlar ehtiyojlarini ko‘rib chiqadi.'),
('read-b2-02', 1, 3, ARRAY['A']::text[], 'Uchinchi paragraf mahalliy aholining tajribasi va bilimiga urg‘u beradi.'),
('read-b2-02', 1, 4, ARRAY['H']::text[], 'To‘rtinchi paragraf uzoq muddatli parvarish va ta’mirlash haqida.'),
('read-b2-02', 1, 5, ARRAY['B']::text[], 'Beshinchi paragraf natijani juda erta o‘lchash noto‘g‘ri bo‘lishini aytadi.'),
('read-b2-02', 1, 6, ARRAY['E']::text[], 'Oltinchi paragraf loyihalarning uzoq muddatli xarajatlarini muhokama qiladi.'),
('read-c1-02', 1, 1, ARRAY['1']::text[], 'Matn daraxt foydasi joylashuvi, turi va holatiga bog‘liqligini ta’kidlaydi.'),
('read-c1-02', 1, 2, ARRAY['1']::text[], 'Katta park umumiy ko‘rsatkichni oshirishi, ammo yaqin ko‘chalarda soya bo‘lmasligi mumkin.'),
('read-c1-02', 1, 3, ARRAY['2']::text[], 'Turli turlar bitta kasallik yoki zararkunanda butun hududga zarar yetkazish xavfini kamaytiradi.'),
('read-c1-02', 1, 4, ARRAY['0']::text[], 'Yashil hududlar yaxshilanganda uy-joy narxlari oshib, ayrim aholi ko‘chishga majbur bo‘lishi mumkin.'),
('read-c1-02', 1, 5, ARRAY['FALSE']::text[], 'Yakuniy paragrafda faqat ko‘chat soni yetarli emasligi aytiladi.'),
('read-c1-02', 1, 6, ARRAY['NOT GIVEN']::text[], 'Matnda ayrim tez o‘sadigan daraxtlar ko‘p suv talab qilishi aytiladi, lekin barchasi haqida umumiy qoida berilmagan.'),
('read-c1-02', 1, 7, ARRAY['TRUE']::text[], 'Parvarish dasturida aholiga zarar haqida xabar berish roli berilgan.'),
('read-c1-02', 1, 8, ARRAY['FALSE']::text[], 'Yakuniy jumlada daraxtlar har bir ekologik muammoga tezkor yechim emasligi aytiladi.'),
('read-c1-02', 1, 9, ARRAY['NOT GIVEN']::text[], 'Matnda bunday aniq foiz ko‘rsatilmagan.'),
('read-c1-03', 1, 1, ARRAY['hubs']::text[], 'Ikkinchi paragrafda libraries have become community hubs deyiladi.'),
('read-c1-03', 1, 2, ARRAY['shelves']::text[], 'Birinchi paragrafda physical shelves iborasi ishlatilgan.'),
('read-c1-03', 1, 3, ARRAY['equipment']::text[], 'Ikkinchi paragrafda qarzga beriladigan buyumlar equipment deb ataladi.'),
('read-c1-03', 1, 4, ARRAY['planning']::text[], 'To‘rtinchi paragraf long-term planning zarurligini aytadi.'),
('read-c1-03', 1, 5, ARRAY['1']::text[], 'Matnda qurilma, internet va raqamli ko‘nikmalar hamma uchun mavjud emasligi aytilgan.'),
('read-c1-03', 1, 6, ARRAY['1']::text[], 'Yakuniy paragraf kutubxona qiymati axborot, insoniy yordam va ishonchli jamoat makonini birlashtirishida ekanini ta’kidlaydi.'),
('read-db-2', 1, 1, ARRAY['1']::text[], 'Kengroq yo‘llar ko‘proq haydovchilarni jalb qilishi mumkin.'),
('read-db-2', 1, 2, ARRAY['lanes']::text[], 'Matnda bus lanes iborasi ishlatilgan.'),
('read-db-2', 1, 3, ARRAY['2']::text[], 'Ishonchli avtobuslar va aniq ma’lumot muhim.'),
('read-db-2', 1, 4, ARRAY['1']::text[], 'Matnda har bir shahar uchun yagona yechim yo‘qligi aytiladi.'),
('read-db-2', 1, 5, ARRAY['customers']::text[], 'Do‘konlar mijozlar soni kamayishidan xavotir olishi mumkin.'),
('read-db-2', 1, 6, ARRAY['0']::text[], 'Uchinchi transport yechimlari qatorida bu aniq aytilgan.'),
('read-db-3', 1, 1, ARRAY['1']::text[], 'U yangi o‘quv davri boshida tartibini o‘zgartirdi.'),
('read-db-3', 1, 2, ARRAY['bag']::text[], 'Matnda school bag deyiladi.'),
('read-db-3', 1, 3, ARRAY['1']::text[], 'Yo‘l taxminan 15 daqiqa davom etadi.'),
('read-db-3', 1, 4, ARRAY['1']::text[], 'Matnda haftasiga uch tongda yurishi aytilgan.'),
('read-db-3', 1, 5, ARRAY['another room']::text[], 'Telefonini boshqa xonada quvvatlashga qo‘yadi.'),
('read-db-3', 1, 6, ARRAY['0']::text[], 'Matnda routine realistic rather than strict bo‘lishi kerakligi aytilgan.'),
('read-db-8', 1, 1, ARRAY['1']::text[], 'Daraxtlar issiq havoda soya beradi.'),
('read-db-8', 1, 2, ARRAY['water', 'maintenance', 'access']::text[], 'Matnda suv, parvarish va qulay kirish masalalari sanalgan.'),
('read-db-8', 1, 3, ARRAY['0']::text[], 'Parklar odamlar uchrashishi uchun imkoniyat yaratadi.'),
('read-db-8', 1, 4, ARRAY['0']::text[], 'Parkni xavfsiz va foydali holatda saqlash kerak.'),
('read-db-8', 1, 5, ARRAY['2']::text[], 'Aniq son ko‘rsatilmagan.'),
('read-db-8', 1, 6, ARRAY['reach']::text[], 'Matnda park jamoa uchun easy to reach bo‘lishi kerakligi aytiladi.')
on conflict(task_id,question_number) do update
set part_number=excluded.part_number,
    accepted_answers=excluded.accepted_answers,
    explanation_uz=excluded.explanation_uz;

alter table public.reading_answer_keys enable row level security;
alter table public.reading_answer_keys force row level security;
revoke all on public.reading_answer_keys from public,anon,authenticated;
grant all on public.reading_answer_keys to service_role;
