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

router.post('/add-location', async (req, res) => {
    const locationData = req.body;

    console.log('Received location data: ', locationData);

    try {
        const addStatus = await appService.addNewLocation(locationData);
        if (addStatus) {
            return res.status(200).json({ message: 'Location added successfully' });
        } else {
            return res.status(400).json({ message: 'Location not found or invalid' });
        }
    } catch (error) {
        console.error('Error adding location:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
});

router.post('/add-animal', async (req, res) => {
    const animalData = req.body;

    console.log('Received animal data: ', animalData.name);

    try {
        const addStatus = await appService.addNewAnimal(animalData);
        if (addStatus) {
            return res.status(200).json({ message: 'Animal added successfully' });
        }
    } catch (error) {
        return res.status(500);
    }
});

router.post('/add-user', async (req, res) => {
    const userData = req.body;

    console.log('Received user data: ', userData);

    try {
        const volunteerID = await appService.addNewVolunteer(userData);
        if (volunteerID > 0) {
            return res.status(200).json({ message: 'User registered successfully', volunteerID: volunteerID });
        } else {
            return res.status(400).json({ message: 'Error registering user, please try again.' });
        }
    } catch (error) {
        console.error('Error adding user:', error);
        return res.status(500).json({ message: 'Internal server error' });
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

router.get('/animal/:id', async (req, res) => {
    try {
        const animalID = parseInt(req.params.id);
        const cookies = cookie.parse(req.headers.cookie || '');
        const volunteerID = cookies.volunteerID;
        const { isLoggedIn } = require('./sessionCache');

        if (!volunteerID || !isLoggedIn(volunteerID)) {
            return res.status(401).json({ message: 'Not logged in' });
        }

        const isAuthorized = await appService.isVolunteerAllowedToViewAnimal(volunteerID, animalID);
        if (!isAuthorized) {
            return res.status(403).json({ message: 'Unauthorized' });
        }

        const animal = await appService.fetchAnimalFullProfile(animalID);
        if (!animal) return res.status(404).json({ message: 'Animal not found' });

        res.json(animal);

    } catch (err) {
        console.error("Error in /animal/:id:", err);
        res.status(500).json({ message: 'Server error' });
    }
});

router.get('/animal/:id/feed-history', async (req, res) => {
    const animalID = parseInt(req.params.id);
    const cookies = cookie.parse(req.headers.cookie || '');
    const volunteerID = cookies.volunteerID;
    const { isLoggedIn } = require('./sessionCache');

    if (!volunteerID || !isLoggedIn(volunteerID)) {
        return res.status(401).json({ message: 'Not logged in' });
    }

    const isAuthorized = await appService.isVolunteerAllowedToViewAnimal(volunteerID, animalID);
    if (!isAuthorized) {
        return res.status(403).json({ message: 'Unauthorized' });
    }

    try {
        const history = await appService.fetchFeedingHistory(animalID);
        res.json(history);
    } catch (err) {
        console.error('Error fetching feeding history:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

router.get('/animal/:id/vaccination-records', async (req, res) => {
    const animalID = parseInt(req.params.id);
    const cookies = cookie.parse(req.headers.cookie || '');
    const volunteerID = cookies.volunteerID;
    const { isLoggedIn } = require('./sessionCache');

    if (!volunteerID || !isLoggedIn(volunteerID)) {
        return res.status(401).json({ message: 'Not logged in' });
    }

    const isAuthorized = await appService.isVolunteerAllowedToViewAnimal(volunteerID, animalID);
    if (!isAuthorized) {
        return res.status(403).json({ message: 'Unauthorized' });
    }

    try {
        const records = await appService.fetchVaccinationRecords(animalID);
        res.json(records);
    } catch (err) {
        console.error('Error fetching vaccination records:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

router.post('/animal/:id/edit', async (req, res) => {
    const cookies = cookie.parse(req.headers.cookie || '');
    const volunteerID = cookies.volunteerID;
    const { isLoggedIn } = require('./sessionCache');

    if (!volunteerID || !isLoggedIn(volunteerID)) {
        return res.status(401).json({ message: 'Not logged in' });
    }

    const animalID = parseInt(req.params.id, 10);
    const authorised = await appService.isVolunteerAllowedToViewAnimal(volunteerID, animalID);
    if (!authorised) return res.status(403).json({ message: 'Unauthorized' });

    const { description, age, sex, trained } = req.body;

    try {
        await appService.updateAnimalEditableFields(animalID, { description, age, sex, trained });
        return res.status(200).json({ message: 'Animal updated' });
    } catch (err) {
        console.error('Update failed:', err);
        return res.status(500).json({ message: 'Update failed' });
    }
});

router.post('/animal/:id/add-feeding', async (req, res) => {
    const animalID = parseInt(req.params.id, 10);
    const { notes } = req.body;

    const cookies = cookie.parse(req.headers.cookie || '');
    const volunteerID = cookies.volunteerID;
    const { isLoggedIn } = require('./sessionCache');

    if (!volunteerID || !isLoggedIn(volunteerID)) {
        return res.status(401).json({ message: 'Not logged in' });
    }

    const isAuthorized = await appService.isVolunteerAllowedToViewAnimal(volunteerID, animalID);
    if (!isAuthorized) {
        return res.status(403).json({ message: 'Unauthorized' });
    }

    try {
        await appService.logFeedingEvent(volunteerID, animalID, notes);
        return res.status(200).json({ message: 'Feeding event recorded' });
    } catch (err) {
        console.error('Feeding log failed:', err);
        return res.status(500).json({ message: 'Insert failed' });
    }
});

router.get('/vaccines', async (req, res) => {
    try {
        const vaccines = await appService.fetchAllVaccines();
        res.json(vaccines);
    } catch (err) {
        console.error('Error fetching vaccines:', err);
        res.status(500).json({ message: 'Failed to fetch vaccines' });
    }
});

router.get('/vets', async (req, res) => {
    try {
        const vets = await appService.fetchAllVets();
        res.json(vets);
    } catch (err) {
        console.error('Error fetching vets:', err);
        res.status(500).json({ message: 'Failed to fetch vets' });
    }
});

router.post('/animal/:id/add-vaccine', async (req, res) => {
    const cookies = cookie.parse(req.headers.cookie || '');
    const volunteerID = cookies.volunteerID;
    const { isLoggedIn } = require('./sessionCache');

    if (!volunteerID || !isLoggedIn(volunteerID)) {
        return res.status(401).json({ message: 'Not logged in' });
    }

    const animalID = parseInt(req.params.id, 10);
    const authorised = await appService.isVolunteerAllowedToViewAnimal(volunteerID, animalID);
    if (!authorised) return res.status(403).json({ message: 'Unauthorized' });

    const { vaccineID, vetID } = req.body;

    try {
        await appService.logVaccination(animalID, vaccineID, vetID);
        return res.status(200).json({ message: 'Vaccination recorded' });
    } catch (err) {
        console.error('Vaccination log failed:', err);
        return res.status(500).json({ message: 'Insert failed' });
    }
});
router.get('/locations', async (req, res) => {
    console.log('Fetching locations for volunteer');
    const userID = req.query.user;

    console.log(`Received request for locations with userID: ${userID}`);

    if (!userID) {
        return res.status(400).json({ message: 'User ID is required' });
    }

    const locations = await appService.fetchLocationsForVolunteer(userID);
    if (!locations || locations.length === 0) {
        return res.status(404).json({ message: 'No locations found for this volunteer' });
    }

    console.log(`Locations fetched: ${JSON.stringify(locations)}`);

    res.json(locations);
});


router.get('/locations/all', async (req, res) => {
    const locations = await appService.fetchAllLocations();
    if (!locations || locations.length === 0) {
        return res.status(404).json({ message: 'No locations found' });
    }
    res.json(locations);
});

router.get('/communities', async (req, res) => {
    const volunteerID = req.query.user;

    if (!volunteerID) {
        return res.status(400).json({ message: 'User ID is required' });
    }

    try {
        const communities = await appService.fetchCommunitiesForVolunteer(volunteerID);
        res.json(communities);
    } catch (error) {
        console.error('Error fetching communities:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

router.post('/logout', (req, res) => {
    const cookie = require('cookie');
    const cookies = cookie.parse(req.headers.cookie || '');
    const volunteerID = cookies.volunteerID;
    const { logout } = require('./sessionCache');

    if (volunteerID) logout(volunteerID);

    res.setHeader('Set-Cookie', cookie.serialize('volunteerID', '', {
        httpOnly: true,
        path: '/',
        sameSite: 'Strict',
        maxAge: 0
    }));

    res.redirect('/login.html');
});


router.post('/join-community', async (req, res) => {
    const { communityID } = req.body;
    const cookies = cookie.parse(req.headers.cookie || '');
    const volunteerID = cookies.volunteerID;
    const { isLoggedIn } = require('./sessionCache');

    if (!volunteerID || !isLoggedIn(volunteerID)) {
        return res.status(401).json({ message: 'Not logged in' });
    }

    try {
        await appService.joinCommunity(volunteerID, communityID);
        return res.status(200).json({ message: 'Joined community' });
    } catch (err) {
        console.error('Join failed:', err);
        return res.status(500).json({ message: 'Error joining community' });
    }
});

router.post('/leave-community', async (req, res) => {
    const { communityID } = req.body;
    const cookies = cookie.parse(req.headers.cookie || '');
    const volunteerID = cookies.volunteerID;
    const { isLoggedIn } = require('./sessionCache');

    if (!volunteerID || !isLoggedIn(volunteerID)) {
        return res.status(401).json({ message: 'Not logged in' });
    }

    try {
        await appService.leaveCommunity(volunteerID, communityID);
        return res.status(200).json({ message: 'Left community' });
    } catch (err) {
        console.error('Leave failed:', err);
        return res.status(500).json({ message: 'Error leaving community' });
    }
});

function authCookie(req, res, next) {
    const cookies = cookie.parse(req.headers.cookie || '');
    const { isLoggedIn } = require('./sessionCache');
    if (!cookies.volunteerID || !isLoggedIn(cookies.volunteerID)) {
        return res.status(401).json({ message: 'Not logged in' });
    }
    next();
}

router.get('/api/community/:id/info', authCookie, async (req, res) => {
    try {
        const data = await appService.getCommunityInfo(req.params.id);
        res.json(data);
    } catch (err) {
        console.error(err);
        res.status(500).send('Error loading community info');
    }
});

router.get('/api/community/:id/volunteers', authCookie, async (req, res) => {
    const { division, active } = req.query;
    try {
        const data = await appService.getFilteredVolunteers(
            req.params.id,
            division,
            active
        );
        res.json(data);
    } catch (err) {
        console.error(err);
        res.status(500).send('Error loading volunteers');
    }
});

router.get('/api/community/:id/animals', authCookie, async (req, res) => {
    const { undervax } = req.query;
    try {
        const data = await appService.getFilteredAnimals(
            req.params.id,
            undervax
        );
        res.json(data);
    } catch (err) {
        console.error(err);
        res.status(500).send('Error loading animals');
    }
});

module.exports = router;