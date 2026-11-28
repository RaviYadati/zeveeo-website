
require("dotenv").config();

const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_APP_PASSWORD
    }
});


  
async function sendWhatsAppNotification(name, email, phone, message) {
    const url = `https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;

    const response = await fetch(url, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            messaging_product: "whatsapp",
            recipient_type: "individual",
            to: process.env.WHATSAPP_RECIPIENT,
            type: "template",
            template: {
                name: "zeveeo_new_enquiry",
                language: {
                    code: "en"
                },
                components: [
                    {
                        type: "body",
                        parameters: [
                            { type: "text", text: name },
                            { type: "text", text: email },
                            { type: "text", text: phone },
                            { type: "text", text: message }
                        ]
                    }
                ]
            }
        })
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(JSON.stringify(data));
    }

    return data;
}



const express = require("express");
const cors = require("cors");
const session = require("express-session");
const bcrypt = require("bcrypt");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const path = require("path");
const db = require("./database");

const app = express();
const PORT = process.env.PORT || 3000;

if (!process.env.SESSION_SECRET ||
    !process.env.ADMIN_USERNAME ||
    !process.env.ADMIN_PASSWORD) {
    throw new Error("Missing required settings in .env");
}

// Hash the configured admin password for comparison
const adminPasswordHash = bcrypt.hashSync(
    process.env.ADMIN_PASSWORD,
    12
);

app.use(helmet({
    // We'll configure a stricter CSP when moving inline styles/scripts
    // into separate files.
    contentSecurityPolicy: false
}));

app.use(express.json({ limit: "10kb" }));
// Serve public website assets safely
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "..", "index.html"));
});

app.get("/style.css", (req, res) => {
    res.sendFile(path.join(__dirname, "..", "style.css"));
});

app.get("/script.js", (req, res) => {
    res.sendFile(path.join(__dirname, "..", "script.js"));
});

app.use("/images", express.static(path.join(__dirname, "..", "images")));
app.use(cors());

// Session configuration for local development
app.use(session({
    name: "zeveeo.admin.sid",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: "strict",
        secure: process.env.NODE_ENV === "production",
        maxAge: 30 * 60 * 1000
    }
}));

// Login rate limiter
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        status: "error",
        message: "Too many login attempts. Try again later."
    }
});

// Authentication middleware
function requireAdmin(req, res, next) {
    if (req.session && req.session.isAdmin) {
        return next();
    }

    return res.status(401).json({
        status: "error",
        message: "Please log in as administrator."
    });
}

// Public website routes

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "..", "index.html"));
});
app.get("/api/health", (req, res) => {
    res.json({
        status: "success",
        message: "Backend is healthy"
    });
});

// Admin login page
app.get("/admin", (req, res) => {
    res.sendFile(path.join(__dirname, "admin.html"));
});

// Admin login API
app.post("/api/admin/login", loginLimiter, async (req, res) => {
    const { username, password } = req.body;

    if (
        typeof username !== "string" ||
        typeof password !== "string"
    ) {
        return res.status(400).json({
            status: "error",
            message: "Username and password are required."
        });
    }

    const validUsername =
        username === process.env.ADMIN_USERNAME;

    const validPassword = await bcrypt.compare(
        password,
        adminPasswordHash
    );

    if (!validUsername || !validPassword) {
        return res.status(401).json({
            status: "error",
            message: "Invalid username or password."
        });
    }

    // Regenerate session after successful login
    req.session.regenerate((error) => {
        if (error) {
            return res.status(500).json({
                status: "error",
                message: "Unable to create login session."
            });
        }

        req.session.isAdmin = true;
        req.session.username = username;

        req.session.save((saveError) => {
            if (saveError) {
                return res.status(500).json({
                    status: "error",
                    message: "Unable to save login session."
                });
            }

            res.json({
                status: "success",
                message: "Login successful."
            });
        });
    });
});

// Check current admin session
app.get("/api/admin/me", requireAdmin, (req, res) => {
    res.json({
        status: "success",
        username: req.session.username
    });
});

// Admin dashboard page
app.get("/admin/dashboard", requireAdmin, (req, res) => {
    res.sendFile(
        path.join(__dirname, "admin-dashboard.html")
    );
});

// Admin logout
app.post("/api/admin/logout", requireAdmin, (req, res) => {
    req.session.destroy((error) => {
        if (error) {
            return res.status(500).json({
                status: "error",
                message: "Logout failed."
            });
        }

        res.clearCookie("zeveeo.admin.sid", {
            httpOnly: true,
            sameSite: "strict",
            secure: process.env.NODE_ENV === "production"
        });

        res.json({
            status: "success",
            message: "Logged out successfully."
        });
    });
});

// Save customer enquiry
const insertEnquiry = db.prepare(`
    INSERT INTO enquiries (name, email, phone, message)
    VALUES (?, ?, ?, ?)
`);

app.post("/api/enquiries", async (req, res) => {
    const { name, email, phone, message } = req.body;

    if (
        typeof name !== "string" ||
        typeof email !== "string" ||
        typeof phone !== "string" ||
        typeof message !== "string" ||
        !name.trim() ||
        !email.trim() ||
        !phone.trim() ||
        !message.trim() ||
        name.length > 100 ||
        email.length > 254 ||
        phone.length > 30 ||
        message.length > 3000 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
        return res.status(400).json({
            status: "error",
            message: "Please provide valid enquiry details."
        });
    }

    try {
        const result = insertEnquiry.run(
            name.trim(),
            email.trim(),
            phone.trim(),
            message.trim()
        );

try {
    await transporter.sendMail({
        from: process.env.SMTP_USER,
        to: process.env.NOTIFICATION_EMAIL,
        subject: "New Customer Enquiry - ZEVEEO DIGITAL",
        text: `
New customer enquiry received!

Name: ${name}
Email: ${email}
Phone: ${phone}

Message:
${message}

Enquiry ID: ${result.lastInsertRowid}
        `
    });

    console.log("Enquiry notification email sent successfully.");

} catch (emailError) {
    console.error("Email notification failed:", emailError.message);
}


try {
    await sendWhatsAppNotification(
        name.trim(),
        email.trim(),
        phone.trim(),
        message.trim()
    );

    console.log("WhatsApp notification sent successfully.");
} catch (whatsappError) {
    console.error("WhatsApp notification failed:", whatsappError.message);
}


        res.status(201).json({
            status: "success",
            message: "Your enquiry has been saved successfully!",
            enquiryId: result.lastInsertRowid
        });

    } catch (error) {
        console.error("Database error:", error);

        res.status(500).json({
            status: "error",
            message: "Unable to save enquiry."
        });
    }
});

// Private enquiry list — login required
app.get("/api/enquiries", requireAdmin, (req, res) => {
    const enquiries = db.prepare(`
        SELECT * FROM enquiries ORDER BY id DESC
    `).all();

    res.json(enquiries);
});
// Update customer enquiry status - Admin only
app.patch("/api/enquiries/:id/status", requireAdmin, (req, res) => {
    const enquiryId = Number(req.params.id);
    const { status } = req.body;

    const allowedStatuses = [
        "New",
        "Contacted",
        "Follow-up",
        "Converted",
        "Not Interested"
    ];

    if (
        !Number.isInteger(enquiryId) ||
        enquiryId < 1 ||
        !allowedStatuses.includes(status)
    ) {
        return res.status(400).json({
            status: "error",
            message: "Invalid enquiry ID or status."
        });
    }

    const result = db.prepare(`
        UPDATE enquiries
        SET status = ?
        WHERE id = ?
    `).run(status, enquiryId);

    if (result.changes === 0) {
        return res.status(404).json({
            status: "error",
            message: "Enquiry not found."
        });
    }

    res.json({
        status: "success",
        message: "Enquiry status updated successfully."
    });
});

app.listen(PORT, () => {
    console.log("ZEVEEO database connected successfully!");
    console.log(`Server running at http://localhost:${PORT}`);
});
