
const Database = require("better-sqlite3");

// Create or open the database file
const db = new Database("zeveeo.db");

// Create enquiries table
db.exec(`
    CREATE TABLE IF NOT EXISTS enquiries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        phone TEXT NOT NULL,
        message TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
`);

console.log("ZEVEEO database connected successfully!");

// Export database connection
// Add enquiry status column if it does not already exist
const columns = db.prepare(
    "PRAGMA table_info(enquiries)"
).all();

const statusExists = columns.some(
    column => column.name === "status"
);

if (!statusExists) {
    db.exec(`
        ALTER TABLE enquiries
        ADD COLUMN status TEXT NOT NULL DEFAULT 'New'
    `);
}

console.log("Enquiry status column is ready!");
module.exports = db;
