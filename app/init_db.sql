BEGIN
  FOR t IN (SELECT table_name FROM user_tables) LOOP
    EXECUTE IMMEDIATE 'DROP TABLE "' || t.table_name || '" CASCADE CONSTRAINTS';
  END LOOP;
END;
/

-----------------------------
-- Step 1: Reference Tables

CREATE TABLE BreedInfo (
    breed VARCHAR2(20) PRIMARY KEY,
    description VARCHAR2(500)
);

CREATE TABLE ProvinceCountry (
    province VARCHAR2(32) NOT NULL,
    country VARCHAR2(32) NOT NULL,
    PRIMARY KEY (province, country),
    UNIQUE (province)
);

CREATE TABLE PlusCodeLocation (
    plusCode VARCHAR2(15) PRIMARY KEY,
    city VARCHAR2(32) NOT NULL,
    neighbourhood VARCHAR2(32) NOT NULL
);

CREATE TABLE CityNeighbourhood (
    city VARCHAR2(32) NOT NULL,
    neighbourhood VARCHAR2(32) NOT NULL,
    province VARCHAR2(32) NOT NULL,
    PRIMARY KEY (city, neighbourhood),
    FOREIGN KEY (province) REFERENCES ProvinceCountry(province)
);

CREATE TABLE Vet (
    vetID INTEGER PRIMARY KEY,
    name VARCHAR2(20) NOT NULL,
    address VARCHAR2(50) UNIQUE,
    phone CHAR(10) UNIQUE
);

CREATE TABLE Volunteer (
    volunteerID INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR2(50) NOT NULL,
    phone VARCHAR2(20) UNIQUE
);

CREATE TABLE Vaccine (
    vaccineID INTEGER PRIMARY KEY,
    name VARCHAR2(50) NOT NULL,
    protectsAgainst VARCHAR2(50) NOT NULL
);

CREATE TABLE Community (
    communityID INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    plusCode VARCHAR2(15) NOT NULL,
    name VARCHAR2(50) NOT NULL,
    description VARCHAR2(500),
    FOREIGN KEY (plusCode) REFERENCES PlusCodeLocation(plusCode)
);

-- Step 2: Animal Tables

CREATE TABLE Animal (
    animalID INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    breed VARCHAR2(20) NOT NULL,
    name VARCHAR2(20),
    age INTEGER,
    sex CHAR(1),
    animalType VARCHAR2(10) NOT NULL,
    plusCode VARCHAR2(15),
    FOREIGN KEY (breed) REFERENCES BreedInfo(breed),
    FOREIGN KEY (plusCode) REFERENCES PlusCodeLocation(plusCode)
);

CREATE TABLE Dog (
    animalID INTEGER PRIMARY KEY,
    isTrained CHAR(1) CHECK (isTrained IN ('Y', 'N')),
    FOREIGN KEY (animalID) REFERENCES Animal(animalID) ON DELETE CASCADE
);

CREATE TABLE Cat (
    animalID INTEGER PRIMARY KEY,
    isDeclawed CHAR(1) CHECK (isDeclawed IN ('Y', 'N')),
    isEarTipped CHAR(1) CHECK (isEarTipped IN ('Y', 'N')),
    FOREIGN KEY (animalID) REFERENCES Animal(animalID) ON DELETE CASCADE
);

-- Step 3: Vaccination Tables

CREATE TABLE VaccineDosage (
    vaccineID INTEGER PRIMARY KEY,
    dosage INTEGER NOT NULL CHECK (dosage > 0)
);

CREATE TABLE AnimalVaccinationRecord (
    recordID INTEGER PRIMARY KEY,
    animalID INTEGER NOT NULL,
    vaccineID INTEGER NOT NULL,
    dateGiven DATE NOT NULL,
    UNIQUE (animalID, vaccineID, dateGiven),
    FOREIGN KEY (animalID) REFERENCES Animal(animalID),
    FOREIGN KEY (vaccineID) REFERENCES VaccineDosage(vaccineID)
);

