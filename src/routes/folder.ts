import { Router, Request, Response } from 'express';
import pool from '../db';
import { Folder } from '../types';
import { requireLogin, requireAdmin } from '../middleware/auth';
import to from 'await-to-js';

const folderRouter = Router();

folderRouter.get('/', async (_req: Request, res: Response) => {
  const [err, result] = await to(
    pool.execute<Folder[]>('SELECT * FROM folders ORDER BY created_at ASC')
  );
  if (err) return res.json({ success: false });
  res.json({ success: true, folders: result![0] });
});

folderRouter.post('/', requireLogin, requireAdmin, async (req: Request, res: Response) => {
  const { name } = req.body;
  if (!name?.trim()) return res.json({ success: false, message: '이름 필요' });

  const [err, result] = await to(
    pool.execute('INSERT INTO folders (name) VALUES (?)', [name.trim()])
  );
  if (err) return res.json({ success: false });
  res.json({ success: true, id: (result![0] as any).insertId });
});

folderRouter.put('/:id', requireLogin, requireAdmin, async (req: Request, res: Response) => {
  const { name } = req.body;
  if (!name?.trim()) return res.json({ success: false, message: '이름 필요' });

  const [err] = await to(
    pool.execute('UPDATE folders SET name = ? WHERE id = ?', [name.trim(), req.params.id])
  );
  if (err) return res.json({ success: false });
  res.json({ success: true });
});

folderRouter.delete('/:id', requireLogin, requireAdmin, async (req: Request, res: Response) => {
  const folderId = req.params.id;

  let err;
  [err] = await to(pool.execute('UPDATE posts SET folder_id = NULL WHERE folder_id = ?', [folderId]));
  if (err) return res.json({ success: false });

  [err] = await to(pool.execute('DELETE FROM folders WHERE id = ?', [folderId]));
  if (err) return res.json({ success: false });

  res.json({ success: true });
});

export default folderRouter;