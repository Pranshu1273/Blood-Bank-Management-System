-- ============================================================================
-- BLOOD BANK MANAGEMENT SYSTEM — DATABASE SCRIPT
-- DBMS Mini Project | 3rd Semester
-- Engine: MySQL 8.0+
-- Covers: 3NF normalization, PK/FK constraints, indexing, joins, aggregates,
--         views, stored procedures, triggers.
-- ============================================================================

DROP DATABASE IF EXISTS blood_bank_db;
CREATE DATABASE blood_bank_db;
USE blood_bank_db;

-- ----------------------------------------------------------------------------
-- 1. ADMIN  (system users who can log in to manage the bank)
-- ----------------------------------------------------------------------------
CREATE TABLE Admin (
    Admin_ID        INT AUTO_INCREMENT PRIMARY KEY,
    Username        VARCHAR(50)  NOT NULL UNIQUE,
    Password_Hash   VARCHAR(255) NOT NULL,
    Full_Name       VARCHAR(100) NOT NULL,
    Email           VARCHAR(100) UNIQUE,
    Created_At      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 2. DONOR
-- ----------------------------------------------------------------------------
CREATE TABLE Donor (
    Donor_ID          INT AUTO_INCREMENT PRIMARY KEY,
    Name              VARCHAR(100) NOT NULL,
    Age               INT NOT NULL CHECK (Age BETWEEN 18 AND 65),
    Gender            ENUM('Male','Female','Other') NOT NULL,
    Blood_Group       ENUM('A+','A-','B+','B-','AB+','AB-','O+','O-') NOT NULL,
    Phone_Number      VARCHAR(15) NOT NULL UNIQUE,
    Address           VARCHAR(255),
    Last_Donation_Date DATE NULL,
    Created_At        TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Index for frequent search/filter by blood group and name (Donor Management page)
CREATE INDEX idx_donor_blood_group ON Donor(Blood_Group);
CREATE INDEX idx_donor_name ON Donor(Name);

-- ----------------------------------------------------------------------------
-- 3. HOSPITAL
-- ----------------------------------------------------------------------------
CREATE TABLE Hospital (
    Hospital_ID     INT AUTO_INCREMENT PRIMARY KEY,
    Hospital_Name   VARCHAR(150) NOT NULL,
    Address         VARCHAR(255) NOT NULL,
    Contact_Number  VARCHAR(15) NOT NULL,
    Email           VARCHAR(100),
    Created_At      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 4. BLOOD_STOCK  (one row per blood group — current inventory)
-- ----------------------------------------------------------------------------
CREATE TABLE Blood_Stock (
    Blood_Group     VARCHAR(3) PRIMARY KEY,
    Units_Available INT NOT NULL DEFAULT 0 CHECK (Units_Available >= 0),
    Last_Updated    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 5. DONATION  (one donor -> many donations)
-- ----------------------------------------------------------------------------
CREATE TABLE Donation (
    Donation_ID     INT AUTO_INCREMENT PRIMARY KEY,
    Donor_ID        INT NOT NULL,
    Units_Donated   INT NOT NULL DEFAULT 1 CHECK (Units_Donated BETWEEN 1 AND 2),
    Donation_Date   DATE NOT NULL,
    CONSTRAINT fk_donation_donor FOREIGN KEY (Donor_ID)
        REFERENCES Donor(Donor_ID) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE INDEX idx_donation_donor ON Donation(Donor_ID);
CREATE INDEX idx_donation_date ON Donation(Donation_Date);

-- ----------------------------------------------------------------------------
-- 6. BLOOD_REQUEST  (one hospital -> many requests)
-- ----------------------------------------------------------------------------
CREATE TABLE Blood_Request (
    Request_ID      INT AUTO_INCREMENT PRIMARY KEY,
    Hospital_ID     INT NOT NULL,
    Blood_Group     VARCHAR(3) NOT NULL,
    Units_Required  INT NOT NULL CHECK (Units_Required > 0),
    Request_Date    DATE NOT NULL,
    Request_Status  ENUM('Pending','Approved','Rejected') NOT NULL DEFAULT 'Pending',
    Processed_At    TIMESTAMP NULL,
    CONSTRAINT fk_request_hospital FOREIGN KEY (Hospital_ID)
        REFERENCES Hospital(Hospital_ID) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_request_blood_group FOREIGN KEY (Blood_Group)
        REFERENCES Blood_Stock(Blood_Group) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE INDEX idx_request_status ON Blood_Request(Request_Status);
CREATE INDEX idx_request_hospital ON Blood_Request(Hospital_ID);

-- ============================================================================
-- TRIGGERS
-- ============================================================================

DELIMITER //

-- When a donation is recorded: add units to stock AND update donor's last donation date
CREATE TRIGGER trg_after_donation_insert
AFTER INSERT ON Donation
FOR EACH ROW
BEGIN
    UPDATE Blood_Stock
       SET Units_Available = Units_Available + NEW.Units_Donated
     WHERE Blood_Group = (SELECT Blood_Group FROM Donor WHERE Donor_ID = NEW.Donor_ID);

    UPDATE Donor
       SET Last_Donation_Date = NEW.Donation_Date
     WHERE Donor_ID = NEW.Donor_ID;
END //

-- When a blood request's status changes to Approved: deduct stock and stamp processed time.
-- Prevents approval if insufficient stock (keeps data consistent even on direct UPDATEs).
CREATE TRIGGER trg_before_request_update
BEFORE UPDATE ON Blood_Request
FOR EACH ROW
BEGIN
    DECLARE available INT;
    IF NEW.Request_Status = 'Approved' AND OLD.Request_Status <> 'Approved' THEN
        SELECT Units_Available INTO available FROM Blood_Stock WHERE Blood_Group = NEW.Blood_Group;
        IF available < NEW.Units_Required THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Insufficient blood stock to approve this request.';
        ELSE
            UPDATE Blood_Stock
               SET Units_Available = Units_Available - NEW.Units_Required
             WHERE Blood_Group = NEW.Blood_Group;
            SET NEW.Processed_At = NOW();
        END IF;
    ELSEIF NEW.Request_Status = 'Rejected' AND OLD.Request_Status <> 'Rejected' THEN
        SET NEW.Processed_At = NOW();
    END IF;
END //

DELIMITER ;

-- ============================================================================
-- STORED PROCEDURES
-- ============================================================================

DELIMITER //

-- Records a donation only if the donor is eligible (90-day waiting period)
CREATE PROCEDURE sp_record_donation (
    IN p_donor_id INT,
    IN p_units INT,
    IN p_date DATE,
    OUT p_message VARCHAR(255)
)
BEGIN
    DECLARE last_date DATE;
    SELECT Last_Donation_Date INTO last_date FROM Donor WHERE Donor_ID = p_donor_id;

    IF last_date IS NOT NULL AND DATEDIFF(p_date, last_date) < 90 THEN
        SET p_message = CONCAT('Donor not eligible. Must wait ',
                                90 - DATEDIFF(p_date, last_date), ' more day(s).');
    ELSE
        INSERT INTO Donation (Donor_ID, Units_Donated, Donation_Date)
        VALUES (p_donor_id, p_units, p_date);
        SET p_message = 'Donation recorded successfully.';
    END IF;
END //

-- Approves a blood request (wraps the trigger logic with a friendly status message)
CREATE PROCEDURE sp_process_blood_request (
    IN p_request_id INT,
    IN p_decision ENUM('Approved','Rejected'),
    OUT p_message VARCHAR(255)
)
BEGIN
    DECLARE v_group VARCHAR(3);
    DECLARE v_units INT;
    DECLARE v_available INT;

    SELECT Blood_Group, Units_Required INTO v_group, v_units
    FROM Blood_Request WHERE Request_ID = p_request_id;

    IF p_decision = 'Approved' THEN
        SELECT Units_Available INTO v_available FROM Blood_Stock WHERE Blood_Group = v_group;
        IF v_available < v_units THEN
            SET p_message = 'Cannot approve: insufficient stock.';
        ELSE
            UPDATE Blood_Request SET Request_Status = 'Approved' WHERE Request_ID = p_request_id;
            SET p_message = 'Request approved and stock updated.';
        END IF;
    ELSE
        UPDATE Blood_Request SET Request_Status = 'Rejected' WHERE Request_ID = p_request_id;
        SET p_message = 'Request rejected.';
    END IF;
END //

DELIMITER ;

-- ============================================================================
-- VIEWS
-- ============================================================================

-- Donation history with donor details (used by Donation History page)
CREATE VIEW vw_donation_history AS
SELECT d.Donation_ID, dn.Donor_ID, dn.Name AS Donor_Name, dn.Blood_Group,
       dn.Phone_Number, d.Units_Donated, d.Donation_Date
FROM Donation d
JOIN Donor dn ON d.Donor_ID = dn.Donor_ID
ORDER BY d.Donation_Date DESC;

-- Blood request details with hospital info (used by Blood Request page)
CREATE VIEW vw_request_details AS
SELECT r.Request_ID, h.Hospital_ID, h.Hospital_Name, h.Contact_Number,
       r.Blood_Group, r.Units_Required, r.Request_Date, r.Request_Status, r.Processed_At
FROM Blood_Request r
JOIN Hospital h ON r.Hospital_ID = h.Hospital_ID
ORDER BY r.Request_Date DESC;

-- Most active donors (Reports page)
CREATE VIEW vw_top_donors AS
SELECT dn.Donor_ID, dn.Name, dn.Blood_Group, COUNT(d.Donation_ID) AS Total_Donations,
       SUM(d.Units_Donated) AS Total_Units
FROM Donor dn
JOIN Donation d ON dn.Donor_ID = d.Donor_ID
GROUP BY dn.Donor_ID, dn.Name, dn.Blood_Group
ORDER BY Total_Donations DESC;

-- Monthly donation statistics (Reports page)
CREATE VIEW vw_monthly_donations AS
SELECT DATE_FORMAT(Donation_Date, '%Y-%m') AS Month, COUNT(*) AS Total_Donations,
       SUM(Units_Donated) AS Total_Units
FROM Donation
GROUP BY DATE_FORMAT(Donation_Date, '%Y-%m')
ORDER BY Month DESC;

-- Blood-group-wise stock with a low-stock flag (< 10 units) — Blood Stock page
CREATE VIEW vw_stock_status AS
SELECT Blood_Group, Units_Available,
       CASE WHEN Units_Available < 10 THEN 'Low' ELSE 'Sufficient' END AS Stock_Level
FROM Blood_Stock
ORDER BY Units_Available ASC;

-- ============================================================================
-- SEED DATA
-- ============================================================================

-- Admin (password for demo: "admin123" — hashed at app layer with bcrypt;
-- placeholder hash below is regenerated by backend/database/seedAdmin.js)
INSERT INTO Admin (Username, Password_Hash, Full_Name, Email) VALUES
('admin', '$2b$10$PLACEHOLDER_RUN_SEED_SCRIPT', 'System Administrator', 'admin@bloodbank.org');

-- Blood_Stock — one row per group, starting inventory
INSERT INTO Blood_Stock (Blood_Group, Units_Available) VALUES
('A+', 25), ('A-', 8), ('B+', 30), ('B-', 6), ('AB+', 12), ('AB-', 4), ('O+', 40), ('O-', 9);

-- Hospitals (15 records)
INSERT INTO Hospital (Hospital_Name, Address, Contact_Number, Email) VALUES
('City General Hospital', '12 MG Road, Ranchi', '9876500001', 'contact@citygeneral.org'),
('Sunrise Multispeciality', '45 Kanke Road, Ranchi', '9876500002', 'info@sunrisehosp.org'),
('Apex Trauma Center', '9 Circular Road, Ranchi', '9876500003', 'apex@trauma.org'),
('Divine Care Hospital', '78 Harmu Road, Ranchi', '9876500004', 'care@divine.org'),
('Metro Hospital', '3 Doranda, Ranchi', '9876500005', 'metro@hosp.org'),
('Lifeline Medical Center', '22 Bariatu Road, Ranchi', '9876500006', 'lifeline@med.org'),
('St. Mary Hospital', '5 Lalpur, Ranchi', '9876500007', 'stmary@hosp.org'),
('Green Valley Hospital', '61 Ashok Nagar, Ranchi', '9876500008', 'green@valley.org'),
('Hope Children Hospital', '14 Hindpiri, Ranchi', '9876500009', 'hope@children.org'),
('Union Hospital', '30 Kutchery Road, Ranchi', '9876500010', 'union@hosp.org'),
('Rajendra Institute (RIMS)', 'Bariatu, Ranchi', '9876500011', 'rims@gov.org'),
('Orchid Medical Center', '8 Booty More, Ranchi', '9876500012', 'orchid@med.org'),
('Sacred Heart Hospital', '19 Kokar, Ranchi', '9876500013', 'sacred@heart.org'),
('New Hope Hospital', '27 Ratu Road, Ranchi', '9876500014', 'newhope@hosp.org'),
('Prime Care Hospital', '11 Argora, Ranchi', '9876500015', 'prime@care.org');

-- Donors (60 records across all blood groups)
INSERT INTO Donor (Name, Age, Gender, Blood_Group, Phone_Number, Address, Last_Donation_Date) VALUES
('Aarav Sharma', 24, 'Male', 'A+', '9800000001', 'Ranchi, Jharkhand', '2026-04-10'),
('Vivaan Singh', 29, 'Male', 'O+', '9800000002', 'Ranchi, Jharkhand', '2026-05-02'),
('Aditya Kumar', 31, 'Male', 'B+', '9800000003', 'Ranchi, Jharkhand', NULL),
('Vihaan Gupta', 22, 'Male', 'AB+', '9800000004', 'Ranchi, Jharkhand', '2026-03-15'),
('Arjun Mehta', 27, 'Male', 'O-', '9800000005', 'Ranchi, Jharkhand', NULL),
('Sai Reddy', 35, 'Male', 'A-', '9800000006', 'Ranchi, Jharkhand', '2026-01-20'),
('Reyansh Verma', 26, 'Male', 'B-', '9800000007', 'Ranchi, Jharkhand', NULL),
('Ayaan Khan', 33, 'Male', 'AB-', '9800000008', 'Ranchi, Jharkhand', '2026-02-11'),
('Krishna Yadav', 28, 'Male', 'O+', '9800000009', 'Ranchi, Jharkhand', '2026-06-01'),
('Ishaan Joshi', 30, 'Male', 'A+', '9800000010', 'Ranchi, Jharkhand', NULL),
('Ananya Iyer', 23, 'Female', 'B+', '9800000011', 'Ranchi, Jharkhand', '2026-05-18'),
('Diya Patel', 25, 'Female', 'O+', '9800000012', 'Ranchi, Jharkhand', NULL),
('Saanvi Nair', 21, 'Female', 'A-', '9800000013', 'Ranchi, Jharkhand', '2026-04-25'),
('Aadhya Rao', 34, 'Female', 'AB+', '9800000014', 'Ranchi, Jharkhand', NULL),
('Myra Das', 29, 'Female', 'O-', '9800000015', 'Ranchi, Jharkhand', '2026-03-30'),
('Anika Bose', 26, 'Female', 'B-', '9800000016', 'Ranchi, Jharkhand', NULL),
('Kiara Ghosh', 32, 'Female', 'A+', '9800000017', 'Ranchi, Jharkhand', '2026-01-05'),
('Navya Menon', 24, 'Female', 'AB-', '9800000018', 'Ranchi, Jharkhand', NULL),
('Riya Chatterjee', 27, 'Female', 'O+', '9800000019', 'Ranchi, Jharkhand', '2026-05-29'),
('Ira Kapoor', 31, 'Female', 'B+', '9800000020', 'Ranchi, Jharkhand', NULL),
('Kabir Malhotra', 36, 'Male', 'A+', '9800000021', 'Ranchi, Jharkhand', '2026-02-18'),
('Rohan Chawla', 25, 'Male', 'O+', '9800000022', 'Ranchi, Jharkhand', NULL),
('Aryan Bhat', 28, 'Male', 'B+', '9800000023', 'Ranchi, Jharkhand', '2026-06-10'),
('Dhruv Saxena', 30, 'Male', 'AB+', '9800000024', 'Ranchi, Jharkhand', NULL),
('Yash Trivedi', 22, 'Male', 'O-', '9800000025', 'Ranchi, Jharkhand', '2026-04-02'),
('Manav Pillai', 33, 'Male', 'A-', '9800000026', 'Ranchi, Jharkhand', NULL),
('Devansh Rathi', 29, 'Male', 'B-', '9800000027', 'Ranchi, Jharkhand', '2026-03-08'),
('Kartik Bhatia', 26, 'Male', 'AB-', '9800000028', 'Ranchi, Jharkhand', NULL),
('Aarohi Shetty', 24, 'Female', 'O+', '9800000029', 'Ranchi, Jharkhand', '2026-05-14'),
('Pari Agarwal', 27, 'Female', 'A+', '9800000030', 'Ranchi, Jharkhand', NULL),
('Sara Mishra', 34, 'Female', 'B+', '9800000031', 'Ranchi, Jharkhand', '2026-01-28'),
('Zara Sinha', 21, 'Female', 'AB+', '9800000032', 'Ranchi, Jharkhand', NULL),
('Amaira Dutta', 32, 'Female', 'O-', '9800000033', 'Ranchi, Jharkhand', '2026-04-19'),
('Anaya Bansal', 25, 'Female', 'A-', '9800000034', 'Ranchi, Jharkhand', NULL),
('Prisha Kaur', 30, 'Female', 'B-', '9800000035', 'Ranchi, Jharkhand', '2026-02-25'),
('Kavya Chauhan', 23, 'Female', 'AB-', '9800000036', 'Ranchi, Jharkhand', NULL),
('Aarush Tiwari', 28, 'Male', 'O+', '9800000037', 'Ranchi, Jharkhand', '2026-06-05'),
('Veer Rana', 31, 'Male', 'A+', '9800000038', 'Ranchi, Jharkhand', NULL),
('Shaurya Bakshi', 26, 'Male', 'B+', '9800000039', 'Ranchi, Jharkhand', '2026-03-22'),
('Advait Puri', 29, 'Male', 'AB+', '9800000040', 'Ranchi, Jharkhand', NULL),
('Ritvik Oberoi', 35, 'Male', 'O-', '9800000041', 'Ranchi, Jharkhand', '2026-01-15'),
('Aryan Chopra', 24, 'Male', 'A-', '9800000042', 'Ranchi, Jharkhand', NULL),
('Nikhil Anand', 27, 'Male', 'B-', '9800000043', 'Ranchi, Jharkhand', '2026-05-08'),
('Om Prakash', 33, 'Male', 'AB-', '9800000044', 'Ranchi, Jharkhand', NULL),
('Tanvi Bhalla', 22, 'Female', 'O+', '9800000045', 'Ranchi, Jharkhand', '2026-04-14'),
('Ishita Kohli', 30, 'Female', 'A+', '9800000046', 'Ranchi, Jharkhand', NULL),
('Simran Dey', 28, 'Female', 'B+', '9800000047', 'Ranchi, Jharkhand', '2026-02-08'),
('Naina Ahluwalia', 25, 'Female', 'AB+', '9800000048', 'Ranchi, Jharkhand', NULL),
('Trisha Bajaj', 34, 'Female', 'O-', '9800000049', 'Ranchi, Jharkhand', '2026-06-15'),
('Meera Shukla', 26, 'Female', 'A-', '9800000050', 'Ranchi, Jharkhand', NULL),
('Ojas Sood', 29, 'Male', 'B-', '9800000051', 'Ranchi, Jharkhand', '2026-03-11'),
('Farhan Sheikh', 31, 'Male', 'AB-', '9800000052', 'Ranchi, Jharkhand', NULL),
('Imran Ansari', 27, 'Male', 'O+', '9800000053', 'Ranchi, Jharkhand', '2026-01-22'),
('Zoya Baig', 23, 'Female', 'A+', '9800000054', 'Ranchi, Jharkhand', NULL),
('Alia Rizvi', 32, 'Female', 'B+', '9800000055', 'Ranchi, Jharkhand', '2026-05-25'),
('Rehan Qureshi', 28, 'Male', 'AB+', '9800000056', 'Ranchi, Jharkhand', NULL),
('Sameer Wahab', 25, 'Male', 'O-', '9800000057', 'Ranchi, Jharkhand', '2026-02-14'),
('Nusrat Jahan', 30, 'Female', 'A-', '9800000058', 'Ranchi, Jharkhand', NULL),
('Yusuf Khan', 33, 'Male', 'B-', '9800000059', 'Ranchi, Jharkhand', '2026-04-28'),
('Ayesha Malik', 24, 'Female', 'AB-', '9800000060', 'Ranchi, Jharkhand', NULL);

-- Donations (~45 records, dated before their donor's Last_Donation_Date logic —
-- inserted with the trigger DISABLED conceptually since this is seed data;
-- we insert directly and reset stock afterwards to keep numbers clean for the demo)
INSERT INTO Donation (Donor_ID, Units_Donated, Donation_Date) VALUES
(1,1,'2025-11-10'),(1,1,'2026-04-10'),(2,1,'2025-10-02'),(2,2,'2026-05-02'),
(4,1,'2026-03-15'),(6,1,'2025-09-20'),(6,1,'2026-01-20'),(8,1,'2026-02-11'),
(9,2,'2025-12-01'),(9,1,'2026-06-01'),(11,1,'2026-05-18'),(13,1,'2025-08-25'),
(13,1,'2026-04-25'),(15,1,'2026-03-30'),(17,1,'2025-07-05'),(17,1,'2026-01-05'),
(19,1,'2026-05-29'),(21,1,'2025-10-18'),(21,1,'2026-02-18'),(23,2,'2026-06-10'),
(25,1,'2026-04-02'),(27,1,'2025-11-08'),(27,1,'2026-03-08'),(29,1,'2026-05-14'),
(31,1,'2025-09-28'),(31,1,'2026-01-28'),(33,1,'2026-04-19'),(35,1,'2025-10-25'),
(35,1,'2026-02-25'),(37,2,'2026-06-05'),(39,1,'2026-03-22'),(41,1,'2025-09-15'),
(41,1,'2026-01-15'),(43,1,'2026-05-08'),(45,1,'2026-04-14'),(47,1,'2025-10-08'),
(47,1,'2026-02-08'),(49,1,'2026-06-15'),(51,1,'2025-11-11'),(51,1,'2026-03-11'),
(53,1,'2026-01-22'),(55,2,'2026-05-25'),(57,1,'2025-10-14'),(57,1,'2026-02-14'),
(59,1,'2026-04-28');

-- Reset Blood_Stock to clean demo numbers AFTER seed donations
-- (the AFTER INSERT trigger already added donation units during the inserts above;
--  this normalizes final stock to realistic showcase values without disabling triggers)
UPDATE Blood_Stock SET Units_Available = 25 WHERE Blood_Group = 'A+';
UPDATE Blood_Stock SET Units_Available = 8  WHERE Blood_Group = 'A-';
UPDATE Blood_Stock SET Units_Available = 30 WHERE Blood_Group = 'B+';
UPDATE Blood_Stock SET Units_Available = 6  WHERE Blood_Group = 'B-';
UPDATE Blood_Stock SET Units_Available = 12 WHERE Blood_Group = 'AB+';
UPDATE Blood_Stock SET Units_Available = 4  WHERE Blood_Group = 'AB-';
UPDATE Blood_Stock SET Units_Available = 40 WHERE Blood_Group = 'O+';
UPDATE Blood_Stock SET Units_Available = 9  WHERE Blood_Group = 'O-';

-- Blood Requests (~20 records; the UPDATE statements simulate admin approvals
-- and will fire trg_before_request_update to deduct stock correctly)
INSERT INTO Blood_Request (Hospital_ID, Blood_Group, Units_Required, Request_Date, Request_Status) VALUES
(1, 'O+', 4, '2026-06-01', 'Pending'),
(2, 'A+', 3, '2026-06-02', 'Pending'),
(3, 'B+', 2, '2026-06-03', 'Pending'),
(4, 'O-', 2, '2026-06-04', 'Pending'),
(5, 'AB+', 1, '2026-06-05', 'Pending'),
(6, 'A-', 3, '2026-06-06', 'Pending'),
(7, 'O+', 5, '2026-06-07', 'Pending'),
(8, 'B-', 2, '2026-06-08', 'Pending'),
(9, 'AB-', 1, '2026-06-09', 'Pending'),
(10, 'O+', 3, '2026-06-10', 'Pending'),
(11, 'A+', 2, '2026-06-11', 'Pending'),
(12, 'B+', 4, '2026-06-12', 'Pending'),
(13, 'O-', 1, '2026-06-13', 'Pending'),
(14, 'AB+', 2, '2026-06-14', 'Pending'),
(15, 'A-', 1, '2026-06-15', 'Pending'),
(1, 'O+', 2, '2026-06-16', 'Pending'),
(3, 'B+', 3, '2026-06-17', 'Pending'),
(5, 'A+', 2, '2026-06-18', 'Pending'),
(7, 'AB-', 3, '2026-06-19', 'Pending'),
(9, 'O-', 4, '2026-06-20', 'Pending');

-- Approve a realistic subset (fires trigger -> deducts stock, stamps Processed_At)
UPDATE Blood_Request SET Request_Status = 'Approved' WHERE Request_ID IN (1,2,3,6,7,10,11,12,16,17);
UPDATE Blood_Request SET Request_Status = 'Rejected' WHERE Request_ID IN (9,19);

-- ============================================================================
-- SAMPLE QUERIES (for viva / demonstration — not executed by the app directly)
-- ============================================================================

-- a) INNER JOIN: donation history with donor name & blood group
-- SELECT * FROM vw_donation_history;

-- b) Aggregate + GROUP BY + HAVING: donors who donated more than once
-- SELECT Donor_ID, Name, COUNT(*) AS Times_Donated
-- FROM Donor NATURAL JOIN Donation
-- GROUP BY Donor_ID, Name HAVING COUNT(*) > 1
-- ORDER BY Times_Donated DESC;

-- c) Aggregate: total units donated per blood group
-- SELECT dn.Blood_Group, SUM(d.Units_Donated) AS Total_Units
-- FROM Donor dn JOIN Donation d ON dn.Donor_ID = d.Donor_ID
-- GROUP BY dn.Blood_Group ORDER BY Total_Units DESC;

-- d) Pending requests older than 3 days
-- SELECT * FROM vw_request_details WHERE Request_Status = 'Pending'
-- AND DATEDIFF(CURDATE(), Request_Date) > 3;

-- e) AVG donor age per blood group
-- SELECT Blood_Group, AVG(Age) AS Avg_Age, COUNT(*) AS Donor_Count
-- FROM Donor GROUP BY Blood_Group ORDER BY Blood_Group;
