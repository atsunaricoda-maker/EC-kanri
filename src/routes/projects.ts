import { Hono } from 'hono'
import type { Bindings, Project, ApiResponse, PaginatedResponse, AuthUser } from '../types'

const projects = new Hono<{ Bindings: Bindings; Variables: { user: AuthUser } }>()

// 案件一覧取得
projects.get('/', async (c) => {
  try {
    const page = parseInt(c.req.query('page') || '1')
    const limit = parseInt(c.req.query('limit') || '20')
    const search = c.req.query('search') || ''
    const clientId = c.req.query('client_id')
    const includeInactive = c.req.query('includeInactive') === 'true'
    
    const offset = (page - 1) * limit
    
    let whereClause = includeInactive ? '1=1' : 'p.is_active = 1'
    let params: any[] = []
    
    if (search) {
      whereClause += ' AND (p.name LIKE ? OR p.code LIKE ?)'
      const searchPattern = `%${search}%`
      params.push(searchPattern, searchPattern)
    }
    
    if (clientId) {
      whereClause += ' AND p.client_id = ?'
      params.push(clientId)
    }
    
    // 総件数取得
    const countResult = await c.env.DB.prepare(
      `SELECT COUNT(*) as count FROM projects p WHERE ${whereClause}`
    ).bind(...params).first<{ count: number }>()
    
    const total = countResult?.count || 0
    
    // データ取得（クライアント情報も含む）
    const results = await c.env.DB.prepare(`
      SELECT p.*, c.name as client_name, c.code as client_code
      FROM projects p
      JOIN clients c ON p.client_id = c.id
      WHERE ${whereClause}
      ORDER BY p.code ASC
      LIMIT ? OFFSET ?
    `).bind(...params, limit, offset).all()
    
    return c.json<PaginatedResponse<Project>>({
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
    console.error('Get projects error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: '案件一覧の取得中にエラーが発生しました' 
    }, 500)
  }
})

// 案件詳細取得
projects.get('/:id', async (c) => {
  try {
    const id = c.req.param('id')
    
    const project = await c.env.DB.prepare(`
      SELECT p.*, c.name as client_name, c.code as client_code
      FROM projects p
      JOIN clients c ON p.client_id = c.id
      WHERE p.id = ?
    `).bind(id).first()
    
    if (!project) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '案件が見つかりません' 
      }, 404)
    }
    
    // 関連する商品も取得
    const products = await c.env.DB.prepare(
      'SELECT * FROM products WHERE project_id = ? ORDER BY category, code ASC'
    ).bind(id).all()
    
    // 関連するWMSも取得
    const wmsList = await c.env.DB.prepare(`
      SELECT wm.* FROM wms_masters wm
      JOIN wms_project_links wpl ON wm.id = wpl.wms_id
      WHERE wpl.project_id = ?
    `).bind(id).all()
    
    // 関連するECサイトも取得
    const ecSites = await c.env.DB.prepare(`
      SELECT ec.* FROM ec_sites ec
      JOIN ec_project_links epl ON ec.id = epl.ec_site_id
      WHERE epl.project_id = ?
    `).bind(id).all()
    
    // 請求項目テンプレート取得
    const templates = await c.env.DB.prepare(
      'SELECT * FROM invoice_item_templates WHERE project_id = ? ORDER BY sort_order ASC'
    ).bind(id).all()
    
    return c.json<ApiResponse>({
      success: true,
      data: {
        ...project,
        products: products.results,
        wms_list: wmsList.results,
        ec_sites: ecSites.results,
        invoice_templates: templates.results
      }
    })
    
  } catch (error) {
    console.error('Get project error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: '案件情報の取得中にエラーが発生しました' 
    }, 500)
  }
})

