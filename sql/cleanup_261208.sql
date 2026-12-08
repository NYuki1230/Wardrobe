-- Wardrobe 整理 261208(空欄の補完と命名)。Supabase の SQL Editor で実行する
begin;

-- 入力値
update public.wardrobe_items set size = 'M' where id = 'csv007';
update public.wardrobe_items set rating = 4 where id = 'csv008';
update public.wardrobe_items set rating = 5 where id = 'csv023';
update public.wardrobe_items set rating = 3 where id = 'csv030';
update public.wardrobe_items set memo = case when coalesce(memo,'') = '' then 'オーダー品' else memo || ' オーダー品' end where id = 'csv003';

-- 名前
update public.wardrobe_items set name = 'Washable Knitted Polo Sweater' where id in ('csv008','csv011');
update public.wardrobe_items set name = 'Duke''s Pineapple' where id = 'csv010';
update public.wardrobe_items set name = 'Regular Fit Stretch Paris Polo' where id in ('csv013','csv014');
update public.wardrobe_items set name = 'Oxford Short Sleeve Shirt' where id = 'csv001';
update public.wardrobe_items set name = 'Corduroy Jacket' where id = 'csv004';
update public.wardrobe_items set name = 'Down Jacket' where id = 'csv045';
update public.wardrobe_items set name = 'Nylon Jacket' where id = 'csv046';
update public.wardrobe_items set name = 'Stadium Jacket' where id = 'csv047';
update public.wardrobe_items set name = 'Embroidered Small Payment Logo Short Sleeve Tee' where id = 'csv018';
update public.wardrobe_items set name = 'PEACE FOR ALL T-Shirt (Koji Yakusho)' where id = 'csv021';
update public.wardrobe_items set name = 'BASICS' where id in ('csv035','csv037');
update public.wardrobe_items set name = 'BASICS (*Belt)' where id = 'csv036';

-- ブランド
update public.wardrobe_items set brand = 'Maker''s Shirt Kamakura' where id = 'csv029';

commit;

-- 確認: 変更した20行が一覧で出る
select id, name, brand, size, rating, memo from public.wardrobe_items
where id in ('csv001','csv003','csv004','csv007','csv008','csv010','csv011','csv013','csv014','csv018','csv021','csv023','csv029','csv030','csv035','csv036','csv037','csv045','csv046','csv047')
order by id;
