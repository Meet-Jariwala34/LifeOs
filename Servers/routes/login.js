const express = require('express');
const { login } = require('../controller/login.controller');
const { createLoginLimit } = require('../middleware/loginLimit');
const { requireUser } = require('../middleware/auth');

const router = express.Router();
router.post('/login', createLoginLimit(), login);
router.get('/me', requireUser, (req, res) => res.json({ success: true }));
module.exports = router;
