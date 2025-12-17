import { Hono } from 'hono'
import type { Bindings, SalesData, ApiResponse, PaginatedResponse, AuthUser } from '../types'

const sales = new Hono<{ Bindings: Bindings; Variables: { user: AuthUser } }>()

// ECサイト一覧取得
sales.get('/ec-sites', async (c) => {
  try {
    const results = await c.env.DB.prepare(
      'SELECT * FROM ec_sites WHERE is_active = 1 ORDER BY name ASC'
    ).all()
    
    return c.json<ApiResponse>({
      success: true,
      data: results.results
    })
  } catch (error) {
    console.error('Get EC sites error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: 'ECサイト一覧の取得に失敗しました' 
    }, 500)
  }
})

// ECサイト登録
sales.post('/ec-sites', async (c) => {
  try {
    const { code, name, description } = await c.req.json()
    
    if (!code || !name) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: 'コードと名前は必須です' 
      }, 400)
    }
    
    // 重複チェック
    const existing = await c.env.DB.prepare(
      'SELECT id FROM ec_sites WHERE code = ?'
    ).bind(code).first()
    
    if (existing) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: 'このコードは既に使用されています' 
      }, 400)
    }
    
    await c.env.DB.prepare(
      'INSERT INTO ec_sites (code, name, description) VALUES (?, ?, ?)'
    ).bind(code, name, description || null).run()
    
    return c.json<ApiResponse>({
      success: true,
      message: 'ECサイトを登録しました'
    }, 201)
    
  } catch (error) {
    console.error('Create EC site error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: 'ECサイトの登録に失敗しました' 
    }, 500)
  }
})

// ECサイト更新
sales.put('/ec-sites/:id', async (c) => {
  try {
    const id = c.req.param('id')
    const { code, name, description, is_active } = await c.req.json()
    
    await c.env.DB.prepare(`
      UPDATE ec_sites SET 
        code = ?, name = ?, description = ?, is_active = ?,
        updated_at = datetime('now')
      WHERE id = ?
    `).bind(
      code, name, description || null, is_active ?? 1, id
    ).run()
    
    return c.json<ApiResponse>({
      success: true,
      message: 'ECサイトを更新しました'
    })
    
  } catch (error) {
    console.error('Update EC site error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: 'ECサイトの更新に失敗しました' 
    }, 500)
  }
})

// ECサイト削除
sales.delete('/ec-sites/:id', async (c) => {
  try {
    const id = c.req.param('id')
    
    // 関連データがあるかチェック
    const hasData = await c.env.DB.prepare(
      'SELECT COUNT(*) as count FROM sales_data WHERE ec_site_id = ?'
    ).bind(id).first<{ count: number }>()
    
    if (hasData && hasData.count > 0) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '売上データが紐付いているため削除できません' 
      }, 400)
    }
    
    await c.env.DB.prepare('DELETE FROM ec_sites WHERE id = ?').bind(id).run()
    
    return c.json<ApiResponse>({
      success: true,
      message: 'ECサイトを削除しました'
    })
    
  } catch (error) {
    console.error('Delete EC site error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: 'ECサイトの削除に失敗しました' 
    }, 500)
  }
})

