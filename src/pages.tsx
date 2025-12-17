import type { AuthUser } from './types'

// ログインページ
export function renderLoginPage(): string {
  return `
    <!DOCTYPE html>
    <html lang="ja">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>ログイン - BizHub</title>
      <script src="https://cdn.tailwindcss.com"></script>
      <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
    </head>
    <body class="bg-gradient-to-br from-blue-500 to-purple-600 min-h-screen flex items-center justify-center p-4">
      <div class="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8">
        <div class="text-center mb-8">
          <div class="inline-flex items-center justify-center w-16 h-16 bg-blue-100 rounded-full mb-4">
            <i class="fas fa-building text-blue-600 text-2xl"></i>
          </div>
          <h1 class="text-2xl font-bold text-gray-800">BizHub</h1>
          <p class="text-gray-500 mt-1">請求書管理・売上報告システム</p>
        </div>
        
        <form id="login-form" onsubmit="handleLogin(event)">
          <div class="mb-4">
            <label class="block text-sm font-medium text-gray-700 mb-2">
              <i class="fas fa-envelope mr-1"></i>メールアドレス
            </label>
            <input type="email" id="email" required
              class="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="admin@example.com">
          </div>
          
          <div class="mb-6">
            <label class="block text-sm font-medium text-gray-700 mb-2">
              <i class="fas fa-lock mr-1"></i>パスワード
            </label>
            <input type="password" id="password" required
              class="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="••••••••">
          </div>
          
          <div id="error-message" class="hidden mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded-lg text-sm">
          </div>
          
          <button type="submit" id="login-btn"
            class="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 rounded-lg transition duration-200 flex items-center justify-center">
            <span>ログイン</span>
            <i class="fas fa-arrow-right ml-2"></i>
          </button>
        </form>
        
        <div class="mt-6 text-center text-sm text-gray-500">
          <p>デモ用アカウント:</p>
          <p class="mt-1">admin@example.com / admin123</p>
        </div>
      </div>
      
      <script>
        async function handleLogin(e) {
          e.preventDefault();
          const btn = document.getElementById('login-btn');
          const errorDiv = document.getElementById('error-message');
          
          btn.disabled = true;
          btn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>ログイン中...';
          errorDiv.classList.add('hidden');
          
          try {
            const response = await fetch('/api/auth/login', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                email: document.getElementById('email').value,
                password: document.getElementById('password').value
              })
            });
            
            const result = await response.json();
            
            if (result.success) {
              window.location.href = '/dashboard';
            } else {
              errorDiv.textContent = result.error || 'ログインに失敗しました';
              errorDiv.classList.remove('hidden');
            }
          } catch (error) {
            errorDiv.textContent = '通信エラーが発生しました';
            errorDiv.classList.remove('hidden');
          } finally {
            btn.disabled = false;
            btn.innerHTML = '<span>ログイン</span><i class="fas fa-arrow-right ml-2"></i>';
          }
        }
      </script>
    </body>
    </html>
  `
}

