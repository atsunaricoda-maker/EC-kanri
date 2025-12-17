import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { getCookie } from 'hono/cookie'
import type { Bindings, AuthUser } from './types'

// Routes
import authRoutes from './routes/auth'
import clientRoutes from './routes/clients'
import projectRoutes from './routes/projects'
import productRoutes from './routes/products'
import wmsRoutes from './routes/wms'
import importRoutes from './routes/import'
import invoiceRoutes from './routes/invoices'
import salesRoutes from './routes/sales'

// Middleware
import { authMiddleware, getSession } from './middleware/auth'

// HTML Templates
import { renderLoginPage, renderDashboardLayout, renderDashboardPage, renderImportPage, renderInvoicesPage, renderInvoiceDetailPage, renderSalesPage } from './pages'

const app = new Hono<{ Bindings: Bindings; Variables: { user: AuthUser } }>()

// Global middleware
app.use('*', logger())
app.use('/api/*', cors())

// ================================
// 認証不要のルート
// ================================

// ログインページ
app.get('/login', async (c) => {
  // 既にログイン済みならダッシュボードへ
  const sessionId = getCookie(c, 'session_id')
  if (sessionId) {
    const sessionData = await getSession(c.env.DB, sessionId)
    if (sessionData) {
      return c.redirect('/dashboard')
    }
  }
  return c.html(renderLoginPage())
})

// 認証API
app.route('/api/auth', authRoutes)

// ================================
// 認証必須のAPIルート
// ================================

// 認証ミドルウェアを適用
app.use('/api/*', authMiddleware)

// 各APIルート
app.route('/api/clients', clientRoutes)
app.route('/api/projects', projectRoutes)
app.route('/api/products', productRoutes)
app.route('/api/wms', wmsRoutes)
app.route('/api/import', importRoutes)
app.route('/api/invoices', invoiceRoutes)
app.route('/api/sales', salesRoutes)

// ダッシュボードAPI
app.get('/api/dashboard/stats', async (c) => {
  try {
    const clientCount = await c.env.DB.prepare(
      'SELECT COUNT(*) as count FROM clients WHERE is_active = 1'
    ).first<{ count: number }>()
    
    const projectCount = await c.env.DB.prepare(
      'SELECT COUNT(*) as count FROM projects WHERE is_active = 1'
    ).first<{ count: number }>()
    
    const productCount = await c.env.DB.prepare(
      'SELECT COUNT(*) as count FROM products WHERE is_active = 1'
    ).first<{ count: number }>()
    
    const wmsCount = await c.env.DB.prepare(
      'SELECT COUNT(*) as count FROM wms_masters WHERE is_active = 1'
    ).first<{ count: number }>()
    
    const invoiceCount = await c.env.DB.prepare(
      'SELECT COUNT(*) as count FROM invoices'
    ).first<{ count: number }>()
    
    const recentClients = await c.env.DB.prepare(
      'SELECT * FROM clients WHERE is_active = 1 ORDER BY created_at DESC LIMIT 5'
    ).all()
    
    const recentProjects = await c.env.DB.prepare(`
      SELECT p.*, c.name as client_name 
      FROM projects p 
      JOIN clients c ON p.client_id = c.id 
      WHERE p.is_active = 1 
      ORDER BY p.created_at DESC LIMIT 5
    `).all()
    
    return c.json({
      success: true,
      data: {
        counts: {
          clients: clientCount?.count || 0,
          projects: projectCount?.count || 0,
          products: productCount?.count || 0,
          wms: wmsCount?.count || 0,
          invoices: invoiceCount?.count || 0,
        },
        recentClients: recentClients.results,
        recentProjects: recentProjects.results,
      }
    })
  } catch (error) {
    console.error('Dashboard stats error:', error)
    return c.json({ success: false, error: '統計情報の取得に失敗しました' }, 500)
  }
})

// ================================
// 認証必須のページルート
// ================================

