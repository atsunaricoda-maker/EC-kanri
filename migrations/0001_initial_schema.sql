-- =====================================================
-- BizHub Database Schema
-- 請求書管理・売上報告システム
-- =====================================================

-- ユーザーテーブル（認証用）
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user', -- 'admin' or 'user'
  is_active INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- セッションテーブル
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- クライアント（取引先）テーブル
CREATE TABLE IF NOT EXISTS clients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE NOT NULL, -- クライアントコード（例：CL001）
  name TEXT NOT NULL,
  contact_name TEXT, -- 担当者名
  contact_email TEXT, -- 担当者メールアドレス
  address TEXT,
  phone TEXT,
  notes TEXT,
  is_active INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 案件テーブル
CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id INTEGER NOT NULL,
  code TEXT UNIQUE NOT NULL, -- 案件コード（例：PJ001）
  name TEXT NOT NULL,
  description TEXT,
  billing_cycle TEXT DEFAULT 'monthly', -- 'monthly', 'weekly', 'daily'
  is_active INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
);

-- 商品マスターテーブル
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL,
  code TEXT NOT NULL, -- 商品コード
  name TEXT NOT NULL,
  unit_price REAL DEFAULT 0, -- 単価
  unit TEXT DEFAULT '個', -- 単位（個、件、kg等）
  category TEXT, -- カテゴリ（商品、送料、手数料等）
  is_active INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  UNIQUE(project_id, code)
);

-- WMS（倉庫管理システム）マスターテーブル
CREATE TABLE IF NOT EXISTS wms_masters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE NOT NULL, -- WMSコード（例：WMS001）
  name TEXT NOT NULL, -- WMS名称（例：拠点A倉庫）
  description TEXT,
  is_active INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- WMS CSVマッピング定義テーブル
-- どの列をどの情報として使用するかを定義
CREATE TABLE IF NOT EXISTS wms_csv_mappings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  wms_id INTEGER NOT NULL,
  field_name TEXT NOT NULL, -- システム側のフィールド名
  csv_column_index INTEGER, -- CSVの列番号（0始まり）
  csv_column_name TEXT, -- CSVのヘッダー名
  transform_rule TEXT, -- 変換ルール（JSON形式）
  is_required INTEGER DEFAULT 0,
  default_value TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (wms_id) REFERENCES wms_masters(id) ON DELETE CASCADE,
  UNIQUE(wms_id, field_name)
);

-- WMS-案件紐付けテーブル（どのWMSがどの案件に関連するか）
CREATE TABLE IF NOT EXISTS wms_project_links (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  wms_id INTEGER NOT NULL,
  project_id INTEGER NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (wms_id) REFERENCES wms_masters(id) ON DELETE CASCADE,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  UNIQUE(wms_id, project_id)
);

