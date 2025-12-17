# BizHub - 請求書管理・売上報告システム

## 概要
BizHubは、物流・EC事業者向けの請求書管理と売上報告を一元管理するWebアプリケーションです。

## 主な機能

### ✅ Phase 1: 基盤機能
- **認証機能**: シンプルなログイン/ログアウト（管理者・一般ユーザー対応）
- **クライアント管理**: 取引先の登録・編集・削除
- **案件管理**: クライアントごとの案件登録・請求サイクル設定
- **商品マスター**: 案件ごとの商品・サービス登録
- **WMS管理**: 倉庫管理システムの登録・CSVマッピング定義

### ✅ Phase 2: 請求書機能
- **CSVインポート**: WMS出荷データのCSVアップロード・取り込み
- **CSVプレビュー**: インポート前のデータ確認
- **請求書生成**: WMSデータから自動で請求書を生成
- **イレギュラー項目**: 手動での請求項目追加・編集
- **請求書管理**: 一覧表示・詳細表示・ステータス管理
- **権限管理**: 送信済み変更は管理者のみ

### 🚧 未実装機能
- **PDF生成**: 請求書のPDF出力
- **メール送信**: PDF添付での請求書送信
- **売上報告**: ECサイトデータ取り込み・ダッシュボード

## URL
- **開発環境**: https://3000-il8koibnoeph6yh93flf1-82b888ba.sandbox.novita.ai

## デモアカウント
| アカウント | メール | パスワード |
|-----------|--------|------------|
| 管理者 | admin@example.com | admin123 |
| 一般ユーザー | user@example.com | password123 |

## 技術スタック
- **バックエンド**: Hono (TypeScript)
- **データベース**: Cloudflare D1 (SQLite)
- **フロントエンド**: Tailwind CSS + Vanilla JavaScript
- **デプロイ**: Cloudflare Pages

## ページ一覧

| パス | 説明 |
|------|------|
| `/login` | ログインページ |
| `/dashboard` | ダッシュボード |
| `/clients` | クライアント管理 |
| `/projects` | 案件管理 |
| `/products` | 商品マスター |
| `/wms` | WMS管理 |
| `/import` | CSVインポート |
| `/invoices` | 請求書一覧 |
| `/invoices/:id` | 請求書詳細 |

## API一覧

### 認証 `/api/auth`
| メソッド | パス | 説明 |
|---------|------|------|
| POST | `/login` | ログイン |
| POST | `/logout` | ログアウト |
| GET | `/me` | 現在のユーザー情報 |
| PUT | `/password` | パスワード変更 |

### クライアント `/api/clients`
| メソッド | パス | 説明 |
|---------|------|------|
| GET | `/` | 一覧取得 |
| GET | `/:id` | 詳細取得 |
| POST | `/` | 作成 |
| PUT | `/:id` | 更新 |
| DELETE | `/:id` | 削除 |

### 案件 `/api/projects`
| メソッド | パス | 説明 |
|---------|------|------|
| GET | `/` | 一覧取得 |
| GET | `/:id` | 詳細取得 |
| POST | `/` | 作成 |
| PUT | `/:id` | 更新 |
| DELETE | `/:id` | 削除 |

### 商品 `/api/products`
| メソッド | パス | 説明 |
|---------|------|------|
| GET | `/` | 一覧取得 |
| GET | `/categories` | カテゴリ一覧 |
| GET | `/:id` | 詳細取得 |
| POST | `/` | 作成 |
| POST | `/bulk` | 一括登録 |
| PUT | `/:id` | 更新 |
| DELETE | `/:id` | 削除 |

### WMS `/api/wms`
| メソッド | パス | 説明 |
|---------|------|------|
| GET | `/` | 一覧取得 |
| GET | `/fields/available` | 利用可能フィールド |
| GET | `/:id` | 詳細取得 |
| POST | `/` | 作成 |
| PUT | `/:id` | 更新 |
| DELETE | `/:id` | 削除 |
| PUT | `/:id/mappings` | マッピング更新 |
| POST | `/:id/projects` | 案件紐付け |

### インポート `/api/import`
| メソッド | パス | 説明 |
|---------|------|------|
| POST | `/preview` | CSVプレビュー |
| POST | `/wms/:wmsId` | WMSデータインポート |
| GET | `/history` | インポート履歴 |
| GET | `/data` | インポート済みデータ |
| GET | `/summary` | 集計データ |

### 請求書 `/api/invoices`
| メソッド | パス | 説明 |
|---------|------|------|
| GET | `/` | 一覧取得 |
| GET | `/:id` | 詳細取得 |
| POST | `/generate` | 自動生成 |
| PUT | `/:id` | 更新 |
| DELETE | `/:id` | 削除 |
| POST | `/:id/items` | 項目追加 |
| PUT | `/:id/items/:itemId` | 項目更新 |
| DELETE | `/:id/items/:itemId` | 項目削除 |
| PUT | `/:id/status` | ステータス変更 |

## データモデル

### 主要テーブル
- `users` - ユーザー
- `sessions` - セッション
- `clients` - クライアント
- `projects` - 案件
- `products` - 商品マスター
- `wms_masters` - WMSマスター
- `wms_csv_mappings` - CSVマッピング
- `wms_shipment_data` - 出荷実績
- `invoices` - 請求書
- `invoice_items` - 請求書項目
- `invoice_item_templates` - 請求項目テンプレート

## 開発

### ローカル開発
```bash
# 依存関係インストール
npm install

# データベース初期化
npm run db:migrate:local
npm run db:seed

# ビルド & 開発サーバー起動
npm run build
pm2 start ecosystem.config.cjs

# ログ確認
pm2 logs bizhub --nostream
```

### デプロイ
```bash
npm run deploy:prod
```

## 請求書ワークフロー

1. **WMSデータインポート** - CSVアップロードで出荷実績を取り込み
2. **請求書生成** - 期間を指定して自動生成
3. **項目編集** - イレギュラー項目の追加・修正
4. **発行** - ステータスを「発行済み」に変更
5. **送信** - 管理者が「送信済み」に変更
6. **入金確認** - 「入金済み」に変更

## ライセンス
Private - 無断複製・配布禁止

## 更新履歴
- 2025-12-17: Phase 2 完成（請求書機能）
- 2025-12-17: Phase 1 完成（基本機能）