// ダッシュボードレイアウト
export function renderDashboardLayout(user: AuthUser, activePage: string, content: string): string {
  const menuItems = [
    { id: 'dashboard', label: 'ダッシュボード', icon: 'fa-home', href: '/dashboard' },
    { id: 'clients', label: 'クライアント', icon: 'fa-building', href: '/clients' },
    { id: 'projects', label: '案件', icon: 'fa-folder', href: '/projects' },
    { id: 'products', label: '商品マスター', icon: 'fa-box', href: '/products' },
    { id: 'wms', label: 'WMS管理', icon: 'fa-warehouse', href: '/wms' },
    { id: 'import', label: 'CSVインポート', icon: 'fa-upload', href: '/import' },
    { id: 'invoices', label: '請求書', icon: 'fa-file-invoice', href: '/invoices' },
    { id: 'sales', label: '売上報告', icon: 'fa-chart-line', href: '/sales' },
  ]
  
  return `
    <!DOCTYPE html>
    <html lang="ja">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>BizHub - 請求書管理・売上報告システム</title>
      <script src="https://cdn.tailwindcss.com"></script>
      <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
      <style>
        .sidebar { transition: transform 0.3s ease; }
        @media (max-width: 768px) {
          .sidebar { transform: translateX(-100%); }
          .sidebar.open { transform: translateX(0); }
        }
      </style>
    </head>
    <body class="bg-gray-100">
      <div class="flex min-h-screen">
        <!-- Sidebar -->
        <aside id="sidebar" class="sidebar fixed md:static inset-y-0 left-0 w-64 bg-gray-800 text-white z-30">
          <div class="p-4 border-b border-gray-700">
            <div class="flex items-center">
              <i class="fas fa-building text-blue-400 text-xl mr-2"></i>
              <h1 class="text-xl font-bold">BizHub</h1>
            </div>
          </div>
          
          <nav class="p-4">
            <ul class="space-y-2">
              ${menuItems.map(item => `
                <li>
                  <a href="${item.href}" 
                    class="flex items-center px-4 py-2 rounded-lg transition ${
                      activePage === item.id 
                        ? 'bg-blue-600 text-white' 
                        : 'text-gray-300 hover:bg-gray-700'
                    }">
                    <i class="fas ${item.icon} w-5 mr-3"></i>
                    ${item.label}
                  </a>
                </li>
              `).join('')}
            </ul>
          </nav>
          
          <div class="absolute bottom-0 left-0 right-0 p-4 border-t border-gray-700">
            <div class="flex items-center mb-2">
              <i class="fas fa-user-circle text-gray-400 text-2xl mr-2"></i>
              <div>
                <p class="text-sm font-medium">${user.name}</p>
                <p class="text-xs text-gray-400">${user.role === 'admin' ? '管理者' : '一般ユーザー'}</p>
              </div>
            </div>
            <button onclick="handleLogout()" 
              class="w-full mt-2 px-4 py-2 text-sm text-gray-300 hover:bg-gray-700 rounded-lg flex items-center">
              <i class="fas fa-sign-out-alt mr-2"></i>ログアウト
            </button>
          </div>
        </aside>
        
        <!-- Mobile overlay -->
        <div id="overlay" class="hidden fixed inset-0 bg-black bg-opacity-50 z-20 md:hidden" onclick="closeSidebar()"></div>
        
        <!-- Main content -->
        <div class="flex-1 flex flex-col">
          <!-- Header -->
          <header class="bg-white shadow-sm sticky top-0 z-10">
            <div class="flex items-center justify-between px-4 py-3">
              <button onclick="toggleSidebar()" class="md:hidden text-gray-600 hover:text-gray-900">
                <i class="fas fa-bars text-xl"></i>
              </button>
              <div class="flex-1 md:flex-none"></div>
              <div class="flex items-center space-x-4">
                <span class="text-sm text-gray-600 hidden sm:inline">${user.email}</span>
              </div>
            </div>
          </header>
          
          <!-- Page content -->
          <main class="flex-1 p-4 md:p-6">
            ${content}
          </main>
        </div>
      </div>
      
      <!-- Toast notification -->
      <div id="toast" class="hidden fixed bottom-4 right-4 px-6 py-3 rounded-lg shadow-lg z-50 transition-all transform translate-y-2 opacity-0">
      </div>
      
      <script src="https://cdn.jsdelivr.net/npm/axios@1.6.0/dist/axios.min.js"></script>
      <script>
        // Sidebar toggle
        function toggleSidebar() {
          document.getElementById('sidebar').classList.toggle('open');
          document.getElementById('overlay').classList.toggle('hidden');
        }
        
        function closeSidebar() {
          document.getElementById('sidebar').classList.remove('open');
          document.getElementById('overlay').classList.add('hidden');
        }
        
        // Logout
        async function handleLogout() {
          try {
            await axios.post('/api/auth/logout');
            window.location.href = '/login';
          } catch (error) {
            showToast('ログアウトに失敗しました', 'error');
          }
        }
        
        // Toast notification
        function showToast(message, type = 'success') {
          const toast = document.getElementById('toast');
          toast.textContent = message;
          toast.className = 'fixed bottom-4 right-4 px-6 py-3 rounded-lg shadow-lg z-50 transition-all transform ' +
            (type === 'success' ? 'bg-green-500 text-white' : 
             type === 'error' ? 'bg-red-500 text-white' : 'bg-gray-800 text-white');
          
          toast.classList.remove('hidden', 'translate-y-2', 'opacity-0');
          
          setTimeout(() => {
            toast.classList.add('translate-y-2', 'opacity-0');
            setTimeout(() => toast.classList.add('hidden'), 300);
          }, 3000);
        }
        
        // ========================================
        // Clients
        // ========================================
        let clientsData = [];
        
        async function loadClients() {
          try {
            const res = await axios.get('/api/clients');
            if (res.data.success) {
              clientsData = res.data.data;
              renderClientsList(clientsData);
            }
          } catch (error) {
            showToast('クライアントの読み込みに失敗しました', 'error');
          }
        }
        
        function renderClientsList(clients) {
          const container = document.getElementById('clients-list');
          if (!container) return;
          
          if (clients.length === 0) {
            container.innerHTML = '<p class="text-center text-gray-500 py-8">クライアントがありません</p>';
            return;
          }
          
          container.innerHTML = \`
            <table class="w-full">
              <thead class="bg-gray-50">
                <tr>
                  <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">コード</th>
                  <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">名前</th>
                  <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase hidden md:table-cell">担当者</th>
                  <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase hidden lg:table-cell">メール</th>
                  <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">操作</th>
                </tr>
              </thead>
              <tbody class="divide-y">
                \${clients.map(c => \`
                  <tr class="hover:bg-gray-50">
                    <td class="px-4 py-3 font-mono text-sm">\${c.code}</td>
                    <td class="px-4 py-3 font-medium">\${c.name}</td>
                    <td class="px-4 py-3 text-gray-600 hidden md:table-cell">\${c.contact_name || '-'}</td>
                    <td class="px-4 py-3 text-gray-600 hidden lg:table-cell">\${c.contact_email || '-'}</td>
                    <td class="px-4 py-3 text-right">
                      <button onclick="editClient(\${c.id})" class="text-blue-600 hover:text-blue-800 mr-2">
                        <i class="fas fa-edit"></i>
                      </button>
                      <button onclick="deleteClient(\${c.id})" class="text-red-600 hover:text-red-800">
                        <i class="fas fa-trash"></i>
                      </button>
                    </td>
                  </tr>
                \`).join('')}
              </tbody>
            </table>
          \`;
        }
        
        function searchClients() {
          const search = document.getElementById('client-search').value.toLowerCase();
          const filtered = clientsData.filter(c => 
            c.name.toLowerCase().includes(search) || 
            c.code.toLowerCase().includes(search) ||
            (c.contact_name && c.contact_name.toLowerCase().includes(search))
          );
          renderClientsList(filtered);
        }
        
        function openClientModal(client = null) {
          document.getElementById('client-modal').classList.remove('hidden');
          document.getElementById('client-modal-title').textContent = client ? 'クライアント編集' : 'クライアント登録';
          
          document.getElementById('client-id').value = client?.id || '';
          document.getElementById('client-code').value = client?.code || '';
          document.getElementById('client-name').value = client?.name || '';
          document.getElementById('client-contact-name').value = client?.contact_name || '';
          document.getElementById('client-contact-email').value = client?.contact_email || '';
          document.getElementById('client-address').value = client?.address || '';
          document.getElementById('client-phone').value = client?.phone || '';
          document.getElementById('client-notes').value = client?.notes || '';
        }
        
        function closeClientModal() {
          document.getElementById('client-modal').classList.add('hidden');
        }
        
        async function editClient(id) {
          const client = clientsData.find(c => c.id === id);
          if (client) openClientModal(client);
        }
        
        async function saveClient(e) {
          e.preventDefault();
          const id = document.getElementById('client-id').value;
          const data = {
            code: document.getElementById('client-code').value,
            name: document.getElementById('client-name').value,
            contact_name: document.getElementById('client-contact-name').value,
            contact_email: document.getElementById('client-contact-email').value,
            address: document.getElementById('client-address').value,
            phone: document.getElementById('client-phone').value,
            notes: document.getElementById('client-notes').value,
          };
          
          try {
            if (id) {
              await axios.put(\`/api/clients/\${id}\`, data);
              showToast('クライアントを更新しました');
            } else {
              await axios.post('/api/clients', data);
              showToast('クライアントを作成しました');
            }
            closeClientModal();
            loadClients();
          } catch (error) {
            showToast(error.response?.data?.error || '保存に失敗しました', 'error');
          }
        }
        
        async function deleteClient(id) {
          if (!confirm('このクライアントを削除しますか？')) return;
          try {
            await axios.delete(\`/api/clients/\${id}\`);
            showToast('クライアントを削除しました');
            loadClients();
          } catch (error) {
            showToast('削除に失敗しました', 'error');
          }
        }
        
        // ========================================
        // Projects
        // ========================================
        let projectsData = [];
        let clientsForSelect = [];
        
        async function loadProjects() {
          try {
            const res = await axios.get('/api/projects');
            if (res.data.success) {
              projectsData = res.data.data;
              renderProjectsList(projectsData);
            }
          } catch (error) {
            showToast('案件の読み込みに失敗しました', 'error');
          }
        }
        
        async function loadClientsForSelect() {
          try {
            const res = await axios.get('/api/clients');
            if (res.data.success) {
              clientsForSelect = res.data.data;
              const selectFilter = document.getElementById('project-client-filter');
              const selectModal = document.getElementById('project-client-id');
              
              if (selectFilter) {
                selectFilter.innerHTML = '<option value="">すべてのクライアント</option>' +
                  clientsForSelect.map(c => \`<option value="\${c.id}">\${c.name}</option>\`).join('');
              }
              if (selectModal) {
                selectModal.innerHTML = '<option value="">選択してください</option>' +
                  clientsForSelect.map(c => \`<option value="\${c.id}">\${c.name}</option>\`).join('');
              }
            }
          } catch (error) {
            console.error('Failed to load clients for select');
          }
        }
        
        function renderProjectsList(projects) {
          const container = document.getElementById('projects-list');
          if (!container) return;
          
          if (projects.length === 0) {
            container.innerHTML = '<p class="text-center text-gray-500 py-8">案件がありません</p>';
            return;
          }
          
          container.innerHTML = \`
            <table class="w-full">
              <thead class="bg-gray-50">
                <tr>
                  <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">コード</th>
                  <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">案件名</th>
                  <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase hidden md:table-cell">クライアント</th>
                  <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase hidden lg:table-cell">請求サイクル</th>
                  <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">操作</th>
                </tr>
              </thead>
              <tbody class="divide-y">
                \${projects.map(p => \`
                  <tr class="hover:bg-gray-50">
                    <td class="px-4 py-3 font-mono text-sm">\${p.code}</td>
                    <td class="px-4 py-3 font-medium">\${p.name}</td>
                    <td class="px-4 py-3 text-gray-600 hidden md:table-cell">\${p.client_name || '-'}</td>
                    <td class="px-4 py-3 text-gray-600 hidden lg:table-cell">
                      \${p.billing_cycle === 'monthly' ? '月次' : p.billing_cycle === 'weekly' ? '週次' : '日次'}
                    </td>
                    <td class="px-4 py-3 text-right">
                      <button onclick="editProject(\${p.id})" class="text-blue-600 hover:text-blue-800 mr-2">
                        <i class="fas fa-edit"></i>
                      </button>
                      <button onclick="deleteProject(\${p.id})" class="text-red-600 hover:text-red-800">
                        <i class="fas fa-trash"></i>
                      </button>
                    </td>
                  </tr>
                \`).join('')}
              </tbody>
            </table>
          \`;
        }
        
        function searchProjects() {
          const search = document.getElementById('project-search').value.toLowerCase();
          const clientId = document.getElementById('project-client-filter')?.value;
          
          let filtered = projectsData;
          if (search) {
            filtered = filtered.filter(p => 
              p.name.toLowerCase().includes(search) || 
              p.code.toLowerCase().includes(search)
            );
          }
          if (clientId) {
            filtered = filtered.filter(p => p.client_id == clientId);
          }
          renderProjectsList(filtered);
        }
        
        function filterProjects() {
          searchProjects();
        }
        
        function openProjectModal(project = null) {
          document.getElementById('project-modal').classList.remove('hidden');
          document.getElementById('project-modal-title').textContent = project ? '案件編集' : '案件登録';
          
          document.getElementById('project-id').value = project?.id || '';
          document.getElementById('project-client-id').value = project?.client_id || '';
          document.getElementById('project-code').value = project?.code || '';
          document.getElementById('project-name').value = project?.name || '';
          document.getElementById('project-billing-cycle').value = project?.billing_cycle || 'monthly';
          document.getElementById('project-description').value = project?.description || '';
        }
        
        function closeProjectModal() {
          document.getElementById('project-modal').classList.add('hidden');
        }
        
        async function editProject(id) {
          const project = projectsData.find(p => p.id === id);
          if (project) openProjectModal(project);
        }
        
        async function saveProject(e) {
          e.preventDefault();
          const id = document.getElementById('project-id').value;
          const data = {
            client_id: document.getElementById('project-client-id').value,
            code: document.getElementById('project-code').value,
            name: document.getElementById('project-name').value,
            billing_cycle: document.getElementById('project-billing-cycle').value,
            description: document.getElementById('project-description').value,
          };
          
          try {
            if (id) {
              await axios.put(\`/api/projects/\${id}\`, data);
              showToast('案件を更新しました');
            } else {
              await axios.post('/api/projects', data);
              showToast('案件を作成しました');
            }
            closeProjectModal();
            loadProjects();
          } catch (error) {
            showToast(error.response?.data?.error || '保存に失敗しました', 'error');
          }
        }
        
        async function deleteProject(id) {
          if (!confirm('この案件を削除しますか？')) return;
          try {
            await axios.delete(\`/api/projects/\${id}\`);
            showToast('案件を削除しました');
            loadProjects();
          } catch (error) {
            showToast('削除に失敗しました', 'error');
          }
        }
        
        // ========================================
        // Products
        // ========================================
        let productsData = [];
        let projectsForSelect = [];
        let categoriesData = [];
        
        async function loadProducts() {
          try {
            const res = await axios.get('/api/products');
            if (res.data.success) {
              productsData = res.data.data;
              renderProductsList(productsData);
            }
          } catch (error) {
            showToast('商品の読み込みに失敗しました', 'error');
          }
        }
        
        async function loadProjectsForSelect() {
          try {
            const res = await axios.get('/api/projects');
            if (res.data.success) {
              projectsForSelect = res.data.data;
              const selectFilter = document.getElementById('product-project-filter');
              const selectModal = document.getElementById('product-project-id');
              
              if (selectFilter) {
                selectFilter.innerHTML = '<option value="">すべての案件</option>' +
                  projectsForSelect.map(p => \`<option value="\${p.id}">\${p.name}</option>\`).join('');
              }
              if (selectModal) {
                selectModal.innerHTML = '<option value="">選択してください</option>' +
                  projectsForSelect.map(p => \`<option value="\${p.id}">\${p.name}</option>\`).join('');
              }
            }
          } catch (error) {
            console.error('Failed to load projects for select');
          }
        }
        
        async function loadCategories() {
          try {
            const res = await axios.get('/api/products/categories');
            if (res.data.success) {
              categoriesData = res.data.data;
              const selectFilter = document.getElementById('product-category-filter');
              if (selectFilter) {
                selectFilter.innerHTML = '<option value="">すべてのカテゴリ</option>' +
                  categoriesData.map(c => \`<option value="\${c}">\${c}</option>\`).join('');
              }
            }
          } catch (error) {
            console.error('Failed to load categories');
          }
        }
        
        function renderProductsList(products) {
          const container = document.getElementById('products-list');
          if (!container) return;
          
          if (products.length === 0) {
            container.innerHTML = '<p class="text-center text-gray-500 py-8">商品がありません</p>';
            return;
          }
          
          container.innerHTML = \`
            <table class="w-full">
              <thead class="bg-gray-50">
                <tr>
                  <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">コード</th>
                  <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">商品名</th>
                  <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase hidden md:table-cell">案件</th>
                  <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase hidden lg:table-cell">カテゴリ</th>
                  <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">単価</th>
                  <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">操作</th>
                </tr>
              </thead>
              <tbody class="divide-y">
                \${products.map(p => \`
                  <tr class="hover:bg-gray-50">
                    <td class="px-4 py-3 font-mono text-sm">\${p.code}</td>
                    <td class="px-4 py-3 font-medium">\${p.name}</td>
                    <td class="px-4 py-3 text-gray-600 hidden md:table-cell">\${p.project_name || '-'}</td>
                    <td class="px-4 py-3 hidden lg:table-cell">
                      <span class="px-2 py-1 text-xs rounded-full bg-gray-100">\${p.category || '-'}</span>
                    </td>
                    <td class="px-4 py-3 text-right">\${p.unit_price?.toLocaleString() || 0}円/\${p.unit}</td>
                    <td class="px-4 py-3 text-right">
                      <button onclick="editProduct(\${p.id})" class="text-blue-600 hover:text-blue-800 mr-2">
                        <i class="fas fa-edit"></i>
                      </button>
                      <button onclick="deleteProduct(\${p.id})" class="text-red-600 hover:text-red-800">
                        <i class="fas fa-trash"></i>
                      </button>
                    </td>
                  </tr>
                \`).join('')}
              </tbody>
            </table>
          \`;
        }
        
        function searchProducts() {
          filterProducts();
        }
        
        function filterProducts() {
          const search = (document.getElementById('product-search')?.value || '').toLowerCase();
          const projectId = document.getElementById('product-project-filter')?.value;
          const category = document.getElementById('product-category-filter')?.value;
          
          let filtered = productsData;
          if (search) {
            filtered = filtered.filter(p => 
              p.name.toLowerCase().includes(search) || 
              p.code.toLowerCase().includes(search)
            );
          }
          if (projectId) {
            filtered = filtered.filter(p => p.project_id == projectId);
          }
          if (category) {
            filtered = filtered.filter(p => p.category === category);
          }
          renderProductsList(filtered);
        }
        
        function openProductModal(product = null) {
          document.getElementById('product-modal').classList.remove('hidden');
          document.getElementById('product-modal-title').textContent = product ? '商品編集' : '商品登録';
          
          document.getElementById('product-id').value = product?.id || '';
          document.getElementById('product-project-id').value = product?.project_id || '';
          document.getElementById('product-code').value = product?.code || '';
          document.getElementById('product-name').value = product?.name || '';
          document.getElementById('product-unit-price').value = product?.unit_price || '';
          document.getElementById('product-unit').value = product?.unit || '個';
          document.getElementById('product-category').value = product?.category || '';
        }
        
        function closeProductModal() {
          document.getElementById('product-modal').classList.add('hidden');
        }
        
        async function editProduct(id) {
          const product = productsData.find(p => p.id === id);
          if (product) openProductModal(product);
        }
        
        async function saveProduct(e) {
          e.preventDefault();
          const id = document.getElementById('product-id').value;
          const data = {
            project_id: document.getElementById('product-project-id').value,
            code: document.getElementById('product-code').value,
            name: document.getElementById('product-name').value,
            unit_price: parseFloat(document.getElementById('product-unit-price').value) || 0,
            unit: document.getElementById('product-unit').value,
            category: document.getElementById('product-category').value,
          };
          
          try {
            if (id) {
              await axios.put(\`/api/products/\${id}\`, data);
              showToast('商品を更新しました');
            } else {
              await axios.post('/api/products', data);
              showToast('商品を作成しました');
            }
            closeProductModal();
            loadProducts();
            loadCategories();
          } catch (error) {
            showToast(error.response?.data?.error || '保存に失敗しました', 'error');
          }
        }
        
        async function deleteProduct(id) {
          if (!confirm('この商品を削除しますか？')) return;
          try {
            await axios.delete(\`/api/products/\${id}\`);
            showToast('商品を削除しました');
            loadProducts();
          } catch (error) {
            showToast('削除に失敗しました', 'error');
          }
        }
        
        // ========================================
        // WMS
        // ========================================
        let wmsData = [];
        
        async function loadWmsList() {
          try {
            const res = await axios.get('/api/wms');
            if (res.data.success) {
              wmsData = res.data.data;
              renderWmsList(wmsData);
            }
          } catch (error) {
            showToast('WMSの読み込みに失敗しました', 'error');
          }
        }
        
        function renderWmsList(wmsList) {
          const container = document.getElementById('wms-list');
          if (!container) return;
          
          if (wmsList.length === 0) {
            container.innerHTML = '<p class="text-center text-gray-500 py-8">WMSがありません</p>';
            return;
          }
          
          container.innerHTML = \`
            <div class="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              \${wmsList.map(w => \`
                <div class="border rounded-lg p-4 hover:shadow-md transition">
                  <div class="flex justify-between items-start mb-2">
                    <div>
                      <span class="font-mono text-sm text-gray-500">\${w.code}</span>
                      <h3 class="font-bold text-lg">\${w.name}</h3>
                    </div>
                    <div class="flex gap-2">
                      <button onclick="editWms(\${w.id})" class="text-blue-600 hover:text-blue-800">
                        <i class="fas fa-edit"></i>
                      </button>
                      <button onclick="deleteWms(\${w.id})" class="text-red-600 hover:text-red-800">
                        <i class="fas fa-trash"></i>
                      </button>
                    </div>
                  </div>
                  <p class="text-gray-600 text-sm mb-3">\${w.description || '説明なし'}</p>
                  <a href="/wms/\${w.id}/mappings" class="text-blue-600 hover:text-blue-800 text-sm">
                    <i class="fas fa-cog mr-1"></i>CSVマッピング設定
                  </a>
                </div>
              \`).join('')}
            </div>
          \`;
        }
        
        function openWmsModal(wms = null) {
          document.getElementById('wms-modal').classList.remove('hidden');
          document.getElementById('wms-modal-title').textContent = wms ? 'WMS編集' : 'WMS登録';
          
          document.getElementById('wms-id').value = wms?.id || '';
          document.getElementById('wms-code').value = wms?.code || '';
          document.getElementById('wms-name').value = wms?.name || '';
          document.getElementById('wms-description').value = wms?.description || '';
        }
        
        function closeWmsModal() {
          document.getElementById('wms-modal').classList.add('hidden');
        }
        
        async function editWms(id) {
          const wms = wmsData.find(w => w.id === id);
          if (wms) openWmsModal(wms);
        }
        
        async function saveWms(e) {
          e.preventDefault();
          const id = document.getElementById('wms-id').value;
          const data = {
            code: document.getElementById('wms-code').value,
            name: document.getElementById('wms-name').value,
            description: document.getElementById('wms-description').value,
          };
          
          try {
            if (id) {
              await axios.put(\`/api/wms/\${id}\`, data);
              showToast('WMSを更新しました');
            } else {
              await axios.post('/api/wms', data);
              showToast('WMSを作成しました');
            }
            closeWmsModal();
            loadWmsList();
          } catch (error) {
            showToast(error.response?.data?.error || '保存に失敗しました', 'error');
          }
        }
        
        async function deleteWms(id) {
          if (!confirm('このWMSを削除しますか？')) return;
          try {
            await axios.delete(\`/api/wms/\${id}\`);
            showToast('WMSを削除しました');
            loadWmsList();
          } catch (error) {
            showToast('削除に失敗しました', 'error');
          }
        }
        
        // ========================================
        // CSV Import
        // ========================================
        async function loadWmsForImport() {
          try {
            const res = await axios.get('/api/wms');
            if (res.data.success) {
              const select = document.getElementById('import-wms');
              if (select) {
                select.innerHTML = '<option value="">選択してください</option>' +
                  res.data.data.map(w => \`<option value="\${w.id}">\${w.name}</option>\`).join('');
              }
            }
          } catch (error) {
            console.error('Failed to load WMS for import');
          }
        }
        
        async function loadProjectsForWms() {
          const wmsId = document.getElementById('import-wms')?.value;
          const select = document.getElementById('import-project');
          if (!select) return;
          
          if (!wmsId) {
            select.innerHTML = '<option value="">WMSを先に選択してください</option>';
            return;
          }
          
          try {
            const res = await axios.get(\`/api/wms/\${wmsId}\`);
            if (res.data.success && res.data.data.projects) {
              select.innerHTML = '<option value="">選択してください</option>' +
                res.data.data.projects.map(p => \`<option value="\${p.id}">\${p.name}</option>\`).join('');
            }
          } catch (error) {
            console.error('Failed to load projects for WMS');
          }
        }
        
        async function previewCSV() {
          const fileInput = document.getElementById('import-file');
          const file = fileInput?.files?.[0];
          if (!file) return;
          
          const formData = new FormData();
          formData.append('file', file);
          
          try {
            const res = await axios.post('/api/import/preview', formData);
            if (res.data.success) {
              const { headers, preview, totalRows } = res.data.data;
              const previewDiv = document.getElementById('csv-preview');
              const table = document.getElementById('preview-table');
              const info = document.getElementById('preview-info');
              
              if (previewDiv && table && info) {
                table.innerHTML = \`
                  <thead class="bg-gray-100">
                    <tr>\${headers.map((h, i) => \`<th class="px-2 py-1 text-left text-xs">[\${i}] \${h}</th>\`).join('')}</tr>
                  </thead>
                  <tbody>
                    \${preview.slice(0, 5).map(row => \`
                      <tr>\${row.map(cell => \`<td class="px-2 py-1 text-xs border">\${cell || '-'}</td>\`).join('')}</tr>
                    \`).join('')}
                  </tbody>
                \`;
                info.textContent = \`全\${totalRows}件中、最初の5件を表示\`;
                previewDiv.classList.remove('hidden');
              }
            }
          } catch (error) {
            showToast('プレビューの取得に失敗しました', 'error');
          }
        }
        
        async function handleImport(e) {
          e.preventDefault();
          const wmsId = document.getElementById('import-wms')?.value;
          const projectId = document.getElementById('import-project')?.value;
          const fileInput = document.getElementById('import-file');
          const file = fileInput?.files?.[0];
          
          if (!wmsId || !projectId || !file) {
            showToast('WMS、案件、ファイルを選択してください', 'error');
            return;
          }
          
          const formData = new FormData();
          formData.append('file', file);
          formData.append('project_id', projectId);
          
          try {
            const res = await axios.post(\`/api/import/wms/\${wmsId}\`, formData);
            if (res.data.success) {
              const { imported, skipped, errors } = res.data.data;
              let message = \`\${imported}件インポートしました\`;
              if (skipped > 0) message += \` (\${skipped}件スキップ)\`;
              showToast(message);
              
              if (errors.length > 0) {
                console.warn('Import errors:', errors);
              }
              
              document.getElementById('import-form').reset();
              document.getElementById('csv-preview').classList.add('hidden');
              loadImportHistory();
              loadImportedData();
            }
          } catch (error) {
            showToast(error.response?.data?.error || 'インポートに失敗しました', 'error');
          }
        }
        
        async function loadImportHistory() {
          const container = document.getElementById('import-history');
          if (!container) return;
          
          try {
            const res = await axios.get('/api/import/history');
            if (res.data.success) {
              const history = res.data.data;
              if (history.length === 0) {
                container.innerHTML = '<p class="text-gray-500 text-sm">インポート履歴がありません</p>';
                return;
              }
              
              container.innerHTML = \`
                <div class="space-y-2">
                  \${history.slice(0, 10).map(h => \`
                    <div class="p-3 bg-gray-50 rounded-lg">
                      <div class="flex justify-between">
                        <span class="font-medium">\${h.record_count}件</span>
                        <span class="text-sm text-gray-500">\${new Date(h.imported_at).toLocaleString('ja-JP')}</span>
                      </div>
                      <div class="text-sm text-gray-600">\${h.date_from} 〜 \${h.date_to}</div>
                    </div>
                  \`).join('')}
                </div>
              \`;
            }
          } catch (error) {
            container.innerHTML = '<p class="text-red-500 text-sm">履歴の取得に失敗しました</p>';
          }
        }
        
        async function loadProjectsForDataFilter() {
          try {
            const res = await axios.get('/api/projects');
            if (res.data.success) {
              const select = document.getElementById('data-project-filter');
              if (select) {
                select.innerHTML = '<option value="">すべての案件</option>' +
                  res.data.data.map(p => \`<option value="\${p.id}">\${p.name}</option>\`).join('');
              }
            }
          } catch (error) {
            console.error('Failed to load projects for filter');
          }
        }
        
        async function loadImportedData() {
          const container = document.getElementById('imported-data');
          if (!container) return;
          
          const projectId = document.getElementById('data-project-filter')?.value || '';
          const dateFrom = document.getElementById('data-date-from')?.value || '';
          const dateTo = document.getElementById('data-date-to')?.value || '';
          
          try {
            let url = '/api/import/data?limit=50';
            if (projectId) url += \`&project_id=\${projectId}\`;
            if (dateFrom) url += \`&date_from=\${dateFrom}\`;
            if (dateTo) url += \`&date_to=\${dateTo}\`;
            
            const res = await axios.get(url);
            if (res.data.success) {
              const data = res.data.data;
              if (data.length === 0) {
                container.innerHTML = '<p class="text-gray-500 text-sm">データがありません</p>';
                return;
              }
              
              container.innerHTML = \`
                <table class="w-full text-sm">
                  <thead class="bg-gray-50">
                    <tr>
                      <th class="px-3 py-2 text-left">出荷日</th>
                      <th class="px-3 py-2 text-left">受注番号</th>
                      <th class="px-3 py-2 text-left hidden md:table-cell">商品</th>
                      <th class="px-3 py-2 text-right">数量</th>
                      <th class="px-3 py-2 text-right hidden md:table-cell">送料</th>
                      <th class="px-3 py-2 text-left hidden lg:table-cell">案件</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y">
                    \${data.map(d => \`
                      <tr class="hover:bg-gray-50">
                        <td class="px-3 py-2">\${d.shipment_date}</td>
                        <td class="px-3 py-2 font-mono text-xs">\${d.order_number}</td>
                        <td class="px-3 py-2 hidden md:table-cell">\${d.product_name || '-'}</td>
                        <td class="px-3 py-2 text-right">\${d.quantity}</td>
                        <td class="px-3 py-2 text-right hidden md:table-cell">\${d.shipping_fee?.toLocaleString() || 0}円</td>
                        <td class="px-3 py-2 hidden lg:table-cell">\${d.project_name}</td>
                      </tr>
                    \`).join('')}
                  </tbody>
                </table>
                <p class="text-sm text-gray-500 mt-2">全\${res.data.pagination.total}件中 \${data.length}件表示</p>
              \`;
            }
          } catch (error) {
            container.innerHTML = '<p class="text-red-500 text-sm">データの取得に失敗しました</p>';
          }
        }
        
        // ========================================
        // Invoices
        // ========================================
        let invoicesData = [];
        
        async function loadInvoices() {
          const container = document.getElementById('invoices-list');
          if (!container) return;
          
          const status = document.getElementById('invoice-status-filter')?.value || '';
          const clientId = document.getElementById('invoice-client-filter')?.value || '';
          const projectId = document.getElementById('invoice-project-filter')?.value || '';
          
          try {
            let url = '/api/invoices?';
            if (status) url += \`status=\${status}&\`;
            if (clientId) url += \`client_id=\${clientId}&\`;
            if (projectId) url += \`project_id=\${projectId}&\`;
            
            const res = await axios.get(url);
            if (res.data.success) {
              invoicesData = res.data.data;
              renderInvoicesList(invoicesData);
            }
          } catch (error) {
            container.innerHTML = '<p class="text-red-500">請求書の取得に失敗しました</p>';
          }
        }
        
        function renderInvoicesList(invoices) {
          const container = document.getElementById('invoices-list');
          if (!container) return;
          
          if (invoices.length === 0) {
            container.innerHTML = '<p class="text-center text-gray-500 py-8">請求書がありません</p>';
            return;
          }
          
          const statusLabels = {
            draft: { text: '下書き', class: 'bg-gray-100 text-gray-800' },
            issued: { text: '発行済み', class: 'bg-blue-100 text-blue-800' },
            sent: { text: '送信済み', class: 'bg-green-100 text-green-800' },
            paid: { text: '入金済み', class: 'bg-purple-100 text-purple-800' }
          };
          
          container.innerHTML = \`
            <table class="w-full">
              <thead class="bg-gray-50">
                <tr>
                  <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">請求書番号</th>
                  <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase hidden md:table-cell">クライアント</th>
                  <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase hidden lg:table-cell">案件</th>
                  <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">期間</th>
                  <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">金額</th>
                  <th class="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">ステータス</th>
                  <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">操作</th>
                </tr>
              </thead>
              <tbody class="divide-y">
                \${invoices.map(inv => {
                  const status = statusLabels[inv.status] || statusLabels.draft;
                  return \`
                    <tr class="hover:bg-gray-50">
                      <td class="px-4 py-3">
                        <a href="/invoices/\${inv.id}" class="text-blue-600 hover:text-blue-800 font-mono text-sm">\${inv.invoice_number}</a>
                      </td>
                      <td class="px-4 py-3 hidden md:table-cell">\${inv.client_name}</td>
                      <td class="px-4 py-3 hidden lg:table-cell">\${inv.project_name}</td>
                      <td class="px-4 py-3 text-sm">\${inv.billing_period_start} 〜 \${inv.billing_period_end}</td>
                      <td class="px-4 py-3 text-right font-medium">\${inv.total_amount?.toLocaleString() || 0}円</td>
                      <td class="px-4 py-3 text-center">
                        <span class="px-2 py-1 text-xs rounded-full \${status.class}">\${status.text}</span>
                      </td>
                      <td class="px-4 py-3 text-right">
                        <a href="/invoices/\${inv.id}" class="text-blue-600 hover:text-blue-800 mr-2">
                          <i class="fas fa-eye"></i>
                        </a>
                        \${inv.status === 'draft' ? \`
                          <button onclick="deleteInvoice(\${inv.id})" class="text-red-600 hover:text-red-800">
                            <i class="fas fa-trash"></i>
                          </button>
                        \` : ''}
                      </td>
                    </tr>
                  \`;
                }).join('')}
              </tbody>
            </table>
          \`;
        }
        
        function filterInvoices() {
          loadInvoices();
        }
        
        async function loadClientsForInvoiceFilter() {
          try {
            const res = await axios.get('/api/clients');
            if (res.data.success) {
              const select = document.getElementById('invoice-client-filter');
              if (select) {
                select.innerHTML = '<option value="">すべてのクライアント</option>' +
                  res.data.data.map(c => \`<option value="\${c.id}">\${c.name}</option>\`).join('');
              }
            }
          } catch (error) {
            console.error('Failed to load clients');
          }
        }
        
        async function loadProjectsForInvoice() {
          try {
            const res = await axios.get('/api/projects');
            if (res.data.success) {
              const filterSelect = document.getElementById('invoice-project-filter');
              const genSelect = document.getElementById('gen-project');
              
              if (filterSelect) {
                filterSelect.innerHTML = '<option value="">すべての案件</option>' +
                  res.data.data.map(p => \`<option value="\${p.id}">\${p.name}</option>\`).join('');
              }
              if (genSelect) {
                genSelect.innerHTML = '<option value="">選択してください</option>' +
                  res.data.data.map(p => \`<option value="\${p.id}">\${p.name} (\${p.client_name})</option>\`).join('');
              }
            }
          } catch (error) {
            console.error('Failed to load projects');
          }
        }
        
        function setDefaultDates() {
          const today = new Date();
          const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
          const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);
          
          const formatDate = (d) => d.toISOString().split('T')[0];
          
          const periodStart = document.getElementById('gen-period-start');
          const periodEnd = document.getElementById('gen-period-end');
          const issueDate = document.getElementById('gen-issue-date');
          
          if (periodStart) periodStart.value = formatDate(firstDay);
          if (periodEnd) periodEnd.value = formatDate(lastDay);
          if (issueDate) issueDate.value = formatDate(today);
        }
        
        function openGenerateModal() {
          document.getElementById('generate-modal').classList.remove('hidden');
          setDefaultDates();
        }
        
        function closeGenerateModal() {
          document.getElementById('generate-modal').classList.add('hidden');
        }
        
        async function generateInvoice(e) {
          e.preventDefault();
          
          const data = {
            project_id: document.getElementById('gen-project').value,
            billing_period_start: document.getElementById('gen-period-start').value,
            billing_period_end: document.getElementById('gen-period-end').value,
            issue_date: document.getElementById('gen-issue-date').value,
            due_date: document.getElementById('gen-due-date').value || null,
            tax_rate: parseFloat(document.getElementById('gen-tax-rate').value),
            notes: document.getElementById('gen-notes').value || null
          };
          
          try {
            const res = await axios.post('/api/invoices/generate', data);
            if (res.data.success) {
              showToast('請求書を作成しました');
              closeGenerateModal();
              window.location.href = \`/invoices/\${res.data.data.id}\`;
            }
          } catch (error) {
            showToast(error.response?.data?.error || '請求書の作成に失敗しました', 'error');
          }
        }
        
        async function deleteInvoice(id) {
          if (!confirm('この請求書を削除しますか？')) return;
          try {
            await axios.delete(\`/api/invoices/\${id}\`);
            showToast('請求書を削除しました');
            loadInvoices();
          } catch (error) {
            showToast(error.response?.data?.error || '削除に失敗しました', 'error');
          }
        }
        
        // ========================================
        // Invoice Detail
        // ========================================
        let currentInvoice = null;
        
        async function loadInvoiceDetail(id) {
          try {
            const res = await axios.get(\`/api/invoices/\${id}\`);
            if (res.data.success) {
              currentInvoice = res.data.data;
              renderInvoiceDetail(currentInvoice);
            }
          } catch (error) {
            showToast('請求書の取得に失敗しました', 'error');
          }
        }
        
        function renderInvoiceDetail(invoice) {
          const headerDiv = document.getElementById('invoice-header');
          const itemsBody = document.getElementById('invoice-items');
          const totalsDiv = document.getElementById('invoice-totals');
          const statusDiv = document.getElementById('invoice-status');
          const actionsDiv = document.getElementById('invoice-actions');
          const addItemBtn = document.getElementById('add-item-btn');
          
          const statusLabels = {
            draft: { text: '下書き', class: 'bg-gray-100 text-gray-800' },
            issued: { text: '発行済み', class: 'bg-blue-100 text-blue-800' },
            sent: { text: '送信済み', class: 'bg-green-100 text-green-800' },
            paid: { text: '入金済み', class: 'bg-purple-100 text-purple-800' }
          };
          const status = statusLabels[invoice.status] || statusLabels.draft;
          const isEditable = invoice.status === 'draft' || invoice.status === 'issued';
          
          if (headerDiv) {
            headerDiv.innerHTML = \`
              <div class="flex justify-between items-start mb-4">
                <div>
                  <h2 class="text-2xl font-bold">\${invoice.invoice_number}</h2>
                  <p class="text-gray-600">\${invoice.client_name}</p>
                  <p class="text-gray-500">\${invoice.project_name}</p>
                </div>
                <span class="px-3 py-1 rounded-full text-sm \${status.class}">\${status.text}</span>
              </div>
              <div class="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <p class="text-gray-500">請求期間</p>
                  <p class="font-medium">\${invoice.billing_period_start} 〜 \${invoice.billing_period_end}</p>
                </div>
                <div>
                  <p class="text-gray-500">発行日</p>
                  <p class="font-medium">\${invoice.issue_date}</p>
                </div>
                <div>
                  <p class="text-gray-500">支払期限</p>
                  <p class="font-medium">\${invoice.due_date || '-'}</p>
                </div>
                <div>
                  <p class="text-gray-500">消費税率</p>
                  <p class="font-medium">\${(invoice.tax_rate * 100).toFixed(0)}%</p>
                </div>
              </div>
            \`;
          }
          
          if (itemsBody) {
            if (!invoice.items || invoice.items.length === 0) {
              itemsBody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-gray-500">項目がありません</td></tr>';
            } else {
              itemsBody.innerHTML = invoice.items.map(item => \`
                <tr class="hover:bg-gray-50 \${item.is_irregular ? 'bg-yellow-50' : ''}">
                  <td class="px-4 py-3 text-sm">\${item.item_category}</td>
                  <td class="px-4 py-3">
                    \${item.item_name}
                    \${item.is_irregular ? '<span class="ml-1 text-xs text-yellow-600">(追加)</span>' : ''}
                  </td>
                  <td class="px-4 py-3 text-right">\${item.quantity} \${item.unit}</td>
                  <td class="px-4 py-3 text-right">\${item.unit_price?.toLocaleString() || 0}円</td>
                  <td class="px-4 py-3 text-right font-medium">\${item.amount?.toLocaleString() || 0}円</td>
                  <td class="px-4 py-3 text-right">
                    \${isEditable ? \`
                      <button onclick="openEditItemModal(\${item.id})" class="text-blue-600 hover:text-blue-800 mr-2">
                        <i class="fas fa-edit"></i>
                      </button>
                      <button onclick="deleteInvoiceItem(\${item.id})" class="text-red-600 hover:text-red-800">
                        <i class="fas fa-trash"></i>
                      </button>
                    \` : ''}
                  </td>
                </tr>
              \`).join('');
            }
          }
          
          if (totalsDiv) {
            totalsDiv.innerHTML = \`
              <div class="flex justify-end">
                <div class="w-64 space-y-2">
                  <div class="flex justify-between">
                    <span class="text-gray-600">小計</span>
                    <span>\${invoice.subtotal?.toLocaleString() || 0}円</span>
                  </div>
                  <div class="flex justify-between">
                    <span class="text-gray-600">消費税 (\${(invoice.tax_rate * 100).toFixed(0)}%)</span>
                    <span>\${invoice.tax_amount?.toLocaleString() || 0}円</span>
                  </div>
                  <div class="flex justify-between text-lg font-bold border-t pt-2">
                    <span>合計</span>
                    <span>\${invoice.total_amount?.toLocaleString() || 0}円</span>
                  </div>
                </div>
              </div>
            \`;
          }
          
          if (statusDiv) {
            statusDiv.innerHTML = \`
              <div class="space-y-3">
                <div class="flex items-center justify-between">
                  <span class="px-3 py-1 rounded-full text-sm \${status.class}">\${status.text}</span>
                </div>
                \${invoice.status === 'draft' ? \`
                  <button onclick="updateInvoiceStatus('issued')" class="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg">
                    <i class="fas fa-check mr-1"></i>発行する
                  </button>
                \` : ''}
                \${invoice.status === 'issued' ? \`
                  <button onclick="updateInvoiceStatus('sent')" class="w-full px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg">
                    <i class="fas fa-paper-plane mr-1"></i>送信済みにする
                  </button>
                \` : ''}
                \${invoice.status === 'sent' ? \`
                  <button onclick="updateInvoiceStatus('paid')" class="w-full px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg">
                    <i class="fas fa-yen-sign mr-1"></i>入金済みにする
                  </button>
                \` : ''}
                \${invoice.sent_at ? \`
                  <p class="text-sm text-gray-500">送信日時: \${new Date(invoice.sent_at).toLocaleString('ja-JP')}</p>
                \` : ''}
              </div>
            \`;
          }
          
          if (actionsDiv) {
            actionsDiv.innerHTML = \`
              <button onclick="generatePDF()" class="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg">
                <i class="fas fa-file-pdf mr-1"></i>PDF出力
              </button>
              <button onclick="printInvoice()" class="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg">
                <i class="fas fa-print mr-1"></i>印刷
              </button>
            \`;
          }
          
          if (addItemBtn) {
            addItemBtn.disabled = !isEditable;
            addItemBtn.classList.toggle('opacity-50', !isEditable);
          }
        }
        
        async function addInvoiceItem(e) {
          e.preventDefault();
          if (!currentInvoice) return;
          
          const data = {
            item_category: document.getElementById('item-category').value,
            item_name: document.getElementById('item-name').value,
            quantity: parseFloat(document.getElementById('item-quantity').value) || 1,
            unit: document.getElementById('item-unit').value || '式',
            unit_price: parseFloat(document.getElementById('item-unit-price').value) || 0
          };
          
          try {
            await axios.post(\`/api/invoices/\${currentInvoice.id}/items\`, data);
            showToast('項目を追加しました');
            document.getElementById('add-item-form').reset();
            document.getElementById('item-quantity').value = '1';
            document.getElementById('item-unit').value = '式';
            loadInvoiceDetail(currentInvoice.id);
          } catch (error) {
            showToast(error.response?.data?.error || '項目の追加に失敗しました', 'error');
          }
        }
        
        function openEditItemModal(itemId) {
          const item = currentInvoice?.items?.find(i => i.id === itemId);
          if (!item) return;
          
          document.getElementById('edit-item-id').value = item.id;
          document.getElementById('edit-item-category').value = item.item_category;
          document.getElementById('edit-item-name').value = item.item_name;
          document.getElementById('edit-item-quantity').value = item.quantity;
          document.getElementById('edit-item-unit').value = item.unit;
          document.getElementById('edit-item-unit-price').value = item.unit_price;
          document.getElementById('edit-item-modal').classList.remove('hidden');
        }
        
        function closeEditItemModal() {
          document.getElementById('edit-item-modal').classList.add('hidden');
        }
        
        async function updateInvoiceItem(e) {
          e.preventDefault();
          if (!currentInvoice) return;
          
          const itemId = document.getElementById('edit-item-id').value;
          const data = {
            item_category: document.getElementById('edit-item-category').value,
            item_name: document.getElementById('edit-item-name').value,
            quantity: parseFloat(document.getElementById('edit-item-quantity').value) || 1,
            unit: document.getElementById('edit-item-unit').value,
            unit_price: parseFloat(document.getElementById('edit-item-unit-price').value) || 0
          };
          
          try {
            await axios.put(\`/api/invoices/\${currentInvoice.id}/items/\${itemId}\`, data);
            showToast('項目を更新しました');
            closeEditItemModal();
            loadInvoiceDetail(currentInvoice.id);
          } catch (error) {
            showToast(error.response?.data?.error || '項目の更新に失敗しました', 'error');
          }
        }
        
        async function deleteInvoiceItem(itemId) {
          if (!currentInvoice || !confirm('この項目を削除しますか？')) return;
          
          try {
            await axios.delete(\`/api/invoices/\${currentInvoice.id}/items/\${itemId}\`);
            showToast('項目を削除しました');
            loadInvoiceDetail(currentInvoice.id);
          } catch (error) {
            showToast(error.response?.data?.error || '項目の削除に失敗しました', 'error');
          }
        }
        
        async function updateInvoiceStatus(status) {
          if (!currentInvoice) return;
          
          const messages = {
            issued: '請求書を発行しますか？',
            sent: '送信済みにしますか？（管理者のみ）',
            paid: '入金済みにしますか？'
          };
          
          if (!confirm(messages[status] || '変更しますか？')) return;
          
          try {
            await axios.put(\`/api/invoices/\${currentInvoice.id}/status\`, { status });
            showToast('ステータスを更新しました');
            loadInvoiceDetail(currentInvoice.id);
          } catch (error) {
            showToast(error.response?.data?.error || 'ステータスの更新に失敗しました', 'error');
          }
        }
        
        function printInvoice() {
          window.print();
        }
        
        // PDF生成
        async function generatePDF() {
          if (!currentInvoice) return;
          
          showToast('PDF生成中...', 'info');
          
          // jsPDFライブラリの動的ロード
          if (!window.jspdf) {
            const script = document.createElement('script');
            script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
            document.head.appendChild(script);
            await new Promise(resolve => script.onload = resolve);
          }
          
          const { jsPDF } = window.jspdf;
          const doc = new jsPDF('p', 'mm', 'a4');
          
          // 日本語フォント対応（Noto Sans JP）
          doc.addFont('https://fonts.gstatic.com/s/notosansjp/v52/-F62fjtqLzI2JPCgQBnw7HFowwII.ttf', 'NotoSansJP', 'normal');
          
          // 基本設定
          const pageWidth = 210;
          const pageHeight = 297;
          const margin = 20;
          let y = margin;
          
          // ヘッダー: 請求書タイトル
          doc.setFontSize(24);
          doc.setTextColor(51, 51, 51);
          doc.text('INVOICE', pageWidth / 2, y, { align: 'center' });
          doc.setFontSize(12);
          y += 8;
          doc.text('請 求 書', pageWidth / 2, y, { align: 'center' });
          y += 15;
          
          // 請求書番号・日付
          doc.setFontSize(10);
          doc.text(\`請求書番号: \${currentInvoice.invoice_number}\`, pageWidth - margin, y, { align: 'right' });
          y += 6;
          doc.text(\`発行日: \${currentInvoice.issue_date}\`, pageWidth - margin, y, { align: 'right' });
          if (currentInvoice.due_date) {
            y += 6;
            doc.text(\`お支払期限: \${currentInvoice.due_date}\`, pageWidth - margin, y, { align: 'right' });
          }
          y += 10;
          
          // 宛先
          doc.setFontSize(14);
          doc.text(\`\${currentInvoice.client_name} 御中\`, margin, y);
          y += 7;
          doc.setFontSize(10);
          doc.text(\`案件: \${currentInvoice.project_name}\`, margin, y);
          y += 5;
          doc.text(\`請求期間: \${currentInvoice.billing_period_start} ～ \${currentInvoice.billing_period_end}\`, margin, y);
          y += 15;
          
          // 合計金額ボックス
          doc.setFillColor(240, 240, 240);
          doc.rect(margin, y, pageWidth - margin * 2, 15, 'F');
          doc.setFontSize(12);
          doc.text('ご請求金額', margin + 5, y + 10);
          doc.setFontSize(18);
          doc.text(\`¥ \${(currentInvoice.total_amount || 0).toLocaleString()}\`, pageWidth - margin - 5, y + 10, { align: 'right' });
          y += 25;
          
          // 明細テーブルヘッダー
          const tableTop = y;
          const colWidths = [50, 20, 35, 35, 30];
          const colX = [margin, margin + 50, margin + 70, margin + 105, margin + 140];
          
          doc.setFillColor(66, 133, 244);
          doc.rect(margin, y, pageWidth - margin * 2, 8, 'F');
          doc.setTextColor(255, 255, 255);
          doc.setFontSize(9);
          doc.text('項目', colX[0] + 2, y + 5.5);
          doc.text('数量', colX[1] + 2, y + 5.5);
          doc.text('単価', colX[2] + 2, y + 5.5);
          doc.text('金額', colX[3] + 2, y + 5.5);
          doc.text('備考', colX[4] + 2, y + 5.5);
          y += 8;
          
          // 明細行
          doc.setTextColor(51, 51, 51);
          doc.setFontSize(8);
          
          if (currentInvoice.items && currentInvoice.items.length > 0) {
            currentInvoice.items.forEach((item, index) => {
              if (y > pageHeight - 50) {
                doc.addPage();
                y = margin;
              }
              
              const bgColor = index % 2 === 0 ? 255 : 248;
              doc.setFillColor(bgColor, bgColor, bgColor);
              doc.rect(margin, y, pageWidth - margin * 2, 7, 'F');
              
              const itemName = item.item_name.length > 20 ? item.item_name.substring(0, 20) + '...' : item.item_name;
              doc.text(\`[\${item.item_category}] \${itemName}\`, colX[0] + 2, y + 5);
              doc.text(\`\${item.quantity} \${item.unit}\`, colX[1] + 2, y + 5);
              doc.text(\`\${(item.unit_price || 0).toLocaleString()}\`, colX[2] + 2, y + 5);
              doc.text(\`\${(item.amount || 0).toLocaleString()}\`, colX[3] + 2, y + 5);
              doc.text(item.is_irregular ? '追加' : '', colX[4] + 2, y + 5);
              
              y += 7;
            });
          }
          
          // 小計・税・合計
          y += 5;
          doc.setDrawColor(200, 200, 200);
          doc.line(margin + 100, y, pageWidth - margin, y);
          y += 7;
          
          doc.setFontSize(10);
          doc.text('小計:', margin + 105, y);
          doc.text(\`¥ \${(currentInvoice.subtotal || 0).toLocaleString()}\`, pageWidth - margin - 5, y, { align: 'right' });
          y += 7;
          
          doc.text(\`消費税 (\${(currentInvoice.tax_rate * 100).toFixed(0)}%):\`, margin + 105, y);
          doc.text(\`¥ \${(currentInvoice.tax_amount || 0).toLocaleString()}\`, pageWidth - margin - 5, y, { align: 'right' });
          y += 7;
          
          doc.setFontSize(12);
          doc.setFillColor(240, 240, 240);
          doc.rect(margin + 100, y - 3, pageWidth - margin - 100, 10, 'F');
          doc.text('合計:', margin + 105, y + 4);
          doc.text(\`¥ \${(currentInvoice.total_amount || 0).toLocaleString()}\`, pageWidth - margin - 5, y + 4, { align: 'right' });
          
          // 備考
          if (currentInvoice.notes) {
            y += 20;
            doc.setFontSize(9);
            doc.text('備考:', margin, y);
            y += 5;
            doc.setFontSize(8);
            const notes = doc.splitTextToSize(currentInvoice.notes, pageWidth - margin * 2);
            doc.text(notes, margin, y);
          }
          
          // フッター
          doc.setFontSize(8);
          doc.setTextColor(150, 150, 150);
          doc.text('Generated by BizHub', pageWidth / 2, pageHeight - 10, { align: 'center' });
          
          // PDF保存
          doc.save(\`invoice_\${currentInvoice.invoice_number}.pdf\`);
          showToast('PDFをダウンロードしました');
        }
        
        // ========================================
        // Dashboard
        // ========================================
        async function loadDashboardStats() {
          try {
            const res = await axios.get('/api/dashboard/stats');
            if (res.data.success) {
              renderDashboardStats(res.data.data);
            }
          } catch (error) {
            console.error('Failed to load dashboard stats');
          }
        }
        
        function renderDashboardStats(data) {
          const statsContainer = document.getElementById('dashboard-stats');
          const recentClientsContainer = document.getElementById('recent-clients');
          const recentProjectsContainer = document.getElementById('recent-projects');
          
          if (statsContainer) {
            statsContainer.innerHTML = \`
              <div class="grid grid-cols-2 md:grid-cols-5 gap-4">
                <div class="bg-white rounded-lg shadow p-4">
                  <div class="flex items-center">
                    <div class="p-3 bg-blue-100 rounded-full">
                      <i class="fas fa-building text-blue-600"></i>
                    </div>
                    <div class="ml-4">
                      <p class="text-sm text-gray-500">クライアント</p>
                      <p class="text-2xl font-bold">\${data.counts.clients}</p>
                    </div>
                  </div>
                </div>
                <div class="bg-white rounded-lg shadow p-4">
                  <div class="flex items-center">
                    <div class="p-3 bg-green-100 rounded-full">
                      <i class="fas fa-folder text-green-600"></i>
                    </div>
                    <div class="ml-4">
                      <p class="text-sm text-gray-500">案件</p>
                      <p class="text-2xl font-bold">\${data.counts.projects}</p>
                    </div>
                  </div>
                </div>
                <div class="bg-white rounded-lg shadow p-4">
                  <div class="flex items-center">
                    <div class="p-3 bg-yellow-100 rounded-full">
                      <i class="fas fa-box text-yellow-600"></i>
                    </div>
                    <div class="ml-4">
                      <p class="text-sm text-gray-500">商品</p>
                      <p class="text-2xl font-bold">\${data.counts.products}</p>
                    </div>
                  </div>
                </div>
                <div class="bg-white rounded-lg shadow p-4">
                  <div class="flex items-center">
                    <div class="p-3 bg-purple-100 rounded-full">
                      <i class="fas fa-warehouse text-purple-600"></i>
                    </div>
                    <div class="ml-4">
                      <p class="text-sm text-gray-500">WMS</p>
                      <p class="text-2xl font-bold">\${data.counts.wms}</p>
                    </div>
                  </div>
                </div>
                <div class="bg-white rounded-lg shadow p-4">
                  <div class="flex items-center">
                    <div class="p-3 bg-red-100 rounded-full">
                      <i class="fas fa-file-invoice text-red-600"></i>
                    </div>
                    <div class="ml-4">
                      <p class="text-sm text-gray-500">請求書</p>
                      <p class="text-2xl font-bold">\${data.counts.invoices}</p>
                    </div>
                  </div>
                </div>
              </div>
            \`;
          }
          
          if (recentClientsContainer && data.recentClients) {
            recentClientsContainer.innerHTML = data.recentClients.length === 0 
              ? '<p class="text-gray-500 text-sm">データがありません</p>'
              : \`<ul class="divide-y">\${data.recentClients.map(c => \`
                  <li class="py-2 flex justify-between">
                    <span class="font-medium">\${c.name}</span>
                    <span class="text-gray-500 text-sm">\${c.code}</span>
                  </li>
                \`).join('')}</ul>\`;
          }
          
          if (recentProjectsContainer && data.recentProjects) {
            recentProjectsContainer.innerHTML = data.recentProjects.length === 0
              ? '<p class="text-gray-500 text-sm">データがありません</p>'
              : \`<ul class="divide-y">\${data.recentProjects.map(p => \`
                  <li class="py-2">
                    <div class="font-medium">\${p.name}</div>
                    <div class="text-gray-500 text-sm">\${p.client_name}</div>
                  </li>
                \`).join('')}</ul>\`;
          }
        }
      </script>
    </body>
    </html>
  `
}

