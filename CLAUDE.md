# Wardrobe

持っている服・バッグ・靴を記録する Web アプリ(PWA)。自分専用。ひな形(`../app-template`)から作り、Books・Cinema と同じ見た目と構成にそろえる。
主な使い道は2つ。手持ちを確かめる・探すことと、買う前に似た物の有無や採寸を見比べること。買った記録の振り返りは集計に任せる。
画面は1つにまとめる(Overview・Items・Insights・For You を縦に並べ、右下の「+ Add Item」でフォームを開く)。アプリの文言は英語、データの中身は日本語のままでよい。採寸の欄名だけは日本語にする(例外)。
共通のルールは `Resource/App Playbook.md` に従う。ここには、このアプリだけの決めごとを書く。このファイルが Wardrobe の決めごとの原本。

## 進め方

- 返答は日本語。短く、結論から。一度に聞く決めごとは1つ
- 見た目は `design/Revolut.md`(暗いモノクロ)に従う。`style.css` は Books と同じものに、このアプリの分を末尾に足す
- ビルド不要の HTML・CSS・JavaScript で作る(GitHub Pages でそのまま動く形)
- ファイルの削除と GitHub への公開は、実行前に必ず私に確認する
- 決めごとを変えるときは、先にこのファイルを直してから、アプリを直す

## データと鍵

- Supabase は Books と同じプロジェクト。表は `wardrobe_items`(持ち物)と `wardrobe_recs`(For You)。Books と Cinema の表には触らない
- ログインした本人の行だけ読み書きできる(Row Level Security)。SQL の控えは `sql/wardrobe_items.sql` と `sql/wardrobe_recs.sql`
- 書き出した JSON はリポジトリに入れない。このフォルダの外(`../../Data/`)に置く
- アプリに入れてよい Supabase の値は、Project URL と publishable key(`sb_publishable_`)だけ
- secret key(`sb_secret_`)は、アプリにもリポジトリにも、チャットにも入れない

## wardrobe_items テーブル

`id`(text)、`user_id`、`name`、`category`、`brand`、`color`、`size`、`rating`(1〜5)、`purchased_on`(date)、`memo`、`retired`(true / false。既定 false)、採寸の12列(下の表。数値、cm)、`created_at`、`updated_at`

| 列 | 画面の欄名 | 使うカテゴリ |
|---|---|---|
| `length` | 着丈 | Tops・Outer |
| `shoulder` | 肩幅 | Tops・Outer |
| `body_width` | 身幅 | Tops・Outer |
| `sleeve` | 袖丈 | Tops・Outer |
| `yuki` | 裄丈 | Tops・Outer |
| `waist` | ウエスト | Bottoms |
| `hip` | ヒップ | Bottoms |
| `rise` | 股上 | Bottoms |
| `inseam` | 股下 | Bottoms |
| `thigh` | 渡り幅 | Bottoms |
| `hem` | 裾幅 | Bottoms |
| `total_length` | 総丈 | Bottoms |

- Shoes と Bag には採寸の欄を出さない(Size で足りる)
- 旧 Artifact から移した 54 件は、id が `csv001`〜`csv054`
- 価格・購入店・着用回数・写真の列は持たない

## 一覧(Items)

- 1点1行。同じ物の色違いや買い足しも、まとめずに1行ずつ(購入日が行ごとに違うため)
- 行は1行のリスト: 上に Name、下に Brand・Color・Size。購入日は行に出さない。押すと詳細が開き、全項目(採寸、Rating、Purchased、Memo)と Edit・Delete を出す
- 上にカテゴリのボタン(All・Tops・Bottoms・Outer・Shoes・Bag。件数付き)を並べ、押したカテゴリだけを出す
- その下に検索(Name・Brand・Memo)。Brand・Color・Rating の絞り込みは「Filter」ボタンで開く。Clear Filters で解除する
- 並び順の既定は Name 順(A→Z)。「Sort」で Brand 順・Rating 順・Purchased の新しい順に変えられる
- 表示件数: 開いた直後とカテゴリを押しただけのときは5件と「Show All (件数)」。検索語か Filter が入っているときは、当てはまる物をすべて出す
- 手放した物(`retired`)は、ふだんの一覧と集計から外す。Filter の「Show Retired」で表示できる
- Delete は2回押して確定する

## 計算と入力のルール

