# 地図・住所データ
- 背景地図: [国土地理院・地理院タイル](https://maps.gsi.go.jp/development/ichiran.html)（淡色地図）。配達先の照合はブラウザ内で行い、同梱の公開データをダウンロードするだけです。地図表示時は地理院から背景タイルを読み込みます（表示範囲のタイル番号のみ。住所や配達情報は送りません）。
- 住所: [デジタル庁アドレス・ベース・レジストリ](https://www.digital.go.jp/policies/base_registry_address)をもとに株式会社Geoloniaが整備した[Geolonia住所データv2](https://github.com/geolonia/japanese-addresses-v2)（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)）。配達先の位置確認用に市区町村を選び、町字代表点・住所番号と対応する公開座標のみを抽出・丸め・圧縮しています。位置情報がない、または複数候補がある場合は住所番号一致として扱いません。収録範囲は `route-map-index.json` 参照。
- 地図ライブラリ: Leaflet 1.9.4。ライセンスは `route-leaflet-LICENSE.txt` を参照。
