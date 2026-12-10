-- Wardrobe 購入日の補完 261209(聞き取りで決まった18点)。Supabase の SQL Editor で実行する
begin;

update public.wardrobe_items set purchased_on = v.d::date
from (values
  ('csv001','2026-07-31'),
  ('csv008','2026-03-31'),
  ('csv010','2021-08-31'),
  ('csv012','2026-03-31'),
  ('csv013','2023-12-01'),
  ('csv014','2023-12-01'),
  ('csv017','2025-06-30'),
  ('csv019','2026-04-19'),
  ('csv020','2026-04-19'),
  ('csv022','2025-09-17'),
  ('csv024','2020-09-30'),
  ('csv027','2025-11-29'),
  ('csv035','2026-06-05'),
  ('csv039','2022-02-20'),
  ('csv042','2023-03-21'),
  ('csv044','2024-12-20'),
  ('csv048','2024-05-31'),
  ('csv051','2025-09-20')
) as v(id, d)
where public.wardrobe_items.id = v.id and public.wardrobe_items.purchased_on is null;

commit;

-- 確認: 購入日が空のまま残るのは9点(csv002,025,029,052,053,054,055,056,057)のはず
select id, name, purchased_on from public.wardrobe_items where purchased_on is null order by id;
