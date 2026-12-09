
/* =====================================
   AI CODE EXPLAINER - APPLICATION LOGIC
===================================== */

const API = "https://ai-code-explainer-api-zml4.onrender.com/api";

let token = localStorage.getItem("ace_token");
let isRegister = false;

// Elements
const authSection = document.getElementById("authSection");
const appSection = document.getElementById("appSection");
const authForm = document.getElementById("authForm");
const authTitle = document.getElementById("authTitle");
const authSubtitle = document.getElementById("authSubtitle");
const authSubmit = document.getElementById("authSubmit");
const authSwitch = document.getElementById("authSwitch");
const authSwitchText = document.getElementById("authSwitchText");
const authError = document.getElementById("authError");
const nameGroup = document.getElementById("nameGroup");

const explainBtn = document.getElementById("explainBtn");
const copyBtn = document.getElementById("copyBtn");
const codeInput = document.getElementById("code");
const languageSelect = document.getElementById("language");
const levelSelect = document.getElementById("level");

const summaryElement = document.getElementById("summary");
const stepsElement = document.getElementById("steps");
const suggestionsElement = document.getElementById("suggestions");
const errorMessage = document.getElementById("errorMessage");


// API helper
async function apiRequest(path, options = {}) {
    const headers = {
        "Content-Type": "application/json",
        ...(options.headers || {})
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`${API}${path}`, {
        ...options,
        headers
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.detail || data.message || "Request failed");
    }

    return data;
}


// Error messages
function showAuthError(message) {
    authError.textContent = message;
    authError.hidden = false;
}

function clearAuthError() {
    authError.textContent = "";
    authError.hidden = true;
}

function showError(message) {
    errorMessage.textContent = message;
    errorMessage.hidden = false;
}

function clearError() {
    errorMessage.textContent = "";
    errorMessage.hidden = true;
}


// Switch Login / Register
authSwitch.addEventListener("click", () => {
    isRegister = !isRegister;
    clearAuthError();

    authTitle.textContent = isRegister ? "Create Account" : "Welcome Back";
    authSubtitle.textContent = isRegister
        ? "Create your account to get started."
        : "Sign in to continue to your workspace.";

    authSubmit.textContent = isRegister ? "Register" : "Login";
    authSwitchText.textContent = isRegister
        ? "Already have an account?"
        : "Don't have an account?";

    authSwitch.textContent = isRegister ? "Login" : "Create Account";
    nameGroup.hidden = !isRegister;
    document.getElementById("authName").required = isRegister;
});


// Login / Register submit
authForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearAuthError();

    const email = document.getElementById("authEmail").value.trim();
    const password = document.getElementById("authPassword").value;
    const name = document.getElementById("authName").value.trim();

    if (isRegister && !name) {
        showAuthError("Please enter your name.");
        return;
    }

    authSubmit.disabled = true;
    authSubmit.textContent = "Please wait...";

    try {
        const endpoint = isRegister ? "/auth/register" : "/auth/login";

        const body = isRegister
            ? { name, email, password }
            : { email, password };

        const data = await apiRequest(endpoint, {
            method: "POST",
            body: JSON.stringify(body)
        });

        token = data.access_token;
        localStorage.setItem("ace_token", token);

        await openApplication();

    } catch (error) {
        showAuthError(error.message);
    } finally {
        authSubmit.disabled = false;
        authSubmit.textContent = isRegister ? "Register" : "Login";
    }
});


// Open application
async function openApplication() {
    try {
        const user = await apiRequest("/profile");

        authSection.hidden = true;
        appSection.hidden = false;

        document.getElementById("userName").textContent = user.name;

        await loadDashboard();
        await loadHistory();

    } catch (error) {
        localStorage.removeItem("ace_token");
        token = null;

        authSection.hidden = false;
        appSection.hidden = true;
        showAuthError("Session expired. Please login again.");
    }
}


// Logout
document.getElementById("logoutBtn").addEventListener("click", () => {
    localStorage.removeItem("ace_token");
    token = null;

    appSection.hidden = true;
    authSection.hidden = false;
    authForm.reset();

    isRegister = false;
    nameGroup.hidden = true;
    document.getElementById("authName").required = false;
    authTitle.textContent = "Welcome Back";
    authSubmit.textContent = "Login";
    authSwitchText.textContent = "Don't have an account?";
    authSwitch.textContent = "Create Account";

    clearAuthError();
});


// Navigation
document.querySelectorAll(".nav-btn").forEach((button) => {
    button.addEventListener("click", async () => {
        document.querySelectorAll(".nav-btn").forEach((item) => {
            item.classList.remove("active");
        });

        button.classList.add("active");

        document.querySelectorAll(".page").forEach((page) => {
            page.hidden = true;
        });

        document.getElementById(button.dataset.page).hidden = false;

        if (button.dataset.page === "dashboardPage") {
            await loadDashboard();
        }

        if (button.dataset.page === "historyPage") {
            await loadHistory();
        }
    });
});


