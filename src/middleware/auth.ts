import { Context, Next } from 'hono'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import type { Bindings, AuthUser, User, Session } from '../types'

// セッションIDを生成
export function generateSessionId(): string {
  const array = new Uint8Array(32)
  crypto.getRandomValues(array)
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('')
}

// パスワードをハッシュ化（SHA-256）
export async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(password)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
}

// パスワード検証
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const inputHash = await hashPassword(password)
  return inputHash === hash
}

// セッション作成
export async function createSession(db: D1Database, userId: number): Promise<string> {
  const sessionId = generateSessionId()
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7日間有効
  
  await db.prepare(
    'INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)'
  ).bind(sessionId, userId, expiresAt.toISOString()).run()
  
  return sessionId
}

// セッション取得
export async function getSession(db: D1Database, sessionId: string): Promise<{ session: Session; user: User } | null> {
  const result = await db.prepare(`
    SELECT s.*, u.id as user_id, u.email, u.name, u.role, u.is_active
    FROM sessions s
    JOIN users u ON s.user_id = u.id
    WHERE s.id = ? AND s.expires_at > datetime('now')
  `).bind(sessionId).first()
  
  if (!result) return null
  
  return {
    session: {
      id: result.id as string,
      user_id: result.user_id as number,
      expires_at: result.expires_at as string,
      created_at: result.created_at as string,
    },
    user: {
      id: result.user_id as number,
      email: result.email as string,
      password_hash: '',
      name: result.name as string,
      role: result.role as 'admin' | 'user',
      is_active: result.is_active as number,
      created_at: '',
      updated_at: '',
    }
  }
}

// セッション削除
export async function deleteSession(db: D1Database, sessionId: string): Promise<void> {
  await db.prepare('DELETE FROM sessions WHERE id = ?').bind(sessionId).run()
}

// 期限切れセッションをクリーンアップ
export async function cleanupExpiredSessions(db: D1Database): Promise<void> {
  await db.prepare("DELETE FROM sessions WHERE expires_at < datetime('now')").run()
}

// 認証ミドルウェア
export async function authMiddleware(c: Context<{ Bindings: Bindings }>, next: Next) {
  const sessionId = getCookie(c, 'session_id')
  
  if (!sessionId) {
    // APIの場合は401を返す
    if (c.req.path.startsWith('/api/')) {
      return c.json({ success: false, error: '認証が必要です' }, 401)
    }
    // ページの場合はログインページにリダイレクト
    return c.redirect('/login')
  }
  
  const sessionData = await getSession(c.env.DB, sessionId)
  
  if (!sessionData || !sessionData.user.is_active) {
    deleteCookie(c, 'session_id')
    if (c.req.path.startsWith('/api/')) {
      return c.json({ success: false, error: 'セッションが無効です' }, 401)
    }
    return c.redirect('/login')
  }
  
  // ユーザー情報をコンテキストに保存
  c.set('user', {
    id: sessionData.user.id,
    email: sessionData.user.email,
    name: sessionData.user.name,
    role: sessionData.user.role,
  } as AuthUser)
  
  await next()
}

// 管理者専用ミドルウェア
export async function adminMiddleware(c: Context<{ Bindings: Bindings }>, next: Next) {
  const user = c.get('user') as AuthUser
  
  if (!user || user.role !== 'admin') {
    if (c.req.path.startsWith('/api/')) {
      return c.json({ success: false, error: '管理者権限が必要です' }, 403)
    }
    return c.redirect('/dashboard')
  }
  
  await next()
}
