# BizHub - 請求書管理・売上報告システム

## 概要
BizHubは、物流・EC事業者向けの請求書管理と売上報告を一元管理するWebアプリケーションです。

## 主な機能

### ✅ 完成済み機能（Phase 1）
- **認証機能**: シンプルなログイン/ログアウト（管理者・一般ユーザー対応）
- **クライアント管理**: 取引先の登録・編集・削除
- **案件管理**: クライアントごとの案件登録・請求サイクル設定
- **商品マスター**: 案件ごとの商品・サービス登録
- **WMS管理**: 倉庫管理システムの登録・CSVマッピング定義

### 🚧 開発中機能（Phase 2）
- CSVインポート機能
- 請求書生成・プレビュー
- イレギュラー請求項目
- PDF生成・メール送信

### 📋 今後の予定（Phase 3）
- ECサイトCSV取り込み
- キャンセル処理・更新ロジック
- ダッシュボード・レポート
- 時系列分析機能

## URL
- **開発環境**: https://3000-il8koibnoeph6yh93flf1-82b888ba.sandbox.novita.ai

## デモアカウント
- **管理者**: admin@example.com / admin123
- **一般ユーザー**: user@example.com / password123

## 技術スタック
- **バックエンド**: Hono (TypeScript)
- **データベース**: Cloudflare D1 (SQLite)
- **フロントエンド**: Tailwind CSS + Vanilla JavaScript
- **デプロイ**: Cloudflare Pages

## API一覧

### 認証
| メソッド | パス | 説明 |
|---------|------|------|
| POST | `/api/auth/login` | ログイン |
| POST | `/api/auth/logout` | ログアウト |
| GET | `/api/auth/me` | 現在のユーザー情報 |
| PUT | `/api/auth/password` | パスワード変更 |

### クライアント
| メソッド | パス | 説明 |
|---------|------|------|
| GET | `/api/clients` | クライアント一覧 |
| GET | `/api/clients/:id` | クライアント詳細 |
| POST | `/api/clients` | クライアント作成 |
| PUT | `/api/clients/:id` | クライアント更新 |
| DELETE | `/api/clients/:id` | クライアント削除 |

### 案件
| メソッド | パス | 説明 |
|---------|------|------|
| GET | `/api/projects` | 案件一覧 |
| GET | `/api/projects/:id` | 案件詳細 |
| POST | `/api/projects` | 案件作成 |
| PUT | `/api/projects/:id` | 案件更新 |
| DELETE | `/api/projects/:id` | 案件削除 |

### 商品マスター
| メソッド | パス | 説明 |
|---------|------|------|
| GET | `/api/products` | 商品一覧 |
| GET | `/api/products/categories` | カテゴリ一覧 |
| GET | `/api/products/:id` | 商品詳細 |
| POST | `/api/products` | 商品作成 |
| POST | `/api/products/bulk` | 商品一括登録 |
| PUT | `/api/products/:id` | 商品更新 |
| DELETE | `/api/products/:id` | 商品削除 |

### WMS
| メソッド | パス | 説明 |
|---------|------|------|
| GET | `/api/wms` | WMS一覧 |
| GET | `/api/wms/fields/available` | 利用可能フィールド一覧 |
| GET | `/api/wms/:id` | WMS詳細（マッピング含む）|
| POST | `/api/wms` | WMS作成 |
| PUT | `/api/wms/:id` | WMS更新 |
| DELETE | `/api/wms/:id` | WMS削除 |
| PUT | `/api/wms/:id/mappings` | CSVマッピング更新 |
| POST | `/api/wms/:id/projects` | 案件紐付け |

## データモデル

### 主要テーブル
- `users` - ユーザー（認証）
- `sessions` - セッション管理
- `clients` - クライアント（取引先）
- `projects` - 案件
- `products` - 商品マスター
- `wms_masters` - WMSマスター
- `wms_csv_mappings` - WMS CSVマッピング定義
- `wms_shipment_data` - 出荷実績データ
- `ec_sites` - ECサイトマスター
- `sales_data` - 売上データ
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

# 開発サーバー起動
npm run build
pm2 start ecosystem.config.cjs
```

### デプロイ
```bash
# Cloudflare Pagesへデプロイ
npm run deploy:prod
```

## ライセンス
Private - 無断複製・配布禁止

## 更新履歴
- 2025-12-17: Phase 1 完成（基本機能）