// Display explanation
function displayExplanation(data) {
    summaryElement.textContent = data.summary || "No summary available.";

    stepsElement.replaceChildren();

    (Array.isArray(data.steps) ? data.steps : []).forEach((step) => {
        const li = document.createElement("li");
        li.textContent = step;
        stepsElement.appendChild(li);
    });

    suggestionsElement.replaceChildren();

    (Array.isArray(data.suggestions) ? data.suggestions : []).forEach((suggestion) => {
        const li = document.createElement("li");
        li.textContent = suggestion;
        suggestionsElement.appendChild(li);
    });

    copyBtn.disabled = false;
}


// Explain Code
explainBtn.addEventListener("click", async () => {
    const code = codeInput.value.trim();

    clearError();

    if (!code) {
        showError("Please enter your source code first.");
        return;
    }

    explainBtn.disabled = true;
    explainBtn.textContent = "Generating...";
    copyBtn.disabled = true;

    try {
        const data = await apiRequest("/explain", {
            method: "POST",
            body: JSON.stringify({
                code,
                language: languageSelect.value,
                level: levelSelect.value
            })
        });

        displayExplanation(data);

        await loadDashboard();
        await loadHistory();

    } catch (error) {
        showError(error.message);
    } finally {
        explainBtn.disabled = false;
        explainBtn.textContent = "Explain Code";
    }
});


// Copy explanation
copyBtn.addEventListener("click", async () => {
    const steps = Array.from(stepsElement.children)
        .map((item, index) => `${index + 1}. ${item.textContent}`)
        .join("\n");

    const suggestions = Array.from(suggestionsElement.children)
        .map((item) => `- ${item.textContent}`)
        .join("\n");

    const text = `CODE SUMMARY\n${summaryElement.textContent}\n\nSTEP-BY-STEP\n${steps}\n\nSUGGESTIONS\n${suggestions}`;

    try {
        await navigator.clipboard.writeText(text);
        copyBtn.textContent = "Copied!";
        setTimeout(() => {
            copyBtn.textContent = "Copy Result";
        }, 1500);
    } catch {
        showError("Unable to copy the result.");
    }
});


// Dashboard
async function loadDashboard() {
    try {
        const data = await apiRequest("/dashboard");

        document.getElementById("totalExplanations").textContent =
            data.total_explanations ?? 0;

        document.getElementById("totalFeedback").textContent =
            data.total_feedback ?? 0;

    } catch (error) {
        console.error("Dashboard:", error.message);
    }
}

document.getElementById("refreshDashboard").addEventListener("click", loadDashboard);


// History
async function loadHistory(search = "") {
    const historyList = document.getElementById("historyList");
    historyList.textContent = "Loading history...";

    try {
        const query = search
            ? `?q=${encodeURIComponent(search)}`
            : "";

        const records = await apiRequest(`/history${query}`);

        historyList.replaceChildren();

        if (!records.length) {
            historyList.textContent = "No explanation history found.";
            return;
        }

        records.forEach((record) => {
            const card = document.createElement("div");
            card.className = "result-card";

            const heading = document.createElement("h3");
            heading.textContent = `${record.language} - ${record.level}`;

            const date = document.createElement("p");
            date.textContent = new Date(record.created_at).toLocaleString();

            const code = document.createElement("pre");
            code.textContent = record.code;

            const button = document.createElement("button");
            button.textContent = "View Explanation";

            button.addEventListener("click", () => {
                try {
                    const result = JSON.parse(record.result);
                    displayExplanation(result);

                    document.querySelector('[data-page="explainerPage"]').click();
                    codeInput.value = record.code;
                    languageSelect.value = record.language;
                    levelSelect.value = record.level;
                } catch {
                    alert("Unable to open this saved explanation.");
                }
            });

            card.append(heading, date, code, button);
            historyList.appendChild(card);
        });

    } catch (error) {
        historyList.textContent = error.message;
    }
}


// History search
document.getElementById("historySearch").addEventListener("input", (event) => {
    loadHistory(event.target.value.trim());
});


// Feedback
document.getElementById("submitFeedback").addEventListener("click", async () => {
    const message = document.getElementById("feedbackMessage").value.trim();
    const rating = Number(document.getElementById("feedbackRating").value);
    const status = document.getElementById("feedbackStatus");

    if (!message) {
        status.textContent = "Please write your feedback.";
        return;
    }

    try {
        const data = await apiRequest("/feedback", {
            method: "POST",
            body: JSON.stringify({ message, rating })
        });

        status.textContent = data.message || "Feedback submitted successfully.";
        document.getElementById("feedbackMessage").value = "";

        await loadDashboard();

    } catch (error) {
        status.textContent = error.message;
    }
});


// Start application
if (token) {
    openApplication();
} else {
    authSection.hidden = false;
    appSection.hidden = true;
}
