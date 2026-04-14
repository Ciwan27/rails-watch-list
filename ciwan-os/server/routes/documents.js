const router = require('express').Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../db');
const auth = require('../middleware/auth');

const UPLOADS_DIR = path.resolve(__dirname, '../../uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e6);
    cb(null, unique + path.extname(file.originalname));
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB
  fileFilter: (_req, file, cb) => {
    const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Only PDF and image files are allowed'));
  },
});

const CATEGORIES = [
  'Administratif',
  'Contrats',
  'Factures reçues',
  'Assurances',
  'Médical',
  'Chalet',
  'Restaurant',
  'Suisse/Frontalier',
];

// GET /api/documents
router.get('/', auth, async (req, res) => {
  try {
    const { search, category, from, to } = req.query;
    let where = [];
    let params = [];
    let i = 1;

    if (search) {
      where.push(`(original_name ILIKE $${i} OR notes ILIKE $${i})`);
      params.push(`%${search}%`);
      i++;
    }
    if (category) {
      where.push(`category = $${i}`);
      params.push(category);
      i++;
    }
    if (from) {
      where.push(`created_at >= $${i}`);
      params.push(from);
      i++;
    }
    if (to) {
      where.push(`created_at <= $${i}`);
      params.push(to);
      i++;
    }

    const sql = `SELECT * FROM documents${where.length ? ' WHERE ' + where.join(' AND ') : ''} ORDER BY created_at DESC`;
    const { rows } = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/documents/upload
router.post('/upload', auth, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const { category = 'Administratif', notes = '' } = req.body;
    if (!CATEGORIES.includes(category))
      return res.status(400).json({ error: 'Invalid category' });

    const relativePath = path.relative(
      path.resolve(__dirname, '../..'),
      req.file.path
    );

    const { rows } = await db.query(
      `INSERT INTO documents (name, original_name, path, mime_type, size, category, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [
        req.file.filename,
        req.file.originalname,
        relativePath,
        req.file.mimetype,
        req.file.size,
        category,
        notes,
      ]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// PATCH /api/documents/:id
router.patch('/:id', auth, async (req, res) => {
  try {
    const { category, notes } = req.body;
    const { rows } = await db.query(
      `UPDATE documents SET category = COALESCE($1, category), notes = COALESCE($2, notes)
       WHERE id = $3 RETURNING *`,
      [category, notes, req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/documents/:id
router.delete('/:id', auth, async (req, res) => {
  try {
    const { rows } = await db.query(
      'DELETE FROM documents WHERE id = $1 RETURNING *',
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Not found' });

    const fullPath = path.resolve(__dirname, '../..', rows[0].path);
    if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/documents/categories
router.get('/categories', auth, (_req, res) => {
  res.json(CATEGORIES);
});

module.exports = router;