// EC売上CSVインポート
sales.post('/import', async (c) => {
  try {
    const formData = await c.req.formData()
    const file = formData.get('file') as File
    const ecSiteId = formData.get('ec_site_id') as string
    const projectId = formData.get('project_id') as string
    
    if (!file || !ecSiteId || !projectId) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: 'ファイル、ECサイト、案件は必須です' 
      }, 400)
    }
    
    const text = await file.text()
    const lines = text.split(/\r?\n/).filter(line => line.trim())
    
    if (lines.length < 2) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: 'データがありません' 
      }, 400)
    }
    
    // ヘッダー解析 (自動マッピング)
    const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''))
    
    // カラムマッピング（柔軟に対応）
    const columnMap: { [key: string]: number } = {}
    const fieldMappings = {
      order_number: ['受注番号', '注文番号', 'order_number', 'order_id', '注文ID'],
      order_date: ['受注日', '注文日', 'order_date', '購入日'],
      product_code: ['商品コード', 'product_code', 'SKU'],
      product_name: ['商品名', 'product_name', '商品'],
      quantity: ['数量', 'quantity', '個数'],
      unit_price: ['単価', 'unit_price', '販売価格'],
      total_price: ['合計', 'total_price', '小計', '金額'],
      shipping_fee: ['送料', 'shipping_fee'],
      commission: ['手数料', 'commission', 'モール手数料'],
      order_status: ['ステータス', 'status', 'order_status', '受注状態']
    }
    
    for (const [field, aliases] of Object.entries(fieldMappings)) {
      for (let i = 0; i < headers.length; i++) {
        const header = headers[i].toLowerCase()
        if (aliases.some(alias => header.includes(alias.toLowerCase()))) {
          columnMap[field] = i
          break
        }
      }
    }
    
    // 受注番号は必須
    if (columnMap.order_number === undefined) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '受注番号の列が見つかりません' 
      }, 400)
    }
    
    const batchId = `EC-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`
    let imported = 0
    let updated = 0
    let skipped = 0
    const errors: string[] = []
    
    for (let i = 1; i < lines.length; i++) {
      try {
        const values = parseCSVLine(lines[i])
        if (values.length === 0) continue
        
        const orderNumber = values[columnMap.order_number]?.trim()
        if (!orderNumber) {
          skipped++
          continue
        }
        
        // 日付パース
        let orderDate = values[columnMap.order_date]?.trim() || new Date().toISOString().split('T')[0]
        orderDate = parseDate(orderDate)
        
        // ステータス判定
        let orderStatus: 'confirmed' | 'cancelled' | 'pending' = 'confirmed'
        const statusValue = values[columnMap.order_status]?.trim()?.toLowerCase() || ''
        if (statusValue.includes('キャンセル') || statusValue.includes('cancel')) {
          orderStatus = 'cancelled'
        } else if (statusValue.includes('保留') || statusValue.includes('pending')) {
          orderStatus = 'pending'
        }
        
        // 既存データチェック（過去4日分のキャンセル処理対応）
        const existing = await c.env.DB.prepare(
          'SELECT id, order_status FROM sales_data WHERE order_number = ? AND ec_site_id = ? AND project_id = ?'
        ).bind(orderNumber, ecSiteId, projectId).first<{ id: number, order_status: string }>()
        
        if (existing) {
          // 既存データを更新（キャンセル処理など）
          await c.env.DB.prepare(`
            UPDATE sales_data SET
              order_status = ?,
              updated_at = datetime('now')
            WHERE id = ?
          `).bind(orderStatus, existing.id).run()
          updated++
        } else {
          // 新規データを挿入
          await c.env.DB.prepare(`
            INSERT INTO sales_data (
              ec_site_id, project_id, order_number, order_date, order_status,
              product_code, product_name, quantity, unit_price, total_price,
              shipping_fee, commission, raw_data, import_batch_id
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).bind(
            ecSiteId,
            projectId,
            orderNumber,
            orderDate,
            orderStatus,
            values[columnMap.product_code]?.trim() || null,
            values[columnMap.product_name]?.trim() || null,
            parseInt(values[columnMap.quantity]) || 1,
            parseFloat(values[columnMap.unit_price]) || 0,
            parseFloat(values[columnMap.total_price]) || 0,
            parseFloat(values[columnMap.shipping_fee]) || 0,
            parseFloat(values[columnMap.commission]) || 0,
            lines[i],
            batchId
          ).run()
          imported++
        }
        
      } catch (error) {
        errors.push(`行${i + 1}: ${error instanceof Error ? error.message : '不明なエラー'}`)
        skipped++
      }
    }
    
    return c.json<ApiResponse>({
      success: true,
      data: { imported, updated, skipped, errors, batchId },
      message: `${imported}件インポート、${updated}件更新しました`
    })
    
  } catch (error) {
    console.error('Sales import error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: '売上データのインポートに失敗しました' 
    }, 500)
  }
})

// 売上データ一覧取得
sales.get('/data', async (c) => {
  try {
    const page = parseInt(c.req.query('page') || '1')
    const limit = parseInt(c.req.query('limit') || '50')
    const ecSiteId = c.req.query('ec_site_id')
    const projectId = c.req.query('project_id')
    const dateFrom = c.req.query('date_from')
    const dateTo = c.req.query('date_to')
    const status = c.req.query('status')
    
    let whereClause = '1=1'
    const params: any[] = []
    
    if (ecSiteId) {
      whereClause += ' AND s.ec_site_id = ?'
      params.push(ecSiteId)
    }
    
    if (projectId) {
      whereClause += ' AND s.project_id = ?'
      params.push(projectId)
    }
    
    if (dateFrom) {
      whereClause += ' AND s.order_date >= ?'
      params.push(dateFrom)
    }
    
    if (dateTo) {
      whereClause += ' AND s.order_date <= ?'
      params.push(dateTo)
    }
    
    if (status) {
      whereClause += ' AND s.order_status = ?'
      params.push(status)
    }
    
    const offset = (page - 1) * limit
    
    const countResult = await c.env.DB.prepare(
      `SELECT COUNT(*) as count FROM sales_data s WHERE ${whereClause}`
    ).bind(...params).first<{ count: number }>()
    
    const total = countResult?.count || 0
    
    const results = await c.env.DB.prepare(`
      SELECT s.*, 
        e.name as ec_site_name,
        p.name as project_name, p.code as project_code
      FROM sales_data s
      JOIN ec_sites e ON s.ec_site_id = e.id
      JOIN projects p ON s.project_id = p.id
      WHERE ${whereClause}
      ORDER BY s.order_date DESC, s.created_at DESC
      LIMIT ? OFFSET ?
    `).bind(...params, limit, offset).all()
    
    return c.json<PaginatedResponse<SalesData>>({
      success: true,
      data: results.results as any[],
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    })
    
  } catch (error) {
    console.error('Get sales data error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: '売上データの取得に失敗しました' 
    }, 500)
  }
})

// 売上サマリー（ダッシュボード用）
sales.get('/summary', async (c) => {
  try {
    const projectId = c.req.query('project_id')
    const dateFrom = c.req.query('date_from')
    const dateTo = c.req.query('date_to')
    
    let whereClause = "order_status = 'confirmed'"
    const params: any[] = []
    
    if (projectId) {
      whereClause += ' AND project_id = ?'
      params.push(projectId)
    }
    
    if (dateFrom) {
      whereClause += ' AND order_date >= ?'
      params.push(dateFrom)
    }
    
    if (dateTo) {
      whereClause += ' AND order_date <= ?'
      params.push(dateTo)
    }
    
    // 全体サマリー
    const totalSummary = await c.env.DB.prepare(`
      SELECT 
        COUNT(DISTINCT order_number) as total_orders,
        SUM(quantity) as total_quantity,
        SUM(total_price) as total_sales,
        SUM(shipping_fee) as total_shipping,
        SUM(commission) as total_commission,
        COUNT(CASE WHEN order_status = 'cancelled' THEN 1 END) as cancelled_count
      FROM sales_data
      WHERE ${whereClause.replace("order_status = 'confirmed'", "1=1")}
    `).bind(...params).first()
    
    // 日別サマリー（直近30日）
    const dailySummary = await c.env.DB.prepare(`
      SELECT 
        order_date,
        COUNT(DISTINCT order_number) as order_count,
        SUM(quantity) as quantity,
        SUM(total_price) as sales,
        COUNT(CASE WHEN order_status = 'cancelled' THEN 1 END) as cancelled
      FROM sales_data
      WHERE ${whereClause}
      GROUP BY order_date
      ORDER BY order_date DESC
      LIMIT 30
    `).bind(...params).all()
    
    // ECサイト別サマリー
    const ecSiteSummary = await c.env.DB.prepare(`
      SELECT 
        e.name as ec_site_name,
        COUNT(DISTINCT s.order_number) as order_count,
        SUM(s.total_price) as sales
      FROM sales_data s
      JOIN ec_sites e ON s.ec_site_id = e.id
      WHERE ${whereClause.replace('order_status', 's.order_status').replace('project_id', 's.project_id').replace('order_date', 's.order_date')}
      GROUP BY s.ec_site_id
      ORDER BY sales DESC
    `).bind(...params).all()
    
    // 案件別サマリー
    const projectSummary = await c.env.DB.prepare(`
      SELECT 
        p.name as project_name,
        COUNT(DISTINCT s.order_number) as order_count,
        SUM(s.total_price) as sales
      FROM sales_data s
      JOIN projects p ON s.project_id = p.id
      WHERE ${whereClause.replace('order_status', 's.order_status').replace('project_id', 's.project_id').replace('order_date', 's.order_date')}
      GROUP BY s.project_id
      ORDER BY sales DESC
    `).bind(...params).all()
    
    return c.json<ApiResponse>({
      success: true,
      data: {
        total: totalSummary,
        daily: dailySummary.results,
        byEcSite: ecSiteSummary.results,
        byProject: projectSummary.results
      }
    })
    
  } catch (error) {
    console.error('Get sales summary error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: '売上サマリーの取得に失敗しました' 
    }, 500)
  }
})

// 月別サマリー
sales.get('/monthly', async (c) => {
  try {
    const projectId = c.req.query('project_id')
    const year = c.req.query('year') || new Date().getFullYear().toString()
    
    let whereClause = "order_status = 'confirmed' AND strftime('%Y', order_date) = ?"
    const params: any[] = [year]
    
    if (projectId) {
      whereClause += ' AND project_id = ?'
      params.push(projectId)
    }
    
    const monthly = await c.env.DB.prepare(`
      SELECT 
        strftime('%m', order_date) as month,
        COUNT(DISTINCT order_number) as order_count,
        SUM(quantity) as quantity,
        SUM(total_price) as sales,
        SUM(shipping_fee) as shipping,
        SUM(commission) as commission
      FROM sales_data
      WHERE ${whereClause}
      GROUP BY strftime('%m', order_date)
      ORDER BY month ASC
    `).bind(...params).all()
    
    return c.json<ApiResponse>({
      success: true,
      data: monthly.results
    })
    
  } catch (error) {
    console.error('Get monthly summary error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: '月別サマリーの取得に失敗しました' 
    }, 500)
  }
})

// ヘルパー関数: CSVパース
function parseCSVLine(line: string): string[] {
  const result: string[] = []
  let current = ''
  let inQuotes = false
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim())
      current = ''
    } else {
      current += char
    }
  }
  result.push(current.trim())
  
  return result
}

// ヘルパー関数: 日付パース
function parseDate(dateStr: string): string {
  // 様々な日付形式に対応
  const formats = [
    /^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})$/,  // YYYY-MM-DD or YYYY/MM/DD
    /^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})$/,  // MM-DD-YYYY
    /^(\d{4})(\d{2})(\d{2})$/,                 // YYYYMMDD
  ]
  
  for (const format of formats) {
    const match = dateStr.match(format)
    if (match) {
      if (format === formats[0]) {
        return `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`
      } else if (format === formats[1]) {
        return `${match[3]}-${match[1].padStart(2, '0')}-${match[2].padStart(2, '0')}`
      } else if (format === formats[2]) {
        return `${match[1]}-${match[2]}-${match[3]}`
      }
    }
  }
  
  // フォールバック
  const date = new Date(dateStr)
  if (!isNaN(date.getTime())) {
    return date.toISOString().split('T')[0]
  }
  
  return new Date().toISOString().split('T')[0]
}

export default sales
