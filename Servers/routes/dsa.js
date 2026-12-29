const express = require('express');
const { getDailyDeck, requestNextDeck, updateProblemStatus, getProblemHistory } = require('../controller/DSA.controller');
const router = express.Router();
router.get('/getDeck', getDailyDeck);
router.post('/nextDeck', requestNextDeck);
router.post('/updateStatus', updateProblemStatus);
router.get('/history', getProblemHistory);
module.exports = router;
