const router = require('express').Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Anthropic = require('@anthropic-ai/sdk');
const db = require('../db');
const auth = require('../middleware/auth');

const UPLOADS_DIR = path.resolve(__dirname, '../../uploads');

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e6);
    cb(null, 'fin-' + unique + path.extname(file.originalname));
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Only PDF and image files are allowed'));
  },
});

// GET /api/finances?entity=Perso&year=2024&month=6
router.get('/', auth, async (req, res) => {
  try {
    const { entity, year, month } = req.query;
    let where = [];
    let params = [];
    let i = 1;

    if (entity) { where.push(`entity = $${i++}`); params.push(entity); }
    if (year)   { where.push(`year = $${i++}`);   params.push(Number(year)); }
    if (month)  { where.push(`month = $${i++}`);  params.push(Number(month)); }

    const sql = `SELECT * FROM finance_entries${where.length ? ' WHERE ' + where.join(' AND ') : ''} ORDER BY date DESC, id DESC`;
    const { rows } = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/finances/summary?entity=Perso&year=2024  → 6-month rolling
router.get('/summary', auth, async (req, res) => {
  try {
    const { entity } = req.query;
    const now = new Date();
    const results = [];

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const y = d.getFullYear();
      const m = d.getMonth() + 1;

      const where = entity ? 'entity = $1 AND year = $2 AND month = $3' : 'year = $1 AND month = $2';
      const params = entity ? [entity, y, m] : [y, m];

      const { rows } = await db.query(
        `SELECT type, SUM(amount) AS total FROM finance_entries WHERE ${where} GROUP BY type`,
        params
      );

      const inTotal  = rows.find(r => r.type === 'in')?.total  || 0;
      const outTotal = rows.find(r => r.type === 'out')?.total || 0;
      results.push({ year: y, month: m, in: Number(inTotal), out: Number(outTotal) });
    }

    res.json(results);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/finances  — manual entry
router.post('/', auth, async (req, res) => {
  try {
    const { entity, type, amount, label, date } = req.body;
    if (!['Perso', 'Ali Baba Kebab'].includes(entity))
      return res.status(400).json({ error: 'Invalid entity' });
    if (!['in', 'out'].includes(type))
      return res.status(400).json({ error: 'Invalid type' });
    if (!amount || !label || !date)
      return res.status(400).json({ error: 'amount, label, date required' });

    const d = new Date(date);
    const month = d.getMonth() + 1;
    const year  = d.getFullYear();

    const { rows } = await db.query(
      `INSERT INTO finance_entries (entity, type, amount, label, date, month, year)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [entity, type, Number(amount), label, date, month, year]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/finances/:id
router.put('/:id', auth, async (req, res) => {
  try {
    const { entity, type, amount, label, date } = req.body;
    const d = new Date(date);
    const { rows } = await db.query(
      `UPDATE finance_entries
       SET entity=$1, type=$2, amount=$3, label=$4, date=$5, month=$6, year=$7
       WHERE id=$8 RETURNING *`,
      [entity, type, Number(amount), label, date, d.getMonth() + 1, d.getFullYear(), req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/finances/:id
router.delete('/:id', auth, async (req, res) => {
  try {
    const { rows } = await db.query(
      'DELETE FROM finance_entries WHERE id=$1 RETURNING id',
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/finances/extract  — upload statement → Anthropic extraction
router.post('/extract', auth, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    if (!process.env.ANTHROPIC_API_KEY)
      return res.status(503).json({ error: 'ANTHROPIC_API_KEY not configured' });

    const filePath = req.file.path;
    const fileBuffer = fs.readFileSync(filePath);
    const base64Data = fileBuffer.toString('base64');
    const mimeType = req.file.mimetype;

    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    // Build content array — PDF needs document type, images use image type
    let contentBlock;
    if (mimeType === 'application/pdf') {
      contentBlock = {
        type: 'document',
        source: { type: 'base64', media_type: 'application/pdf', data: base64Data },
      };
    } else {
      contentBlock = {
        type: 'image',
        source: { type: 'base64', media_type: mimeType, data: base64Data },
      };
    }

    const message = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      messages: [
        {
          role: 'user',
          content: [
            contentBlock,
            {
              type: 'text',
              text: `Extrais toutes les opérations bancaires ou financières de ce document.
Pour chaque opération, retourne un objet JSON avec exactement ces champs :
- label: string (description de l'opération)
- amount: number (montant positif)
- date: string (format YYYY-MM-DD)
- type: "in" ou "out" (entrée ou sortie d'argent)

Retourne UNIQUEMENT un tableau JSON valide, sans texte, sans markdown, sans explication.
Exemple: [{"label":"Virement salaire","amount":2500.00,"date":"2024-01-15","type":"in"}]`,
            },
          ],
        },
      ],
    });

    const rawText = message.content[0].text.trim();

    // Strip markdown code fences if present
    const jsonText = rawText.replace(/^```[a-z]*\n?/i, '').replace(/```$/, '').trim();
    let entries;
    try {
      entries = JSON.parse(jsonText);
    } catch {
      return res.status(422).json({ error: 'Could not parse AI response', raw: rawText });
    }

    if (!Array.isArray(entries))
      return res.status(422).json({ error: 'AI response is not an array', raw: rawText });

    // Save document record
    const relativePath = path.relative(path.resolve(__dirname, '../..'), filePath);
    const { rows: docRows } = await db.query(
      `INSERT INTO documents (name, original_name, path, mime_type, size, category, notes)
       VALUES ($1,$2,$3,$4,$5,'Factures reçues','Extrait bancaire importé') RETURNING id`,
      [req.file.filename, req.file.originalname, relativePath, mimeType, req.file.size]
    );
    const documentId = docRows[0].id;

    res.json({ entries, documentId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'Server error' });
  }
});

// POST /api/finances/extract/save  — save extracted entries
router.post('/extract/save', auth, async (req, res) => {
  try {
    const { entries, entity, documentId } = req.body;
    if (!Array.isArray(entries) || !entries.length)
      return res.status(400).json({ error: 'entries array required' });
    if (!['Perso', 'Ali Baba Kebab'].includes(entity))
      return res.status(400).json({ error: 'Invalid entity' });

    const saved = [];
    for (const e of entries) {
      const d = new Date(e.date);
      const { rows } = await db.query(
        `INSERT INTO finance_entries (entity, type, amount, label, date, month, year, document_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
        [entity, e.type, Number(e.amount), e.label, e.date, d.getMonth() + 1, d.getFullYear(), documentId || null]
      );
      saved.push(rows[0]);
    }
    res.status(201).json(saved);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/finances/export?entity=Perso&year=2024&month=6  → CSV
router.get('/export', auth, async (req, res) => {
  try {
    const { entity, year, month } = req.query;
    let where = [];
    let params = [];
    let i = 1;

    if (entity) { where.push(`entity = $${i++}`); params.push(entity); }
    if (year)   { where.push(`year = $${i++}`);   params.push(Number(year)); }
    if (month)  { where.push(`month = $${i++}`);  params.push(Number(month)); }

    const { rows } = await db.query(
      `SELECT date, label, type, amount, entity FROM finance_entries${where.length ? ' WHERE ' + where.join(' AND ') : ''} ORDER BY date ASC`,
      params
    );

    const csv = [
      'Date,Libellé,Type,Montant,Entité',
      ...rows.map(r =>
        `${r.date},${JSON.stringify(r.label)},${r.type === 'in' ? 'Entrée' : 'Sortie'},${r.amount},${r.entity}`
      ),
    ].join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="finances-${year || 'all'}-${month || 'all'}.csv"`);
    res.send('\uFEFF' + csv); // BOM for Excel
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