CREATE TABLE AnimalVaccinationEvent (
    animalID INTEGER NOT NULL,
    vaccineID INTEGER NOT NULL,
    dateGiven DATE NOT NULL,
    vetID INTEGER NOT NULL,
    PRIMARY KEY (animalID, vaccineID, dateGiven),
    FOREIGN KEY (animalID) REFERENCES Animal(animalID),
    FOREIGN KEY (vaccineID) REFERENCES Vaccine(vaccineID),
    FOREIGN KEY (vetID) REFERENCES Vet(vetID)
);

-- Step 4: Feeding and Volunteer Mappings

CREATE TABLE FeedingEvent (
    eventID INTEGER PRIMARY KEY,
    volunteerID INTEGER NOT NULL,
    notes VARCHAR2(500),
    eventDate DATE NOT NULL,
    FOREIGN KEY (volunteerID) REFERENCES Volunteer(volunteerID)
);

CREATE TABLE AnimalFedBy (
    eventID INTEGER NOT NULL,
    animalID INTEGER NOT NULL,
    PRIMARY KEY (eventID, animalID),
    FOREIGN KEY (eventID) REFERENCES FeedingEvent(eventID) ON DELETE CASCADE,
    FOREIGN KEY (animalID) REFERENCES Animal(animalID) ON DELETE CASCADE
);

CREATE TABLE VolunteerCommunityMapping (
    volunteerID INTEGER NOT NULL,
    communityID INTEGER NOT NULL,
    PRIMARY KEY (volunteerID, communityID),
    FOREIGN KEY (volunteerID) REFERENCES Volunteer(volunteerID) ON DELETE CASCADE,
    FOREIGN KEY (communityID) REFERENCES Community(communityID) ON DELETE CASCADE
);

CREATE TABLE VolunteerLocationMapping (
    volunteerID INTEGER NOT NULL,
    plusCode VARCHAR2(15) NOT NULL,
    PRIMARY KEY (volunteerID, plusCode),
    FOREIGN KEY (volunteerID) REFERENCES Volunteer(volunteerID) ON DELETE CASCADE,
    FOREIGN KEY (plusCode) REFERENCES PlusCodeLocation(plusCode) ON DELETE CASCADE
);

----------------------
-- Reference Data

-- Stray Dog Breeds
INSERT INTO BreedInfo (breed, description) VALUES 
('MixedDog', 'A mixed-breed dog commonly found as a stray, often with no identifiable pedigree.');
INSERT INTO BreedInfo (breed, description) VALUES 
('PariahDog', 'An ancient type of street dog, typically found in rural or urban settings in developing countries.');
INSERT INTO BreedInfo (breed, description) VALUES 
('Mongrel', 'A general term for a stray dog of unknown or mixed ancestry, common in city streets.');
INSERT INTO BreedInfo (breed, description) VALUES 
('Indie', 'A native Indian stray dog breed known for its resilience, short coat, and alert nature.');
INSERT INTO BreedInfo (breed, description) VALUES 
('TerrierMix', 'A mix with Terrier lineage, often found as strays, known for being feisty and energetic.');

-- Stray Cat Breeds
INSERT INTO BreedInfo (breed, description) VALUES 
('MixedCat', 'A domestic short-haired or long-haired cat of mixed ancestry, typically found as a stray.');
INSERT INTO BreedInfo (breed, description) VALUES 
('FeralCat', 'A free-roaming cat that has little to no human contact, often born in the wild.');
INSERT INTO BreedInfo (breed, description) VALUES 
('Tabby', 'A common coat pattern seen in many stray cats, characterized by stripes or spots.');
INSERT INTO BreedInfo (breed, description) VALUES 
('DSH', 'Domestic Short Hair; a catch-all for short-haired cats with no specific breed.');
INSERT INTO BreedInfo (breed, description) VALUES 
('DLH', 'Domestic Long Hair; a category of stray cats with long fur but no particular breed lineage.');