// 案件新規作成
projects.post('/', async (c) => {
  try {
    const body = await c.req.json()
    const { client_id, code, name, description, billing_cycle } = body
    
    if (!client_id || !code || !name) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: 'クライアント、案件コード、案件名は必須です' 
      }, 400)
    }
    
    // クライアント存在確認
    const client = await c.env.DB.prepare(
      'SELECT id FROM clients WHERE id = ? AND is_active = 1'
    ).bind(client_id).first()
    
    if (!client) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '指定されたクライアントが見つかりません' 
      }, 400)
    }
    
    // コード重複チェック
    const existing = await c.env.DB.prepare(
      'SELECT id FROM projects WHERE code = ?'
    ).bind(code).first()
    
    if (existing) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: 'この案件コードは既に使用されています' 
      }, 400)
    }
    
    const result = await c.env.DB.prepare(`
      INSERT INTO projects (client_id, code, name, description, billing_cycle)
      VALUES (?, ?, ?, ?, ?)
    `).bind(client_id, code, name, description || null, billing_cycle || 'monthly').run()
    
    const newProject = await c.env.DB.prepare(`
      SELECT p.*, c.name as client_name, c.code as client_code
      FROM projects p
      JOIN clients c ON p.client_id = c.id
      WHERE p.id = ?
    `).bind(result.meta.last_row_id).first()
    
    return c.json<ApiResponse>({
      success: true,
      data: newProject,
      message: '案件を作成しました'
    }, 201)
    
  } catch (error) {
    console.error('Create project error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: '案件の作成中にエラーが発生しました' 
    }, 500)
  }
})

// 案件更新
projects.put('/:id', async (c) => {
  try {
    const id = c.req.param('id')
    const body = await c.req.json()
    const { client_id, code, name, description, billing_cycle, is_active } = body
    
    // 存在確認
    const existing = await c.env.DB.prepare(
      'SELECT * FROM projects WHERE id = ?'
    ).bind(id).first<Project>()
    
    if (!existing) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '案件が見つかりません' 
      }, 404)
    }
    
    // クライアント変更時の存在確認
    if (client_id && client_id !== existing.client_id) {
      const client = await c.env.DB.prepare(
        'SELECT id FROM clients WHERE id = ? AND is_active = 1'
      ).bind(client_id).first()
      
      if (!client) {
        return c.json<ApiResponse>({ 
          success: false, 
          error: '指定されたクライアントが見つかりません' 
        }, 400)
      }
    }
    
    // コード変更時の重複チェック
    if (code && code !== existing.code) {
      const duplicate = await c.env.DB.prepare(
        'SELECT id FROM projects WHERE code = ? AND id != ?'
      ).bind(code, id).first()
      
      if (duplicate) {
        return c.json<ApiResponse>({ 
          success: false, 
          error: 'この案件コードは既に使用されています' 
        }, 400)
      }
    }
    
    await c.env.DB.prepare(`
      UPDATE projects SET
        client_id = ?,
        code = ?,
        name = ?,
        description = ?,
        billing_cycle = ?,
        is_active = ?,
        updated_at = datetime('now')
      WHERE id = ?
    `).bind(
      client_id || existing.client_id,
      code || existing.code,
      name || existing.name,
      description !== undefined ? description : existing.description,
      billing_cycle || existing.billing_cycle,
      is_active !== undefined ? (is_active ? 1 : 0) : existing.is_active,
      id
    ).run()
    
    const updated = await c.env.DB.prepare(`
      SELECT p.*, c.name as client_name, c.code as client_code
      FROM projects p
      JOIN clients c ON p.client_id = c.id
      WHERE p.id = ?
    `).bind(id).first()
    
    return c.json<ApiResponse>({
      success: true,
      data: updated,
      message: '案件を更新しました'
    })
    
  } catch (error) {
    console.error('Update project error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: '案件の更新中にエラーが発生しました' 
    }, 500)
  }
})

// 案件削除（論理削除）
projects.delete('/:id', async (c) => {
  try {
    const id = c.req.param('id')
    
    const existing = await c.env.DB.prepare(
      'SELECT * FROM projects WHERE id = ?'
    ).bind(id).first()
    
    if (!existing) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '案件が見つかりません' 
      }, 404)
    }
    
    // 論理削除
    await c.env.DB.prepare(
      'UPDATE projects SET is_active = 0, updated_at = datetime("now") WHERE id = ?'
    ).bind(id).run()
    
    return c.json<ApiResponse>({
      success: true,
      message: '案件を削除しました'
    })
    
  } catch (error) {
    console.error('Delete project error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: '案件の削除中にエラーが発生しました' 
    }, 500)
  }
})

export default projects
