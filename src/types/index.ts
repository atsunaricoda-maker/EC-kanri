// =====================================================
// BizHub 型定義
// =====================================================

// Cloudflare Bindings
export type Bindings = {
  DB: D1Database;
}

// ユーザー
export interface User {
  id: number;
  email: string;
  password_hash: string;
  name: string;
  role: 'admin' | 'user';
  is_active: number;
  created_at: string;
  updated_at: string;
}

// セッション
export interface Session {
  id: string;
  user_id: number;
  expires_at: string;
  created_at: string;
}

// クライアント
export interface Client {
  id: number;
  code: string;
  name: string;
  contact_name?: string;
  contact_email?: string;
  address?: string;
  phone?: string;
  notes?: string;
  is_active: number;
  created_at: string;
  updated_at: string;
}

// 案件
export interface Project {
  id: number;
  client_id: number;
  code: string;
  name: string;
  description?: string;
  billing_cycle: 'monthly' | 'weekly' | 'daily';
  is_active: number;
  created_at: string;
  updated_at: string;
}

// 商品
export interface Product {
  id: number;
  project_id: number;
  code: string;
  name: string;
  unit_price: number;
  unit: string;
  category?: string;
  is_active: number;
  created_at: string;
  updated_at: string;
}

// WMSマスター
export interface WmsMaster {
  id: number;
  code: string;
  name: string;
  description?: string;
  is_active: number;
  created_at: string;
  updated_at: string;
}

// WMS CSVマッピング
export interface WmsCsvMapping {
  id: number;
  wms_id: number;
  field_name: string;
  csv_column_index?: number;
  csv_column_name?: string;
  transform_rule?: string;
  is_required: number;
  default_value?: string;
  created_at: string;
  updated_at: string;
}

// WMS出荷実績
export interface WmsShipmentData {
  id: number;
  wms_id: number;
  project_id: number;
  order_number: string;
  shipment_date: string;
  product_code?: string;
  product_name?: string;
  quantity: number;
  unit_price: number;
  shipping_fee: number;
  cod_fee: number;
  convenience_fee: number;
  other_fee: number;
  raw_data?: string;
  import_batch_id?: string;
  created_at: string;
}

// ECサイト
export interface EcSite {
  id: number;
  code: string;
  name: string;
  description?: string;
  is_active: number;
  created_at: string;
  updated_at: string;
}

// 売上データ
export interface SalesData {
  id: number;
  ec_site_id: number;
  project_id: number;
  order_number: string;
  order_date: string;
  order_status: 'confirmed' | 'cancelled' | 'pending';
  product_code?: string;
  product_name?: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  shipping_fee: number;
  commission: number;
  raw_data?: string;
  import_batch_id?: string;
  created_at: string;
  updated_at: string;
}

// 請求書
export interface Invoice {
  id: number;
  invoice_number: string;
  client_id: number;
  project_id: number;
  billing_period_start: string;
  billing_period_end: string;
  issue_date: string;
  due_date?: string;
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  total_amount: number;
  status: 'draft' | 'issued' | 'sent' | 'paid';
  notes?: string;
  sent_at?: string;
  sent_by?: number;
  created_at: string;
  updated_at: string;
}

// 請求書項目
export interface InvoiceItem {
  id: number;
  invoice_id: number;
  sort_order: number;
  item_category: string;
  item_name: string;
  description?: string;
  quantity: number;
  unit: string;
  unit_price: number;
  amount: number;
  is_irregular: number;
  source_type?: 'wms' | 'manual' | 'calculated';
  source_id?: number;
  created_at: string;
}

// 請求項目テンプレート
export interface InvoiceItemTemplate {
  id: number;
  project_id: number;
  sort_order: number;
  item_category: string;
  item_name: string;
  default_unit: string;
  default_unit_price: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

// API レスポンス型
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// ページネーション
export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// 認証済みユーザー情報（セッションから取得）
export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: 'admin' | 'user';
}