-- Locations
INSERT INTO ProvinceCountry (province, country) VALUES
('California', 'USA');
INSERT INTO ProvinceCountry (province, country) VALUES
('Maharashtra', 'India');
INSERT INTO ProvinceCountry (province, country) VALUES
('British Columbia', 'Canada');

INSERT INTO CityNeighbourhood (city, neighbourhood, province) VALUES
('San Francisco', 'Presidio', 'California');
INSERT INTO CityNeighbourhood (city, neighbourhood, province) VALUES
('Mumbai', 'Colaba', 'Maharashtra');
INSERT INTO CityNeighbourhood (city, neighbourhood, province) VALUES
('Vancouver', 'UBC', 'British Columbia');
INSERT INTO CityNeighbourhood (city, neighbourhood, province) VALUES
('Vancouver', 'West Point Grey', 'British Columbia');
INSERT INTO CityNeighbourhood (city, neighbourhood, province) VALUES
('Vancouver', 'Downtown', 'British Columbia');

-- Plus Code Locations
INSERT INTO PlusCodeLocation (plusCode, city, neighbourhood) VALUES
('849VQJ76+3W', 'San Francisco', 'Presidio');
INSERT INTO PlusCodeLocation (plusCode, city, neighbourhood) VALUES
('7JC5RGR9+52', 'Mumbai', 'Colaba');
INSERT INTO PlusCodeLocation (plusCode, city, neighbourhood) VALUES
('7V99+QC', 'Vancouver', 'Downtown');
INSERT INTO PlusCodeLocation (plusCode, city, neighbourhood) VALUES
('7V9V+XM', 'Vancouver', 'UBC');
INSERT INTO PlusCodeLocation (plusCode, city, neighbourhood) VALUES
('7V9R+5P', 'Vancouver', 'West Point Grey');
INSERT INTO PlusCodeLocation (plusCode, city, neighbourhood) VALUES
('4RRH46MQ+X4', 'Mexico City', 'Centro Historico');
INSERT INTO PlusCodeLocation (plusCode, city, neighbourhood) VALUES
('9F4MGC65+6X', 'Berlin', 'Kreuzberg');
INSERT INTO PlusCodeLocation (plusCode, city, neighbourhood) VALUES
('76F2CRV5+XW', 'Madrid', 'Lavapies');

-- Vaccines
INSERT INTO VaccineDosage (vaccineID, dosage) VALUES (1, 5);
INSERT INTO VaccineDosage (vaccineID, dosage) VALUES (2, 10);
INSERT INTO VaccineDosage (vaccineID, dosage) VALUES (3, 7);
INSERT INTO VaccineDosage (vaccineID, dosage) VALUES (4, 8);
INSERT INTO VaccineDosage (vaccineID, dosage) VALUES (5, 6);

INSERT INTO Vaccine (vaccineID, name, protectsAgainst) VALUES (1, 'Rabivax', 'Rabies');
INSERT INTO Vaccine (vaccineID, name, protectsAgainst) VALUES (2, 'ParvoShield', 'Parvovirus');
INSERT INTO Vaccine (vaccineID, name, protectsAgainst) VALUES (3, 'DistemVac', 'Distemper');
INSERT INTO Vaccine (vaccineID, name, protectsAgainst) VALUES (4, 'FelineGuard', 'Feline Leukemia');
INSERT INTO Vaccine (vaccineID, name, protectsAgainst) VALUES (5, 'CaninePlus', 'Canine Hepatitis');

-- Vets
INSERT INTO Vet (vetID, name, address, phone) VALUES (1, 'Dr. Smith', '123 Vet Street', '1234567890');
INSERT INTO Vet (vetID, name, address, phone) VALUES (2, 'Dr. Patel', '456 Animal Ave', '2345678901');
INSERT INTO Vet (vetID, name, address, phone) VALUES (3, 'Dr. Lee', '789 Pet Blvd', '3456789012');
INSERT INTO Vet (vetID, name, address, phone) VALUES (4, 'Dr. Muller', '321 Tierstrasse', '4567890123');
INSERT INTO Vet (vetID, name, address, phone) VALUES (5, 'Dr. Romero', '654 Calle Animal', '5678901234');

