import { Hono } from 'hono'
import type { Bindings, Product, ApiResponse, PaginatedResponse, AuthUser } from '../types'

const products = new Hono<{ Bindings: Bindings; Variables: { user: AuthUser } }>()

// 商品一覧取得
products.get('/', async (c) => {
  try {
    const page = parseInt(c.req.query('page') || '1')
    const limit = parseInt(c.req.query('limit') || '50')
    const search = c.req.query('search') || ''
    const projectId = c.req.query('project_id')
    const category = c.req.query('category')
    const includeInactive = c.req.query('includeInactive') === 'true'
    
    const offset = (page - 1) * limit
    
    let whereClause = includeInactive ? '1=1' : 'pr.is_active = 1'
    let params: any[] = []
    
    if (search) {
      whereClause += ' AND (pr.name LIKE ? OR pr.code LIKE ?)'
      const searchPattern = `%${search}%`
      params.push(searchPattern, searchPattern)
    }
    
    if (projectId) {
      whereClause += ' AND pr.project_id = ?'
      params.push(projectId)
    }
    
    if (category) {
      whereClause += ' AND pr.category = ?'
      params.push(category)
    }
    
    // 総件数取得
    const countResult = await c.env.DB.prepare(
      `SELECT COUNT(*) as count FROM products pr WHERE ${whereClause}`
    ).bind(...params).first<{ count: number }>()
    
    const total = countResult?.count || 0
    
    // データ取得（案件情報も含む）
    const results = await c.env.DB.prepare(`
      SELECT pr.*, p.name as project_name, p.code as project_code,
             c.name as client_name
      FROM products pr
      JOIN projects p ON pr.project_id = p.id
      JOIN clients c ON p.client_id = c.id
      WHERE ${whereClause}
      ORDER BY pr.category, pr.code ASC
      LIMIT ? OFFSET ?
    `).bind(...params, limit, offset).all()
    
    return c.json<PaginatedResponse<Product>>({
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
    console.error('Get products error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: '商品一覧の取得中にエラーが発生しました' 
    }, 500)
  }
})

// カテゴリ一覧取得
products.get('/categories', async (c) => {
  try {
    const results = await c.env.DB.prepare(
      'SELECT DISTINCT category FROM products WHERE category IS NOT NULL ORDER BY category'
    ).all<{ category: string }>()
    
    return c.json<ApiResponse>({
      success: true,
      data: results.results.map(r => r.category)
    })
    
  } catch (error) {
    console.error('Get categories error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: 'カテゴリ一覧の取得中にエラーが発生しました' 
    }, 500)
  }
})

// 商品詳細取得
products.get('/:id', async (c) => {
  try {
    const id = c.req.param('id')
    
    const product = await c.env.DB.prepare(`
      SELECT pr.*, p.name as project_name, p.code as project_code,
             c.name as client_name, c.id as client_id
      FROM products pr
      JOIN projects p ON pr.project_id = p.id
      JOIN clients c ON p.client_id = c.id
      WHERE pr.id = ?
    `).bind(id).first()
    
    if (!product) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '商品が見つかりません' 
      }, 404)
    }
    
    return c.json<ApiResponse>({
      success: true,
      data: product
    })
    
  } catch (error) {
    console.error('Get product error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: '商品情報の取得中にエラーが発生しました' 
    }, 500)
  }
})

// 商品新規作成
products.post('/', async (c) => {
  try {
    const body = await c.req.json()
    const { project_id, code, name, unit_price, unit, category } = body
    
    if (!project_id || !code || !name) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '案件、商品コード、商品名は必須です' 
      }, 400)
    }
    
    // 案件存在確認
    const project = await c.env.DB.prepare(
      'SELECT id FROM projects WHERE id = ? AND is_active = 1'
    ).bind(project_id).first()
    
    if (!project) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '指定された案件が見つかりません' 
      }, 400)
    }
    
    // コード重複チェック（案件内で一意）
    const existing = await c.env.DB.prepare(
      'SELECT id FROM products WHERE project_id = ? AND code = ?'
    ).bind(project_id, code).first()
    
    if (existing) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: 'この商品コードは既に使用されています' 
      }, 400)
    }
    
    const result = await c.env.DB.prepare(`
      INSERT INTO products (project_id, code, name, unit_price, unit, category)
      VALUES (?, ?, ?, ?, ?, ?)
    `).bind(
      project_id, 
      code, 
      name, 
      unit_price || 0, 
      unit || '個', 
      category || null
    ).run()
    
    const newProduct = await c.env.DB.prepare(`
      SELECT pr.*, p.name as project_name, p.code as project_code
      FROM products pr
      JOIN projects p ON pr.project_id = p.id
      WHERE pr.id = ?
    `).bind(result.meta.last_row_id).first()
    
    return c.json<ApiResponse>({
      success: true,
      data: newProduct,
      message: '商品を作成しました'
    }, 201)
    
  } catch (error) {
    console.error('Create product error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: '商品の作成中にエラーが発生しました' 
    }, 500)
  }
})

