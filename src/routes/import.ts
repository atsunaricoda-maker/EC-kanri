import { Hono } from 'hono'
import type { Bindings, ApiResponse, AuthUser, WmsCsvMapping } from '../types'

const importRoutes = new Hono<{ Bindings: Bindings; Variables: { user: AuthUser } }>()

// CSVをパースする関数
function parseCSV(csvText: string): { headers: string[], rows: string[][] } {
  const lines = csvText.trim().split(/\r?\n/)
  if (lines.length === 0) {
    return { headers: [], rows: [] }
  }
  
  // 簡易CSVパーサー（ダブルクォート対応）
  const parseLine = (line: string): string[] => {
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
  
  const headers = parseLine(lines[0])
  const rows = lines.slice(1).filter(line => line.trim()).map(parseLine)
  
  return { headers, rows }
}

// 日付をYYYY-MM-DD形式に変換
function parseDate(value: string): string | null {
  if (!value) return null
  
  // 様々な形式に対応
  const patterns = [
    /^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/,  // 2024/01/15 or 2024-01-15
    /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/,  // 01/15/2024
    /^(\d{4})(\d{2})(\d{2})$/,                   // 20240115
  ]
  
  for (const pattern of patterns) {
    const match = value.match(pattern)
    if (match) {
      let year, month, day
      if (pattern === patterns[0]) {
        [, year, month, day] = match
      } else if (pattern === patterns[1]) {
        [, month, day, year] = match
      } else {
        [, year, month, day] = match
      }
      return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
    }
  }
  
  return null
}

// CSVプレビュー（ヘッダーと最初の数行を返す）
importRoutes.post('/preview', async (c) => {
  try {
    const formData = await c.req.formData()
    const file = formData.get('file') as File
    
    if (!file) {
      return c.json<ApiResponse>({ success: false, error: 'ファイルが選択されていません' }, 400)
    }
    
    const text = await file.text()
    const { headers, rows } = parseCSV(text)
    
    return c.json<ApiResponse>({
      success: true,
      data: {
        headers,
        preview: rows.slice(0, 10), // 最初の10行
        totalRows: rows.length,
        fileName: file.name
      }
    })
    
  } catch (error) {
    console.error('CSV preview error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: 'CSVの読み込みに失敗しました' 
    }, 500)
  }
})

