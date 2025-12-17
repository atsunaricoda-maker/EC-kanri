import { Hono } from 'hono'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import type { Bindings, User, ApiResponse } from '../types'
import { 
  hashPassword, 
  verifyPassword, 
  createSession, 
  deleteSession,
  cleanupExpiredSessions 
} from '../middleware/auth'

const auth = new Hono<{ Bindings: Bindings }>()

// ログイン
auth.post('/login', async (c) => {
  try {
    const { email, password } = await c.req.json()
    
    if (!email || !password) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: 'メールアドレスとパスワードを入力してください' 
      }, 400)
    }
    
    // ユーザー検索
    const user = await c.env.DB.prepare(
      'SELECT * FROM users WHERE email = ? AND is_active = 1'
    ).bind(email).first<User>()
    
    if (!user) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: 'メールアドレスまたはパスワードが正しくありません' 
      }, 401)
    }
    
    // パスワード検証
    const isValid = await verifyPassword(password, user.password_hash)
    
    if (!isValid) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: 'メールアドレスまたはパスワードが正しくありません' 
      }, 401)
    }
    
    // 期限切れセッションをクリーンアップ
    await cleanupExpiredSessions(c.env.DB)
    
    // セッション作成
    const sessionId = await createSession(c.env.DB, user.id)
    
    // Cookieにセッションを保存
    setCookie(c, 'session_id', sessionId, {
      httpOnly: true,
      secure: true,
      sameSite: 'Lax',
      maxAge: 7 * 24 * 60 * 60, // 7日間
      path: '/'
    })
    
    return c.json<ApiResponse>({ 
      success: true, 
      data: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role
      },
      message: 'ログインしました'
    })
    
  } catch (error) {
    console.error('Login error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: 'ログイン処理中にエラーが発生しました' 
    }, 500)
  }
})

// ログアウト
auth.post('/logout', async (c) => {
  try {
    const sessionId = getCookie(c, 'session_id')
    
    if (sessionId) {
      await deleteSession(c.env.DB, sessionId)
    }
    
    deleteCookie(c, 'session_id', { path: '/' })
    
    return c.json<ApiResponse>({ 
      success: true, 
      message: 'ログアウトしました' 
    })
    
  } catch (error) {
    console.error('Logout error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: 'ログアウト処理中にエラーが発生しました' 
    }, 500)
  }
})

// 現在のユーザー情報取得
auth.get('/me', async (c) => {
  try {
    const sessionId = getCookie(c, 'session_id')
    
    if (!sessionId) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '認証が必要です' 
      }, 401)
    }
    
    const result = await c.env.DB.prepare(`
      SELECT u.id, u.email, u.name, u.role
      FROM sessions s
      JOIN users u ON s.user_id = u.id
      WHERE s.id = ? AND s.expires_at > datetime('now') AND u.is_active = 1
    `).bind(sessionId).first()
    
    if (!result) {
      deleteCookie(c, 'session_id', { path: '/' })
      return c.json<ApiResponse>({ 
        success: false, 
        error: 'セッションが無効です' 
      }, 401)
    }
    
    return c.json<ApiResponse>({ 
      success: true, 
      data: result 
    })
    
  } catch (error) {
    console.error('Get me error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: 'ユーザー情報の取得中にエラーが発生しました' 
    }, 500)
  }
})

// パスワード変更
auth.put('/password', async (c) => {
  try {
    const sessionId = getCookie(c, 'session_id')
    
    if (!sessionId) {
      return c.json<ApiResponse>({ success: false, error: '認証が必要です' }, 401)
    }
    
    const session = await c.env.DB.prepare(`
      SELECT user_id FROM sessions 
      WHERE id = ? AND expires_at > datetime('now')
    `).bind(sessionId).first()
    
    if (!session) {
      return c.json<ApiResponse>({ success: false, error: 'セッションが無効です' }, 401)
    }
    
    const { current_password, new_password } = await c.req.json()
    
    if (!current_password || !new_password) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '現在のパスワードと新しいパスワードを入力してください' 
      }, 400)
    }
    
    if (new_password.length < 6) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '新しいパスワードは6文字以上で入力してください' 
      }, 400)
    }
    
    // 現在のパスワードを確認
    const user = await c.env.DB.prepare(
      'SELECT password_hash FROM users WHERE id = ?'
    ).bind(session.user_id).first<User>()
    
    if (!user) {
      return c.json<ApiResponse>({ success: false, error: 'ユーザーが見つかりません' }, 404)
    }
    
    const isValid = await verifyPassword(current_password, user.password_hash)
    
    if (!isValid) {
      return c.json<ApiResponse>({ 
        success: false, 
        error: '現在のパスワードが正しくありません' 
      }, 401)
    }
    
    // 新しいパスワードをハッシュ化して保存
    const newHash = await hashPassword(new_password)
    
    await c.env.DB.prepare(
      'UPDATE users SET password_hash = ?, updated_at = datetime("now") WHERE id = ?'
    ).bind(newHash, session.user_id).run()
    
    return c.json<ApiResponse>({ 
      success: true, 
      message: 'パスワードを変更しました' 
    })
    
  } catch (error) {
    console.error('Password change error:', error)
    return c.json<ApiResponse>({ 
      success: false, 
      error: 'パスワード変更中にエラーが発生しました' 
    }, 500)
  }
})

export default auth
