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
    poolMax: 7,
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
            { outFormat: oracledb.OUT_FORMAT_OBJECT } // Ensures the result is returned as an object
        );

        return result.rows.length > 0 ? result.rows[0] : null;
    }).catch(() => {
        return null;
    });
}

async function addNewVolunteer(userData) {
    const { name, phone, plusCode } = userData;

    return await withOracleDB(async (connection) => {
        try {
            const insertVolunteerRes = await connection.execute(
                `INSERT INTO Volunteer (name, phone) VALUES (:name, :phone) RETURNING volunteerID INTO :volunteerID`,
                {
                    name: name,
                    phone: phone,
                    volunteerID: { type: oracledb.NUMBER, dir: oracledb.BIND_OUT }
                },
                { autoCommit: false }
            );

            if (insertVolunteerRes.rowsAffected === 0) {
                console.error('Failed to insert volunteer');
                await connection.rollback();
                return -1;
            }

            const newVolunteerID = insertVolunteerRes.outBinds.volunteerID[0];

            const insertMappingRes = await connection.execute(
                `INSERT INTO VolunteerLocationMapping (volunteerID, plusCode) 
                VALUES (:volunteerID, :plusCode)`,
                [newVolunteerID, plusCode],
                { autoCommit: false }
            );

            if (insertMappingRes.rowsAffected === 0) {
                console.error('Failed to insert volunteer location mapping');
                await connection.rollback();
                return -1;
            }

            await connection.commit();
            console.log(`New volunteer added: ${name} with ID: ${newVolunteerID}`);
            return newVolunteerID;
        } catch (error) {
            await connection.rollback();
            throw error;
        }
    }).catch(() => {
        console.error('Error adding new volunteer');
        return -1;
    });
}

async function addNewAnimal(animalData) {
    const { animalType, name, plusCode, breed, sex, age } = animalData;

    return await withOracleDB(async (connection) => {
        try {
            const insertBreedRes = await connection.execute(
                `INSERT INTO BreedInfo (breed) VALUES (:breed)`,
                [breed],
                { autoCommit: false }
            );

            if (insertBreedRes.rowsAffected === 0) {
                console.error('Failed to insert breed info');
                await connection.rollback();
                return false;
            }

            const insertAnimalres = await connection.execute(
                `INSERT INTO Animal (animalType, name, plusCode, breed, sex, age) 
                VALUES (:animalType, :name, :plusCode, :breed, :sex, :age)`,
                [animalType, name, plusCode, breed, sex, parseInt(age)],
                { autoCommit: false }
            );

            if (insertAnimalres.rowsAffected === 0) {
                console.error('Failed to insert animal');
                await connection.rollback();
                return false;
            }

            await connection.commit();
            return true;
        } catch (error) {
            await connection.rollback();
            throw error;
        }
    }).catch(() => {
        return false;
    });
}