// ダッシュボードページコンテンツ
export function renderDashboardPage(): string {
  return `
    <div>
      <h1 class="text-2xl font-bold text-gray-800 mb-6">ダッシュボード</h1>
      
      <div id="dashboard-stats" class="mb-8">
        <div class="text-center py-8 text-gray-500">
          <i class="fas fa-spinner fa-spin text-2xl mb-2"></i>
          <p>読み込み中...</p>
        </div>
      </div>
      
      <div class="grid md:grid-cols-2 gap-6">
        <div class="bg-white rounded-lg shadow p-4">
          <h2 class="font-bold text-lg mb-4 flex items-center">
            <i class="fas fa-building text-blue-600 mr-2"></i>
            最近のクライアント
          </h2>
          <div id="recent-clients">
            <p class="text-gray-500 text-sm">読み込み中...</p>
          </div>
        </div>
        
        <div class="bg-white rounded-lg shadow p-4">
          <h2 class="font-bold text-lg mb-4 flex items-center">
            <i class="fas fa-folder text-green-600 mr-2"></i>
            最近の案件
          </h2>
          <div id="recent-projects">
            <p class="text-gray-500 text-sm">読み込み中...</p>
          </div>
        </div>
      </div>
    </div>
    
    <script>
      loadDashboardStats();
    </script>
  `
}

