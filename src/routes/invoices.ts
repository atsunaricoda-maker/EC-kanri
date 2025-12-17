import { Hono } from 'hono'
import type { Bindings, Invoice, InvoiceItem, ApiResponse, PaginatedResponse, AuthUser } from '../types'

const invoices = new Hono<{ Bindings: Bindings; Variables: { user: AuthUser } }>()

// 請求書番号生成
function generateInvoiceNumber(projectCode: string, date: Date): string {
  const year = date.getFullYear()
  const month = (date.getMonth() + 1).toString().padStart(2, '0')
  const random = Math.random().toString(36).substring(2, 6).toUpperCase()
  return `INV-${projectCode}-${year}${month}-${random}`
}

// 請求書一覧取得
invoices.get('/', async (c) => {
  try {
    const page = parseInt(c.req.query('page') || '1')
    const limit = parseInt(c.req.query('limit') || '20')
    const status = c.req.query('status')
    const clientId = c.req.query('client_id')
    const projectId = c.req.query('project_id')
    
    let whereClause = '1=1'
    const params: any[] = []
    
    if (status) {
      whereClause += ' AND i.status = ?'
      params.push(status)
    }
    
    if (clientId) {
      whereClause += ' AND i.client_id = ?'
      params.push(clientId)
    }
    
    if (projectId) {
      whereClause += ' AND i.project_id = ?'
      params.push(projectId)
    }
    
    const offset = (page - 1) * limit
    
    // 総件数
    const countResult = await c.env.DB.prepare(
      `SELECT COUNT(*) as count FROM invoices i WHERE ${whereClause}`
    ).bind(...params).first<{ count: number }>()
    
    const total = countResult?.count || 0
    
    // データ取得
    const results = await c.env.DB.prepare(`
      SELECT i.*, 
        c.name as client_name, c.code as client_code,
        p.name as project_name, p.code as project_code
      FROM invoices i
      JOIN clients c ON i.client_id = c.id
      JOIN projects p ON i.project_id = p.id
      WHERE ${whereClause}
      ORDER BY i.created_at DESC
      LIMIT ? OFFSET ?
    `).bind(...params, limit, offset).all()
    
    return c.json<PaginatedResponse<Invoice>>({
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
    console.error('Get invoices error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: '請求書一覧の取得に失敗しました' 
    }, 500)
  }
})

// 請求書詳細取得
invoices.get('/:id', async (c) => {
  try {
    const id = c.req.param('id')
    
    const invoice = await c.env.DB.prepare(`
      SELECT i.*, 
        c.name as client_name, c.code as client_code, 
        c.contact_name, c.contact_email, c.address as client_address,
        p.name as project_name, p.code as project_code
      FROM invoices i
      JOIN clients c ON i.client_id = c.id
      JOIN projects p ON i.project_id = p.id
      WHERE i.id = ?
    `).bind(id).first()
    
    if (!invoice) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '請求書が見つかりません' 
      }, 404)
    }
    
    // 請求書項目取得
    const items = await c.env.DB.prepare(
      'SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY sort_order ASC'
    ).bind(id).all<InvoiceItem>()
    
    return c.json<ApiResponse>({
      success: true,
      data: {
        ...invoice,
        items: items.results
      }
    })
    
  } catch (error) {
    console.error('Get invoice error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: '請求書の取得に失敗しました' 
    }, 500)
  }
})

