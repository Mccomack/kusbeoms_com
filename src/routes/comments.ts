import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import pool from '../db';
import { Comment, User } from '../types';
import { getClientIp, maskIpAddress } from '../util/ip';
import to from 'await-to-js';

const router = Router({ mergeParams: true });

router.get('/', async (req: Request, res: Response) => {
  let isAdmin = false;

  if (req.session.user) {
    const [, result] = await to(
      pool.execute<User[]>('SELECT is_admin FROM users WHERE id = ?', [req.session.user.id])
    );
    isAdmin = !!result?.[0]?.[0]?.is_admin;
  }

  const [err, result] = await to(
    pool.execute<Comment[]>(
      'SELECT c.id, c.user_id, c.content, c.ip_address, c.created_at, u.username FROM comments c LEFT JOIN users u ON c.user_id = u.id WHERE c.post_id = ? ORDER BY c.created_at ASC',
      [req.params.id]
    )
  );
  if (err) return res.json({ success: false, message: err.message });

  let comments = result![0];
  if (!isAdmin) {
    comments = comments.map(c => ({ ...c, ip_address: maskIpAddress(c.ip_address) }));
  }
  res.json({ success: true, comments });
});

router.post('/', async (req: Request, res: Response) => {
  const { content, password } = req.body;

  if (!content || content.trim().length === 0)
    return res.json({ success: false, message: '댓글을 입력하세요' });
  if (content.length > 5000)
    return res.json({ success: false, message: '댓글은 5000자 이하여야 합니다' });
  if (!req.session.user && (!password || password.length < 4))
    return res.json({ success: false, message: '비밀번호는 4자 이상이어야 합니다' });

  const ipAddress = getClientIp(req);
  const userId = req.session.user?.id ?? null;
  const passwordHash = (!userId && password)
    ? crypto.createHash('sha256').update(password).digest('hex')
    : null;

  const [err, result] = await to(
    pool.execute(
      'INSERT INTO comments (post_id, user_id, content, ip_address, session_id, password) VALUES (?, ?, ?, ?, ?, ?)',
      [req.params.id, userId, content, ipAddress, req.session.id, passwordHash]
    )
  );
  if (err) return res.json({ success: false, message: err.message });
  res.json({ success: true, commentId: (result![0] as any).insertId });
});

router.delete('/:commentId', async (req: Request, res: Response) => {
  const { password } = req.body || {};
  const commentId = req.params.commentId;

  const [err, result] = await to(
    pool.execute<Comment[]>('SELECT id, user_id, password FROM comments WHERE id = ?', [commentId])
  );
  if (err || !result![0][0]) return res.json({ success: false, message: '댓글을 찾을 수 없습니다' });

  const comment = result![0][0];

  async function doDelete() {
    const [err] = await to(pool.execute('DELETE FROM comments WHERE id = ?', [commentId]));
    if (err) return res.json({ success: false, message: err.message });
    res.json({ success: true });
  }

  function checkPassword() {
    if (!password) return res.json({ success: false, message: '비밀번호를 입력하세요' });
    if (!comment.password) return res.json({ success: false, message: '삭제 권한이 없습니다' });
    const hash = crypto.createHash('sha256').update(password).digest('hex');
    if (hash !== comment.password) return res.json({ success: false, message: '비밀번호가 틀렸습니다' });
    doDelete();
  }

  if (req.session.user) {
    const [, adminResult] = await to(
      pool.execute<User[]>('SELECT is_admin FROM users WHERE id = ?', [req.session.user.id])
    );
    const isAdmin = !!adminResult?.[0]?.[0]?.is_admin;
    const isOwner = comment.user_id === req.session.user.id;
    if (isAdmin || isOwner) return doDelete();
  }

  checkPassword();
});

export default router;