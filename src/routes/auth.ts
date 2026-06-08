import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import to from 'await-to-js';

import pool from '../db';
import { User, SharedKey, OkPacket } from '../types';
import { requireLogin } from '../middleware/auth';
import { generateRandomString } from '../util/randomString';

const authRouter = Router();

async function verifySharedKey(sharedKey: string): Promise<boolean> {
  const inputHash = crypto.createHash('sha256').update(sharedKey).digest('hex');
  const [err, result] = await to(
    pool.execute<SharedKey[]>('SELECT key_hash FROM shared_keys WHERE id = 1')
  );
  if (err || !result![0][0]) return false;
  return result![0][0].key_hash === inputHash;
}

authRouter.post('/login', async (req: Request, res: Response) => {
  const { username, password, sharedKey } = req.body;

  if (!username || !password || !sharedKey)
    return res.json({ success: false, message: '모든 항목을 입력하세요' });
  if (username.length > 100 || password.length > 255)
    return res.json({ success: false, message: '입력값이 너무 깁니다' });

  if (!await verifySharedKey(sharedKey))
    return res.json({ success: false, message: '공용키 오류' });

  const passwordHash = crypto.createHash('sha256').update(password).digest('hex');
  const [err, result] = await to(
    pool.execute<User[]>(
      'SELECT id, password, username FROM users WHERE username = ? AND password = ?',
      [username, passwordHash]
    )
  );
  if (err) return res.json({ success: false, message: '서버 오류' });

  const user = result![0][0];
  if (!user) return res.json({ success: false, message: '아이디 또는 비밀번호 오류' });

  req.session.user = { id: user.id };
  res.json({ success: true, user: { id: user.id, username: user.username } });
});

authRouter.post('/logout', (req: Request, res: Response) => {
  req.session.destroy(() => res.json({ success: true }));
});

authRouter.post('/register', async (req: Request, res: Response) => {
  const { username, password, sharedKey } = req.body;

  if (!username || !password || !sharedKey)
    return res.json({ success: false, message: '모든 항목을 입력하세요' });
  if (username.length < 3 || username.length > 20)
    return res.json({ success: false, message: '아이디는 3자 이상 20자 이하여야 합니다' });
  if (!/^[a-zA-Z0-9가-힣ㄱ-ㅎㅏ-ㅣ_]+$/.test(username))
    return res.json({ success: false, message: '아이디에 특수문자를 사용할 수 없습니다' });

  if (!await verifySharedKey(sharedKey))
    return res.json({ success: false, message: '공용키 오류' });

  const passwordHash = crypto.createHash('sha256').update(password).digest('hex');

  async function tryInsert(userId: string, attempts = 0): Promise<void> {
    if (attempts >= 10) { res.json({ success: false, message: '아이디 생성 실패' }); return; }

    const [err] = await to(
      pool.execute('INSERT INTO users (id, username, password) VALUES (?, ?, ?)', [userId, username, passwordHash])
    );
    if (err) {
      if ((err as any).code === 'ER_DUP_ENTRY') return tryInsert(generateRandomString(16), attempts + 1);
      res.json({ success: false, message: err.message }); return;
    }
    req.session.user = { id: userId };
    res.json({ success: true, user: { id: userId, username } });
  }

  tryInsert(generateRandomString(16));
});

authRouter.get('/session', async (req: Request, res: Response) => {
  if (!req.session.user) return res.json({ loggedIn: false });

  const [err, result] = await to(
    pool.execute<User[]>('SELECT is_admin, username FROM users WHERE id = ?', [req.session.user.id])
  );
  if (err || !result![0][0]) return res.json({ loggedIn: true, user: { id: req.session.user.id }, isAdmin: false });

  const { is_admin, username } = result![0][0];
  res.json({ loggedIn: true, user: { id: req.session.user.id, username }, isAdmin: is_admin });
});

authRouter.post('/delete-account', requireLogin, async (req: Request, res: Response) => {
  const { username, password, sharedKey } = req.body;

  if (!username || !password || !sharedKey)
    return res.json({ success: false, message: '모든 항목을 입력하세요' });
  if (!await verifySharedKey(sharedKey))
    return res.json({ success: false, message: '공용키 오류' });

  const passwordHash = crypto.createHash('sha256').update(password).digest('hex');
  const [err, result] = await to(
    pool.execute<User[]>(
      'SELECT id FROM users WHERE id = ? AND username = ? AND password = ?',
      [req.session.user!.id, username, passwordHash]
    )
  );
  if (err) return res.json({ success: false, message: '서버 오류' });
  if (!result![0][0]) return res.json({ success: false, message: '아이디 또는 비밀번호 오류' });

  const userId = req.session.user!.id;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.execute('DELETE FROM likes WHERE post_id IN (SELECT id FROM posts WHERE user_id = ?)', [userId]);
    await conn.execute('DELETE FROM posts WHERE user_id = ?', [userId]);
    await conn.execute('DELETE FROM users WHERE id = ?', [userId]);
    await conn.commit();
    req.session.destroy(() => res.json({ success: true, message: '계정이 삭제되었습니다.' }));
  } catch (e) {
    await conn.rollback();
    res.json({ success: false, message: '삭제 실패' });
  } finally {
    conn.release();
  }
});

export default authRouter;