-- Volunteers
INSERT INTO Volunteer (name, phone) VALUES ('Sayuj', '9991112233');
INSERT INTO Volunteer (name, phone) VALUES ('Kush', '9998887777');
INSERT INTO Volunteer (name, phone) VALUES ('Carlos Rivera', '8882223344');
INSERT INTO Volunteer (name, phone) VALUES ('Hans Meier', '6664445566');
INSERT INTO Volunteer (name, phone) VALUES ('Lucia Gomez', '5555556677');

-- Animals and Subtypes
INSERT INTO Animal (breed, name, age, sex, animalType, plusCode) VALUES ('MixedDog', 'Rex', 4, 'M', 'Dog', '7V9V+XM');
INSERT INTO Dog (animalID, isTrained) VALUES (1, 'Y');

INSERT INTO Animal (breed, name, age, sex, animalType, plusCode) VALUES ('TerrierMix', 'Buddy', 2, 'M', 'Dog', '849VQJ76+3W');
INSERT INTO Dog (animalID, isTrained) VALUES (2, 'N');

INSERT INTO Animal (breed, name, age, sex, animalType, plusCode) VALUES ('Tabby', 'Whiskers', 3, 'F', 'Cat', '7V99+QC');
INSERT INTO Cat (animalID, isDeclawed, isEarTipped) VALUES (3, 'N', 'Y');

INSERT INTO Animal (breed, name, age, sex, animalType, plusCode) VALUES ('FeralCat', 'Shadow', 5, 'M', 'Cat', '7V9R+5P');
INSERT INTO Cat (animalID, isDeclawed, isEarTipped) VALUES (4, 'N', 'N');

INSERT INTO Animal (breed, name, age, sex, animalType, plusCode) VALUES ('PariahDog', 'Tiger', 6, 'M', 'Dog', '7JC5RGR9+52');
INSERT INTO Dog (animalID, isTrained) VALUES (5, 'Y');

-- Vaccination Records and Events
INSERT INTO AnimalVaccinationRecord (recordID, animalID, vaccineID, dateGiven) VALUES (1, 1, 1, TO_DATE('2024-01-10', 'YYYY-MM-DD'));
INSERT INTO AnimalVaccinationRecord (recordID, animalID, vaccineID, dateGiven) VALUES (2, 2, 2, TO_DATE('2024-02-15', 'YYYY-MM-DD'));
INSERT INTO AnimalVaccinationRecord (recordID, animalID, vaccineID, dateGiven) VALUES (3, 3, 3, TO_DATE('2024-03-20', 'YYYY-MM-DD'));
INSERT INTO AnimalVaccinationRecord (recordID, animalID, vaccineID, dateGiven) VALUES (4, 4, 4, TO_DATE('2024-04-25', 'YYYY-MM-DD'));
INSERT INTO AnimalVaccinationRecord (recordID, animalID, vaccineID, dateGiven) VALUES (5, 5, 5, TO_DATE('2024-05-30', 'YYYY-MM-DD'));

INSERT INTO AnimalVaccinationEvent (animalID, vaccineID, dateGiven, vetID) VALUES (1, 1, TO_DATE('2024-01-10', 'YYYY-MM-DD'), 1);
INSERT INTO AnimalVaccinationEvent (animalID, vaccineID, dateGiven, vetID) VALUES (2, 2, TO_DATE('2024-02-15', 'YYYY-MM-DD'), 2);
INSERT INTO AnimalVaccinationEvent (animalID, vaccineID, dateGiven, vetID) VALUES (3, 3, TO_DATE('2024-03-20', 'YYYY-MM-DD'), 3);
INSERT INTO AnimalVaccinationEvent (animalID, vaccineID, dateGiven, vetID) VALUES (4, 4, TO_DATE('2024-04-25', 'YYYY-MM-DD'), 4);
INSERT INTO AnimalVaccinationEvent (animalID, vaccineID, dateGiven, vetID) VALUES (5, 5, TO_DATE('2024-05-30', 'YYYY-MM-DD'), 5);

