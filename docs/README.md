# プロジェクトドキュメント構成

このディレクトリには、設計判断のプロセスと根拠を記録するためのドキュメントを格納する。

## 構成

```
docs/
├── README.md                     # このファイル
├── requirements.md               # 課題定義・ユーザーストーリー
├── design.md                     # 画面設計・データモデル設計（Mermaid図含む）
├── conventions.md                # 人向けコーディング規約（一部確定）
├── specs/                        # ツールごとの仕様。push 前リファクタが先に見る
│   ├── general.md                # 一般リファクタ（いちばん緩い）
│   ├── form.md                   # ファイルとテンプレートの形
│   ├── vue.md                    # Vue の書き方
│   ├── tailwind.md               # Tailwind の書き方
│   ├── pinia.md                  # Pinia の書き方
│   ├── vite.md                   # Vite の置き方
│   ├── typescript.md             # TypeScript の型検査
│   └── vitest.md                 # Vitest の単体テスト
├── test-items/                   # Product Test（リリースごと）
│   ├── README.md                 # 引き継ぎ方
│   └── US-03/
│       └── product-test.md      # US-03 の項目。US-01 の項目を含む
├── releases/                     # リリースノート（機能・再デプロイごと）
└── adr/                          # Architecture Decision Records
    ├── 000-template.md           # ADRテンプレート。MADR 4.0.0 の項目を日本語で追記
    ├── 001-state-management.md   # 状態管理ライブラリの選定
    ├── 002-package-manager.md           # パッケージマネージャーの選定
    ├── 003-development-environment.md   # 開発環境の選定
    ├── 004-node-version-management.md   # Node.js のバージョン管理
    ├── 006-data-persistence.md          # データの保存と持ち出し
    ├── 007-styling.md                   # スタイリング手段の選定
    ├── 008-lint-format.md               # コード規約（Lint とフォーマット）
    ├── 010-ci.md                        # PR での自動チェック（CI）
    ├── 012-ai-usage-and-generated-code.md # AIの使い方と生成コードの扱い
    ├── 013-vercel-static-hosting.md     # 本番の公開先（Vercel へ静的ファイルを置く）
    ├── 014-ui-confirmation.md           # 画面確認の場（Cursor Canvas）
    ├── 015-refactor-order.md            # push 前に仕様を当てる順
    ├── 016-icon-set.md                  # 画面アイコンのセット（Lucide）
    ├── 017-node-npm-minor-updates.md    # Node.js と npm のマイナー以降の更新
    ├── 018-icon-read.md                 # 使っているアイコンの読み方
    ├── 019-adr-dialogue.md              # ADR の下書きを対話で作る（proposed）
    ├── 020-commit-hook-adr-skill.md     # コミット時のフックでADR作成のスキルが起動する仕組み
    ├── 021-screen-auto-test.md          # 画面テストを自動で完結する道具
    └── archives/                        # 現行ではない ADR
        ├── 005-ai-coding-assistant.md   # AI開発支援ツールの選定（ADR-012 に置換）
        ├── 009-testing.md               # 単体テストと総合テスト（ADR-021 により superseded）
        └── 011-hosting.md               # 本番の公開先（GitHub Pages。ADR-013 により superseded）
```

## スプリントの進め方

イテレーションとスプリントは同じ単位とする。ユーザーストーリー（US）単位で区切る。

**機能スプリント**と**リリーススプリント**に分ける。基本設計〜振り返りは共通の語彙として両方に割り当てる。生成物確認は機能スプリントだけである。詳細設計と実装は**往復可**（一直線だけではない）。

```mermaid
flowchart LR
  subgraph featureSprint [機能スプリント]
    basicDesign[基本設計]
    detailedDesign[詳細設計]
    implementation[実装]
    generatedCheck[生成物]
    testing[テスト]
    localVerify[ローカル確認]
    pr[PR]
    basicDesign --> detailedDesign
    detailedDesign <--> implementation
    implementation --> generatedCheck --> testing --> localVerify --> pr
  end
  subgraph releaseSprint [リリーススプリント]
    production[本番導入]
    verify[HTTPS確認]
    releaseNotes[リリースノート]
    production --> verify --> releaseNotes
  end
  subgraph cycleEnd [サイクル末尾]
    retrospective[振り返り]
    handoff[引き継ぎ]
    retrospective --> handoff
  end
  pr --> production
  releaseNotes --> retrospective
```

### 機能スプリント

