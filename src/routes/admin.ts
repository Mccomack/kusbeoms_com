import { Router, Request, Response } from 'express';
import pool from '../db';
import to from 'await-to-js';
import { User, CountResult } from '../types';

const adminRouter = Router();

adminRouter.get('/stats', async (req: Request, res: Response) => {
  if (!req.session.user) return res.json({ success: false, message: '로그인 필요' });
  
  const [checkErr, checkResult] = await to(
    pool.execute<User[]>('SELECT is_admin FROM users WHERE id = ?', [req.session.user.id])
  );
  
  if (checkErr || !checkResult![0][0]?.is_admin) {
    return res.json({ success: false, message: '권한 없음' });
  }
  
  const sql = `SELECT
    (SELECT COUNT(*) FROM users) as userCount,
    (SELECT COUNT(*) FROM posts) as postCount,
    (SELECT COALESCE(SUM(likes), 0) FROM posts) as likeCount`;
  
  const [err, result] = await to(pool.execute<CountResult[]>(sql));
  if (err) return res.json({ success: false, message: err.message });
  
  const row = result![0][0];
  res.json({
    success: true,
    userCount: row.userCount,
    postCount: row.postCount,
    likeCount: row.likeCount,
    serverUptime: Math.floor(process.uptime())
  });
});

export default adminRouter;
