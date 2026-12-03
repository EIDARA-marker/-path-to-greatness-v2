-- Yangi yil mavsumiy buyumlari (LVLUP / QuestHubE)
-- Supabase → SQL Editor'da bir marta ishga tushiring.
-- Mavjud buyumlar yangilanadi, yo'qlari qo'shiladi.

insert into public.shop_items (id, category, name, description_uz, price_qc, image_url, is_active, is_limited, stock_remaining)
values
  ('badge-05', 'badges', '2027 nishoni',
   'Yangi yil 2027 sharafiga chiqarilgan oltin nishon. Profilingizda bayram belgisi bo‘lib turadi.',
   420, '/shop/items/badge-05.svg', true, false, null),

  ('frame-06', 'frames', 'Yangi yil chiroqlari ramkasi',
   'Avatar atrofida rangli bayram chiroqlari yonib turadigan ramka. Har bir sahifada ko‘zga tashlanadi.',
   760, '/shop/items/frame-06.svg', true, false, null),

  ('effects-02', 'effects', 'Qor bo‘roni effekti',
   'Profil kartangiz ustidan qor parchalari va izlar aylanib o‘tadigan mavsumiy effekt.',
   690, '/shop/items/effects-02.svg', true, false, null),

  ('bundle-05', 'bundles', 'Qor Sandiqchasi',
   'Cheklangan miqdordagi qishki sandiq: sovuq moviy ramka, qor parchalari va 2027 nishoni to‘plami.',
   1250, '/shop/items/bundle-05.svg', true, true, 100)
on conflict (id) do update set
  category = excluded.category,
  name = excluded.name,
  description_uz = excluded.description_uz,
  price_qc = excluded.price_qc,
  image_url = excluded.image_url,
  is_active = excluded.is_active,
  is_limited = excluded.is_limited,
  stock_remaining = excluded.stock_remaining,
  updated_at = now();

select id, category, name, price_qc, is_limited, stock_remaining
from public.shop_items
where id in ('badge-05','frame-06','effects-02','bundle-05')
order by price_qc;