async function fetchLocationsForVolunteer(userID) {
    return await withOracleDB(async (connection) => {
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
        if (!volunteerID) {
            return null;
        }

        // fetch all animals with their location info and last fed date in a single query
        const result = await connection.execute(
            `SELECT a.animalType, a.name, a.animalID, 
                    pcl.city, pcl.neighbourhood,
                    (SELECT MAX(fe.eventDate) 
                     FROM FeedingEvent fe
                     INNER JOIN AnimalFedBy afb ON fe.eventID = afb.eventID
                     WHERE afb.animalID = a.animalID) AS lastFed
             FROM Animal a
             JOIN VolunteerLocationMapping vlm ON a.plusCode = vlm.plusCode
             JOIN PlusCodeLocation pcl ON a.plusCode = pcl.plusCode
             WHERE vlm.volunteerID = :volunteerID`,
            [parseInt(volunteerID)],
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        // Process the results in a single pass
        return result.rows.map(animal => ({
            ...animal,
            LOCATION: `${animal.CITY}, ${animal.NEIGHBOURHOOD}`,
            LASTFED: animal.LASTFED ?
                new Date(animal.LASTFED).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) :
                'N/A'
        }));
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

        return await withOracleDB(async (connection) => {
            // Check if location already exists
            const locationExists = await connection.execute(
                `SELECT COUNT(*) AS count FROM PlusCodeLocation WHERE plusCode = :plusCode`,
                [plusCode],
                { outFormat: oracledb.OUT_FORMAT_OBJECT }
            );

            if (locationExists.rows[0].COUNT > 0) {
                console.log(`Location with Plus Code ${plusCode} already exists.`);
                return true; // Location already exists
            }

            // Insert all location data in a single transaction
            const plusCodeLocationRes = await connection.execute(
                `INSERT INTO PlusCodeLocation (plusCode, neighbourhood, city) 
                VALUES (:plusCode, :neighbourhood, :city)`,
                { plusCode, neighbourhood, city },
                { autoCommit: false }
            );

            const cityProvinceRes = await connection.execute(
                `INSERT INTO ProvinceCountry (province, country)
                VALUES (:province, :country)`,
                { province, country },
                { autoCommit: false }
            );

            const cityNeighbourhoodRes = await connection.execute(
                `INSERT INTO CityNeighbourhood (city, neighbourhood, province) 
                VALUES (:city, :neighbourhood, :province)`,
                { city, neighbourhood, province },
                { autoCommit: false }
            );

            // Check if all insertions were successful
            if (plusCodeLocationRes.rowsAffected === 0 ||
                cityProvinceRes.rowsAffected === 0 ||
                cityNeighbourhoodRes.rowsAffected === 0) {
                await connection.rollback();
                console.error('Failed to add new location - rolling back');
                return false;
            }

            await connection.commit();
            console.log(`New location added: ${neighbourhood}, ${city}, ${province}, ${country} with Plus Code: ${plusCode}`);
            return true;
        });
    } catch (error) {
        console.error('Error adding new location:', error);
        return false;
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
            `SELECT c.communityID, c.name, c.description,
                    (SELECT COUNT(*) 
                     FROM VolunteerCommunityMapping 
                     WHERE communityID = c.communityID) AS membersCount,
                     
                    CASE 
                        WHEN EXISTS (
                            SELECT 1 FROM VolunteerCommunityMapping 
                            WHERE communityID = c.communityID AND volunteerID = :volID
                        ) THEN 1
                        ELSE 0
                    END AS isMember,
                    (
                    SELECT COUNT(DISTINCT fe2.eventID)
                    FROM   VolunteerCommunityMapping vcm2
                    JOIN   FeedingEvent        fe2  ON fe2.volunteerID = vcm2.volunteerID
                    JOIN   AnimalFedBy         afb2 ON afb2.eventID     = fe2.eventID
                    JOIN   Animal              a2   ON a2.animalID      = afb2.animalID
                    JOIN   Community           c2   ON c2.communityID   = vcm2.communityID
                    WHERE  vcm2.communityID = c.communityID
                    AND  a2.plusCode      = c2.plusCode
                ) AS activity
             FROM Community c
             JOIN VolunteerLocationMapping vlm ON c.plusCode = vlm.plusCode
             WHERE vlm.volunteerID = :volID`,
            { volID: parseInt(volunteerID) },
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        return result.rows.map(row => ({
            COMMUNITYID: row.COMMUNITYID,
            NAME: row.NAME ?? 'Unnamed',
            DESCRIPTION: row.DESCRIPTION ?? '',
            MEMBERSCOUNT: row.MEMBERSCOUNT,
            ISMEMBER: row.ISMEMBER === 1,
            ACTIVITY: row.ACTIVITY
        }));
    });
}

async function joinCommunity(volunteerID, communityID) {
    return await withOracleDB(async (conn) => {
        await conn.execute(
            `INSERT INTO VolunteerCommunityMapping (volunteerID, communityID)
             VALUES (:vid, :cid)`,
            [volunteerID, communityID],
            { autoCommit: true }
        );
    });
}

async function leaveCommunity(volunteerID, communityID) {
    return await withOracleDB(async (conn) => {
        await conn.execute(
            `DELETE FROM VolunteerCommunityMapping
             WHERE volunteerID = :vid AND communityID = :cid`,
            [volunteerID, communityID],
            { autoCommit: true }
        );
    });
}

