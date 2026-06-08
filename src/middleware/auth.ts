import { Request, Response, NextFunction } from 'express';
import pool from '../db';
import { User } from '../types';
import to from 'await-to-js';

export async function requireLogin(req: Request, res: Response, next: NextFunction) {
  if (!req.session.user) return res.json({ success: false, message: '로그인 필요' });
  next();
}

export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.session.user) return res.json({ success: false, message: '로그인 필요' });

  const [err, result] = await to(
    pool.execute<User[]>('SELECT is_admin FROM users WHERE id = ?', [req.session.user.id])
  );
  if (err || !result![0][0]?.is_admin) {
    return res.json({ success: false, message: '권한 없음' });
  }
  next();
}