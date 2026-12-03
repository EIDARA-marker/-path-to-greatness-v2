-- O'yin uslubidagi yangi do'kon buyumlari (LVLUP / QuestHubE)
-- Supabase → SQL Editor'da bir marta ishga tushiring.
-- Buyumlar mavjud bo'lsa yangilanadi, yo'q bo'lsa qo'shiladi (xavfsiz).

insert into public.shop_items (id, category, name, description_uz, price_qc, image_url, is_active, is_limited, stock_remaining)
values
  ('avatar-pack-04', 'avatars', 'Pixel Qahramon',
   'Piksel uslubidagi o‘yin qahramoni avatari. Profilingizga retro o‘yin kayfiyatini beradi.',
   420, '/shop/items/avatar-pack-04.svg', true, false, null),

  ('frame-05', 'frames', 'Neon Rank ramkasi',
   'Neon chiroqlar bilan yonib turadigan reyting ramkasi. Avatar atrofida rank belgilari ko‘rinadi.',
   680, '/shop/items/frame-05.svg', true, false, null),

  ('theme-04', 'profile_themes', 'Arkada kechasi',
   'Arcade o‘yin zali uslubidagi profil dizayni: neon ekran, pikselli qahramon va yorug‘ pol chiziqlari.',
   560, '/shop/items/theme-04.svg', true, false, null),

  ('effects-01', 'effects', 'XP Portlash effekti',
   'Profil kartangizda chaqmoq va yulduzlar bilan portlaydigan XP effekti. Har safar profilingiz ochilganda yonadi.',
   740, '/shop/items/effects-01.svg', true, false, null),

  ('badge-04', 'badges', 'Boss Ovchi nishoni',
   'Qalqon va nishon belgisi bilan bezatilgan jangovar nishon. Battle mavsumi sovg‘asi.',
   380, '/shop/items/badge-04.svg', true, false, null),

  ('bundle-04', 'bundles', 'Afsonaviy Sandiq',
   'Cheklangan miqdordagi afsonaviy sandiq: oltin ramka, yorug‘lik effekti va maxsus nishon to‘plami.',
   1500, '/shop/items/bundle-04.svg', true, true, 40)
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

-- Tekshirish: yangi buyumlar ro'yxati
select id, category, name, price_qc, is_limited, stock_remaining
from public.shop_items
where id in ('avatar-pack-04','frame-05','theme-04','effects-01','badge-04','bundle-04')
order by price_qc;
