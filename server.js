const express = require("express");
const path = require("path");
const axios = require("axios");
const cors = require("cors");

const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors());
app.use(express.static(path.join(__dirname, "public")));

// Set GOOGLE_SCRIPT_URL in your environment (e.g., Render / Railway) to save to Google Sheets.
// Note: The previous hardcoded Google Apps Script URL returned HTTP 403 Forbidden.
// When GOOGLE_SCRIPT_URL is unset or unreachable, the server uses in-memory demo storage.
const GOOGLE_SCRIPT_URL = process.env.GOOGLE_SCRIPT_URL || "";

// In-memory store for dummy quiz / local testing mode
const demoSubmissions = new Map();
const demoCheatLogs = [];
let demoFallbackActive = !GOOGLE_SCRIPT_URL;

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

async function postToGoogleScript(payload) {
  if (!GOOGLE_SCRIPT_URL) {
    throw new Error("GOOGLE_SCRIPT_URL is not configured");
  }
  return axios.post(GOOGLE_SCRIPT_URL, payload, { timeout: 8000 });
}

app.get("/health", (_req, res) => {
  res.json({ ok: true, demoMode: demoFallbackActive });
});

app.get("/status", (_req, res) => {
  res.json({
    demoMode: demoFallbackActive,
    googleSheetConfigured: Boolean(GOOGLE_SCRIPT_URL),
  });
});

// Check if email has already attempted the quiz
app.post("/check-email", async (req, res) => {
  const email = normalizeEmail(req.body.email);
  if (!email) {
    return res.status(400).json({ error: "Email is required." });
  }

  if (GOOGLE_SCRIPT_URL && !demoFallbackActive) {
    try {
      const response = await postToGoogleScript({ email });
      return res.json({ ...response.data, demoMode: false });
    } catch (error) {
      console.warn(
        "Google Apps Script /check-email failed, falling back to demo mode:",
        error.message
      );
      demoFallbackActive = true;
    }
  }

  return res.json({
    exists: demoSubmissions.has(email),
    demoMode: true,
  });
});

// Submit quiz answers
app.post("/submit", async (req, res) => {
  const { name, branch, year, email, answers, score, total } = req.body;
  const normalizedEmail = normalizeEmail(email);

  if (!name || !branch || !year || !normalizedEmail || !Array.isArray(answers)) {
    return res.status(400).json({ error: "Missing required fields." });
  }

  if (GOOGLE_SCRIPT_URL && !demoFallbackActive) {
    try {
      const response = await postToGoogleScript({
        name,
        branch,
        year,
        email: normalizedEmail,
        answers,
        cheating: false,
      });
      console.log("Submitted to Google Sheet:", response.status);
      return res.status(200).json({
        message: "Submitted successfully",
        demoMode: false,
      });
    } catch (err) {
      console.warn(
        "Google Apps Script /submit failed, falling back to demo mode:",
        err.message
      );
      demoFallbackActive = true;
    }
  }

  if (demoSubmissions.has(normalizedEmail)) {
    return res.status(409).json({
      error: "This email has already submitted the quiz.",
      demoMode: true,
    });
  }

  const record = {
    name: String(name).trim(),
    branch: String(branch).trim(),
    year: String(year).trim(),
    email: normalizedEmail,
    answers,
    score: typeof score === "number" ? score : null,
    total: typeof total === "number" ? total : null,
    submittedAt: new Date().toISOString(),
  };
  demoSubmissions.set(normalizedEmail, record);
  console.log("Demo submission saved:", record);

  return res.status(200).json({
    message: "Submitted successfully (demo mode)",
    demoMode: true,
  });
});

// Report tab switching / cheating event
app.post("/cheat", async (req, res) => {
  const { name, email, reason } = req.body;
  const normalizedEmail = normalizeEmail(email);

  if (GOOGLE_SCRIPT_URL && !demoFallbackActive) {
    try {
      await postToGoogleScript({
        name,
        email: normalizedEmail,
        cheating: true,
        reason,
      });
      return res.status(200).json({
        message: "Cheating reported",
        demoMode: false,
      });
    } catch (err) {
      console.warn(
        "Google Apps Script /cheat failed, falling back to demo mode:",
        err.message
      );
      demoFallbackActive = true;
    }
  }

  const entry = {
    name: String(name || "").trim(),
    email: normalizedEmail,
    reason: String(reason || "Tab switched or minimized"),
    timestamp: new Date().toISOString(),
  };
  demoCheatLogs.push(entry);
  console.log("Demo cheating event logged:", entry);

  return res.status(200).json({
    message: "Cheating reported (demo mode)",
    demoMode: true,
  });
});

// View in-memory submissions in demo mode only (for local testing)
app.get("/submissions", (_req, res) => {
  if (!demoFallbackActive) {
    return res.status(403).json({
      error: "Submissions endpoint is only available in demo mode.",
    });
  }
  return res.json({
    demoMode: true,
    count: demoSubmissions.size,
    submissions: Array.from(demoSubmissions.values()),
    cheatLogs: demoCheatLogs,
  });
});

app.get("/home", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  if (demoFallbackActive) {
    console.log(
      "Running in DEMO MODE (in-memory storage). Set GOOGLE_SCRIPT_URL to connect Google Sheets."
    );
  }
});