// 請求書生成（WMSデータから自動生成）
invoices.post('/generate', async (c) => {
  try {
    const body = await c.req.json()
    const { 
      project_id, 
      billing_period_start, 
      billing_period_end, 
      issue_date,
      due_date,
      tax_rate = 0.10,
      notes
    } = body
    
    if (!project_id || !billing_period_start || !billing_period_end || !issue_date) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '案件、請求期間、発行日は必須です' 
      }, 400)
    }
    
    // 案件情報取得
    const project = await c.env.DB.prepare(`
      SELECT p.*, c.id as client_id, c.name as client_name
      FROM projects p
      JOIN clients c ON p.client_id = c.id
      WHERE p.id = ?
    `).bind(project_id).first()
    
    if (!project) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '案件が見つかりません' 
      }, 404)
    }
    
    // 請求書番号生成
    const invoiceNumber = generateInvoiceNumber(project.code as string, new Date(issue_date))
    
    // 重複チェック
    const existing = await c.env.DB.prepare(
      'SELECT id FROM invoices WHERE invoice_number = ?'
    ).bind(invoiceNumber).first()
    
    if (existing) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '請求書番号が重複しています。再度お試しください。' 
      }, 400)
    }
    
    // 請求書テンプレート取得
    const templates = await c.env.DB.prepare(
      'SELECT * FROM invoice_item_templates WHERE project_id = ? AND is_active = 1 ORDER BY sort_order ASC'
    ).bind(project_id).all()
    
    // WMSデータから集計
    const shipmentData = await c.env.DB.prepare(`
      SELECT 
        COUNT(DISTINCT order_number) as shipment_count,
        SUM(quantity) as total_quantity,
        SUM(shipping_fee) as total_shipping,
        SUM(cod_fee) as total_cod,
        SUM(convenience_fee) as total_convenience,
        SUM(other_fee) as total_other,
        COUNT(CASE WHEN shipping_fee > 0 THEN 1 END) as shipping_count,
        COUNT(CASE WHEN cod_fee > 0 THEN 1 END) as cod_count,
        COUNT(CASE WHEN convenience_fee > 0 THEN 1 END) as convenience_count
      FROM wms_shipment_data
      WHERE project_id = ? AND shipment_date >= ? AND shipment_date <= ?
    `).bind(project_id, billing_period_start, billing_period_end).first()
    
    // 請求書作成
    const invoiceResult = await c.env.DB.prepare(`
      INSERT INTO invoices (
        invoice_number, client_id, project_id,
        billing_period_start, billing_period_end,
        issue_date, due_date, tax_rate, notes, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft')
    `).bind(
      invoiceNumber,
      project.client_id,
      project_id,
      billing_period_start,
      billing_period_end,
      issue_date,
      due_date || null,
      tax_rate,
      notes || null
    ).run()
    
    const invoiceId = invoiceResult.meta.last_row_id
    
    // 請求書項目を自動生成
    let sortOrder = 0
    let subtotal = 0
    
    // テンプレートに基づいて項目生成
    for (const template of templates.results as any[]) {
      let quantity = 0
      let unitPrice = template.default_unit_price || 0
      
      // テンプレートのカテゴリに応じて数量を設定
      if (template.item_category === '発送作業' && template.item_name.includes('出荷')) {
        quantity = shipmentData?.shipment_count || 0
      } else if (template.item_category === '発送作業' && template.item_name.includes('ピッキング')) {
        quantity = shipmentData?.total_quantity || 0
      } else if (template.item_category === '発送作業' && template.item_name.includes('梱包')) {
        quantity = shipmentData?.shipment_count || 0
      } else if (template.item_category === '配送' && template.item_name.includes('宅配')) {
        quantity = shipmentData?.shipping_count || 0
        unitPrice = 0 // 実費
      } else if (template.item_category === '手数料' && template.item_name.includes('代引')) {
        quantity = shipmentData?.cod_count || 0
        unitPrice = 0 // 実費
      } else if (template.item_category === '手数料' && template.item_name.includes('コンビニ')) {
        quantity = shipmentData?.convenience_count || 0
        unitPrice = 0 // 実費
      }
      
      // 数量が0の場合はスキップ（実費項目以外）
      if (quantity === 0 && unitPrice > 0) continue
      
      const amount = quantity * unitPrice
      subtotal += amount
      
      await c.env.DB.prepare(`
        INSERT INTO invoice_items (
          invoice_id, sort_order, item_category, item_name,
          quantity, unit, unit_price, amount, is_irregular, source_type
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'calculated')
      `).bind(
        invoiceId,
        sortOrder++,
        template.item_category,
        template.item_name,
        quantity,
        template.default_unit,
        unitPrice,
        amount
      ).run()
    }
    
    // 送料実費（集計値がある場合）
    if (shipmentData?.total_shipping && shipmentData.total_shipping > 0) {
      await c.env.DB.prepare(`
        INSERT INTO invoice_items (
          invoice_id, sort_order, item_category, item_name,
          quantity, unit, unit_price, amount, is_irregular, source_type
        ) VALUES (?, ?, '配送', '送料（実費）', 1, '式', ?, ?, 0, 'wms')
      `).bind(
        invoiceId,
        sortOrder++,
        shipmentData.total_shipping,
        shipmentData.total_shipping
      ).run()
      subtotal += shipmentData.total_shipping
    }
    
    // 代引き手数料実費
    if (shipmentData?.total_cod && shipmentData.total_cod > 0) {
      await c.env.DB.prepare(`
        INSERT INTO invoice_items (
          invoice_id, sort_order, item_category, item_name,
          quantity, unit, unit_price, amount, is_irregular, source_type
        ) VALUES (?, ?, '手数料', '代引き手数料（実費）', 1, '式', ?, ?, 0, 'wms')
      `).bind(
        invoiceId,
        sortOrder++,
        shipmentData.total_cod,
        shipmentData.total_cod
      ).run()
      subtotal += shipmentData.total_cod
    }
    
    // コンビニ決済手数料実費
    if (shipmentData?.total_convenience && shipmentData.total_convenience > 0) {
      await c.env.DB.prepare(`
        INSERT INTO invoice_items (
          invoice_id, sort_order, item_category, item_name,
          quantity, unit, unit_price, amount, is_irregular, source_type
        ) VALUES (?, ?, '手数料', 'コンビニ決済手数料（実費）', 1, '式', ?, ?, 0, 'wms')
      `).bind(
        invoiceId,
        sortOrder++,
        shipmentData.total_convenience,
        shipmentData.total_convenience
      ).run()
      subtotal += shipmentData.total_convenience
    }
    
    // 消費税計算
    const taxAmount = Math.floor(subtotal * tax_rate)
    const totalAmount = subtotal + taxAmount
    
    // 請求書の合計を更新
    await c.env.DB.prepare(`
      UPDATE invoices SET 
        subtotal = ?, tax_amount = ?, total_amount = ?,
        updated_at = datetime('now')
      WHERE id = ?
    `).bind(subtotal, taxAmount, totalAmount, invoiceId).run()
    
    // 生成した請求書を取得して返す
    const newInvoice = await c.env.DB.prepare(`
      SELECT i.*, c.name as client_name, p.name as project_name
      FROM invoices i
      JOIN clients c ON i.client_id = c.id
      JOIN projects p ON i.project_id = p.id
      WHERE i.id = ?
    `).bind(invoiceId).first()
    
    const items = await c.env.DB.prepare(
      'SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY sort_order ASC'
    ).bind(invoiceId).all()
    
    return c.json<ApiResponse>({
      success: true,
      data: {
        ...newInvoice,
        items: items.results
      },
      message: '請求書を作成しました'
    }, 201)
    
  } catch (error) {
    console.error('Generate invoice error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: '請求書の生成に失敗しました' 
    }, 500)
  }
})