// 商品一括登録
products.post('/bulk', async (c) => {
  try {
    const { project_id, products: productList } = await c.req.json()
    
    if (!project_id || !productList || !Array.isArray(productList)) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '案件IDと商品リストは必須です' 
      }, 400)
    }
    
    // 案件存在確認
    const project = await c.env.DB.prepare(
      'SELECT id FROM projects WHERE id = ? AND is_active = 1'
    ).bind(project_id).first()
    
    if (!project) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '指定された案件が見つかりません' 
      }, 400)
    }
    
    const results = {
      created: 0,
      updated: 0,
      errors: [] as string[]
    }
    
    for (const product of productList) {
      try {
        const { code, name, unit_price, unit, category } = product
        
        if (!code || !name) {
          results.errors.push(`商品コードと名前は必須です: ${JSON.stringify(product)}`)
          continue
        }
        
        // 既存チェック
        const existing = await c.env.DB.prepare(
          'SELECT id FROM products WHERE project_id = ? AND code = ?'
        ).bind(project_id, code).first<{ id: number }>()
        
        if (existing) {
          // 更新
          await c.env.DB.prepare(`
            UPDATE products SET
              name = ?, unit_price = ?, unit = ?, category = ?,
              updated_at = datetime('now')
            WHERE id = ?
          `).bind(name, unit_price || 0, unit || '個', category || null, existing.id).run()
          results.updated++
        } else {
          // 新規作成
          await c.env.DB.prepare(`
            INSERT INTO products (project_id, code, name, unit_price, unit, category)
            VALUES (?, ?, ?, ?, ?, ?)
          `).bind(project_id, code, name, unit_price || 0, unit || '個', category || null).run()
          results.created++
        }
      } catch (err) {
        results.errors.push(`エラー: ${product.code} - ${(err as Error).message}`)
      }
    }
    
    return c.json<ApiResponse>({
      success: true,
      data: results,
      message: `${results.created}件作成、${results.updated}件更新しました`
    })
    
  } catch (error) {
    console.error('Bulk create products error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: '商品の一括登録中にエラーが発生しました' 
    }, 500)
  }
})

// 商品更新
products.put('/:id', async (c) => {
  try {
    const id = c.req.param('id')
    const body = await c.req.json()
    const { code, name, unit_price, unit, category, is_active } = body
    
    // 存在確認
    const existing = await c.env.DB.prepare(
      'SELECT * FROM products WHERE id = ?'
    ).bind(id).first<Product>()
    
    if (!existing) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '商品が見つかりません' 
      }, 404)
    }
    
    // コード変更時の重複チェック
    if (code && code !== existing.code) {
      const duplicate = await c.env.DB.prepare(
        'SELECT id FROM products WHERE project_id = ? AND code = ? AND id != ?'
      ).bind(existing.project_id, code, id).first()
      
      if (duplicate) {
        return c.json<ApiResponse>({ 
          success: false, 
          error: 'この商品コードは既に使用されています' 
        }, 400)
      }
    }
    
    await c.env.DB.prepare(`
      UPDATE products SET
        code = ?,
        name = ?,
        unit_price = ?,
        unit = ?,
        category = ?,
        is_active = ?,
        updated_at = datetime('now')
      WHERE id = ?
    `).bind(
      code || existing.code,
      name || existing.name,
      unit_price !== undefined ? unit_price : existing.unit_price,
      unit || existing.unit,
      category !== undefined ? category : existing.category,
      is_active !== undefined ? (is_active ? 1 : 0) : existing.is_active,
      id
    ).run()
    
    const updated = await c.env.DB.prepare(`
      SELECT pr.*, p.name as project_name, p.code as project_code
      FROM products pr
      JOIN projects p ON pr.project_id = p.id
      WHERE pr.id = ?
    `).bind(id).first()
    
    return c.json<ApiResponse>({
      success: true,
      data: updated,
      message: '商品を更新しました'
    })
    
  } catch (error) {
    console.error('Update product error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: '商品の更新中にエラーが発生しました' 
    }, 500)
  }
})

// 商品削除（論理削除）
products.delete('/:id', async (c) => {
  try {
    const id = c.req.param('id')
    
    const existing = await c.env.DB.prepare(
      'SELECT * FROM products WHERE id = ?'
    ).bind(id).first()
    
    if (!existing) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '商品が見つかりません' 
      }, 404)
    }
    
    // 論理削除
    await c.env.DB.prepare(
      'UPDATE products SET is_active = 0, updated_at = datetime("now") WHERE id = ?'
    ).bind(id).run()
    
    return c.json<ApiResponse>({
      success: true,
      message: '商品を削除しました'
    })
    
  } catch (error) {
    console.error('Delete product error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: '商品の削除中にエラーが発生しました' 
    }, 500)
  }
})

export default products
