const express = require('express');
const appService = require('./appService');
const path = require('path')

const router = express.Router();
const cookie = require('cookie');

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
    const { id, name } = req.body;
    const user = await appService.fetchVolunteer(id);
    const { markLoggedIn } = require('./sessionCache');
  
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    console.log(`Attempting login for ID: ${id}, Name: ${name}`);
    console.log(`Fetched user: ${JSON.stringify(user)}`);
  
    if (user.NAME.toLowerCase() === name.toLowerCase()) {
        markLoggedIn(user.VOLUNTEERID);
        res.setHeader('Set-Cookie', cookie.serialize('volunteerID', String(user.VOLUNTEERID), {
            httpOnly: true, path: '/', sameSite: 'Strict', maxAge: 3600
        }));
        return res.status(200).json({ message: 'Login successful' });
    } else {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
  });

  router.get('/volunteer-info', async (req, res) => {
    const { isLoggedIn } = require('./sessionCache')
    const cookies = cookie.parse(req.headers.cookie || '');
    const volunteerID = cookies.volunteerID;
  
    if (!volunteerID || !isLoggedIn(volunteerID)) {
        return res.status(401).json({ message: 'Not logged in' });
    }
  
    const user = await appService.fetchVolunteer(volunteerID);
    if (!user) {
      return res.status(404).json({ message: 'Volunteer not found' });
    }
  
    res.json({
      name: user.NAME,
      phone: user.PHONE, 
      id: user.VOLUNTEERID
    });
  });


  router.get('/animals', async (req, res) => {
    const volunteerID = req.query.user;

    console.log(`Fetching animals for volunteer ID: ${volunteerID}`);

    const animals = await appService.fetchAnimalsForVolunteer(volunteerID);
    if (!animals) {
        return res.status(404).json({ message: 'No animals found for this volunteer' });
    }

    res.json(animals);
  });



module.exports = router;