const oracledb = require('oracledb');
const loadEnvFile = require('./utils/envUtil');
const https = require('https');
const { encode } = require('./plusCodeUtils');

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

async function addNewVolunteer(userData) {
    const { name, phone, plusCode} = userData;

    return await withOracleDB(async (connection) => {
        // Use RETURNING clause to get the generated volunteerID
        const insertVolunteerRes = await connection.execute(
            `INSERT INTO Volunteer (name, phone) VALUES (:name, :phone) RETURNING volunteerID INTO :volunteerID`,
            {
                name: name,
                phone: phone,
                volunteerID: { type: oracledb.NUMBER, dir: oracledb.BIND_OUT }
            },
            { autoCommit: true }
        );

        if (insertVolunteerRes.rowsAffected === 0) {
            console.error('Failed to insert volunteer');
            return -1; 
        }

        const newVolunteerID = insertVolunteerRes.outBinds.volunteerID[0];

        const insertMappingRes = await connection.execute(
            `INSERT INTO VolunteerLocationMapping (volunteerID, plusCode) 
            VALUES (:volunteerID, :plusCode)`,
            [newVolunteerID, plusCode],
            { autoCommit: true }
        );

        if (insertMappingRes.rowsAffected === 0) {
            console.error('Failed to insert volunteer location mapping');
            return -1; 
        }

        console.log(`New volunteer added: ${name} with ID: ${newVolunteerID}`);
        return newVolunteerID;
    }).catch(() => {
        console.error('Error adding new volunteer');
        return -1; 
    });
}

async function addNewAnimal(animalData) {
    const { animalType, name, plusCode, breed, sex, age } = animalData;

    return await withOracleDB(async (connection) => {

        const insertBreedRes = await connection.execute(
            `INSERT INTO BreedInfo (breed) VALUES (:breed)`,
            [breed],
            { autoCommit: true }
        );

        if (insertBreedRes.rowsAffected === 0) {
            console.error('Failed to insert breed info');
            return false; // Return false if breed insertion fails
        }

        const insertAnimalres = await connection.execute(
            `INSERT INTO Animal (animalType, name, plusCode, breed, sex, age) 
            VALUES (:animalType, :name, :plusCode, :breed, :sex, :age)`,
            [animalType, name, plusCode, breed, sex, parseInt(age)],
            { autoCommit: true }
        );


        return insertAnimalres.rowsAffected > 0 && insertBreedRes.rowsAffected > 0;
    }).catch(() => {
        return false;
    });
}