app.use('/*', async (c, next) => {
  // 静的ファイルとログインページはスキップ
  if (c.req.path.startsWith('/static') || c.req.path === '/login' || c.req.path.startsWith('/api')) {
    return next()
  }
  
  const sessionId = getCookie(c, 'session_id')
  if (!sessionId) {
    return c.redirect('/login')
  }
  
  const sessionData = await getSession(c.env.DB, sessionId)
  if (!sessionData || !sessionData.user.is_active) {
    return c.redirect('/login')
  }
  
  c.set('user', {
    id: sessionData.user.id,
    email: sessionData.user.email,
    name: sessionData.user.name,
    role: sessionData.user.role,
  })
  
  return next()
})

// ルートをダッシュボードにリダイレクト
app.get('/', (c) => c.redirect('/dashboard'))

// ダッシュボード
app.get('/dashboard', (c) => {
  const user = c.get('user')
  return c.html(renderDashboardLayout(user, 'dashboard', renderDashboardPage()))
})

// クライアント管理
app.get('/clients', (c) => {
  const user = c.get('user')
  return c.html(renderDashboardLayout(user, 'clients', `
    <div id="clients-page">
      <div class="flex justify-between items-center mb-6">
        <h1 class="text-2xl font-bold text-gray-800">クライアント管理</h1>
        <button onclick="openClientModal()" class="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center">
          <i class="fas fa-plus mr-2"></i>新規登録
        </button>
      </div>
      
      <div class="bg-white rounded-lg shadow">
        <div class="p-4 border-b">
          <div class="flex gap-4">
            <input type="text" id="client-search" placeholder="検索..." 
              class="flex-1 px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              onkeyup="searchClients()">
          </div>
        </div>
        <div id="clients-list" class="p-4">
          <div class="text-center py-8 text-gray-500">
            <i class="fas fa-spinner fa-spin text-2xl mb-2"></i>
            <p>読み込み中...</p>
          </div>
        </div>
      </div>
    </div>
    
    <!-- Client Modal -->
    <div id="client-modal" class="hidden fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div class="bg-white rounded-lg shadow-xl w-full max-w-lg mx-4">
        <div class="flex justify-between items-center p-4 border-b">
          <h2 id="client-modal-title" class="text-lg font-bold">クライアント登録</h2>
          <button onclick="closeClientModal()" class="text-gray-500 hover:text-gray-700">
            <i class="fas fa-times"></i>
          </button>
        </div>
        <form id="client-form" onsubmit="saveClient(event)" class="p-4 space-y-4">
          <input type="hidden" id="client-id">
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">コード<span class="text-red-500">*</span></label>
              <input type="text" id="client-code" required class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">名前<span class="text-red-500">*</span></label>
              <input type="text" id="client-name" required class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
            </div>
          </div>
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">担当者名</label>
              <input type="text" id="client-contact-name" class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">メールアドレス</label>
              <input type="email" id="client-contact-email" class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
            </div>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">住所</label>
            <input type="text" id="client-address" class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">電話番号</label>
            <input type="tel" id="client-phone" class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">備考</label>
            <textarea id="client-notes" rows="2" class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"></textarea>
          </div>
          <div class="flex justify-end gap-2 pt-4">
            <button type="button" onclick="closeClientModal()" class="px-4 py-2 text-gray-600 hover:text-gray-800">キャンセル</button>
            <button type="submit" class="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg">保存</button>
          </div>
        </form>
      </div>
    </div>
    
    <script>
      loadClients();
    </script>
  `))
})