// WMSデータインポート
importRoutes.post('/wms/:wmsId', async (c) => {
  try {
    const wmsId = c.req.param('wmsId')
    const formData = await c.req.formData()
    const file = formData.get('file') as File
    const projectId = formData.get('project_id') as string
    
    if (!file) {
      return c.json<ApiResponse>({ success: false, error: 'ファイルが選択されていません' }, 400)
    }
    
    if (!projectId) {
      return c.json<ApiResponse>({ success: false, error: '案件を選択してください' }, 400)
    }
    
    // WMS存在確認
    const wms = await c.env.DB.prepare(
      'SELECT * FROM wms_masters WHERE id = ? AND is_active = 1'
    ).bind(wmsId).first()
    
    if (!wms) {
      return c.json<ApiResponse>({ success: false, error: 'WMSが見つかりません' }, 404)
    }
    
    // マッピング設定取得
    const mappings = await c.env.DB.prepare(
      'SELECT * FROM wms_csv_mappings WHERE wms_id = ?'
    ).bind(wmsId).all<WmsCsvMapping>()
    
    const mappingMap = new Map<string, WmsCsvMapping>()
    for (const m of mappings.results) {
      mappingMap.set(m.field_name, m)
    }
    
    // CSVパース
    const text = await file.text()
    const { headers, rows } = parseCSV(text)
    
    // バッチID生成
    const batchId = `${Date.now()}-${Math.random().toString(36).substring(7)}`
    
    const results = {
      imported: 0,
      skipped: 0,
      errors: [] as string[]
    }
    
    // 各行を処理
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      const rowNum = i + 2 // ヘッダー行 + 1-indexed
      
      try {
        // マッピングに従ってデータを抽出
        const getValue = (fieldName: string): string => {
          const mapping = mappingMap.get(fieldName)
          if (!mapping) return ''
          
          let value = ''
          if (mapping.csv_column_index !== null && mapping.csv_column_index !== undefined) {
            value = row[mapping.csv_column_index] || ''
          } else if (mapping.csv_column_name) {
            const idx = headers.indexOf(mapping.csv_column_name)
            if (idx >= 0) value = row[idx] || ''
          }
          
          return value || mapping.default_value || ''
        }
        
        const orderNumber = getValue('order_number')
        const shipmentDateRaw = getValue('shipment_date')
        
        // 必須フィールドチェック
        if (!orderNumber) {
          results.errors.push(`行${rowNum}: 受注番号がありません`)
          results.skipped++
          continue
        }
        
        const shipmentDate = parseDate(shipmentDateRaw)
        if (!shipmentDate) {
          results.errors.push(`行${rowNum}: 出荷日の形式が不正です (${shipmentDateRaw})`)
          results.skipped++
          continue
        }
        
        // データ挿入
        await c.env.DB.prepare(`
          INSERT INTO wms_shipment_data (
            wms_id, project_id, order_number, shipment_date,
            product_code, product_name, quantity, unit_price,
            shipping_fee, cod_fee, convenience_fee, other_fee,
            raw_data, import_batch_id
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
          wmsId,
          projectId,
          orderNumber,
          shipmentDate,
          getValue('product_code') || null,
          getValue('product_name') || null,
          parseInt(getValue('quantity')) || 1,
          parseFloat(getValue('unit_price')) || 0,
          parseFloat(getValue('shipping_fee')) || 0,
          parseFloat(getValue('cod_fee')) || 0,
          parseFloat(getValue('convenience_fee')) || 0,
          parseFloat(getValue('other_fee')) || 0,
          JSON.stringify(row),
          batchId
        ).run()
        
        results.imported++
        
      } catch (err) {
        results.errors.push(`行${rowNum}: ${(err as Error).message}`)
        results.skipped++
      }
    }
    
    return c.json<ApiResponse>({
      success: true,
      data: {
        batchId,
        ...results
      },
      message: `${results.imported}件インポートしました`
    })
    
  } catch (error) {
    console.error('WMS import error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: 'インポート処理中にエラーが発生しました' 
    }, 500)
  }
})

// インポート履歴取得
importRoutes.get('/history', async (c) => {
  try {
    const projectId = c.req.query('project_id')
    const wmsId = c.req.query('wms_id')
    
    let whereClause = '1=1'
    const params: any[] = []
    
    if (projectId) {
      whereClause += ' AND project_id = ?'
      params.push(projectId)
    }
    
    if (wmsId) {
      whereClause += ' AND wms_id = ?'
      params.push(wmsId)
    }
    
    const results = await c.env.DB.prepare(`
      SELECT 
        import_batch_id,
        wms_id,
        project_id,
        MIN(shipment_date) as date_from,
        MAX(shipment_date) as date_to,
        COUNT(*) as record_count,
        MIN(created_at) as imported_at
      FROM wms_shipment_data
      WHERE ${whereClause}
      GROUP BY import_batch_id, wms_id, project_id
      ORDER BY imported_at DESC
      LIMIT 50
    `).bind(...params).all()
    
    return c.json<ApiResponse>({
      success: true,
      data: results.results
    })
    
  } catch (error) {
    console.error('Get import history error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: 'インポート履歴の取得に失敗しました' 
    }, 500)
  }
})

// インポートデータ取得
importRoutes.get('/data', async (c) => {
  try {
    const projectId = c.req.query('project_id')
    const wmsId = c.req.query('wms_id')
    const dateFrom = c.req.query('date_from')
    const dateTo = c.req.query('date_to')
    const page = parseInt(c.req.query('page') || '1')
    const limit = parseInt(c.req.query('limit') || '100')
    
    let whereClause = '1=1'
    const params: any[] = []
    
    if (projectId) {
      whereClause += ' AND d.project_id = ?'
      params.push(projectId)
    }
    
    if (wmsId) {
      whereClause += ' AND d.wms_id = ?'
      params.push(wmsId)
    }
    
    if (dateFrom) {
      whereClause += ' AND d.shipment_date >= ?'
      params.push(dateFrom)
    }
    
    if (dateTo) {
      whereClause += ' AND d.shipment_date <= ?'
      params.push(dateTo)
    }
    
    const offset = (page - 1) * limit
    
    // 総件数
    const countResult = await c.env.DB.prepare(
      `SELECT COUNT(*) as count FROM wms_shipment_data d WHERE ${whereClause}`
    ).bind(...params).first<{ count: number }>()
    
    const total = countResult?.count || 0
    
    // データ取得
    const results = await c.env.DB.prepare(`
      SELECT d.*, w.name as wms_name, p.name as project_name
      FROM wms_shipment_data d
      JOIN wms_masters w ON d.wms_id = w.id
      JOIN projects p ON d.project_id = p.id
      WHERE ${whereClause}
      ORDER BY d.shipment_date DESC, d.id DESC
      LIMIT ? OFFSET ?
    `).bind(...params, limit, offset).all()
    
    return c.json({
      success: true,
      data: results.results,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    })
    
  } catch (error) {
    console.error('Get import data error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: 'データの取得に失敗しました' 
    }, 500)
  }
})

// 集計データ取得（請求書生成用）
importRoutes.get('/summary', async (c) => {
  try {
    const projectId = c.req.query('project_id')
    const dateFrom = c.req.query('date_from')
    const dateTo = c.req.query('date_to')
    
    if (!projectId || !dateFrom || !dateTo) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '案件ID、開始日、終了日は必須です' 
      }, 400)
    }
    
    // 出荷件数
    const shipmentCount = await c.env.DB.prepare(`
      SELECT COUNT(DISTINCT order_number) as count
      FROM wms_shipment_data
      WHERE project_id = ? AND shipment_date >= ? AND shipment_date <= ?
    `).bind(projectId, dateFrom, dateTo).first<{ count: number }>()
    
    // 商品別集計
    const productSummary = await c.env.DB.prepare(`
      SELECT 
        product_code,
        product_name,
        SUM(quantity) as total_quantity,
        SUM(unit_price * quantity) as total_amount
      FROM wms_shipment_data
      WHERE project_id = ? AND shipment_date >= ? AND shipment_date <= ?
      GROUP BY product_code, product_name
      ORDER BY total_amount DESC
    `).bind(projectId, dateFrom, dateTo).all()
    
    // 各種手数料集計
    const feeSummary = await c.env.DB.prepare(`
      SELECT 
        SUM(shipping_fee) as total_shipping,
        SUM(cod_fee) as total_cod,
        SUM(convenience_fee) as total_convenience,
        SUM(other_fee) as total_other,
        COUNT(CASE WHEN shipping_fee > 0 THEN 1 END) as shipping_count,
        COUNT(CASE WHEN cod_fee > 0 THEN 1 END) as cod_count,
        COUNT(CASE WHEN convenience_fee > 0 THEN 1 END) as convenience_count
      FROM wms_shipment_data
      WHERE project_id = ? AND shipment_date >= ? AND shipment_date <= ?
    `).bind(projectId, dateFrom, dateTo).first()
    
    return c.json<ApiResponse>({
      success: true,
      data: {
        period: { from: dateFrom, to: dateTo },
        shipmentCount: shipmentCount?.count || 0,
        products: productSummary.results,
        fees: feeSummary
      }
    })
    
  } catch (error) {
    console.error('Get summary error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: '集計データの取得に失敗しました' 
    }, 500)
  }
})

export default importRoutes