| 段階     | やること                                                                                              | 置き場                                                                                                                                                                                                     |
| -------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 基本設計 | 誰の何を解くか、成功条件、やらないこと                                                                | [requirements.md](./requirements.md) の対象 US                                                                                                                                                             |
| 詳細設計 | 画面・データ・コピー文面・技術判断                                                                    | [design.md](./design.md)、[ADR](./adr/)、必要なら [conventions.md](./conventions.md)                                                                                                                       |
| 実装     | スコープどおりのコード。第一稿は Cursor でよい（[ADR-012](./adr/012-ai-usage-and-generated-code.md)） | `src/` と設定                                                                                                                                                                                              |
| 生成物   | 入れてないメジャー実装の持ち込みを見る。独自性の証明はしない                                          | [ADR-012](./adr/012-ai-usage-and-generated-code.md)。実装の直後、ローカル確認の前                                                                                                                          |
| テスト   | 壊れていないことを機械で見る                                                                          | `type-check`、lint / format、Vitest の単体（[ADR-009](./adr/archives/009-testing.md)）。PR では同じコマンドを GitHub Actions でも回す（[ADR-010](./adr/010-ci.md)）                                        |
| 確認     | **ローカル or dev** で受け入れ                                                                        | 入力・コピーなど US の成功条件                                                                                                                                                                             |
| PR       | 実装〜ローカル確認後に出す                                                                            | 1 US = 1 ブランチ = 1 PR。切り方は [conventions.md](./conventions.md) 第7節。CI `check` が通るまで直す。通過後にコメントと Approve を依頼し、揃ってから merge（[pr-merge](../.cursor/rules/pr-merge.mdc)） |

PR の直後に、対象の GitHub issue へ**日付付きの短いメモ**（数行）を残してよい。本振り返りの代わりにはしない。

実装中に判断が出たら、先に ADR / `design.md` を更新してからコードを続ける。

上流（要件・ADR・design）は Cursor と相談してよいが、選択肢・制約・決定は自分主導である（[ADR-012](./adr/012-ai-usage-and-generated-code.md)）。

### 生成物（実装の直後）

ローカル確認の前に、次を見る。通っても独自であることの証明にはしない。フックと CI はこのために今は足さない。

- `src/` が、`package.json` に入れてないメジャーなライブラリ（VueUse、lodash、date-fns など）の実装の再掲になっていないか
- `Copyright` / SPDX / 出典コメントが混ざっていないか
- ドメインの文面・構造が、知っている他の体調アプリの丸写しに見えないか

Vue / Pinia / Vite の使い方が公式に似ることは見ない。施設提供や商用でより強い証明が必要になったら [ADR-012](./adr/012-ai-usage-and-generated-code.md) を見直す。

### リリーススプリント

| 段階             | やること                                                               | 置き場                                                                                       |
| ---------------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| 本番環境への導入 | 利用者が触る HTTPS の公開面へ出す                                      | Vercel（[ADR-013](./adr/013-vercel-static-hosting.md)）。ビルドは Actions                    |
| 確認（総合）     | 本番 URL で受け入れ条件を人が満たすか見る。項目ごとに結果を残す        | 項目と結果は [test-items/](./test-items/README.md)。[ADR-009](./adr/archives/009-testing.md) |
| リリースノート   | 何が変わったかを短く残す。GitHub Releases からそのファイルへリンクする | [releases/](./releases/)                                                                     |

**確認の定義:** Preview URL だけでは足りない。利用者が使う本番 URL で Product Test をする。1項目ごとに、テスト内容、テスト日、環境ごとの結果、確認者を [test-items/](./test-items/README.md) に書く。新しい Product Test は直近の `product-test.md` をコピーして直す。

一周目は**初回リリーススプリント**として独立してよい（ホスト接続・HTTPS 総合・ノート・GitHub Release）。2周目以降は、機能 PR の merge 後に**短い再デプロイ**で足りる。公開面が更新されたら、触った操作だけ本番 URL で確認し、ノートを短く書く。

ホスト・セキュリティヘッダー・ビルド設定など、導入まわりを触ったリリースはノートに明記し、確認を厚くする。

公開後の不具合は修正して短い再デプロイとし、ノートに残す（パッチ）。

### セキュリティ（一周目）

アプリは記録を永続化しない（ADR-006）。ブラウザを閉じれば入力は消える。CORS や API 認証は、外部へ保存するまで対象外である。

残る関心は主に GitHub（公開リポジトリに秘密を置かない。デプロイトークンは Secrets）とホスティング（Vercel の HTTPS。ヘッダーは [ADR-013](./adr/013-vercel-static-hosting.md)）である。設定を足すときは、その画面の意味を説明してから書く。