// CSVインポートページ
export function renderImportPage(): string {
  return `
    <div>
      <h1 class="text-2xl font-bold text-gray-800 mb-6">CSVインポート</h1>
      
      <div class="grid lg:grid-cols-2 gap-6">
        <!-- インポートフォーム -->
        <div class="bg-white rounded-lg shadow p-6">
          <h2 class="font-bold text-lg mb-4 flex items-center">
            <i class="fas fa-upload text-blue-600 mr-2"></i>
            WMSデータ取り込み
          </h2>
          
          <form id="import-form" onsubmit="handleImport(event)" class="space-y-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">WMS<span class="text-red-500">*</span></label>
              <select id="import-wms" required class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" onchange="loadProjectsForWms()">
                <option value="">選択してください</option>
              </select>
            </div>
            
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">案件<span class="text-red-500">*</span></label>
              <select id="import-project" required class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value="">WMSを先に選択してください</option>
              </select>
            </div>
            
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">CSVファイル<span class="text-red-500">*</span></label>
              <input type="file" id="import-file" accept=".csv" required
                class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                onchange="previewCSV()">
            </div>
            
            <div class="flex gap-2">
              <button type="button" onclick="previewCSV()" class="px-4 py-2 bg-gray-500 hover:bg-gray-600 text-white rounded-lg">
                <i class="fas fa-eye mr-1"></i>プレビュー
              </button>
              <button type="submit" class="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg">
                <i class="fas fa-upload mr-1"></i>インポート実行
              </button>
            </div>
          </form>
          
          <!-- プレビュー -->
          <div id="csv-preview" class="mt-6 hidden">
            <h3 class="font-medium mb-2">CSVプレビュー</h3>
            <div class="overflow-x-auto">
              <table id="preview-table" class="min-w-full text-sm border">
              </table>
            </div>
            <p id="preview-info" class="text-sm text-gray-500 mt-2"></p>
          </div>
        </div>
        
        <!-- インポート履歴 -->
        <div class="bg-white rounded-lg shadow p-6">
          <h2 class="font-bold text-lg mb-4 flex items-center">
            <i class="fas fa-history text-green-600 mr-2"></i>
            インポート履歴
          </h2>
          <div id="import-history">
            <p class="text-gray-500 text-sm">読み込み中...</p>
          </div>
        </div>
      </div>
      
      <!-- インポート済みデータ -->
      <div class="bg-white rounded-lg shadow p-6 mt-6">
        <h2 class="font-bold text-lg mb-4 flex items-center">
          <i class="fas fa-database text-purple-600 mr-2"></i>
          インポート済みデータ
        </h2>
        
        <div class="flex flex-wrap gap-4 mb-4">
          <select id="data-project-filter" onchange="loadImportedData()" class="px-3 py-2 border rounded-lg">
            <option value="">すべての案件</option>
          </select>
          <input type="date" id="data-date-from" onchange="loadImportedData()" class="px-3 py-2 border rounded-lg">
          <span class="self-center">〜</span>
          <input type="date" id="data-date-to" onchange="loadImportedData()" class="px-3 py-2 border rounded-lg">
        </div>
        
        <div id="imported-data" class="overflow-x-auto">
          <p class="text-gray-500 text-sm">読み込み中...</p>
        </div>
      </div>
    </div>
    
    <script>
      loadWmsForImport();
      loadImportHistory();
      loadProjectsForDataFilter();
      loadImportedData();
    </script>
  `
}

