// Creates (or resets) the admin account with a properly bcrypt-hashed password.
// Run with: npm run seed:admin   (after schema.sql has been imported)
require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('../config/db');

async function seedAdmin() {
  const username = process.env.ADMIN_USERNAME || 'admin';
  const password = process.env.ADMIN_PASSWORD || 'admin123';
  const fullName = process.env.ADMIN_NAME || 'System Administrator';
  const email = process.env.ADMIN_EMAIL || 'admin@bloodbank.org';

  const hash = await bcrypt.hash(password, 10);

  const [existing] = await pool.query('SELECT Admin_ID FROM Admin WHERE Username = ?', [username]);

  if (existing.length > 0) {
    await pool.query('UPDATE Admin SET Password_Hash = ?, Full_Name = ?, Email = ? WHERE Username = ?',
      [hash, fullName, email, username]);
    console.log(`Admin "${username}" password reset successfully.`);
  } else {
    await pool.query(
      'INSERT INTO Admin (Username, Password_Hash, Full_Name, Email) VALUES (?, ?, ?, ?)',
      [username, hash, fullName, email]
    );
    console.log(`Admin "${username}" created successfully.`);
  }

  console.log(`You can now log in with username: ${username} / password: ${password}`);
  process.exit(0);
}

seedAdmin().catch((err) => {
  console.error('Failed to seed admin:', err);
  process.exit(1);
});
