import { Hono } from 'hono'
import type { Bindings, WmsMaster, WmsCsvMapping, ApiResponse, AuthUser } from '../types'

const wms = new Hono<{ Bindings: Bindings; Variables: { user: AuthUser } }>()

// WMS一覧取得
wms.get('/', async (c) => {
  try {
    const includeInactive = c.req.query('includeInactive') === 'true'
    const whereClause = includeInactive ? '1=1' : 'is_active = 1'
    
    const results = await c.env.DB.prepare(
      `SELECT * FROM wms_masters WHERE ${whereClause} ORDER BY code ASC`
    ).all<WmsMaster>()
    
    return c.json<ApiResponse>({
      success: true,
      data: results.results
    })
    
  } catch (error) {
    console.error('Get WMS list error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: 'WMS一覧の取得中にエラーが発生しました' 
    }, 500)
  }
})

// WMS詳細取得（マッピング情報含む）
wms.get('/:id', async (c) => {
  try {
    const id = c.req.param('id')
    
    const wmsMaster = await c.env.DB.prepare(
      'SELECT * FROM wms_masters WHERE id = ?'
    ).bind(id).first<WmsMaster>()
    
    if (!wmsMaster) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: 'WMSが見つかりません' 
      }, 404)
    }
    
    // マッピング情報取得
    const mappings = await c.env.DB.prepare(
      'SELECT * FROM wms_csv_mappings WHERE wms_id = ? ORDER BY field_name ASC'
    ).bind(id).all<WmsCsvMapping>()
    
    // 紐付き案件取得
    const projects = await c.env.DB.prepare(`
      SELECT p.*, c.name as client_name
      FROM projects p
      JOIN wms_project_links wpl ON p.id = wpl.project_id
      JOIN clients c ON p.client_id = c.id
      WHERE wpl.wms_id = ?
    `).bind(id).all()
    
    return c.json<ApiResponse>({
      success: true,
      data: {
        ...wmsMaster,
        mappings: mappings.results,
        projects: projects.results
      }
    })
    
  } catch (error) {
    console.error('Get WMS error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: 'WMS情報の取得中にエラーが発生しました' 
    }, 500)
  }
})

// WMS新規作成
wms.post('/', async (c) => {
  try {
    const body = await c.req.json()
    const { code, name, description } = body
    
    if (!code || !name) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: 'WMSコードと名前は必須です' 
      }, 400)
    }
    
    // コード重複チェック
    const existing = await c.env.DB.prepare(
      'SELECT id FROM wms_masters WHERE code = ?'
    ).bind(code).first()
    
    if (existing) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: 'このWMSコードは既に使用されています' 
      }, 400)
    }
    
    const result = await c.env.DB.prepare(`
      INSERT INTO wms_masters (code, name, description)
      VALUES (?, ?, ?)
    `).bind(code, name, description || null).run()
    
    // デフォルトのマッピングを作成
    const defaultMappings = [
      { field_name: 'order_number', is_required: 1 },
      { field_name: 'shipment_date', is_required: 1 },
      { field_name: 'product_code', is_required: 0 },
      { field_name: 'product_name', is_required: 0 },
      { field_name: 'quantity', is_required: 0, default_value: '1' },
      { field_name: 'unit_price', is_required: 0, default_value: '0' },
      { field_name: 'shipping_fee', is_required: 0, default_value: '0' },
      { field_name: 'cod_fee', is_required: 0, default_value: '0' },
      { field_name: 'convenience_fee', is_required: 0, default_value: '0' },
      { field_name: 'other_fee', is_required: 0, default_value: '0' },
    ]
    
    for (const mapping of defaultMappings) {
      await c.env.DB.prepare(`
        INSERT INTO wms_csv_mappings (wms_id, field_name, is_required, default_value)
        VALUES (?, ?, ?, ?)
      `).bind(
        result.meta.last_row_id, 
        mapping.field_name, 
        mapping.is_required, 
        mapping.default_value || null
      ).run()
    }
    
    const newWms = await c.env.DB.prepare(
      'SELECT * FROM wms_masters WHERE id = ?'
    ).bind(result.meta.last_row_id).first()
    
    return c.json<ApiResponse>({
      success: true,
      data: newWms,
      message: 'WMSを作成しました'
    }, 201)
    
  } catch (error) {
    console.error('Create WMS error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: 'WMSの作成中にエラーが発生しました' 
    }, 500)
  }
})