// 請求書一覧ページ
export function renderInvoicesPage(): string {
  return `
    <div>
      <div class="flex justify-between items-center mb-6">
        <h1 class="text-2xl font-bold text-gray-800">請求書管理</h1>
        <button onclick="openGenerateModal()" class="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center">
          <i class="fas fa-plus mr-2"></i>請求書作成
        </button>
      </div>
      
      <div class="bg-white rounded-lg shadow">
        <div class="p-4 border-b">
          <div class="flex flex-wrap gap-4">
            <select id="invoice-status-filter" onchange="filterInvoices()" class="px-3 py-2 border rounded-lg">
              <option value="">すべてのステータス</option>
              <option value="draft">下書き</option>
              <option value="issued">発行済み</option>
              <option value="sent">送信済み</option>
              <option value="paid">入金済み</option>
            </select>
            <select id="invoice-client-filter" onchange="filterInvoices()" class="px-3 py-2 border rounded-lg">
              <option value="">すべてのクライアント</option>
            </select>
            <select id="invoice-project-filter" onchange="filterInvoices()" class="px-3 py-2 border rounded-lg">
              <option value="">すべての案件</option>
            </select>
          </div>
        </div>
        
        <div id="invoices-list" class="p-4">
          <div class="text-center py-8 text-gray-500">
            <i class="fas fa-spinner fa-spin text-2xl mb-2"></i>
            <p>読み込み中...</p>
          </div>
        </div>
      </div>
    </div>
    
    <!-- 請求書生成モーダル -->
    <div id="generate-modal" class="hidden fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div class="bg-white rounded-lg shadow-xl w-full max-w-lg mx-4">
        <div class="flex justify-between items-center p-4 border-b">
          <h2 class="text-lg font-bold">請求書作成</h2>
          <button onclick="closeGenerateModal()" class="text-gray-500 hover:text-gray-700">
            <i class="fas fa-times"></i>
          </button>
        </div>
        <form id="generate-form" onsubmit="generateInvoice(event)" class="p-4 space-y-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">案件<span class="text-red-500">*</span></label>
            <select id="gen-project" required class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="">選択してください</option>
            </select>
          </div>
          
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">請求期間（開始）<span class="text-red-500">*</span></label>
              <input type="date" id="gen-period-start" required class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">請求期間（終了）<span class="text-red-500">*</span></label>
              <input type="date" id="gen-period-end" required class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
            </div>
          </div>
          
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">発行日<span class="text-red-500">*</span></label>
              <input type="date" id="gen-issue-date" required class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">支払期限</label>
              <input type="date" id="gen-due-date" class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
            </div>
          </div>
          
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">消費税率</label>
            <select id="gen-tax-rate" class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="0.10">10%</option>
              <option value="0.08">8%（軽減税率）</option>
              <option value="0">0%（非課税）</option>
            </select>
          </div>
          
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">備考</label>
            <textarea id="gen-notes" rows="2" class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"></textarea>
          </div>
          
          <div class="flex justify-end gap-2 pt-4">
            <button type="button" onclick="closeGenerateModal()" class="px-4 py-2 text-gray-600 hover:text-gray-800">キャンセル</button>
            <button type="submit" class="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg">
              <i class="fas fa-magic mr-1"></i>生成
            </button>
          </div>
        </form>
      </div>
    </div>
    
    <script>
      loadInvoices();
      loadClientsForInvoiceFilter();
      loadProjectsForInvoice();
      setDefaultDates();
    </script>
  `
}

