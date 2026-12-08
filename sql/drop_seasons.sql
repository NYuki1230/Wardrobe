-- Season の項目をやめたので、wardrobe_items から seasons 列を削除する(元に戻せない)。
-- 先に、Season を外した新しいアプリを公開(Push)してから実行する。
-- 古いアプリのままだと、保存のときに seasons を送って、エラーになる。
-- Supabase の SQL Editor で実行する。実行したら、このファイルを「実行済みの控え」として残す。
alter table public.wardrobe_items drop column seasons;