-- WMS出荷実績データテーブル
CREATE TABLE IF NOT EXISTS wms_shipment_data (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  wms_id INTEGER NOT NULL,
  project_id INTEGER NOT NULL,
  order_number TEXT NOT NULL, -- 受注番号
  shipment_date DATE NOT NULL, -- 出荷日
  product_code TEXT,
  product_name TEXT,
  quantity INTEGER DEFAULT 1,
  unit_price REAL DEFAULT 0,
  shipping_fee REAL DEFAULT 0, -- 送料
  cod_fee REAL DEFAULT 0, -- 代引き手数料
  convenience_fee REAL DEFAULT 0, -- コンビニ決済手数料
  other_fee REAL DEFAULT 0, -- その他手数料
  raw_data TEXT, -- 元のCSV行データ（JSON形式）
  import_batch_id TEXT, -- インポートバッチID
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (wms_id) REFERENCES wms_masters(id) ON DELETE CASCADE,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

-- ECサイトマスターテーブル
CREATE TABLE IF NOT EXISTS ec_sites (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE NOT NULL, -- ECサイトコード
  name TEXT NOT NULL, -- ECサイト名（例：楽天、Amazon等）
  description TEXT,
  is_active INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ECサイト CSVマッピング定義テーブル
CREATE TABLE IF NOT EXISTS ec_csv_mappings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ec_site_id INTEGER NOT NULL,
  field_name TEXT NOT NULL,
  csv_column_index INTEGER,
  csv_column_name TEXT,
  transform_rule TEXT,
  is_required INTEGER DEFAULT 0,
  default_value TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (ec_site_id) REFERENCES ec_sites(id) ON DELETE CASCADE,
  UNIQUE(ec_site_id, field_name)
);

-- EC-案件紐付けテーブル
CREATE TABLE IF NOT EXISTS ec_project_links (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ec_site_id INTEGER NOT NULL,
  project_id INTEGER NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (ec_site_id) REFERENCES ec_sites(id) ON DELETE CASCADE,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  UNIQUE(ec_site_id, project_id)
);

-- 売上データテーブル
CREATE TABLE IF NOT EXISTS sales_data (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ec_site_id INTEGER NOT NULL,
  project_id INTEGER NOT NULL,
  order_number TEXT NOT NULL, -- 受注番号
  order_date DATE NOT NULL, -- 注文日
  order_status TEXT DEFAULT 'confirmed', -- confirmed, cancelled, pending
  product_code TEXT,
  product_name TEXT,
  quantity INTEGER DEFAULT 1,
  unit_price REAL DEFAULT 0,
  total_price REAL DEFAULT 0,
  shipping_fee REAL DEFAULT 0,
  commission REAL DEFAULT 0, -- 販売手数料
  raw_data TEXT,
  import_batch_id TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (ec_site_id) REFERENCES ec_sites(id) ON DELETE CASCADE,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  UNIQUE(ec_site_id, order_number, product_code)
);

-- 請求書テーブル
CREATE TABLE IF NOT EXISTS invoices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_number TEXT UNIQUE NOT NULL, -- 請求書番号
  client_id INTEGER NOT NULL,
  project_id INTEGER NOT NULL,
  billing_period_start DATE NOT NULL, -- 請求期間開始
  billing_period_end DATE NOT NULL, -- 請求期間終了
  issue_date DATE NOT NULL, -- 発行日
  due_date DATE, -- 支払期限
  subtotal REAL DEFAULT 0, -- 小計
  tax_rate REAL DEFAULT 0.10, -- 消費税率
  tax_amount REAL DEFAULT 0, -- 消費税額
  total_amount REAL DEFAULT 0, -- 合計金額
  status TEXT DEFAULT 'draft', -- draft, issued, sent, paid
  notes TEXT,
  sent_at DATETIME, -- 送信日時
  sent_by INTEGER, -- 送信者
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (client_id) REFERENCES clients(id),
  FOREIGN KEY (project_id) REFERENCES projects(id),
  FOREIGN KEY (sent_by) REFERENCES users(id)
);

-- 請求書項目テーブル
CREATE TABLE IF NOT EXISTS invoice_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_id INTEGER NOT NULL,
  sort_order INTEGER DEFAULT 0, -- 表示順
  item_category TEXT NOT NULL, -- 項目カテゴリ
  item_name TEXT NOT NULL, -- 項目名
  description TEXT,
  quantity REAL DEFAULT 1,
  unit TEXT DEFAULT '件',
  unit_price REAL DEFAULT 0,
  amount REAL DEFAULT 0, -- 金額
  is_irregular INTEGER DEFAULT 0, -- イレギュラー項目フラグ
  source_type TEXT, -- 'wms', 'manual', 'calculated'
  source_id INTEGER, -- 元データID
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE
);

-- 請求項目テンプレートテーブル（表示項目・並び順の事前定義用）
CREATE TABLE IF NOT EXISTS invoice_item_templates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL,
  sort_order INTEGER DEFAULT 0,
  item_category TEXT NOT NULL,
  item_name TEXT NOT NULL,
  default_unit TEXT DEFAULT '件',
  default_unit_price REAL DEFAULT 0,
  is_active INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

-- インデックス作成
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_projects_client_id ON projects(client_id);
CREATE INDEX IF NOT EXISTS idx_products_project_id ON products(project_id);
CREATE INDEX IF NOT EXISTS idx_wms_shipment_data_order_number ON wms_shipment_data(order_number);
CREATE INDEX IF NOT EXISTS idx_wms_shipment_data_shipment_date ON wms_shipment_data(shipment_date);
CREATE INDEX IF NOT EXISTS idx_wms_shipment_data_project_id ON wms_shipment_data(project_id);
CREATE INDEX IF NOT EXISTS idx_sales_data_order_number ON sales_data(order_number);
CREATE INDEX IF NOT EXISTS idx_sales_data_order_date ON sales_data(order_date);
CREATE INDEX IF NOT EXISTS idx_sales_data_project_id ON sales_data(project_id);
CREATE INDEX IF NOT EXISTS idx_invoices_client_id ON invoices(client_id);
CREATE INDEX IF NOT EXISTS idx_invoices_project_id ON invoices(project_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);
CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice_id ON invoice_items(invoice_id);