// 請求書更新
invoices.put('/:id', async (c) => {
  try {
    const id = c.req.param('id')
    const body = await c.req.json()
    const { issue_date, due_date, tax_rate, notes, status } = body
    
    const existing = await c.env.DB.prepare(
      'SELECT * FROM invoices WHERE id = ?'
    ).bind(id).first<Invoice>()
    
    if (!existing) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '請求書が見つかりません' 
      }, 404)
    }
    
    // 送信済みの場合は編集不可
    if (existing.status === 'sent' || existing.status === 'paid') {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '送信済み・入金済みの請求書は編集できません' 
      }, 400)
    }
    
    // 税率が変更された場合は再計算
    const newTaxRate = tax_rate !== undefined ? tax_rate : existing.tax_rate
    const taxAmount = Math.floor(existing.subtotal * newTaxRate)
    const totalAmount = existing.subtotal + taxAmount
    
    await c.env.DB.prepare(`
      UPDATE invoices SET
        issue_date = ?,
        due_date = ?,
        tax_rate = ?,
        tax_amount = ?,
        total_amount = ?,
        notes = ?,
        status = ?,
        updated_at = datetime('now')
      WHERE id = ?
    `).bind(
      issue_date || existing.issue_date,
      due_date !== undefined ? due_date : existing.due_date,
      newTaxRate,
      taxAmount,
      totalAmount,
      notes !== undefined ? notes : existing.notes,
      status || existing.status,
      id
    ).run()
    
    return c.json<ApiResponse>({
      success: true,
      message: '請求書を更新しました'
    })
    
  } catch (error) {
    console.error('Update invoice error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: '請求書の更新に失敗しました' 
    }, 500)
  }
})