// WMS更新
wms.put('/:id', async (c) => {
  try {
    const id = c.req.param('id')
    const body = await c.req.json()
    const { code, name, description, is_active } = body
    
    const existing = await c.env.DB.prepare(
      'SELECT * FROM wms_masters WHERE id = ?'
    ).bind(id).first<WmsMaster>()
    
    if (!existing) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: 'WMSが見つかりません' 
      }, 404)
    }
    
    // コード変更時の重複チェック
    if (code && code !== existing.code) {
      const duplicate = await c.env.DB.prepare(
        'SELECT id FROM wms_masters WHERE code = ? AND id != ?'
      ).bind(code, id).first()
      
      if (duplicate) {
        return c.json<ApiResponse>({ 
          success: false, 
          error: 'このWMSコードは既に使用されています' 
        }, 400)
      }
    }
    
    await c.env.DB.prepare(`
      UPDATE wms_masters SET
        code = ?,
        name = ?,
        description = ?,
        is_active = ?,
        updated_at = datetime('now')
      WHERE id = ?
    `).bind(
      code || existing.code,
      name || existing.name,
      description !== undefined ? description : existing.description,
      is_active !== undefined ? (is_active ? 1 : 0) : existing.is_active,
      id
    ).run()
    
    const updated = await c.env.DB.prepare(
      'SELECT * FROM wms_masters WHERE id = ?'
    ).bind(id).first()
    
    return c.json<ApiResponse>({
      success: true,
      data: updated,
      message: 'WMSを更新しました'
    })
    
  } catch (error) {
    console.error('Update WMS error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: 'WMSの更新中にエラーが発生しました' 
    }, 500)
  }
})

// WMS削除
wms.delete('/:id', async (c) => {
  try {
    const id = c.req.param('id')
    
    const existing = await c.env.DB.prepare(
      'SELECT * FROM wms_masters WHERE id = ?'
    ).bind(id).first()
    
    if (!existing) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: 'WMSが見つかりません' 
      }, 404)
    }
    
    await c.env.DB.prepare(
      'UPDATE wms_masters SET is_active = 0, updated_at = datetime("now") WHERE id = ?'
    ).bind(id).run()
    
    return c.json<ApiResponse>({
      success: true,
      message: 'WMSを削除しました'
    })
    
  } catch (error) {
    console.error('Delete WMS error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: 'WMSの削除中にエラーが発生しました' 
    }, 500)
  }
})