// 案件管理
app.get('/projects', (c) => {
  const user = c.get('user')
  return c.html(renderDashboardLayout(user, 'projects', `
    <div id="projects-page">
      <div class="flex justify-between items-center mb-6">
        <h1 class="text-2xl font-bold text-gray-800">案件管理</h1>
        <button onclick="openProjectModal()" class="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center">
          <i class="fas fa-plus mr-2"></i>新規登録
        </button>
      </div>
      
      <div class="bg-white rounded-lg shadow">
        <div class="p-4 border-b">
          <div class="flex gap-4">
            <input type="text" id="project-search" placeholder="検索..." 
              class="flex-1 px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              onkeyup="searchProjects()">
            <select id="project-client-filter" onchange="filterProjects()" class="px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="">すべてのクライアント</option>
            </select>
          </div>
        </div>
        <div id="projects-list" class="p-4">
          <div class="text-center py-8 text-gray-500">
            <i class="fas fa-spinner fa-spin text-2xl mb-2"></i>
            <p>読み込み中...</p>
          </div>
        </div>
      </div>
    </div>
    
    <!-- Project Modal -->
    <div id="project-modal" class="hidden fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div class="bg-white rounded-lg shadow-xl w-full max-w-lg mx-4">
        <div class="flex justify-between items-center p-4 border-b">
          <h2 id="project-modal-title" class="text-lg font-bold">案件登録</h2>
          <button onclick="closeProjectModal()" class="text-gray-500 hover:text-gray-700">
            <i class="fas fa-times"></i>
          </button>
        </div>
        <form id="project-form" onsubmit="saveProject(event)" class="p-4 space-y-4">
          <input type="hidden" id="project-id">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">クライアント<span class="text-red-500">*</span></label>
            <select id="project-client-id" required class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="">選択してください</option>
            </select>
          </div>
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">コード<span class="text-red-500">*</span></label>
              <input type="text" id="project-code" required class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">名前<span class="text-red-500">*</span></label>
              <input type="text" id="project-name" required class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
            </div>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">請求サイクル</label>
            <select id="project-billing-cycle" class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="monthly">月次</option>
              <option value="weekly">週次</option>
              <option value="daily">日次</option>
            </select>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">説明</label>
            <textarea id="project-description" rows="2" class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"></textarea>
          </div>
          <div class="flex justify-end gap-2 pt-4">
            <button type="button" onclick="closeProjectModal()" class="px-4 py-2 text-gray-600 hover:text-gray-800">キャンセル</button>
            <button type="submit" class="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg">保存</button>
          </div>
        </form>
      </div>
    </div>
    
    <script>
      loadProjects();
      loadClientsForSelect();
    </script>
  `))
})

// 商品管理
app.get('/products', (c) => {
  const user = c.get('user')
  return c.html(renderDashboardLayout(user, 'products', `
    <div id="products-page">
      <div class="flex justify-between items-center mb-6">
        <h1 class="text-2xl font-bold text-gray-800">商品マスター</h1>
        <button onclick="openProductModal()" class="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center">
          <i class="fas fa-plus mr-2"></i>新規登録
        </button>
      </div>
      
      <div class="bg-white rounded-lg shadow">
        <div class="p-4 border-b">
          <div class="flex gap-4">
            <input type="text" id="product-search" placeholder="検索..." 
              class="flex-1 px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              onkeyup="searchProducts()">
            <select id="product-project-filter" onchange="filterProducts()" class="px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="">すべての案件</option>
            </select>
            <select id="product-category-filter" onchange="filterProducts()" class="px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="">すべてのカテゴリ</option>
            </select>
          </div>
        </div>
        <div id="products-list" class="p-4">
          <div class="text-center py-8 text-gray-500">
            <i class="fas fa-spinner fa-spin text-2xl mb-2"></i>
            <p>読み込み中...</p>
          </div>
        </div>
      </div>
    </div>
    
    <!-- Product Modal -->
    <div id="product-modal" class="hidden fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div class="bg-white rounded-lg shadow-xl w-full max-w-lg mx-4">
        <div class="flex justify-between items-center p-4 border-b">
          <h2 id="product-modal-title" class="text-lg font-bold">商品登録</h2>
          <button onclick="closeProductModal()" class="text-gray-500 hover:text-gray-700">
            <i class="fas fa-times"></i>
          </button>
        </div>
        <form id="product-form" onsubmit="saveProduct(event)" class="p-4 space-y-4">
          <input type="hidden" id="product-id">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">案件<span class="text-red-500">*</span></label>
            <select id="product-project-id" required class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="">選択してください</option>
            </select>
          </div>
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">商品コード<span class="text-red-500">*</span></label>
              <input type="text" id="product-code" required class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">商品名<span class="text-red-500">*</span></label>
              <input type="text" id="product-name" required class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
            </div>
          </div>
          <div class="grid grid-cols-3 gap-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">単価</label>
              <input type="number" id="product-unit-price" step="0.01" class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">単位</label>
              <input type="text" id="product-unit" value="個" class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">カテゴリ</label>
              <input type="text" id="product-category" list="category-list" class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
              <datalist id="category-list">
                <option value="商品">
                <option value="送料">
                <option value="手数料">
                <option value="保管">
                <option value="オプション">
              </datalist>
            </div>
          </div>
          <div class="flex justify-end gap-2 pt-4">
            <button type="button" onclick="closeProductModal()" class="px-4 py-2 text-gray-600 hover:text-gray-800">キャンセル</button>
            <button type="submit" class="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg">保存</button>
          </div>
        </form>
      </div>
    </div>
    
    <script>
      loadProducts();
      loadProjectsForSelect();
      loadCategories();
    </script>
  `))
})