// 請求書項目追加（イレギュラー項目）
invoices.post('/:id/items', async (c) => {
  try {
    const id = c.req.param('id')
    const body = await c.req.json()
    const { item_category, item_name, description, quantity, unit, unit_price } = body
    
    const invoice = await c.env.DB.prepare(
      'SELECT * FROM invoices WHERE id = ?'
    ).bind(id).first<Invoice>()
    
    if (!invoice) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '請求書が見つかりません' 
      }, 404)
    }
    
    if (invoice.status === 'sent' || invoice.status === 'paid') {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '送信済み・入金済みの請求書には項目を追加できません' 
      }, 400)
    }
    
    if (!item_category || !item_name) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: 'カテゴリと項目名は必須です' 
      }, 400)
    }
    
    // 最大sort_order取得
    const maxOrder = await c.env.DB.prepare(
      'SELECT MAX(sort_order) as max_order FROM invoice_items WHERE invoice_id = ?'
    ).bind(id).first<{ max_order: number }>()
    
    const sortOrder = (maxOrder?.max_order || 0) + 1
    const amount = (quantity || 1) * (unit_price || 0)
    
    await c.env.DB.prepare(`
      INSERT INTO invoice_items (
        invoice_id, sort_order, item_category, item_name, description,
        quantity, unit, unit_price, amount, is_irregular, source_type
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'manual')
    `).bind(
      id,
      sortOrder,
      item_category,
      item_name,
      description || null,
      quantity || 1,
      unit || '式',
      unit_price || 0,
      amount
    ).run()
    
    // 小計・合計を再計算
    const itemsSum = await c.env.DB.prepare(
      'SELECT SUM(amount) as total FROM invoice_items WHERE invoice_id = ?'
    ).bind(id).first<{ total: number }>()
    
    const subtotal = itemsSum?.total || 0
    const taxAmount = Math.floor(subtotal * invoice.tax_rate)
    const totalAmount = subtotal + taxAmount
    
    await c.env.DB.prepare(`
      UPDATE invoices SET 
        subtotal = ?, tax_amount = ?, total_amount = ?,
        updated_at = datetime('now')
      WHERE id = ?
    `).bind(subtotal, taxAmount, totalAmount, id).run()
    
    return c.json<ApiResponse>({
      success: true,
      message: '請求項目を追加しました'
    }, 201)
    
  } catch (error) {
    console.error('Add invoice item error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: '請求項目の追加に失敗しました' 
    }, 500)
  }
})

// 請求書項目更新
invoices.put('/:id/items/:itemId', async (c) => {
  try {
    const id = c.req.param('id')
    const itemId = c.req.param('itemId')
    const body = await c.req.json()
    
    const invoice = await c.env.DB.prepare(
      'SELECT * FROM invoices WHERE id = ?'
    ).bind(id).first<Invoice>()
    
    if (!invoice) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '請求書が見つかりません' 
      }, 404)
    }
    
    if (invoice.status === 'sent' || invoice.status === 'paid') {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '送信済み・入金済みの請求書は編集できません' 
      }, 400)
    }
    
    const item = await c.env.DB.prepare(
      'SELECT * FROM invoice_items WHERE id = ? AND invoice_id = ?'
    ).bind(itemId, id).first<InvoiceItem>()
    
    if (!item) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '請求項目が見つかりません' 
      }, 404)
    }
    
    const { item_category, item_name, description, quantity, unit, unit_price } = body
    const newQuantity = quantity !== undefined ? quantity : item.quantity
    const newUnitPrice = unit_price !== undefined ? unit_price : item.unit_price
    const amount = newQuantity * newUnitPrice
    
    await c.env.DB.prepare(`
      UPDATE invoice_items SET
        item_category = ?,
        item_name = ?,
        description = ?,
        quantity = ?,
        unit = ?,
        unit_price = ?,
        amount = ?
      WHERE id = ?
    `).bind(
      item_category || item.item_category,
      item_name || item.item_name,
      description !== undefined ? description : item.description,
      newQuantity,
      unit || item.unit,
      newUnitPrice,
      amount,
      itemId
    ).run()
    
    // 小計・合計を再計算
    const itemsSum = await c.env.DB.prepare(
      'SELECT SUM(amount) as total FROM invoice_items WHERE invoice_id = ?'
    ).bind(id).first<{ total: number }>()
    
    const subtotal = itemsSum?.total || 0
    const taxAmount = Math.floor(subtotal * invoice.tax_rate)
    const totalAmount = subtotal + taxAmount
    
    await c.env.DB.prepare(`
      UPDATE invoices SET 
        subtotal = ?, tax_amount = ?, total_amount = ?,
        updated_at = datetime('now')
      WHERE id = ?
    `).bind(subtotal, taxAmount, totalAmount, id).run()
    
    return c.json<ApiResponse>({
      success: true,
      message: '請求項目を更新しました'
    })
    
  } catch (error) {
    console.error('Update invoice item error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: '請求項目の更新に失敗しました' 
    }, 500)
  }
})

