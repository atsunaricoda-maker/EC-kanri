-- =====================================================
-- BizHub 初期データ
-- =====================================================

-- 管理者ユーザー（パスワード: admin123）
-- ハッシュはSHA-256で生成
INSERT OR IGNORE INTO users (email, password_hash, name, role) VALUES 
  ('admin@example.com', '240be518fabd2724ddb6f04eeb9d5b059c359f2e6b25bbe9c32ad53d77ca6c9e', '管理者', 'admin'),
  ('user@example.com', 'ef92b778bafe771e89245b89ecbc08a44a4e166c06659911881f383d4473e94f', '一般ユーザー', 'user');

-- クライアント（取引先）サンプル
INSERT OR IGNORE INTO clients (code, name, contact_name, contact_email, address, phone) VALUES 
  ('CL001', '株式会社サンプル商事', '山田太郎', 'yamada@sample.co.jp', '東京都渋谷区1-1-1', '03-1234-5678'),
  ('CL002', '有限会社テスト物流', '鈴木花子', 'suzuki@test-logistics.jp', '大阪府大阪市2-2-2', '06-9876-5432'),
  ('CL003', 'ECショップA', '田中次郎', 'tanaka@ecshop-a.com', '愛知県名古屋市3-3-3', '052-1111-2222');

-- 案件サンプル
INSERT OR IGNORE INTO projects (client_id, code, name, description, billing_cycle) VALUES 
  (1, 'PJ001', 'サンプル商事EC事業', 'サンプル商事様のEC発送代行業務', 'monthly'),
  (1, 'PJ002', 'サンプル商事定期便', 'サンプル商事様の定期購入発送', 'monthly'),
  (2, 'PJ003', 'テスト物流倉庫業務', 'テスト物流様の在庫管理・発送業務', 'monthly'),
  (3, 'PJ004', 'ECショップA発送代行', 'ECショップA様の全商品発送', 'monthly');

-- 商品マスターサンプル
INSERT OR IGNORE INTO products (project_id, code, name, unit_price, unit, category) VALUES 
  (1, 'ITEM001', '商品A（単品）', 100, '個', '商品'),
  (1, 'ITEM002', '商品B（セット）', 250, 'セット', '商品'),
  (1, 'SHIP001', '宅配便送料', 800, '件', '送料'),
  (1, 'SHIP002', 'メール便送料', 300, '件', '送料'),
  (1, 'FEE001', '代引き手数料', 330, '件', '手数料'),
  (1, 'FEE002', 'コンビニ決済手数料', 220, '件', '手数料'),
  (2, 'SUB001', '定期便Aコース', 500, '件', '商品'),
  (2, 'SUB002', '定期便Bコース', 800, '件', '商品'),
  (3, 'STORE001', '保管料（パレット）', 3000, 'パレット', '保管'),
  (3, 'STORE002', '保管料（棚）', 500, '棚', '保管'),
  (4, 'EC001', 'アパレル発送', 150, '件', '発送'),
  (4, 'EC002', 'ギフト包装', 100, '件', 'オプション');

-- WMSマスターサンプル
INSERT OR IGNORE INTO wms_masters (code, name, description) VALUES 
  ('WMS001', '東京第一倉庫', '東京エリアのメイン倉庫'),
  ('WMS002', '大阪物流センター', '関西エリアの物流拠点'),
  ('WMS003', '名古屋倉庫', '中部エリアの倉庫');

-- WMS-案件紐付け
INSERT OR IGNORE INTO wms_project_links (wms_id, project_id) VALUES 
  (1, 1), (1, 2), -- 東京第一倉庫 → サンプル商事の2案件
  (2, 3),          -- 大阪物流センター → テスト物流
  (3, 4);          -- 名古屋倉庫 → ECショップA

-- WMS CSVマッピング定義サンプル（東京第一倉庫用）
INSERT OR IGNORE INTO wms_csv_mappings (wms_id, field_name, csv_column_index, csv_column_name, is_required, default_value) VALUES 
  (1, 'order_number', 0, '受注番号', 1, NULL),
  (1, 'shipment_date', 1, '出荷日', 1, NULL),
  (1, 'product_code', 2, '商品コード', 0, NULL),
  (1, 'product_name', 3, '商品名', 0, NULL),
  (1, 'quantity', 4, '数量', 0, '1'),
  (1, 'unit_price', 5, '単価', 0, '0'),
  (1, 'shipping_fee', 6, '送料', 0, '0'),
  (1, 'cod_fee', 7, '代引き手数料', 0, '0');

-- ECサイトマスターサンプル
INSERT OR IGNORE INTO ec_sites (code, name, description) VALUES 
  ('EC001', '楽天市場', '楽天市場の売上データ'),
  ('EC002', 'Amazon', 'Amazon Japanの売上データ'),
  ('EC003', 'Yahoo!ショッピング', 'Yahoo!ショッピングの売上データ'),
  ('EC004', '自社サイト', '自社ECサイトの売上データ'),
  ('EC005', 'BASE', 'BASEストアの売上データ'),
  ('EC006', 'Shopify', 'Shopifyストアの売上データ');

-- EC-案件紐付け
INSERT OR IGNORE INTO ec_project_links (ec_site_id, project_id) VALUES 
  (1, 1), (2, 1), (3, 1), -- サンプル商事EC事業 → 楽天、Amazon、Yahoo
  (4, 2),                  -- サンプル商事定期便 → 自社サイト
  (5, 4), (6, 4);          -- ECショップA → BASE、Shopify

-- 請求項目テンプレートサンプル
INSERT OR IGNORE INTO invoice_item_templates (project_id, sort_order, item_category, item_name, default_unit, default_unit_price) VALUES 
  (1, 1, '発送作業', '出荷作業料', '件', 100),
  (1, 2, '発送作業', 'ピッキング料', '点', 20),
  (1, 3, '発送作業', '梱包資材費', '件', 50),
  (1, 4, '配送', '宅配便送料', '件', 0),
  (1, 5, '配送', 'メール便送料', '件', 0),
  (1, 6, '手数料', '代引き手数料', '件', 0),
  (1, 7, '手数料', 'コンビニ決済手数料', '件', 0),
  (1, 8, 'その他', 'その他費用', '式', 0);
