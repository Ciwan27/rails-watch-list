const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Single-user auth: credentials come from env
// On first run you can hash a password with bcrypt and store the hash in env,
// or use plain comparison for simplicity. Here we support both.
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password)
      return res.status(400).json({ error: 'Username and password required' });

    const envUser = process.env.ADMIN_USERNAME || 'admin';
    const envPass = process.env.ADMIN_PASSWORD || 'change_me';

    if (username !== envUser)
      return res.status(401).json({ error: 'Invalid credentials' });

    // Support both bcrypt hash and plain text password in env
    let valid = false;
    if (envPass.startsWith('$2')) {
      valid = await bcrypt.compare(password, envPass);
    } else {
      valid = password === envPass;
    }

    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

    const token = jwt.sign({ username }, process.env.JWT_SECRET, {
      expiresIn: '7d',
    });
    res.json({ token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
