import { Hono } from 'hono'
import type { Bindings, Client, ApiResponse, PaginatedResponse, AuthUser } from '../types'

const clients = new Hono<{ Bindings: Bindings; Variables: { user: AuthUser } }>()

// クライアント一覧取得
clients.get('/', async (c) => {
  try {
    const page = parseInt(c.req.query('page') || '1')
    const limit = parseInt(c.req.query('limit') || '20')
    const search = c.req.query('search') || ''
    const includeInactive = c.req.query('includeInactive') === 'true'
    
    const offset = (page - 1) * limit
    
    let whereClause = includeInactive ? '1=1' : 'is_active = 1'
    let params: any[] = []
    
    if (search) {
      whereClause += ' AND (name LIKE ? OR code LIKE ? OR contact_name LIKE ?)'
      const searchPattern = `%${search}%`
      params.push(searchPattern, searchPattern, searchPattern)
    }
    
    // 総件数取得
    const countResult = await c.env.DB.prepare(
      `SELECT COUNT(*) as count FROM clients WHERE ${whereClause}`
    ).bind(...params).first<{ count: number }>()
    
    const total = countResult?.count || 0
    
    // データ取得
    const results = await c.env.DB.prepare(
      `SELECT * FROM clients WHERE ${whereClause} ORDER BY code ASC LIMIT ? OFFSET ?`
    ).bind(...params, limit, offset).all<Client>()
    
    return c.json<PaginatedResponse<Client>>({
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
    console.error('Get clients error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: 'クライアント一覧の取得中にエラーが発生しました' 
    }, 500)
  }
})

// クライアント詳細取得
clients.get('/:id', async (c) => {
  try {
    const id = c.req.param('id')
    
    const client = await c.env.DB.prepare(
      'SELECT * FROM clients WHERE id = ?'
    ).bind(id).first<Client>()
    
    if (!client) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: 'クライアントが見つかりません' 
      }, 404)
    }
    
    // 関連する案件も取得
    const projects = await c.env.DB.prepare(
      'SELECT * FROM projects WHERE client_id = ? ORDER BY code ASC'
    ).bind(id).all()
    
    return c.json<ApiResponse>({
      success: true,
      data: {
        ...client,
        projects: projects.results
      }
    })
    
  } catch (error) {
    console.error('Get client error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: 'クライアント情報の取得中にエラーが発生しました' 
    }, 500)
  }
})

// クライアント新規作成
clients.post('/', async (c) => {
  try {
    const body = await c.req.json()
    const { code, name, contact_name, contact_email, address, phone, notes } = body
    
    if (!code || !name) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: 'クライアントコードと名前は必須です' 
      }, 400)
    }
    
    // コード重複チェック
    const existing = await c.env.DB.prepare(
      'SELECT id FROM clients WHERE code = ?'
    ).bind(code).first()
    
    if (existing) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: 'このクライアントコードは既に使用されています' 
      }, 400)
    }
    
    const result = await c.env.DB.prepare(`
      INSERT INTO clients (code, name, contact_name, contact_email, address, phone, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).bind(code, name, contact_name || null, contact_email || null, 
            address || null, phone || null, notes || null).run()
    
    const newClient = await c.env.DB.prepare(
      'SELECT * FROM clients WHERE id = ?'
    ).bind(result.meta.last_row_id).first<Client>()
    
    return c.json<ApiResponse>({
      success: true,
      data: newClient,
      message: 'クライアントを作成しました'
    }, 201)
    
  } catch (error) {
    console.error('Create client error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: 'クライアントの作成中にエラーが発生しました' 
    }, 500)
  }
})

// クライアント更新
clients.put('/:id', async (c) => {
  try {
    const id = c.req.param('id')
    const body = await c.req.json()
    const { code, name, contact_name, contact_email, address, phone, notes, is_active } = body
    
    // 存在確認
    const existing = await c.env.DB.prepare(
      'SELECT * FROM clients WHERE id = ?'
    ).bind(id).first<Client>()
    
    if (!existing) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: 'クライアントが見つかりません' 
      }, 404)
    }
    
    // コード変更時の重複チェック
    if (code && code !== existing.code) {
      const duplicate = await c.env.DB.prepare(
        'SELECT id FROM clients WHERE code = ? AND id != ?'
      ).bind(code, id).first()
      
      if (duplicate) {
        return c.json<ApiResponse>({ 
          success: false, 
          error: 'このクライアントコードは既に使用されています' 
        }, 400)
      }
    }
    
    await c.env.DB.prepare(`
      UPDATE clients SET
        code = ?,
        name = ?,
        contact_name = ?,
        contact_email = ?,
        address = ?,
        phone = ?,
        notes = ?,
        is_active = ?,
        updated_at = datetime('now')
      WHERE id = ?
    `).bind(
      code || existing.code,
      name || existing.name,
      contact_name !== undefined ? contact_name : existing.contact_name,
      contact_email !== undefined ? contact_email : existing.contact_email,
      address !== undefined ? address : existing.address,
      phone !== undefined ? phone : existing.phone,
      notes !== undefined ? notes : existing.notes,
      is_active !== undefined ? (is_active ? 1 : 0) : existing.is_active,
      id
    ).run()
    
    const updated = await c.env.DB.prepare(
      'SELECT * FROM clients WHERE id = ?'
    ).bind(id).first<Client>()
    
    return c.json<ApiResponse>({
      success: true,
      data: updated,
      message: 'クライアントを更新しました'
    })
    
  } catch (error) {
    console.error('Update client error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: 'クライアントの更新中にエラーが発生しました' 
    }, 500)
  }
})

// クライアント削除（論理削除）
clients.delete('/:id', async (c) => {
  try {
    const id = c.req.param('id')
    
    const existing = await c.env.DB.prepare(
      'SELECT * FROM clients WHERE id = ?'
    ).bind(id).first()
    
    if (!existing) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: 'クライアントが見つかりません' 
      }, 404)
    }
    
    // 論理削除
    await c.env.DB.prepare(
      'UPDATE clients SET is_active = 0, updated_at = datetime("now") WHERE id = ?'
    ).bind(id).run()
    
    return c.json<ApiResponse>({
      success: true,
      message: 'クライアントを削除しました'
    })
    
  } catch (error) {
    console.error('Delete client error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: 'クライアントの削除中にエラーが発生しました' 
    }, 500)
  }
})

export default clients
