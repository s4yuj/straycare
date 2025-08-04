const oracledb = require('oracledb');
const loadEnvFile = require('./utils/envUtil');

const envVariables = loadEnvFile('./.env');

// Database configuration setup. Ensure your .env file has the required database credentials.
const dbConfig = {
    user: envVariables.ORACLE_USER,
    password: envVariables.ORACLE_PASS,
    connectString: `${envVariables.ORACLE_HOST}:${envVariables.ORACLE_PORT}/${envVariables.ORACLE_DBNAME}`,
    poolMin: 1,
    poolMax: 3,
    poolIncrement: 1,
    poolTimeout: 60
}; 

// initialize connection pool
async function initializeConnectionPool() {
    try {
        await oracledb.createPool(dbConfig);
        console.log('Connection pool started');
    } catch (err) {
        console.error('Initialization error: ' + err.message);
    }
}

async function closePoolAndExit() {
    console.log('\nTerminating');
    try {
        await oracledb.getPool().close(10); // 10 seconds grace period for connections to finish
        console.log('Pool closed');
        process.exit(0);
    } catch (err) {
        console.error(err.message);
        process.exit(1);
    }
}

initializeConnectionPool();

process
    .once('SIGTERM', closePoolAndExit)
    .once('SIGINT', closePoolAndExit);


// ----------------------------------------------------------
// Wrapper to manage OracleDB actions, simplifying connection handling.
async function withOracleDB(action) {
    let connection;
    try {
        connection = await oracledb.getConnection(); // Gets a connection from the default pool 
        return await action(connection);
    } catch (err) {
        console.error(err);
        throw err;
    } finally {
        if (connection) {
            try {
                await connection.close();
            } catch (err) {
                console.error(err);
            }
        }
    }
}


// ----------------------------------------------------------
// Core functions for database operations
// Modify these functions, especially the SQL queries, based on your project's requirements and design.
async function testOracleConnection() {
    return await withOracleDB(async (connection) => {
        return true;
    }).catch(() => {
        return false;
    });
}

// tries to fetch volunteer from volunteerID. if none exists, returns null
async function fetchVolunteer(volunteerID) {
    return await withOracleDB(async (connection) => {
        const result = await connection.execute(
            `SELECT * FROM Volunteer WHERE volunteerID = :volunteerID`,
            [parseInt(volunteerID)],  // Ensure the ID is an integer
            {   autoCommit: true, 
                outFormat: oracledb.OUT_FORMAT_OBJECT 
            } // Ensures the result is returned as an object
        );

        return result.rows.length > 0 ? result.rows[0]: null;
    }).catch(() => {
        return null;
    });
}

async function getLocationFromPlusCode(plusCode) {
    return await withOracleDB(async (connection) => {
        const result = await connection.execute(
        `SELECT city, neighbourhood FROM plusCodeLocation WHERE plusCode = :plusCode`,
        [plusCode],
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        if (result.rows.length === 0) {
            return 'Unknown Location';
        }


        return result.rows[0].CITY + ', ' + result.rows[0].NEIGHBOURHOOD;
    });
}

async function getDateStringFromDate(date) {
    if (!date) {
        return null;
    }

    const options = { year: 'numeric', month: 'short', day: 'numeric' };
    return new Date(date).toLocaleDateString('en-US', options);
}

// fetches all animals for a given volunteerID.
// finds list of locations for volunteerID
// then fetches all animals in those locations
// returns a json object with 
//      'animalType', 
//       'name', 
//       'location', 
//       'lastFed', 
//       'animalID' (for link to animal page)
async function fetchAnimalsForVolunteer(volunteerID) {
    return await withOracleDB(async (connection) => {
        // Add validation for volunteerID
        if (!volunteerID) {
            return null;
        }

        // fetch all animals in the locations of a volunteer
        const animalsByLocation = await connection.execute(
                `SELECT a.animalType, a.name, a.animalID, a.plusCode AS location
                FROM Animal a, Volunteer v, VolunteerLocationMapping vlm
                WHERE v.volunteerID = :volunteerID
                AND vlm.volunteerID = v.volunteerID
                AND a.plusCode = vlm.plusCode`, 
                [parseInt(volunteerID)],
                { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );


        for (const animal of animalsByLocation.rows) {
            // fetch the last fed date for each animal
            const lastFedResult = await connection.execute(
                `SELECT MAX(fe.eventDate) as LASTFED
                FROM FeedingEvent fe
                INNER JOIN AnimalFedBy afb ON fe.eventID = afb.eventID
                WHERE afb.animalID = :animalID`, 
                [animal.ANIMALID], 
                {   autoCommit: true, 
                    outFormat: oracledb.OUT_FORMAT_OBJECT }
            );
            // Handle the case where lastFed might be null
            const lastFedData = lastFedResult.rows[0];
            animal.LASTFED = (lastFedData && lastFedData.LASTFED) ? lastFedData.LASTFED : 'N/A';

            animal.LOCATION = await getLocationFromPlusCode(animal.LOCATION);
            animal.LASTFED = await getDateStringFromDate(animal.LASTFED);
        }
        
        return animalsByLocation.rows;
    }).catch((error) => {
        console.error('Error fetching animals for volunteer:', error);
        return null; // Return null on error to match your other functions
    });
}

module.exports = {
    testOracleConnection,
    fetchVolunteer,
    fetchAnimalsForVolunteer
};