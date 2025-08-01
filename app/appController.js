const express = require('express');
const appService = require('./appService');
const path = require('path')

const router = express.Router();

// ----------------------------------------------------------
// API endpoints

router.get('/login', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'login.html'))
});
 

router.get('/check-db-connection', async (req, res) => {
    const isConnect = await appService.testOracleConnection();
    if (isConnect) {
        res.send('connected');
    } else {
        res.send('unable to connect');
    }
});

router.post('/attempt-login', async (req, res) => {
    const {id, name} = req.body;

    // console.log('login attempted with userid: ', id)
    const user = await appService.fetchVolunteer(id);

    if (!user) {
        return res.status(404).json({message: 'User not found'});
    }

    // console.log('user fetched: ', user);

    // check user's name against the const name.
    if (user.NAME.toLowerCase() === name.toLowerCase()) {
        return res.status(200).json({
            message: 'Login successful'
        });
    } else {
        return res.status(401).json({message: 'Invalid credentials'});
    }
});

module.exports = router;