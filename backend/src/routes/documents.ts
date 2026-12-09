import { Router } from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import multer from 'multer';
import { z } from 'zod';
import { pool } from '../db';
import { requireAuth } from '../middleware/auth';
import { extractPages, type FileKind } from '../lib/extract';
import { chunkPages } from '../lib/chunk';
import { embedTexts, toPgVector } from '../lib/embeddings';

export const documentsRouter = Router();
documentsRouter.use(requireAuth); // every route below needs a token

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_FILE_SIZE, files: 1 } });

const ALLOWED_EXTENSIONS: Record<string, FileKind> = {
  '.pdf': 'pdf',
  '.md': 'text',
  '.markdown': 'text',
  '.txt': 'text',
};

// POST /api/documents  (form-data, field name "file")
documentsRouter.post('/', upload.single('file'), async (req, res) => {
  const userId: string = res.locals.userId;
  const file = req.file;

  if (!file) {
    return res.status(400).json({ error: 'No file uploaded. Send it as form-data field "file"' });
  }

  const kind = ALLOWED_EXTENSIONS[path.extname(file.originalname).toLowerCase()];
  if (!kind) {
    return res.status(415).json({ error: 'Unsupported file type. Allowed: .pdf, .md, .txt' });
  }
  if (kind === 'pdf' && file.buffer.subarray(0, 5).toString() !== '%PDF-') {
    return res.status(422).json({ error: 'File is not a valid PDF' });
  }

  // 1. Duplicate check: same file content for the same user
  const sha256 = crypto.createHash('sha256').update(file.buffer).digest('hex');
  const existing = await pool.query<{ id: string }>(
    'SELECT id FROM documents WHERE user_id = $1 AND sha256 = $2',
    [userId, sha256],
  );
  if (existing.rows[0]) {
    return res.status(409).json({ error: 'This file was already uploaded', documentId: existing.rows[0].id });
  }

  // 2. Extract text
  let extracted;
  try {
    extracted = await extractPages(file.buffer, kind);
  } catch (err) {
    console.warn('Text extraction failed:', (err as Error).message);
    return res.status(422).json({ error: 'Could not read the file' });
  }

  // 3. Split into chunks
  const chunks = chunkPages(extracted.pages);
  if (chunks.length === 0) {
    return res.status(422).json({ error: 'No text found in the file (scanned PDFs are not supported yet)' });
  }

  // 4. Embeddings from Gemini (before touching the database)
  let vectors: number[][];
  try {
    vectors = await embedTexts(chunks.map((c) => c.content), 'RETRIEVAL_DOCUMENT');
  } catch (err) {
    console.error('Embedding failed:', (err as Error).message);
    return res.status(502).json({ error: 'Embedding service failed, please try again' });
  }

  // 5. Save document + chunks in one transaction (all or nothing)
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const doc = await client.query<{
      id: string; filename: string; mime_type: string; page_count: number | null; status: string; created_at: Date;
    }>(
      `INSERT INTO documents (user_id, filename, mime_type, sha256, page_count, status)
       VALUES ($1, $2, $3, $4, $5, 'ready')
       RETURNING id, filename, mime_type, page_count, status, created_at`,
      [userId, file.originalname, file.mimetype, sha256, extracted.pageCount],
    );
    const document = doc.rows[0];

    for (let i = 0; i < chunks.length; i++) {
      await client.query(
        `INSERT INTO chunks (document_id, user_id, chunk_index, page_number, content, embedding)
         VALUES ($1, $2, $3, $4, $5, $6::vector)`,
        [document.id, userId, chunks[i].index, chunks[i].pageNumber, chunks[i].content, toPgVector(vectors[i])],
      );
    }

    await client.query('COMMIT');
    return res.status(201).json({ document: { ...document, chunk_count: chunks.length } });
  } catch (err) {
    await client.query('ROLLBACK');
    // Same file uploaded twice at the same moment
    if ((err as { code?: string }).code === '23505') {
      return res.status(409).json({ error: 'This file was already uploaded' });
    }
    throw err;
  } finally {
    client.release();
  }
});

// GET /api/documents  (only the logged-in user's documents)
documentsRouter.get('/', async (_req, res) => {
  const result = await pool.query(
    `SELECT d.id, d.filename, d.mime_type, d.page_count, d.status, d.created_at,
            count(c.id)::int AS chunk_count
     FROM documents d
     LEFT JOIN chunks c ON c.document_id = d.id
     WHERE d.user_id = $1
     GROUP BY d.id
     ORDER BY d.created_at DESC`,
    [res.locals.userId],
  );
  return res.json({ documents: result.rows });
});

// DELETE /api/documents/:id  (chunks are removed by ON DELETE CASCADE)
documentsRouter.delete('/:id', async (req, res) => {
  const id = z.uuid().safeParse(req.params.id);
  if (!id.success) {
    return res.status(400).json({ error: 'Invalid document id' });
  }

  const result = await pool.query(
    'DELETE FROM documents WHERE id = $1 AND user_id = $2 RETURNING id',
    [id.data, res.locals.userId],
  );
  if (result.rowCount === 0) {
    // Also returned for other users' documents, so we don't reveal they exist
    return res.status(404).json({ error: 'Document not found' });
  }
  return res.status(204).send();
});