async function getCommunityInfo(communityID) {
    return await withOracleDB(async (conn) => {
        const result = await conn.execute(
            `SELECT c.name,
                  c.description,
                  pcl.city,
                  pcl.neighbourhood,
                  cn.province,
                  pc.country
           FROM   Community            c
           JOIN   PlusCodeLocation     pcl ON c.plusCode = pcl.plusCode
           JOIN   CityNeighbourhood    cn  ON cn.city = pcl.city
                                          AND cn.neighbourhood = pcl.neighbourhood
           JOIN   ProvinceCountry      pc  ON pc.province = cn.province
           WHERE  c.communityID = :id`,
            [communityID],
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        return result.rows[0];
    });
}

async function getFilteredVolunteers(communityID, filterDivision, filterActive) {
    return await withOracleDB(async (conn) => {
        // base set: everyone in the community
        let baseQuery = `
      SELECT v.volunteerID, v.name, v.phone
      FROM   Volunteer v
      JOIN   VolunteerCommunityMapping vcm
             ON v.volunteerID = vcm.volunteerID
      WHERE  vcm.communityID = :id`;

        // division filter: volunteers who have fed **each** species (Dog & Cat) present in
        // this community’s area
        if (filterDivision === 'true') {
            baseQuery = `
        SELECT v.volunteerID, v.name, v.phone
        FROM   Volunteer v
        JOIN   VolunteerCommunityMapping vcm
               ON v.volunteerID = vcm.volunteerID
        WHERE  vcm.communityID = :id
          AND NOT EXISTS (
             SELECT 1
             FROM   ( SELECT DISTINCT a.animalType
                      FROM   Animal a
                      JOIN   Community c2
                             ON c2.plusCode = a.plusCode
                      WHERE  c2.communityID = :id ) species
             WHERE NOT EXISTS (
                   SELECT 1
                   FROM   FeedingEvent fe
                   JOIN   AnimalFedBy afb  ON fe.eventID = afb.eventID
                   JOIN   Animal      a2   ON afb.animalID = a2.animalID
                   WHERE  fe.volunteerID = v.volunteerID
                     AND  a2.animalType  = species.animalType
                     AND  a2.plusCode    = (SELECT plusCode
                                            FROM   Community
                                            WHERE  communityID = :id)
             )
          )`;
        }

        // active filter: volunteers who have fed **more than 5 distinct animals** in this
        // community’s area
        if (filterActive === 'true') {
            baseQuery = `
        SELECT v.volunteerID, v.name, v.phone
        FROM   Volunteer v
        JOIN   FeedingEvent      fe  ON fe.volunteerID = v.volunteerID
        JOIN   AnimalFedBy       afb ON afb.eventID    = fe.eventID
        JOIN   Animal            a   ON a.animalID     = afb.animalID
        WHERE  a.plusCode = (SELECT plusCode
                             FROM   Community
                             WHERE  communityID = :id)
        GROUP BY v.volunteerID, v.name, v.phone
        HAVING COUNT(DISTINCT a.animalID) > 5`;
        }

        const result = await conn.execute(baseQuery, [communityID], {
            outFormat: oracledb.OUT_FORMAT_OBJECT,
        });

        return result.rows;
    });
}

async function getFilteredAnimals(communityID, undervaxOnly) {
    return await withOracleDB(async (conn) => {
        const avgSubquery = `
        SELECT AVG(vcount)
        FROM  (SELECT COUNT(*) AS vcount
               FROM   AnimalVaccinationRecord
               GROUP  BY animalID)`;

        const query = `
        SELECT DISTINCT a.animalID, a.name, a.breed, a.age, a.sex, a.animalType
        FROM   Animal a
        WHERE  a.plusCode = (SELECT plusCode
                             FROM   Community
                             WHERE  communityID = :id)
          AND  a.animalID IN (
                SELECT afb.animalID
                FROM   FeedingEvent fe
                JOIN   AnimalFedBy  afb ON afb.eventID = fe.eventID
                WHERE  fe.volunteerID IN (
                        SELECT volunteerID
                        FROM   VolunteerCommunityMapping
                        WHERE  communityID = :id
                      )
              )
        ${undervaxOnly === 'true' ? `AND (
            SELECT COUNT(*)
            FROM   AnimalVaccinationRecord avr
            WHERE  avr.animalID = a.animalID
          ) < (${avgSubquery})` : ''}`;

        const result = await conn.execute(query, [communityID], {
            outFormat: oracledb.OUT_FORMAT_OBJECT,
        });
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
    fetchCommunitiesForVolunteer,
    joinCommunity,
    leaveCommunity,
    getCommunityInfo,
    getFilteredAnimals,
    getFilteredVolunteers
};