// 請求書項目削除
invoices.delete('/:id/items/:itemId', async (c) => {
  try {
    const id = c.req.param('id')
    const itemId = c.req.param('itemId')
    
    const invoice = await c.env.DB.prepare(
      'SELECT * FROM invoices WHERE id = ?'
    ).bind(id).first<Invoice>()
    
    if (!invoice) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '請求書が見つかりません' 
      }, 404)
    }
    
    if (invoice.status === 'sent' || invoice.status === 'paid') {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '送信済み・入金済みの請求書からは項目を削除できません' 
      }, 400)
    }
    
    await c.env.DB.prepare(
      'DELETE FROM invoice_items WHERE id = ? AND invoice_id = ?'
    ).bind(itemId, id).run()
    
    // 小計・合計を再計算
    const itemsSum = await c.env.DB.prepare(
      'SELECT SUM(amount) as total FROM invoice_items WHERE invoice_id = ?'
    ).bind(id).first<{ total: number }>()
    
    const subtotal = itemsSum?.total || 0
    const taxAmount = Math.floor(subtotal * invoice.tax_rate)
    const totalAmount = subtotal + taxAmount
    
    await c.env.DB.prepare(`
      UPDATE invoices SET 
        subtotal = ?, tax_amount = ?, total_amount = ?,
        updated_at = datetime('now')
      WHERE id = ?
    `).bind(subtotal, taxAmount, totalAmount, id).run()
    
    return c.json<ApiResponse>({
      success: true,
      message: '請求項目を削除しました'
    })
    
  } catch (error) {
    console.error('Delete invoice item error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: '請求項目の削除に失敗しました' 
    }, 500)
  }
})

// 請求書削除
invoices.delete('/:id', async (c) => {
  try {
    const id = c.req.param('id')
    
    const invoice = await c.env.DB.prepare(
      'SELECT * FROM invoices WHERE id = ?'
    ).bind(id).first<Invoice>()
    
    if (!invoice) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '請求書が見つかりません' 
      }, 404)
    }
    
    if (invoice.status === 'sent' || invoice.status === 'paid') {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '送信済み・入金済みの請求書は削除できません' 
      }, 400)
    }
    
    // 項目も削除
    await c.env.DB.prepare(
      'DELETE FROM invoice_items WHERE invoice_id = ?'
    ).bind(id).run()
    
    await c.env.DB.prepare(
      'DELETE FROM invoices WHERE id = ?'
    ).bind(id).run()
    
    return c.json<ApiResponse>({
      success: true,
      message: '請求書を削除しました'
    })
    
  } catch (error) {
    console.error('Delete invoice error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: '請求書の削除に失敗しました' 
    }, 500)
  }
})

// ステータス変更（発行・送信済み・入金済み）
invoices.put('/:id/status', async (c) => {
  try {
    const id = c.req.param('id')
    const { status } = await c.req.json()
    const user = c.get('user')
    
    if (!['draft', 'issued', 'sent', 'paid'].includes(status)) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '無効なステータスです' 
      }, 400)
    }
    
    const invoice = await c.env.DB.prepare(
      'SELECT * FROM invoices WHERE id = ?'
    ).bind(id).first<Invoice>()
    
    if (!invoice) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '請求書が見つかりません' 
      }, 404)
    }
    
    // 送信の場合は管理者のみ
    if (status === 'sent' && user.role !== 'admin') {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '請求書の送信は管理者のみ実行できます' 
      }, 403)
    }
    
    const updates: any = { status }
    
    if (status === 'sent') {
      updates.sent_at = new Date().toISOString()
      updates.sent_by = user.id
    }
    
    await c.env.DB.prepare(`
      UPDATE invoices SET
        status = ?,
        sent_at = ?,
        sent_by = ?,
        updated_at = datetime('now')
      WHERE id = ?
    `).bind(
      status,
      updates.sent_at || invoice.sent_at,
      updates.sent_by || invoice.sent_by,
      id
    ).run()
    
    return c.json<ApiResponse>({
      success: true,
      message: `ステータスを「${status}」に変更しました`
    })
    
  } catch (error) {
    console.error('Update invoice status error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: 'ステータスの更新に失敗しました' 
    }, 500)
  }
})

export default invoices
