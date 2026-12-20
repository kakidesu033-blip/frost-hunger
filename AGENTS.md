# Frost Hunger 配布ドキュメントの更新手順

公開対象は GitHub の Latest 正式版のみ。開発用のソース、ZIP、認証情報、個人情報はコミットしない。

1. 正式版の公開後、前回の確認版からの変更をリリース本文と該当バージョンの実装・仕様書で照合する。ロビーと本戦、役職別の条件を区別する。変更の影響を受ける全ガイド、数値、画像やキャプションを点検する。根拠がない場合は確認済みにしない。
2. README の「ガイドの確認対象」を最新タグにする。配布リンクは download.html、詳細は releases/latest に統一する。HTML の配布ボタンは data-fh と latest-mod.js を使い、固定版の URL は過去の更新記事の詳細だけに使う。
3. docs/index.html の更新情報の先頭に正式版の記事を追加する。最新3件を表示し、以前の記事は「過去の履歴」に移す。記事は既存のタグ表記、リリース詳細リンクを維持する。
4. 差分を確認後、リポジトリ直下で Python 3.11 以上と Node.js で python release_guard.py --review vX.Y.Z を実行する。実際のタグを指定する。release-review.json は確認したファイルとリリースの記録であり、本文の正しさを自動判定するものではない。CI で自動承認しない。
5. python release_guard.py と python -m unittest test_guard を実行し、変更ファイルと確認記録を同じ PR に含める。公開後 python release_guard.py --live で Pages と全 HTML の一致を検証する。新しい正式版が出た後は未マージの PR を最新の main に更新しチェックを再実行する。

配布先は公開時に自動で切り替わる。リリース時の CI が不一致を報告した場合は上の手順でガイドを直す。古い実行の結果は履歴として残る。Actions の手動実行で現在の main を再検証できる。