// 請求書詳細ページ
export function renderInvoiceDetailPage(id: string): string {
  return `
    <div id="invoice-detail-page">
      <div class="flex justify-between items-center mb-6">
        <div class="flex items-center">
          <a href="/invoices" class="text-gray-500 hover:text-gray-700 mr-4">
            <i class="fas fa-arrow-left"></i>
          </a>
          <h1 class="text-2xl font-bold text-gray-800">請求書詳細</h1>
        </div>
        <div id="invoice-actions" class="flex gap-2">
          <!-- 動的に表示 -->
        </div>
      </div>
      
      <div class="grid lg:grid-cols-3 gap-6">
        <!-- 請求書情報 -->
        <div class="lg:col-span-2 space-y-6">
          <!-- 基本情報 -->
          <div class="bg-white rounded-lg shadow p-6">
            <div id="invoice-header" class="mb-6">
              <p class="text-gray-500">読み込み中...</p>
            </div>
            
            <!-- 請求項目テーブル -->
            <div class="overflow-x-auto">
              <table class="w-full">
                <thead class="bg-gray-50">
                  <tr>
                    <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">カテゴリ</th>
                    <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">項目名</th>
                    <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">数量</th>
                    <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">単価</th>
                    <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">金額</th>
                    <th class="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">操作</th>
                  </tr>
                </thead>
                <tbody id="invoice-items" class="divide-y">
                  <tr><td colspan="6" class="text-center py-4 text-gray-500">読み込み中...</td></tr>
                </tbody>
              </table>
            </div>
            
            <!-- 合計 -->
            <div id="invoice-totals" class="mt-6 border-t pt-4">
            </div>
          </div>
        </div>
        
        <!-- サイドバー -->
        <div class="space-y-6">
          <!-- ステータス -->
          <div class="bg-white rounded-lg shadow p-6">
            <h2 class="font-bold text-lg mb-4">ステータス</h2>
            <div id="invoice-status">
              <p class="text-gray-500">読み込み中...</p>
            </div>
          </div>
          
          <!-- イレギュラー項目追加 -->
          <div class="bg-white rounded-lg shadow p-6">
            <h2 class="font-bold text-lg mb-4">
              <i class="fas fa-plus-circle text-green-600 mr-2"></i>
              項目追加
            </h2>
            <form id="add-item-form" onsubmit="addInvoiceItem(event)" class="space-y-3">
              <div>
                <label class="block text-sm font-medium text-gray-700 mb-1">カテゴリ</label>
                <input type="text" id="item-category" required list="item-category-list"
                  class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                <datalist id="item-category-list">
                  <option value="発送作業">
                  <option value="配送">
                  <option value="手数料">
                  <option value="その他">
                </datalist>
              </div>
              <div>
                <label class="block text-sm font-medium text-gray-700 mb-1">項目名</label>
                <input type="text" id="item-name" required
                  class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
              </div>
              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label class="block text-sm font-medium text-gray-700 mb-1">数量</label>
                  <input type="number" id="item-quantity" value="1" step="0.01"
                    class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                </div>
                <div>
                  <label class="block text-sm font-medium text-gray-700 mb-1">単位</label>
                  <input type="text" id="item-unit" value="式"
                    class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                </div>
              </div>
              <div>
                <label class="block text-sm font-medium text-gray-700 mb-1">単価</label>
                <input type="number" id="item-unit-price" step="1"
                  class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
              </div>
              <button type="submit" id="add-item-btn" class="w-full px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg">
                <i class="fas fa-plus mr-1"></i>追加
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
    
    <!-- 項目編集モーダル -->
    <div id="edit-item-modal" class="hidden fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div class="bg-white rounded-lg shadow-xl w-full max-w-md mx-4">
        <div class="flex justify-between items-center p-4 border-b">
          <h2 class="text-lg font-bold">項目編集</h2>
          <button onclick="closeEditItemModal()" class="text-gray-500 hover:text-gray-700">
            <i class="fas fa-times"></i>
          </button>
        </div>
        <form id="edit-item-form" onsubmit="updateInvoiceItem(event)" class="p-4 space-y-3">
          <input type="hidden" id="edit-item-id">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">カテゴリ</label>
            <input type="text" id="edit-item-category" required
              class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">項目名</label>
            <input type="text" id="edit-item-name" required
              class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">数量</label>
              <input type="number" id="edit-item-quantity" step="0.01"
                class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">単位</label>
              <input type="text" id="edit-item-unit"
                class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
            </div>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">単価</label>
            <input type="number" id="edit-item-unit-price" step="1"
              class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
          </div>
          <div class="flex justify-end gap-2 pt-4">
            <button type="button" onclick="closeEditItemModal()" class="px-4 py-2 text-gray-600 hover:text-gray-800">キャンセル</button>
            <button type="submit" class="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg">保存</button>
          </div>
        </form>
      </div>
    </div>
    
    <script>
      const invoiceId = '${id}';
      loadInvoiceDetail(invoiceId);
    </script>
  `
}