async function fetchLocationsForVolunteer(userID) {
    return withOracleDB(async (connection) => {
        const result = await connection.execute(
            `SELECT vlm.plusCode, pcl.city, pcl.neighbourhood 
             FROM VolunteerLocationMapping vlm
             JOIN PlusCodeLocation pcl ON vlm.plusCode = pcl.plusCode
             WHERE vlm.volunteerID = :volunteerID`,
            [parseInt(userID)],
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        if (result.rows.length === 0) {
            return [];
        }

        return result.rows.map(row => ({
            PLUSCODE: row.PLUSCODE,
            TEXT: row.NEIGHBOURHOOD + ', ' + row.CITY
        }));


    }).catch((error) => {
        console.error('Error fetching locations for volunteer:', error);
        return [];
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
    if (date === 'N/A' || !date) {
        return 'N/A';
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

async function isVolunteerAllowedToViewAnimal(volunteerID, animalID) {
    return await withOracleDB(async (connection) => {
      const result = await connection.execute(
        `SELECT COUNT(*) as COUNT
         FROM Animal a
         JOIN VolunteerLocationMapping vlm ON a.plusCode = vlm.plusCode
         WHERE a.animalID = :animalID AND vlm.volunteerID = :volunteerID`,
        [animalID, volunteerID],
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
      );
      return result.rows[0].COUNT > 0;
    });
  }
  
  async function fetchAnimalFullProfile(animalID) {
    return await withOracleDB(async (connection) => {
      const [animalRow] = (await connection.execute(
        `SELECT a.*, b.description AS DESCRIPTION 
         FROM Animal a 
         LEFT JOIN BreedInfo b ON a.breed = b.breed 
         WHERE a.animalID = :id`,
        [animalID],
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
      )).rows;
  
      if (!animalRow) return null;
  
      const profile = {
        ANIMALID: animalRow.ANIMALID,
        NAME: animalRow.NAME,
        AGE: animalRow.AGE,
        SEX: animalRow.SEX,
        BREED: animalRow.BREED,
        ANIMALTYPE: animalRow.ANIMALTYPE,
        PLUSCODE: animalRow.PLUSCODE,
        DESCRIPTION: animalRow.DESCRIPTION ?? ''
      };
  
      // Dog or Cat specific fields
      if (animalRow.ANIMALTYPE === 'Dog') {
        const [dogRow] = (await connection.execute(
          `SELECT isTrained FROM Dog WHERE animalID = :id`,
          [animalID],
          { outFormat: oracledb.OUT_FORMAT_OBJECT }
        )).rows;
        profile.ISTRAINED = dogRow?.ISTRAINED ?? null;
      } else if (animalRow.ANIMALTYPE === 'Cat') {
        const [catRow] = (await connection.execute(
          `SELECT isDeclawed, isEarTipped FROM Cat WHERE animalID = :id`,
          [animalID],
          { outFormat: oracledb.OUT_FORMAT_OBJECT }
        )).rows;
        profile.ISDECLAWED = catRow?.ISDECLAWED ?? null;
        profile.ISEARTIPPED = catRow?.ISEARTIPPED ?? null;
      }
  
      // Location
      const locationRes = await connection.execute(
        `SELECT c.city, c.neighbourhood, cn.province, pc.country
         FROM PlusCodeLocation c
         JOIN CityNeighbourhood cn ON c.city = cn.city AND c.neighbourhood = cn.neighbourhood
         JOIN ProvinceCountry pc ON cn.province = pc.province
         WHERE c.plusCode = :plusCode`,
        [animalRow.PLUSCODE],
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
      );
      if (locationRes.rows.length > 0) {
        const loc = locationRes.rows[0];
        profile.LOCATION = `${loc.CITY}, ${loc.NEIGHBOURHOOD}, ${loc.PROVINCE}, ${loc.COUNTRY}`;
      } else {
        profile.LOCATION = "Unknown";
      }
  
      // Feeding info
      const fedRes = await connection.execute(
        `SELECT MAX(fe.eventDate) AS lastFed, v.name AS fedBy
         FROM FeedingEvent fe
         JOIN AnimalFedBy afb ON fe.eventID = afb.eventID
         JOIN Volunteer v ON fe.volunteerID = v.volunteerID
         WHERE afb.animalID = :id
         GROUP BY v.name
         ORDER BY lastFed DESC FETCH FIRST 1 ROWS ONLY`,
        [animalID],
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
      );
  
      if (fedRes.rows.length > 0) {
        profile.LASTFED = new Date(fedRes.rows[0].LASTFED).toLocaleDateString('en-US');
        profile.LASTFEDBY = fedRes.rows[0].FEDBY;
      } else {
        profile.LASTFED = 'N/A';
        profile.LASTFEDBY = 'N/A';
      }
  
      return profile;
    });
  }

  async function updateAnimalEditableFields(animalID, { description, age, sex, trained }) {
    return await withOracleDB(async (conn) => {
      const result = await conn.execute(
        `SELECT breed FROM Animal WHERE animalID = :id`,
        [animalID],
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
      );
  
      if (result.rows.length === 0) throw new Error("Animal not found");
      const breed = result.rows[0].BREED;
  
      await conn.execute(
        `UPDATE BreedInfo SET description = :description_val WHERE breed = :breed_val`,
        {
          description_val: description,
          breed_val: breed
        },
        { autoCommit: false }
      );
  
      await conn.execute(
        `UPDATE Animal SET age = :age, sex = :sex WHERE animalID = :id`,
        [age, sex, animalID],
        { autoCommit: false }
      );
  
      const dogCheck = await conn.execute(
        `SELECT COUNT(*) AS CNT FROM Dog WHERE animalID = :id`,
        [animalID],
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
      );
  
      if (dogCheck.rows[0].CNT > 0) {
        await conn.execute(
          `UPDATE Dog SET isTrained = :trained WHERE animalID = :id`,
          [trained === 'Y' ? 'Y' : 'N', animalID],
          { autoCommit: false }
        );
      }
  
      await conn.commit();
    });
  }

  async function fetchFeedingHistory(animalID) {
    return await withOracleDB(async (conn) => {
      const result = await conn.execute(
        `SELECT fe.eventDate, v.name AS volunteer, fe.notes
         FROM FeedingEvent fe
         JOIN AnimalFedBy afb ON fe.eventID = afb.eventID
         JOIN Volunteer v ON fe.volunteerID = v.volunteerID
         WHERE afb.animalID = :animalID
         ORDER BY fe.eventDate DESC`,
        [animalID],
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
      );
      return result.rows;
    });
  }

  async function fetchVaccinationRecords(animalID) {
    return await withOracleDB(async (conn) => {
      const result = await conn.execute(
        `SELECT v.name AS vaccine, v.protectsAgainst, vd.dosage, vt.name AS vet, avr.dateGiven
         FROM AnimalVaccinationRecord avr
         JOIN AnimalVaccinationEvent ave 
           ON avr.animalID = ave.animalID 
          AND avr.vaccineID = ave.vaccineID 
          AND avr.dateGiven = ave.dateGiven
         JOIN Vaccine v ON avr.vaccineID = v.vaccineID
         JOIN VaccineDosage vd ON v.vaccineID = vd.vaccineID
         JOIN Vet vt ON ave.vetID = vt.vetID
         WHERE avr.animalID = :animalID
         ORDER BY avr.dateGiven DESC`,
        [animalID],
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
      );
      return result.rows;
    });
  }
  
  async function fetchAllVaccines() {
    return await withOracleDB(async (conn) => {
        const result = await conn.execute(
            `SELECT vaccineID, name FROM Vaccine`,
            [],
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        return result.rows;
    });
}

async function fetchAllVets() {
    return await withOracleDB(async (conn) => {
        const result = await conn.execute(
            `SELECT vetID, name FROM Vet`,
            [],
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        return result.rows;
    });
}

async function logVaccination(animalID, vaccineID, vetID) {
    return await withOracleDB(async (conn) => {
        const date = new Date(); // dateGiven

        // Fetch dosage first
        const doseResult = await conn.execute(
            `SELECT dosage FROM VaccineDosage WHERE vaccineID = :id`,
            [vaccineID],
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        if (doseResult.rows.length === 0) throw new Error('No dosage info found');

        const dosage = doseResult.rows[0].DOSAGE;

        // Generate new recordID
        const ridResult = await conn.execute(
            `SELECT NVL(MAX(recordID), 0) + 1 AS NEWID FROM AnimalVaccinationRecord`,
            [],
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        const recordID = ridResult.rows[0].NEWID;

        await conn.execute(
            `INSERT INTO AnimalVaccinationRecord (recordID, animalID, vaccineID, dateGiven)
             VALUES (:rid, :aid, :vid, SYSDATE)`,
            [recordID, animalID, vaccineID],
            { autoCommit: false }
          );      

        await conn.execute(
            `INSERT INTO AnimalVaccinationEvent (animalID, vaccineID, dateGiven, vetID)
             VALUES (:aid, :vid, SYSDATE, :vet)`,
            [animalID, vaccineID, vetID],
            { autoCommit: false }
        );

        await conn.commit();
    });
}


async function fetchAllLocations() {
    return await withOracleDB(async (connection) => {
        const result = await connection.execute(
            `SELECT * FROM PlusCodeLocation`,
            [],
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        if (result.rows.length === 0) {
            return [];
        }

        return result.rows.map(row => ({
            PLUSCODE: row.PLUSCODE,
            TEXT: row.NEIGHBOURHOOD + ', ' + row.CITY
        }));

        return result.rows;
    }).catch((error) => {
        console.error('Error fetching all locations:', error);
        return [];
    });
}


async function generatePlusCode(location) {
    return new Promise((resolve, reject) => {
        const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(location)}`;

        https.get(url, {
            headers: { 'User-Agent': 'Node.js App' }
        }, (res) => {
            let data = '';

            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const json = JSON.parse(data);

                    if (json.length === 0) {
                        return resolve(false); // Return false instead of rejecting
                    }

                    const lat = parseFloat(json[0].lat);
                    const lng = parseFloat(json[0].lon);

                    const plusCode = encode(lat, lng, 10);
                    console.log(`Generated Plus Code for "${location}": ${plusCode}`);
                    resolve(plusCode);
                } catch (err) {
                    resolve(false); // Return false instead of rejecting
                }
            });
        }).on('error', err => {
            resolve(false); // Return false instead of rejecting
        });
    });
}

async function addNewLocation(locationData) {
    const { neighbourhood, city, province, country } = locationData;

    try {
        const plusCode = await generatePlusCode(`${neighbourhood}, ${city}, ${province}, ${country}`);
        
        if (!plusCode) {
            return false; // Location not found
        }

        const connection = await oracledb.getConnection();

        const locationExists = await connection.execute(
            `SELECT COUNT(*) AS count FROM PlusCodeLocation WHERE plusCode = :plusCode`,
            [plusCode],
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        if (locationExists.rows[0].COUNT > 0) {
            console.log(`Location with Plus Code ${plusCode} already exists.`);
            return true; // Location already exists
        }

        const plusCodeLocationRes = await connection.execute(
            `INSERT INTO PlusCodeLocation (plusCode, neighbourhood, city) 
            VALUES (:plusCode, :neighbourhood, :city)`, 
            {
                plusCode,
                neighbourhood,
                city
            },
            { autoCommit: true }
        );

        if (plusCodeLocationRes.rowsAffected === 0) {
            console.error('Failed to add new location');
            return false; // Return false if insertion fails
        }

        const cityProvinceRes = await connection.execute(
            `INSERT INTO ProvinceCountry (province, country)
            VALUES (:province, :country)`,
            {
                province,
                country
            },
            { autoCommit: true }
        );

        if (cityProvinceRes.rowsAffected === 0) {
            console.error('Failed to add new city and province');
            return false; // Return false if insertion fails
        }

        const cityNeighbourhoodRes = await connection.execute(
            `INSERT INTO CityNeighbourhood (city, neighbourhood, province) 
            VALUES (:city, :neighbourhood, :province)`,
            {
                city,
                neighbourhood,
                province
            },
            { autoCommit: true }
        );
        
        if (cityNeighbourhoodRes.rowsAffected === 0) {
            console.error('Failed to add new city and neighbourhood');
            return false; // Return false if insertion fails
        }

        console.log(`New location added: ${neighbourhood}, ${city}, ${province}, ${country} with Plus Code: ${plusCode}`);
        return true; // Return true if successful
    } catch (error) {
        console.error('Error adding new location:', error);
        return false; // Return false on error
    }

    async function logFeedingEvent(volunteerID, animalID, notes) {
        return await withOracleDB(async (conn) => {
            const date = new Date();
    
            // Generate new eventID
            const result = await conn.execute(
                `SELECT NVL(MAX(eventID), 0) + 1 AS NEWID FROM FeedingEvent`,
                [],
                { outFormat: oracledb.OUT_FORMAT_OBJECT }
            );
    
            const eventID = result.rows[0].NEWID;
    
            // Insert into FeedingEvent
            await conn.execute(
                `INSERT INTO FeedingEvent (eventID, volunteerID, notes, eventDate)
                 VALUES (:eid, :vid, :notes, SYSDATE)`,
                [eventID, volunteerID, notes],
                { autoCommit: false }
            );
    
            // Insert into AnimalFedBy
            await conn.execute(
                `INSERT INTO AnimalFedBy (eventID, animalID)
                 VALUES (:eid, :aid)`,
                [eventID, animalID],
                { autoCommit: false }
            );
    
            await conn.commit();
        });
    }    
}

async function logFeedingEvent(volunteerID, animalID, notes) {
    return await withOracleDB(async (conn) => {
        const date = new Date();

        // Generate new eventID
        const result = await conn.execute(
            `SELECT NVL(MAX(eventID), 0) + 1 AS NEWID FROM FeedingEvent`,
            [],
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        const eventID = result.rows[0].NEWID;

        // Insert into FeedingEvent
        await conn.execute(
            `INSERT INTO FeedingEvent (eventID, volunteerID, notes, eventDate)
             VALUES (:eid, :vid, :notes, SYSDATE)`,
            [eventID, volunteerID, notes],
            { autoCommit: false }
        );

        // Insert into AnimalFedBy
        await conn.execute(
            `INSERT INTO AnimalFedBy (eventID, animalID)
             VALUES (:eid, :aid)`,
            [eventID, animalID],
            { autoCommit: false }
        );
        await conn.commit();
    });
}

async function fetchCommunitiesForVolunteer(volunteerID) {
    return await withOracleDB(async (connection) => {
        const result = await connection.execute(
            `SELECT DISTINCT c.communityID, c.name, c.description
             FROM Community c
             JOIN VolunteerLocationMapping vlm ON c.plusCode = vlm.plusCode
             WHERE vlm.volunteerID = :volunteerID`,
            [parseInt(volunteerID)],
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        return result.rows;
    });
}


module.exports = {
    testOracleConnection,
    fetchVolunteer,
    fetchAnimalsForVolunteer,
    fetchLocationsForVolunteer,
    addNewAnimal, 
    fetchAllLocations,
    addNewLocation,
    addNewVolunteer,
    isVolunteerAllowedToViewAnimal,
    fetchAnimalFullProfile,
    updateAnimalEditableFields,
    fetchFeedingHistory,
    fetchVaccinationRecords,
    fetchAllVaccines,
    fetchAllVets,
    logVaccination,
    logFeedingEvent, 
    fetchCommunitiesForVolunteer
};