// CSVマッピング更新
wms.put('/:id/mappings', async (c) => {
  try {
    const id = c.req.param('id')
    const { mappings } = await c.req.json()
    
    // WMS存在確認
    const wmsMaster = await c.env.DB.prepare(
      'SELECT id FROM wms_masters WHERE id = ?'
    ).bind(id).first()
    
    if (!wmsMaster) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: 'WMSが見つかりません' 
      }, 404)
    }
    
    if (!Array.isArray(mappings)) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: 'マッピング情報が不正です' 
      }, 400)
    }
    
    // 各マッピングを更新または作成
    for (const mapping of mappings) {
      const { field_name, csv_column_index, csv_column_name, transform_rule, is_required, default_value } = mapping
      
      if (!field_name) continue
      
      // 既存のマッピングを確認
      const existing = await c.env.DB.prepare(
        'SELECT id FROM wms_csv_mappings WHERE wms_id = ? AND field_name = ?'
      ).bind(id, field_name).first<{ id: number }>()
      
      if (existing) {
        // 更新
        await c.env.DB.prepare(`
          UPDATE wms_csv_mappings SET
            csv_column_index = ?,
            csv_column_name = ?,
            transform_rule = ?,
            is_required = ?,
            default_value = ?,
            updated_at = datetime('now')
          WHERE id = ?
        `).bind(
          csv_column_index ?? null,
          csv_column_name || null,
          transform_rule ? JSON.stringify(transform_rule) : null,
          is_required ? 1 : 0,
          default_value || null,
          existing.id
        ).run()
      } else {
        // 新規作成
        await c.env.DB.prepare(`
          INSERT INTO wms_csv_mappings (wms_id, field_name, csv_column_index, csv_column_name, transform_rule, is_required, default_value)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `).bind(
          id,
          field_name,
          csv_column_index ?? null,
          csv_column_name || null,
          transform_rule ? JSON.stringify(transform_rule) : null,
          is_required ? 1 : 0,
          default_value || null
        ).run()
      }
    }
    
    // 更新後のマッピング取得
    const updatedMappings = await c.env.DB.prepare(
      'SELECT * FROM wms_csv_mappings WHERE wms_id = ? ORDER BY field_name ASC'
    ).bind(id).all()
    
    return c.json<ApiResponse>({
      success: true,
      data: updatedMappings.results,
      message: 'マッピングを更新しました'
    })
    
  } catch (error) {
    console.error('Update mappings error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: 'マッピングの更新中にエラーが発生しました' 
    }, 500)
  }
})

// WMS-案件紐付け
wms.post('/:id/projects', async (c) => {
  try {
    const id = c.req.param('id')
    const { project_ids } = await c.req.json()
    
    // WMS存在確認
    const wmsMaster = await c.env.DB.prepare(
      'SELECT id FROM wms_masters WHERE id = ?'
    ).bind(id).first()
    
    if (!wmsMaster) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: 'WMSが見つかりません' 
      }, 404)
    }
    
    if (!Array.isArray(project_ids)) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '案件IDリストが不正です' 
      }, 400)
    }
    
    // 既存の紐付けを削除
    await c.env.DB.prepare(
      'DELETE FROM wms_project_links WHERE wms_id = ?'
    ).bind(id).run()
    
    // 新しい紐付けを作成
    for (const projectId of project_ids) {
      await c.env.DB.prepare(`
        INSERT INTO wms_project_links (wms_id, project_id)
        VALUES (?, ?)
      `).bind(id, projectId).run()
    }
    
    return c.json<ApiResponse>({
      success: true,
      message: '案件紐付けを更新しました'
    })
    
  } catch (error) {
    console.error('Update project links error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: '案件紐付けの更新中にエラーが発生しました' 
    }, 500)
  }
})

// システムで使用可能なフィールド名一覧
wms.get('/fields/available', async (c) => {
  const availableFields = [
    { field_name: 'order_number', label: '受注番号', description: '受注を一意に識別する番号', required: true },
    { field_name: 'shipment_date', label: '出荷日', description: '出荷日（YYYY-MM-DD形式）', required: true },
    { field_name: 'product_code', label: '商品コード', description: '商品マスターとの紐付け用', required: false },
    { field_name: 'product_name', label: '商品名', description: '商品名', required: false },
    { field_name: 'quantity', label: '数量', description: '出荷数量', required: false },
    { field_name: 'unit_price', label: '単価', description: '商品単価', required: false },
    { field_name: 'shipping_fee', label: '送料', description: '配送料', required: false },
    { field_name: 'cod_fee', label: '代引き手数料', description: '代金引換手数料', required: false },
    { field_name: 'convenience_fee', label: 'コンビニ決済手数料', description: 'コンビニ決済の手数料', required: false },
    { field_name: 'other_fee', label: 'その他手数料', description: 'その他の手数料', required: false },
  ]
  
  return c.json<ApiResponse>({
    success: true,
    data: availableFields
  })
})

export default wms
