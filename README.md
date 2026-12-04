# 午後便割当
配車表のPDF・案件履歴Excelから、荷札スキャンで担当と荷物番号（訪問順）を確認する静的Webアプリです。配車表と読み取った荷札の内容は端末のブラウザ内で処理し、公開サーバーへは送信しません。

## GitHub Pages
公開リポジトリを作り、このフォルダの**中身**（.nojekyll を含む）を main ブランチのルートに置きます。Settings → Pages → Build and deployment → Deploy from a branch → main / (root) → Save。HTTPS の公開URLを開きます。

以前のURLで端末内に保存した配車表は、新URLへは引き継がれません。実際の配車表、荷札画像、住所や担当者の名簿はリポジトリに追加しないでください。使用しているライブラリのライセンスは vendor/ にあります。