// WMS管理
app.get('/wms', (c) => {
  const user = c.get('user')
  return c.html(renderDashboardLayout(user, 'wms', `
    <div id="wms-page">
      <div class="flex justify-between items-center mb-6">
        <h1 class="text-2xl font-bold text-gray-800">WMS管理</h1>
        <button onclick="openWmsModal()" class="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center">
          <i class="fas fa-plus mr-2"></i>新規登録
        </button>
      </div>
      
      <div class="bg-white rounded-lg shadow">
        <div id="wms-list" class="p-4">
          <div class="text-center py-8 text-gray-500">
            <i class="fas fa-spinner fa-spin text-2xl mb-2"></i>
            <p>読み込み中...</p>
          </div>
        </div>
      </div>
    </div>
    
    <!-- WMS Modal -->
    <div id="wms-modal" class="hidden fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div class="bg-white rounded-lg shadow-xl w-full max-w-lg mx-4">
        <div class="flex justify-between items-center p-4 border-b">
          <h2 id="wms-modal-title" class="text-lg font-bold">WMS登録</h2>
          <button onclick="closeWmsModal()" class="text-gray-500 hover:text-gray-700">
            <i class="fas fa-times"></i>
          </button>
        </div>
        <form id="wms-form" onsubmit="saveWms(event)" class="p-4 space-y-4">
          <input type="hidden" id="wms-id">
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">コード<span class="text-red-500">*</span></label>
              <input type="text" id="wms-code" required class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">名前<span class="text-red-500">*</span></label>
              <input type="text" id="wms-name" required class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
            </div>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">説明</label>
            <textarea id="wms-description" rows="2" class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"></textarea>
          </div>
          <div class="flex justify-end gap-2 pt-4">
            <button type="button" onclick="closeWmsModal()" class="px-4 py-2 text-gray-600 hover:text-gray-800">キャンセル</button>
            <button type="submit" class="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg">保存</button>
          </div>
        </form>
      </div>
    </div>
    
    <script>
      loadWmsList();
    </script>
  `))
})

// CSVインポート
app.get('/import', (c) => {
  const user = c.get('user')
  return c.html(renderDashboardLayout(user, 'import', renderImportPage()))
})

// 請求書一覧
app.get('/invoices', (c) => {
  const user = c.get('user')
  return c.html(renderDashboardLayout(user, 'invoices', renderInvoicesPage()))
})

// 請求書詳細
app.get('/invoices/:id', (c) => {
  const user = c.get('user')
  const id = c.req.param('id')
  return c.html(renderDashboardLayout(user, 'invoices', renderInvoiceDetailPage(id)))
})

// 売上報告
app.get('/sales', (c) => {
  const user = c.get('user')
  return c.html(renderDashboardLayout(user, 'sales', renderSalesPage()))
})

// 404
app.notFound((c) => {
  return c.html(`
    <!DOCTYPE html>
    <html lang="ja">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>404 - BizHub</title>
      <script src="https://cdn.tailwindcss.com"></script>
    </head>
    <body class="bg-gray-100 flex items-center justify-center min-h-screen">
      <div class="text-center">
        <h1 class="text-6xl font-bold text-gray-300 mb-4">404</h1>
        <p class="text-gray-600 mb-4">ページが見つかりません</p>
        <a href="/dashboard" class="text-blue-600 hover:text-blue-800">ダッシュボードに戻る</a>
      </div>
    </body>
    </html>
  `, 404)
})

export default app