-- Feeding Events
INSERT INTO FeedingEvent (eventID, volunteerID, notes, eventDate) VALUES (1, 1, 'Fed Rex in UBC', DATE '2025-08-01');
INSERT INTO AnimalFedBy (eventID, animalID) VALUES (1, 1);

INSERT INTO FeedingEvent (eventID, volunteerID, notes, eventDate) VALUES (2, 1, 'Fed Whiskers in Downtown', DATE '2025-08-02');
INSERT INTO AnimalFedBy (eventID, animalID) VALUES (2, 3);

INSERT INTO FeedingEvent (eventID, volunteerID, notes, eventDate) VALUES (3, 2, 'Fed Buddy in Presidio', DATE '2025-08-01');
INSERT INTO AnimalFedBy (eventID, animalID) VALUES (3, 2);

INSERT INTO FeedingEvent (eventID, volunteerID, notes, eventDate) VALUES (4, 2, 'Fed Whiskers in Downtown too', DATE '2025-08-03');
INSERT INTO AnimalFedBy (eventID, animalID) VALUES (4, 3);

-- Additional Events (fixed eventID values)
INSERT INTO FeedingEvent (eventID, volunteerID, notes, eventDate) VALUES (6, 3, 'Gave food to injured pup', TO_DATE('2024-10-12', 'YYYY-MM-DD'));
INSERT INTO AnimalFedBy (eventID, animalID) VALUES (6, 5);

INSERT INTO FeedingEvent (eventID, volunteerID, notes, eventDate) VALUES (7, 4, 'Refilled water bowls across 3 spots', TO_DATE('2024-11-03', 'YYYY-MM-DD'));
INSERT INTO AnimalFedBy (eventID, animalID) VALUES (7, 1);

INSERT INTO FeedingEvent (eventID, volunteerID, notes, eventDate) VALUES (8, 5, 'Fed kittens under bus stop', TO_DATE('2024-12-20', 'YYYY-MM-DD'));
INSERT INTO AnimalFedBy (eventID, animalID) VALUES (8, 3);

-- Communities
INSERT INTO Community (plusCode, name, description) VALUES ('7V9V+XM', 'UBC Animals', 'Animal care group for UBC area');
INSERT INTO Community (plusCode, name, description) VALUES ('7V99+QC', 'Downtown Care', 'Volunteers helping stray animals in Downtown');
INSERT INTO Community (plusCode, name, description) VALUES ('849VQJ76+3W', 'Presidio Pack', 'Dog care community in Presidio');

-- Community Mappings
INSERT INTO VolunteerCommunityMapping (volunteerID, communityID) VALUES (1, 1);
INSERT INTO VolunteerCommunityMapping (volunteerID, communityID) VALUES (1, 2);
INSERT INTO VolunteerCommunityMapping (volunteerID, communityID) VALUES (2, 2);
INSERT INTO VolunteerCommunityMapping (volunteerID, communityID) VALUES (2, 3);

-- Volunteer Location Mappings
INSERT INTO VolunteerLocationMapping (volunteerID, plusCode) VALUES (1, '7V9V+XM');
INSERT INTO VolunteerLocationMapping (volunteerID, plusCode) VALUES (1, '7V99+QC');
INSERT INTO VolunteerLocationMapping (volunteerID, plusCode) VALUES (2, '849VQJ76+3W');
INSERT INTO VolunteerLocationMapping (volunteerID, plusCode) VALUES (2, '7V99+QC');
INSERT INTO VolunteerLocationMapping (volunteerID, plusCode) VALUES (3, '4RRH46MQ+X4');
INSERT INTO VolunteerLocationMapping (volunteerID, plusCode) VALUES (4, '9F4MGC65+6X');
INSERT INTO VolunteerLocationMapping (volunteerID, plusCode) VALUES (5, '76F2CRV5+XW');

COMMIT;
