-- this file:
-- 0. drops all existing tables 
-- 1. creates all the tables for the project
-- 2. inserts some initial data into the tables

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
    volunteerID INTEGER PRIMARY KEY,
    name VARCHAR2(50) NOT NULL,
    phone VARCHAR2(20) UNIQUE
);

CREATE TABLE Vaccine (
    vaccineID INTEGER PRIMARY KEY,
    name VARCHAR2(50) NOT NULL,
    protectsAgainst VARCHAR2(50) NOT NULL
);

CREATE TABLE Community (
    communityID INTEGER PRIMARY KEY,
    plusCode VARCHAR2(15) NOT NULL,
    name VARCHAR2(50) NOT NULL,
    description VARCHAR2(500),
    FOREIGN KEY (plusCode) REFERENCES PlusCodeLocation(plusCode)
);

-- Step 2: Animal Tables

CREATE TABLE Animal (
    animalID INTEGER PRIMARY KEY,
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

--- NEEDS TO BE FIXED (data is not stray-centric)
INSERT INTO BreedInfo (breed, description) VALUES
('Labrador', 'Friendly and outgoing, great family dog.');
INSERT INTO BreedInfo (breed, description) VALUES
('Persian', 'Long-haired, quiet temperament, indoor cat.');
INSERT INTO BreedInfo (breed, description) VALUES
('Beagle', 'Energetic and curious scent hound.');
INSERT INTO BreedInfo (breed, description) VALUES
('Siamese', 'Vocal and intelligent breed with blue eyes.');
INSERT INTO BreedInfo (breed, description) VALUES
('Pug', 'Small, wrinkled, affectionate companion dog.');
INSERT INTO BreedInfo (breed, description) VALUES
('German Shepherd', 'Loyal, protective, and highly trainable.');
INSERT INTO BreedInfo (breed, description) VALUES
('Bengal', 'Active, sleek, and spotted wild-looking cat.');
INSERT INTO BreedInfo (breed, description) VALUES
('Golden Retriever', 'Smart and friendly, great for families.');
INSERT INTO BreedInfo (breed, description) VALUES
('Maine Coon', 'Large, gentle cat with long thick fur.');
INSERT INTO BreedInfo (breed, description) VALUES
('Ragdoll', 'Laid-back, cuddly, and affectionate breed.');

INSERT INTO ProvinceCountry (province, country) VALUES
('California', 'USA');
INSERT INTO ProvinceCountry (province, country) VALUES
('Maharashtra', 'India');
INSERT INTO ProvinceCountry (province, country) VALUES
('New South Wales', 'Australia');
INSERT INTO ProvinceCountry (province, country) VALUES
('Berlin', 'Germany');
INSERT INTO ProvinceCountry (province, country) VALUES
('Ciudad de Mexico', 'Mexico');

--need to add more locations in one city for groupby functionality
INSERT INTO CityNeighbourhood (city, neighbourhood, province) VALUES
('San Francisco', 'Presidio', 'California');
INSERT INTO CityNeighbourhood (city, neighbourhood, province) VALUES
('Mumbai', 'Colaba', 'Maharashtra');
INSERT INTO CityNeighbourhood (city, neighbourhood, province) VALUES
('Sydney', 'The Rocks', 'New South Wales');
INSERT INTO CityNeighbourhood (city, neighbourhood, province) VALUES
('Berlin', 'Mitte', 'Berlin');
INSERT INTO CityNeighbourhood (city, neighbourhood, province) VALUES
('Mexico City', 'Centro Histórico', 'Ciudad de Mexico');

INSERT INTO PlusCodeLocation (plusCode, city, neighbourhood) VALUES
('849VQJ76+3W', 'San Francisco', 'Presidio');
INSERT INTO PlusCodeLocation (plusCode, city, neighbourhood) VALUES
('7JC5RGR9+52', 'Mumbai', 'Colaba');
INSERT INTO PlusCodeLocation (plusCode, city, neighbourhood) VALUES
('4RRH46MQ+X4', 'Sydney', 'The Rocks');
INSERT INTO PlusCodeLocation (plusCode, city, neighbourhood) VALUES
('9F4MGC65+6X', 'Berlin', 'Mitte');
INSERT INTO PlusCodeLocation (plusCode, city, neighbourhood) VALUES
('76F2CRV5+XW', 'Mexico City', 'Centro Histórico');

INSERT INTO VaccineDosage (vaccineID, dosage) VALUES
(1, 5);
INSERT INTO VaccineDosage (vaccineID, dosage) VALUES
(2, 10);
INSERT INTO VaccineDosage (vaccineID, dosage) VALUES
(3, 7);
INSERT INTO VaccineDosage (vaccineID, dosage) VALUES
(4, 8);
INSERT INTO VaccineDosage (vaccineID, dosage) VALUES
(5, 6);

INSERT INTO Vaccine (vaccineID, name, protectsAgainst) VALUES
(1, 'Rabivax', 'Rabies');
INSERT INTO Vaccine (vaccineID, name, protectsAgainst) VALUES
(2, 'ParvoShield', 'Parvovirus');
INSERT INTO Vaccine (vaccineID, name, protectsAgainst) VALUES
(3, 'DistemVac', 'Distemper');
INSERT INTO Vaccine (vaccineID, name, protectsAgainst) VALUES
(4, 'FelineGuard', 'Feline Leukemia');
INSERT INTO Vaccine (vaccineID, name, protectsAgainst) VALUES
(5, 'CaninePlus', 'Canine Hepatitis');

INSERT INTO Vet (vetID, name, address, phone) VALUES
(1, 'Dr. Smith', '123 Vet Street', '1234567890');
INSERT INTO Vet (vetID, name, address, phone) VALUES
(2, 'Dr. Patel', '456 Animal Ave', '2345678901');
INSERT INTO Vet (vetID, name, address, phone) VALUES
(3, 'Dr. Lee', '789 Pet Blvd', '3456789012');
INSERT INTO Vet (vetID, name, address, phone) VALUES
(4, 'Dr. Müller', '321 Tierstrasse', '4567890123');
INSERT INTO Vet (vetID, name, address, phone) VALUES
(5, 'Dr. Romero', '654 Calle Animal', '5678901234');

INSERT INTO Volunteer (volunteerID, name, phone) VALUES
(1, 'Sayuj', '9991112233');
INSERT INTO Volunteer (volunteerID, name, phone) VALUES
(2, 'Carlos Rivera', '8882223344');
INSERT INTO Volunteer (volunteerID, name, phone) VALUES
(3, 'Yuki Tanaka', '7773334455');
INSERT INTO Volunteer (volunteerID, name, phone) VALUES
(4, 'Hans Meier', '6664445566');
INSERT INTO Volunteer (volunteerID, name, phone) VALUES
(5, 'Lucía Gómez', '5555556677');

INSERT INTO Animal (animalID, breed, name, age, sex, plusCode, animalType) VALUES
(1, 'Labrador', 'Buddy', 4, 'M', '849VQJ76+3W', 'Dog');
INSERT INTO Animal (animalID, breed, name, age, sex, plusCode, animalType) VALUES
(2, 'Persian', 'Luna', 3, 'F', '7JC5RGR9+52', 'Cat');
INSERT INTO Animal (animalID, breed, name, age, sex, plusCode, animalType) VALUES
(3, 'Beagle', 'Charlie', 5, 'M', '4RRH46MQ+X4', 'Dog');
INSERT INTO Animal (animalID, breed, name, age, sex, plusCode, animalType) VALUES
(4, 'Siamese', 'Milo', 2, 'M', '9F4MGC65+6X', 'Cat');
INSERT INTO Animal (animalID, breed, name, age, sex, plusCode, animalType) VALUES
(5, 'Pug', 'Daisy', 6, 'F', '76F2CRV5+XW', 'Dog');
INSERT INTO Animal (animalID, breed, name, age, sex, plusCode, animalType) VALUES
(6, 'German Shepherd', 'Max', 4, 'M', '849VQJ76+3W', 'Dog');
INSERT INTO Animal (animalID, breed, name, age, sex, plusCode, animalType) VALUES
(7, 'Bengal', 'Cleo', 3, 'F', '7JC5RGR9+52', 'Cat');
INSERT INTO Animal (animalID, breed, name, age, sex, plusCode, animalType) VALUES
(8, 'Golden Retriever', 'Bailey', 5, 'F', '4RRH46MQ+X4', 'Dog');
INSERT INTO Animal (animalID, breed, name, age, sex, plusCode, animalType) VALUES
(9, 'Maine Coon', 'Shadow', 2, 'M', '9F4MGC65+6X', 'Cat');
INSERT INTO Animal (animalID, breed, name, age, sex, plusCode, animalType) VALUES
(10, 'Ragdoll', 'Nala', 1, 'F', '76F2CRV5+XW', 'Cat');

INSERT INTO Dog (animalID, isTrained) VALUES
(1, 'Y');
INSERT INTO Dog (animalID, isTrained) VALUES
(3, 'N');
INSERT INTO Dog (animalID, isTrained) VALUES
(5, 'Y');
INSERT INTO Dog (animalID, isTrained) VALUES
(6, 'Y');
INSERT INTO Dog (animalID, isTrained) VALUES
(8, 'N');

INSERT INTO Cat (animalID, isDeclawed, isEarTipped) VALUES
(2, 'N', 'Y');
INSERT INTO Cat (animalID, isDeclawed, isEarTipped) VALUES
(4, 'Y', 'N');
INSERT INTO Cat (animalID, isDeclawed, isEarTipped) VALUES
(7, 'N', 'Y');
INSERT INTO Cat (animalID, isDeclawed, isEarTipped) VALUES
(9, 'Y', 'Y');
INSERT INTO Cat (animalID, isDeclawed, isEarTipped) VALUES
(10, 'N', 'N');

INSERT INTO AnimalVaccinationRecord (recordID, animalID, vaccineID, dateGiven)
VALUES (1, 1, 1, TO_DATE('2024-01-10', 'YYYY-MM-DD'));
INSERT INTO AnimalVaccinationRecord (recordID, animalID, vaccineID, dateGiven)
VALUES (2, 2, 2, TO_DATE('2024-02-15', 'YYYY-MM-DD'));
INSERT INTO AnimalVaccinationRecord (recordID, animalID, vaccineID, dateGiven)
VALUES (3, 3, 3, TO_DATE('2024-03-20', 'YYYY-MM-DD'));
INSERT INTO AnimalVaccinationRecord (recordID, animalID, vaccineID, dateGiven)
VALUES (4, 4, 4, TO_DATE('2024-04-25', 'YYYY-MM-DD'));
INSERT INTO AnimalVaccinationRecord (recordID, animalID, vaccineID, dateGiven)
VALUES (5, 5, 5, TO_DATE('2024-05-30', 'YYYY-MM-DD'));


INSERT INTO AnimalVaccinationEvent (animalID, vaccineID, dateGiven, vetID)
VALUES (1, 1, TO_DATE('2024-01-10', 'YYYY-MM-DD'), 1);
INSERT INTO AnimalVaccinationEvent (animalID, vaccineID, dateGiven, vetID)
VALUES (2, 2, TO_DATE('2024-02-15', 'YYYY-MM-DD'), 2);
INSERT INTO AnimalVaccinationEvent (animalID, vaccineID, dateGiven, vetID)
VALUES (3, 3, TO_DATE('2024-03-20', 'YYYY-MM-DD'), 3);
INSERT INTO AnimalVaccinationEvent (animalID, vaccineID, dateGiven, vetID)
VALUES (4, 4, TO_DATE('2024-04-25', 'YYYY-MM-DD'), 4);
INSERT INTO AnimalVaccinationEvent (animalID, vaccineID, dateGiven, vetID)
VALUES (5, 5, TO_DATE('2024-05-30', 'YYYY-MM-DD'), 5);


INSERT INTO FeedingEvent (eventID, volunteerID, notes, eventDate)
VALUES (1, 1, 'Fed 3 stray dogs near the bridge', TO_DATE('2024-09-15', 'YYYY-MM-DD'));
INSERT INTO FeedingEvent (eventID, volunteerID, notes, eventDate)
VALUES (2, 2, 'Fed 2 cats in the alley', TO_DATE('2024-10-01', 'YYYY-MM-DD'));
INSERT INTO FeedingEvent (eventID, volunteerID, notes, eventDate)
VALUES (3, 3, 'Gave food to injured pup', TO_DATE('2024-10-12', 'YYYY-MM-DD'));
INSERT INTO FeedingEvent (eventID, volunteerID, notes, eventDate)
VALUES (4, 4, 'Refilled water bowls across 3 spots', TO_DATE('2024-11-03', 'YYYY-MM-DD'));
INSERT INTO FeedingEvent (eventID, volunteerID, notes, eventDate)
VALUES (5, 5, 'Fed kittens under bus stop', TO_DATE('2024-12-20', 'YYYY-MM-DD'));


INSERT INTO AnimalFedBy (eventID, animalID) VALUES
(1, 1);
INSERT INTO AnimalFedBy (eventID, animalID) VALUES
(2, 2);
INSERT INTO AnimalFedBy (eventID, animalID) VALUES
(3, 3);
INSERT INTO AnimalFedBy (eventID, animalID) VALUES
(4, 4);
INSERT INTO AnimalFedBy (eventID, animalID) VALUES
(5, 5);

INSERT INTO Community (communityID, plusCode, name, description) VALUES
(1, '849VQJ76+3W', 'Presidio Guardians', 'Volunteers operating around Golden Gate area.');
INSERT INTO Community (communityID, plusCode, name, description) VALUES
(2, '7JC5RGR9+52', 'Colaba Stray Aid', 'Mumbai-based animal rescue group.');
INSERT INTO Community (communityID, plusCode, name, description) VALUES
(3, '4RRH46MQ+X4', 'The Rocks Paws', 'Sydney neighborhood community feeding strays.');
INSERT INTO Community (communityID, plusCode, name, description) VALUES
(4, '9F4MGC65+6X', 'Mitte Animal Watch', 'Berlin stray tracking initiative.');
INSERT INTO Community (communityID, plusCode, name, description) VALUES
(5, '76F2CRV5+XW', 'CDMX Street Care', 'Centro Histórico volunteer network.');

INSERT INTO VolunteerCommunityMapping (volunteerID, communityID) VALUES
(1, 1);
INSERT INTO VolunteerCommunityMapping (volunteerID, communityID) VALUES
(2, 2);
INSERT INTO VolunteerCommunityMapping (volunteerID, communityID) VALUES
(3, 3);
INSERT INTO VolunteerCommunityMapping (volunteerID, communityID) VALUES
(4, 4);
INSERT INTO VolunteerCommunityMapping (volunteerID, communityID) VALUES
(5, 5);

INSERT INTO VolunteerLocationMapping (volunteerID, plusCode) VALUES
(1, '849VQJ76+3W');
INSERT INTO VolunteerLocationMapping (volunteerID, plusCode) VALUES
(2, '7JC5RGR9+52');
INSERT INTO VolunteerLocationMapping (volunteerID, plusCode) VALUES
(3, '4RRH46MQ+X4');
INSERT INTO VolunteerLocationMapping (volunteerID, plusCode) VALUES
(4, '9F4MGC65+6X');
INSERT INTO VolunteerLocationMapping (volunteerID, plusCode) VALUES
(5, '76F2CRV5+XW');