// 売上報告ページ
export function renderSalesPage(): string {
  return `
    <div>
      <div class="flex justify-between items-center mb-6">
        <h1 class="text-2xl font-bold text-gray-800">売上報告</h1>
        <div class="flex gap-2">
          <button onclick="openEcSiteModal()" class="bg-gray-600 hover:bg-gray-700 text-white px-4 py-2 rounded-lg flex items-center">
            <i class="fas fa-store mr-2"></i>ECサイト管理
          </button>
          <button onclick="openSalesImportModal()" class="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center">
            <i class="fas fa-upload mr-2"></i>売上インポート
          </button>
        </div>
      </div>
      
      <!-- フィルター -->
      <div class="bg-white rounded-lg shadow p-4 mb-6">
        <div class="flex flex-wrap gap-4 items-end">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">案件</label>
            <select id="sales-project-filter" onchange="loadSalesData()" class="px-3 py-2 border rounded-lg">
              <option value="">すべて</option>
            </select>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">ECサイト</label>
            <select id="sales-ec-filter" onchange="loadSalesData()" class="px-3 py-2 border rounded-lg">
              <option value="">すべて</option>
            </select>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">期間</label>
            <div class="flex items-center gap-2">
              <input type="date" id="sales-date-from" onchange="loadSalesData()" class="px-3 py-2 border rounded-lg">
              <span>〜</span>
              <input type="date" id="sales-date-to" onchange="loadSalesData()" class="px-3 py-2 border rounded-lg">
            </div>
          </div>
          <button onclick="setSalesDateRange('today')" class="px-3 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm">今日</button>
          <button onclick="setSalesDateRange('week')" class="px-3 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm">直近7日</button>
          <button onclick="setSalesDateRange('month')" class="px-3 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm">今月</button>
          <button onclick="setSalesDateRange('all')" class="px-3 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm">全期間</button>
        </div>
      </div>
      
      <!-- サマリーカード -->
      <div id="sales-summary" class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      </div>
      
      <!-- タブ切替 -->
      <div class="bg-white rounded-lg shadow">
        <div class="border-b">
          <div class="flex">
            <button onclick="switchSalesTab('summary')" id="tab-summary" class="px-6 py-3 font-medium border-b-2 border-blue-600 text-blue-600">
              <i class="fas fa-chart-pie mr-2"></i>サマリー
            </button>
            <button onclick="switchSalesTab('daily')" id="tab-daily" class="px-6 py-3 font-medium text-gray-500 hover:text-gray-700">
              <i class="fas fa-calendar-day mr-2"></i>日別詳細
            </button>
            <button onclick="switchSalesTab('detail')" id="tab-detail" class="px-6 py-3 font-medium text-gray-500 hover:text-gray-700">
              <i class="fas fa-list mr-2"></i>明細
            </button>
          </div>
        </div>
        
        <!-- サマリータブ -->
        <div id="content-summary" class="p-6">
          <div class="grid md:grid-cols-2 gap-6">
            <div>
              <h3 class="font-bold mb-4"><i class="fas fa-store text-blue-600 mr-2"></i>ECサイト別売上</h3>
              <div id="ec-site-sales" class="space-y-2"><p class="text-gray-500">読み込み中...</p></div>
            </div>
            <div>
              <h3 class="font-bold mb-4"><i class="fas fa-folder text-green-600 mr-2"></i>案件別売上</h3>
              <div id="project-sales" class="space-y-2"><p class="text-gray-500">読み込み中...</p></div>
            </div>
          </div>
        </div>
        
        <!-- 日別詳細タブ -->
        <div id="content-daily" class="p-6 hidden">
          <div id="daily-sales-table" class="overflow-x-auto"><p class="text-gray-500">読み込み中...</p></div>
        </div>
        
        <!-- 明細タブ -->
        <div id="content-detail" class="p-6 hidden">
          <div id="sales-detail-table" class="overflow-x-auto"><p class="text-gray-500">読み込み中...</p></div>
        </div>
      </div>
    </div>
    
    <!-- ECサイト管理モーダル -->
    <div id="ec-site-modal" class="hidden fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div class="bg-white rounded-lg shadow-xl w-full max-w-2xl mx-4 max-h-[80vh] overflow-hidden flex flex-col">
        <div class="flex justify-between items-center p-4 border-b">
          <h2 class="text-lg font-bold">ECサイト管理</h2>
          <button onclick="closeEcSiteModal()" class="text-gray-500 hover:text-gray-700"><i class="fas fa-times"></i></button>
        </div>
        <div class="p-4 overflow-y-auto flex-1">
          <div class="mb-4">
            <h3 class="font-medium mb-2">新規ECサイト登録</h3>
            <form id="ec-site-form" onsubmit="saveEcSite(event)" class="flex gap-2">
              <input type="text" id="ec-site-code" placeholder="コード" required class="px-3 py-2 border rounded-lg w-24">
              <input type="text" id="ec-site-name" placeholder="ECサイト名" required class="px-3 py-2 border rounded-lg flex-1">
              <button type="submit" class="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg"><i class="fas fa-plus"></i></button>
            </form>
          </div>
          <div id="ec-sites-list"><p class="text-gray-500">読み込み中...</p></div>
        </div>
      </div>
    </div>
    
    <!-- 売上インポートモーダル -->
    <div id="sales-import-modal" class="hidden fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div class="bg-white rounded-lg shadow-xl w-full max-w-lg mx-4">
        <div class="flex justify-between items-center p-4 border-b">
          <h2 class="text-lg font-bold">売上データインポート</h2>
          <button onclick="closeSalesImportModal()" class="text-gray-500 hover:text-gray-700"><i class="fas fa-times"></i></button>
        </div>
        <form id="sales-import-form" onsubmit="handleSalesImport(event)" class="p-4 space-y-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">ECサイト<span class="text-red-500">*</span></label>
            <select id="import-ec-site" required class="w-full px-3 py-2 border rounded-lg"><option value="">選択してください</option></select>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">案件<span class="text-red-500">*</span></label>
            <select id="import-sales-project" required class="w-full px-3 py-2 border rounded-lg"><option value="">選択してください</option></select>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">CSVファイル<span class="text-red-500">*</span></label>
            <input type="file" id="import-sales-file" accept=".csv" required class="w-full px-3 py-2 border rounded-lg">
            <p class="text-xs text-gray-500 mt-1">必須列: 受注番号 | 任意列: 受注日, 商品コード, 商品名, 数量, 単価, 合計, 送料, 手数料, ステータス</p>
          </div>
          <div class="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
            <p class="text-sm text-yellow-800"><i class="fas fa-info-circle mr-1"></i>過去4日分のデータは自動的にキャンセル状態が更新されます</p>
          </div>
          <div class="flex justify-end gap-2 pt-4">
            <button type="button" onclick="closeSalesImportModal()" class="px-4 py-2 text-gray-600 hover:text-gray-800">キャンセル</button>
            <button type="submit" class="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg"><i class="fas fa-upload mr-1"></i>インポート</button>
          </div>
        </form>
      </div>
    </div>
    
    <script>
      let salesCurrentTab = 'summary';
      initSalesPage();
      
      async function initSalesPage() {
        await loadEcSitesForFilter();
        await loadProjectsForSalesFilter();
        setSalesDateRange('month');
      }
      
      function setSalesDateRange(range) {
        const today = new Date();
        let from, to;
        switch(range) {
          case 'today': from = to = today.toISOString().split('T')[0]; break;
          case 'week': from = new Date(today - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]; to = today.toISOString().split('T')[0]; break;
          case 'month': from = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().split('T')[0]; to = today.toISOString().split('T')[0]; break;
          case 'all': from = ''; to = ''; break;
        }
        document.getElementById('sales-date-from').value = from;
        document.getElementById('sales-date-to').value = to;
        loadSalesData();
      }
      
      async function loadEcSitesForFilter() {
        try {
          const res = await axios.get('/api/sales/ec-sites');
          if (res.data.success) {
            const ecSites = res.data.data;
            const filterSelect = document.getElementById('sales-ec-filter');
            const importSelect = document.getElementById('import-ec-site');
            if (filterSelect) filterSelect.innerHTML = '<option value="">すべて</option>' + ecSites.map(e => \`<option value="\${e.id}">\${e.name}</option>\`).join('');
            if (importSelect) importSelect.innerHTML = '<option value="">選択してください</option>' + ecSites.map(e => \`<option value="\${e.id}">\${e.name}</option>\`).join('');
          }
        } catch (error) { console.error('Failed to load EC sites'); }
      }
      
      async function loadProjectsForSalesFilter() {
        try {
          const res = await axios.get('/api/projects');
          if (res.data.success) {
            const projects = res.data.data;
            const filterSelect = document.getElementById('sales-project-filter');
            const importSelect = document.getElementById('import-sales-project');
            if (filterSelect) filterSelect.innerHTML = '<option value="">すべて</option>' + projects.map(p => \`<option value="\${p.id}">\${p.name}</option>\`).join('');
            if (importSelect) importSelect.innerHTML = '<option value="">選択してください</option>' + projects.map(p => \`<option value="\${p.id}">\${p.name}</option>\`).join('');
          }
        } catch (error) { console.error('Failed to load projects'); }
      }
      
      async function loadSalesData() {
        const projectId = document.getElementById('sales-project-filter')?.value || '';
        const dateFrom = document.getElementById('sales-date-from')?.value || '';
        const dateTo = document.getElementById('sales-date-to')?.value || '';
        let url = '/api/sales/summary?';
        if (projectId) url += \`project_id=\${projectId}&\`;
        if (dateFrom) url += \`date_from=\${dateFrom}&\`;
        if (dateTo) url += \`date_to=\${dateTo}&\`;
        try {
          const res = await axios.get(url);
          if (res.data.success) renderSalesSummary(res.data.data);
        } catch (error) { console.error('Failed to load sales data'); }
        if (salesCurrentTab === 'daily') loadDailySales();
        if (salesCurrentTab === 'detail') loadSalesDetail();
      }
      
      function renderSalesSummary(data) {
        const summaryDiv = document.getElementById('sales-summary');
        const ecSiteDiv = document.getElementById('ec-site-sales');
        const projectDiv = document.getElementById('project-sales');
        if (summaryDiv && data.total) {
          const t = data.total;
          summaryDiv.innerHTML = \`
            <div class="bg-white rounded-lg shadow p-4"><div class="flex items-center"><div class="p-3 bg-blue-100 rounded-full"><i class="fas fa-shopping-cart text-blue-600"></i></div><div class="ml-4"><p class="text-sm text-gray-500">総受注数</p><p class="text-2xl font-bold">\${(t.total_orders || 0).toLocaleString()}</p></div></div></div>
            <div class="bg-white rounded-lg shadow p-4"><div class="flex items-center"><div class="p-3 bg-green-100 rounded-full"><i class="fas fa-yen-sign text-green-600"></i></div><div class="ml-4"><p class="text-sm text-gray-500">総売上</p><p class="text-2xl font-bold">\${(t.total_sales || 0).toLocaleString()}円</p></div></div></div>
            <div class="bg-white rounded-lg shadow p-4"><div class="flex items-center"><div class="p-3 bg-yellow-100 rounded-full"><i class="fas fa-box text-yellow-600"></i></div><div class="ml-4"><p class="text-sm text-gray-500">総数量</p><p class="text-2xl font-bold">\${(t.total_quantity || 0).toLocaleString()}</p></div></div></div>
            <div class="bg-white rounded-lg shadow p-4"><div class="flex items-center"><div class="p-3 bg-red-100 rounded-full"><i class="fas fa-times-circle text-red-600"></i></div><div class="ml-4"><p class="text-sm text-gray-500">キャンセル</p><p class="text-2xl font-bold">\${(t.cancelled_count || 0).toLocaleString()}</p></div></div></div>
          \`;
        }
        if (ecSiteDiv && data.byEcSite) {
          if (data.byEcSite.length === 0) { ecSiteDiv.innerHTML = '<p class="text-gray-500 text-sm">データがありません</p>'; }
          else {
            const maxSales = Math.max(...data.byEcSite.map(e => e.sales || 0));
            ecSiteDiv.innerHTML = data.byEcSite.map(e => \`<div class="p-3 bg-gray-50 rounded-lg"><div class="flex justify-between mb-1"><span class="font-medium">\${e.ec_site_name}</span><span class="font-bold">\${(e.sales || 0).toLocaleString()}円</span></div><div class="text-sm text-gray-500 mb-2">\${e.order_count || 0}件</div><div class="w-full bg-gray-200 rounded-full h-2"><div class="bg-blue-600 h-2 rounded-full" style="width: \${maxSales ? (e.sales / maxSales * 100) : 0}%"></div></div></div>\`).join('');
          }
        }
        if (projectDiv && data.byProject) {
          if (data.byProject.length === 0) { projectDiv.innerHTML = '<p class="text-gray-500 text-sm">データがありません</p>'; }
          else {
            const maxSales = Math.max(...data.byProject.map(p => p.sales || 0));
            projectDiv.innerHTML = data.byProject.map(p => \`<div class="p-3 bg-gray-50 rounded-lg"><div class="flex justify-between mb-1"><span class="font-medium">\${p.project_name}</span><span class="font-bold">\${(p.sales || 0).toLocaleString()}円</span></div><div class="text-sm text-gray-500 mb-2">\${p.order_count || 0}件</div><div class="w-full bg-gray-200 rounded-full h-2"><div class="bg-green-600 h-2 rounded-full" style="width: \${maxSales ? (p.sales / maxSales * 100) : 0}%"></div></div></div>\`).join('');
          }
        }
      }
      
      function switchSalesTab(tab) {
        salesCurrentTab = tab;
        ['summary', 'daily', 'detail'].forEach(t => {
          const tabBtn = document.getElementById(\`tab-\${t}\`);
          const content = document.getElementById(\`content-\${t}\`);
          if (t === tab) { tabBtn?.classList.add('border-b-2', 'border-blue-600', 'text-blue-600'); tabBtn?.classList.remove('text-gray-500'); content?.classList.remove('hidden'); }
          else { tabBtn?.classList.remove('border-b-2', 'border-blue-600', 'text-blue-600'); tabBtn?.classList.add('text-gray-500'); content?.classList.add('hidden'); }
        });
        if (tab === 'daily') loadDailySales();
        if (tab === 'detail') loadSalesDetail();
      }
      
      async function loadDailySales() {
        const projectId = document.getElementById('sales-project-filter')?.value || '';
        const dateFrom = document.getElementById('sales-date-from')?.value || '';
        const dateTo = document.getElementById('sales-date-to')?.value || '';
        let url = '/api/sales/summary?';
        if (projectId) url += \`project_id=\${projectId}&\`;
        if (dateFrom) url += \`date_from=\${dateFrom}&\`;
        if (dateTo) url += \`date_to=\${dateTo}&\`;
        try {
          const res = await axios.get(url);
          if (res.data.success && res.data.data.daily) {
            const daily = res.data.data.daily;
            const container = document.getElementById('daily-sales-table');
            if (!container) return;
            if (daily.length === 0) { container.innerHTML = '<p class="text-gray-500">データがありません</p>'; return; }
            container.innerHTML = \`<table class="w-full text-sm"><thead class="bg-gray-50"><tr><th class="px-4 py-3 text-left">日付</th><th class="px-4 py-3 text-right">受注数</th><th class="px-4 py-3 text-right">数量</th><th class="px-4 py-3 text-right">売上</th><th class="px-4 py-3 text-right">キャンセル</th></tr></thead><tbody class="divide-y">\${daily.map(d => \`<tr class="hover:bg-gray-50"><td class="px-4 py-3">\${d.order_date}</td><td class="px-4 py-3 text-right">\${d.order_count?.toLocaleString() || 0}</td><td class="px-4 py-3 text-right">\${d.quantity?.toLocaleString() || 0}</td><td class="px-4 py-3 text-right font-medium">\${d.sales?.toLocaleString() || 0}円</td><td class="px-4 py-3 text-right \${d.cancelled > 0 ? 'text-red-600' : ''}">\${d.cancelled || 0}</td></tr>\`).join('')}</tbody></table>\`;
          }
        } catch (error) { console.error('Failed to load daily sales'); }
      }
      
      async function loadSalesDetail() {
        const projectId = document.getElementById('sales-project-filter')?.value || '';
        const ecSiteId = document.getElementById('sales-ec-filter')?.value || '';
        const dateFrom = document.getElementById('sales-date-from')?.value || '';
        const dateTo = document.getElementById('sales-date-to')?.value || '';
        let url = '/api/sales/data?limit=100&';
        if (projectId) url += \`project_id=\${projectId}&\`;
        if (ecSiteId) url += \`ec_site_id=\${ecSiteId}&\`;
        if (dateFrom) url += \`date_from=\${dateFrom}&\`;
        if (dateTo) url += \`date_to=\${dateTo}&\`;
        try {
          const res = await axios.get(url);
          if (res.data.success) {
            const data = res.data.data;
            const pagination = res.data.pagination;
            const container = document.getElementById('sales-detail-table');
            if (!container) return;
            if (data.length === 0) { container.innerHTML = '<p class="text-gray-500">データがありません</p>'; return; }
            const statusLabels = { confirmed: { text: '確定', class: 'bg-green-100 text-green-800' }, cancelled: { text: 'キャンセル', class: 'bg-red-100 text-red-800' }, pending: { text: '保留', class: 'bg-yellow-100 text-yellow-800' }};
            container.innerHTML = \`<table class="w-full text-sm"><thead class="bg-gray-50"><tr><th class="px-3 py-3 text-left">受注日</th><th class="px-3 py-3 text-left">受注番号</th><th class="px-3 py-3 text-left hidden md:table-cell">ECサイト</th><th class="px-3 py-3 text-left hidden lg:table-cell">商品</th><th class="px-3 py-3 text-right">数量</th><th class="px-3 py-3 text-right">金額</th><th class="px-3 py-3 text-center">ステータス</th></tr></thead><tbody class="divide-y">\${data.map(d => { const status = statusLabels[d.order_status] || statusLabels.confirmed; return \`<tr class="hover:bg-gray-50 \${d.order_status === 'cancelled' ? 'bg-red-50' : ''}"><td class="px-3 py-3">\${d.order_date}</td><td class="px-3 py-3 font-mono text-xs">\${d.order_number}</td><td class="px-3 py-3 hidden md:table-cell">\${d.ec_site_name || '-'}</td><td class="px-3 py-3 hidden lg:table-cell">\${d.product_name || '-'}</td><td class="px-3 py-3 text-right">\${d.quantity || 0}</td><td class="px-3 py-3 text-right">\${d.total_price?.toLocaleString() || 0}円</td><td class="px-3 py-3 text-center"><span class="px-2 py-1 text-xs rounded-full \${status.class}">\${status.text}</span></td></tr>\`;}).join('')}</tbody></table><p class="text-sm text-gray-500 mt-2">全\${pagination.total}件中 \${data.length}件表示</p>\`;
          }
        } catch (error) { console.error('Failed to load sales detail'); }
      }
      
      function openEcSiteModal() { document.getElementById('ec-site-modal').classList.remove('hidden'); loadEcSitesList(); }
      function closeEcSiteModal() { document.getElementById('ec-site-modal').classList.add('hidden'); }
      
      async function loadEcSitesList() {
        const container = document.getElementById('ec-sites-list');
        if (!container) return;
        try {
          const res = await axios.get('/api/sales/ec-sites');
          if (res.data.success) {
            const sites = res.data.data;
            if (sites.length === 0) { container.innerHTML = '<p class="text-gray-500">ECサイトがありません</p>'; return; }
            container.innerHTML = \`<table class="w-full text-sm"><thead class="bg-gray-50"><tr><th class="px-3 py-2 text-left">コード</th><th class="px-3 py-2 text-left">名前</th><th class="px-3 py-2 text-right">操作</th></tr></thead><tbody class="divide-y">\${sites.map(s => \`<tr class="hover:bg-gray-50"><td class="px-3 py-2 font-mono">\${s.code}</td><td class="px-3 py-2">\${s.name}</td><td class="px-3 py-2 text-right"><button onclick="deleteEcSite(\${s.id})" class="text-red-600 hover:text-red-800"><i class="fas fa-trash"></i></button></td></tr>\`).join('')}</tbody></table>\`;
          }
        } catch (error) { container.innerHTML = '<p class="text-red-500">読み込みに失敗しました</p>'; }
      }
      
      async function saveEcSite(e) {
        e.preventDefault();
        const data = { code: document.getElementById('ec-site-code').value, name: document.getElementById('ec-site-name').value };
        try { await axios.post('/api/sales/ec-sites', data); showToast('ECサイトを登録しました'); document.getElementById('ec-site-form').reset(); loadEcSitesList(); loadEcSitesForFilter(); }
        catch (error) { showToast(error.response?.data?.error || '登録に失敗しました', 'error'); }
      }
      
      async function deleteEcSite(id) {
        if (!confirm('このECサイトを削除しますか？')) return;
        try { await axios.delete(\`/api/sales/ec-sites/\${id}\`); showToast('ECサイトを削除しました'); loadEcSitesList(); loadEcSitesForFilter(); }
        catch (error) { showToast(error.response?.data?.error || '削除に失敗しました', 'error'); }
      }
      
      function openSalesImportModal() { document.getElementById('sales-import-modal').classList.remove('hidden'); }
      function closeSalesImportModal() { document.getElementById('sales-import-modal').classList.add('hidden'); }
      
      async function handleSalesImport(e) {
        e.preventDefault();
        const ecSiteId = document.getElementById('import-ec-site').value;
        const projectId = document.getElementById('import-sales-project').value;
        const fileInput = document.getElementById('import-sales-file');
        const file = fileInput?.files?.[0];
        if (!ecSiteId || !projectId || !file) { showToast('すべての項目を入力してください', 'error'); return; }
        const formData = new FormData();
        formData.append('file', file);
        formData.append('ec_site_id', ecSiteId);
        formData.append('project_id', projectId);
        try {
          const res = await axios.post('/api/sales/import', formData);
          if (res.data.success) {
            const { imported, updated, skipped } = res.data.data;
            let message = \`\${imported}件インポート\`;
            if (updated > 0) message += \`, \${updated}件更新\`;
            if (skipped > 0) message += \` (\${skipped}件スキップ)\`;
            showToast(message);
            closeSalesImportModal();
            document.getElementById('sales-import-form').reset();
            loadSalesData();
          }
        } catch (error) { showToast(error.response?.data?.error || 'インポートに失敗しました', 'error'); }
      }
    </script>
  `
}