### サイクル末尾（機能＋リリースのあと）

**リリースノートの後**に、1回の振り返りを行う。個人プロジェクトでは、次 US に効く話を整理し、**引き継ぎプロンプト**を書いて新しいチャットで次のサイクルを始める。

振り返りの見出しは次の3つに固定する。

```markdown
## 機能

（US・UX・設計でうまくいったこと / 持ち越し）

## リリース

（導入・HTTPS 確認・設定変更。触っていなければ「変更なし・再デプロイのみ」）

## 次 US

（次に解く US、未決、docs で正とする節）
```

引き継ぎプロンプトは、対象の GitHub issue に日付付きで残す。計画ファイルの末尾には書かない。恒久の判断は `docs/` が正。引き継ぎは新チャット起動用。

### 完了の定義

| 名称         | 条件                                                                                                     |
| ------------ | -------------------------------------------------------------------------------------------------------- |
| 機能完了     | 生成物確認（ADR-012）とローカル確認まで終わり、PR を merge した（単体は ADR-009 のとおり Vitest を含む） |
| リリース完了 | 本番 URL で総合確認し、[releases/](./releases/) を書き、GitHub Release からリンクした                    |
| サイクル完了 | 振り返り（3見出し）と引き継ぎプロンプトまで終え、次 US を開始できる                                      |

### 置き場（確定）

- **変更履歴の正**: [docs/releases/](./releases/)（ルートの `CHANGELOG.md` は作らない）
- **GitHub Releases**: 出すたびに1件。本文は短い要約と、上の Markdown へのリンク。アプリ内や X への埋め込みは置かない。ソースコードは添付しない。バックエンド開始後の成果物添付も今は決めず、各リリース時に判断する
- **作業の置き場**: GitHub issue。進捗と未決はそこに書く。Cursor の計画ファイル（`.plan.md` や Plans）は読まない。新しく書かない。末尾の引き継ぎも書かない。正は [issues-not-plans](../.cursor/rules/issues-not-plans.mdc)
- **引き継ぎプロンプト**: 対象の GitHub issue に日付付きで残す。計画ファイルの末尾には書かない
- **issue の見出し**: 終わった状態、範囲、やらないこと、未決、関連。未決が無ければその見出しは置かない。正は [issue-format](../.cursor/rules/issue-format.mdc)
- **規約の正**: コードとブランチの切り方は [conventions.md](./conventions.md)（第7節）。PR の merge は [`.cursor/rules/pr-merge.mdc`](../.cursor/rules/pr-merge.mdc)。push 前のリファクタは [`.cursor/rules/pre-push-refactor.mdc`](../.cursor/rules/pre-push-refactor.mdc)
- **生成物の確認**: 機能スプリントの実装直後。[ADR-012](./adr/012-ai-usage-and-generated-code.md)。Cursor ルールと CI には置かない

## ドキュメントの書き進め方

機能スプリントの基本設計・詳細設計で、次を行う。

1. **requirements.md** に、その US で解く「誰の・何の問題を・なぜ解くか」を書く
2. 技術的な判断が必要になるたびに **ADR** を1件書く
3. 実装に入る前に **design.md** で画面とデータ構造を整理する
4. 同じタイミングで、そのスコープの目的と「やらないこと」を短く固定する
5. 判断が変わった場合は、古いADRのステータスを `superseded by ADR-XXX` に変更し、新しいADRを起こす

## ADRのステータス

| ステータス              | 意味                               |
| ----------------------- | ---------------------------------- |
| `proposed`              | 提案中。まだ確定していない         |
| `accepted`              | 採用。この判断で進める             |
| `deprecated`            | 非推奨。この判断はもう有効ではない |
| `superseded by ADR-XXX` | 別のADRに置き換えられた            |

## 運用方針

- 完璧を目指さない。「その時点での判断」を記録することが目的
- 判断が後から変わることは想定内。変更の経緯が追跡できることに価値がある
- ドキュメントは実装中の判断でも更新する。製品全体を書き上げてから実装に入る、という進め方はしない
- 機能スプリントとリリーススプリントを分け、サイクル末尾で振り返りと引き継ぎを行う
- 上流の判断は自分主導、下流の第一稿は Cursor でよい。生成物はメジャーな他プロダクトの持ち込みを見る（ADR-012）
- 先のストーリー用に ADR 番号を予約しない。必要になった時点の次番号を使う