- Name と Category は必須。空欄なら保存せず、エラーを出す
- Category は Tops / Bottoms / Outer / Shoes / Bag
- Season は持たない(261208 に項目ごとやめた。`seasons` 列は `sql/drop_seasons.sql` で削除)
- Rating は 1〜5。空欄は未評価(Not Rated)
- Purchased(購入日)は任意。空欄のままでよい
- 文字の欄の全角の括弧は、半角に直して保存する
- Brand と Color は、登録済みの値を入力候補に出す
- カテゴリ・色は色分けせず、文字のラベルで示す
- 「今日」は日本時間で判断する

## Overview と Insights

- Overview: 持ち物の合計(Items)と、カテゴリごとの件数。手放した物は数えない
- Insights は縦に並べる。上から ①Top Brands(2件以上のブランド。横幅いっぱい)②By Category と By Color を横並び(スマホは縦積み)③Category by Color の表
- ①〜② は横棒、多い順。By Color は By Category と同じ行数(上位5色)までにそろえる
- ③ Category by Color: 縦がカテゴリ(Tops・Bottoms・Outer・Shoes・Bag)、横が色(件数の多い順)。右端と最下行に Total を出し、右下の角は全体の合計。0 は「-」。見出しの Multicolor は「Multi」と短く表示する(データの色名は Multicolor のまま)。スマホは表だけ横スクロール
- ③ の濃淡は、暗いグレー(#2a2a2b)から青(#1227fd)へのグラデーションで件数を表し、数字は白。Revolut の「グラデーションは文字の載らない装飾だけ」の例外として、白文字が読める範囲(暗い側から青まで)に限って使う。Total のマスには色を付けない
- 購入年・Rating・Season の集計は作らない(Season はオールシーズンの物が全季節に数えられ、差が出にくいため。項目ごとやめた)

## For You

- 中身は買い足し候補だけ(コーデのおすすめは作らない)
- `wardrobe_recs` の1行に JSON で置く。形は `{ "items": [{ "name", "category", "reason" }], "facts": [...] }`。items が Picks、facts が What I noticed として出る(Books と同じ)
- アプリ下の「Update For You」に貼って保存する。保存すると前の内容は上書きされる
- 候補は手持ち(カテゴリ・色の偏りと採寸)から考える。推測は推測として書き、推測はアプリには表示せずチャットで伝える

## 名前のつけ方(追加・編集時)

- Name は英語の商品名を Title Case で書く。日本語の商品名は英語にし、品番は Memo に残す
- 略語は広げる(JKT → Jacket、S/S → Short Sleeve)。綴りの誤りは直す
- Brand は公式の英語表記にする(UNIQLO は大文字のまま)
- Size は、服は XS〜XL、靴は cm の数字だけ(26.5)、バッグは One Size。オーダー品などでサイズがないときは空欄にして Memo に書く
- Color は登録済みの名前から選ぶ。近い色が既にあれば、新しい名前は作らずそれにまとめる(例: Olive は Khaki に)

## 旧 Artifact からの取り込み

- 旧 Artifact のデータベース(`items`、54 件)を、チャットで JSON に書き出し、`../../Data/Wardrobe Export_261208.json` に置く
- 取り込みのときに次の形に直す。直した結果は、取り込む前に一覧で見せて確認を取る
  - 季節(season)は取り込まない
  - `purchase_date` → `purchased_on`、空文字は `null`、`rating` は数値に
  - Memo の採寸を、採寸の列に移す。「身丈」は着丈、「ワタリ」「わたり幅」は渡り幅、「そで丈」は袖丈として扱う
  - 品番、まれな採寸(ネック・胸囲・胴囲・膝巾)、注記(「出品者採寸」など)は Memo に残す
  - 「約」付きの採寸(Non Alcohol Week Sweat)は数字だけを列に移し、Memo に「採寸は約」と残す
  - 表記(「Strech」など)は直さない
- アプリの「Import JSON」で取り込む。同じ id は二重に入れない(261208 に取り込み済み)
- 旧 Artifact はしばらく読み取り用に残す。消すかどうかは後で確認する

## 公開

- 公開済み: `https://nyuki1230.github.io/Wardrobe/`(GitHub: `NYuki1230/Wardrobe`、Public、GitHub Pages)。`design/` と `.claude/` は公開しない(`.gitignore`)
- 変更したら、コミットして GitHub Desktop で Push する。1〜2分で反映される
- 54件は 261208 に「Import JSON」で取り込み済み

## 今後の候補(今回は作らない)

- 写真(Supabase の Storage。縮小して保存すれば無料枠 1GB で足りる見込み)
- CSV の書き出し
