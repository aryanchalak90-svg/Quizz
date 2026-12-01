import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";

import {
    getAuth,
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

import {
    getFirestore,
    doc,
    getDoc,
    getDocs,
    collection,
    query,
    where,
    writeBatch,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";

// Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyBXcMqUKJ4dYtnKtTeLFnZuImWacqMIWGo",
    authDomain: "quiz-1802.firebaseapp.com",
    projectId: "quiz-1802",
    storageBucket: "quiz-1802.firebasestorage.app",
    messagingSenderId: "779463656920",
    appId: "1:779463656920:web:a83f77e22d5a9951be5ead",
    measurementId: "G-467CXSHLGK"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let currentUser = null;
let coachingData = null;

// UI helpers
function showMessage(message) {
    alert(message);
}

function getElement(id) {
    return document.getElementById(id);
}

// Load coaching details
async function loadCoaching(user) {
    const coachingRef = doc(db, "coachings", user.uid);
    const snapshot = await getDoc(coachingRef);

    if (!snapshot.exists()) {
        showMessage("No coaching account found.");
        window.location.href = "index.html";
        return;
    }

    coachingData = snapshot.data();
// Apply universal saved theme
const READY_THEMES = {
    green: ["#F0F8F5", "#FFFFFF", "#075B50", "#EAF4F0", "#18352F", "#718A83", "#16A58A", "#DCEBE5"],
    blue: ["#F0F9FC", "#FFFFFF", "#075985", "#E0F2FE", "#183344", "#718896", "#0891B2", "#DCEAF0"],
    red: ["#F8F3EE", "#FFFFFF", "#653746", "#F1E5E0", "#40232E", "#927C78", "#A66B65", "#E9DCD5"],
    yellow: ["#FFFBEB", "#FFFFFF", "#A16207", "#FEF3C7", "#422D12", "#927D5D", "#D97706", "#F3E5BD"],
    pink: ["#FFF1F5", "#FFFFFF", "#9D174D", "#FCE7F3", "#4A1830", "#987487", "#DB2777", "#F3D5E2"],
    purple: ["#F5F3FF", "#FFFFFF", "#5B21B6", "#EDE9FE", "#30204D", "#81749B", "#8B5CF6", "#E3DDF5"]
};

const colors = READY_THEMES[coachingData.selectedTheme] || READY_THEMES.green;
const root = document.documentElement;

const variables = [
    "--background", "--surface", "--primary", "--soft",
    "--text", "--muted", "--accent", "--border"
];

variables.forEach((variable, index) => {
    root.style.setProperty(variable, colors[index]);
});

root.style.setProperty("--secondary", colors[6]);
root.style.setProperty("--highlight", colors[6]);

// Load coaching details
getElement("displayCoachingName").textContent =
    coachingData.coachingName || "Your Coaching";

getElement("displayTeacherName").textContent =
    coachingData.teacherName || "Teacher Name";

getElement("displayCoachingCode").textContent =
    coachingData.coachingCode || "CLASS-0000";

// Load counts
await refreshCounts();
  await loadCoachingAnalytics();

}
// Load student and pending-request counts

async function refreshCounts() {
    if (!currentUser) return;

    try {
        const membershipsQuery = query(
            collection(db, "memberships"),
            where("coachingId", "==", currentUser.uid),
            where("status", "==", "active")
        );

        const requestsQuery = query(
            collection(db, "joinRequests"),
            where("coachingId", "==", currentUser.uid)
        );

        const [memberships, requests] = await Promise.all([
            getDocs(membershipsQuery),
            getDocs(requestsQuery)
        ]);

        const pendingCount = requests.docs.filter(
            item => item.data().status === "pending"
        ).length;

        getElement("totalStudents").textContent =
            memberships.size;

        getElement("pendingRequestCount").textContent =
            pendingCount;

    } catch (error) {
        console.error("Could not load counts:", error);
    }
}


// Copy coaching code
getElement("copyCoachingCode").addEventListener("click", async () => {
    const code = getElement("displayCoachingCode").textContent;

    try {
        await navigator.clipboard.writeText(code);
        showMessage("Coaching code copied!");
    } catch (error) {
        showMessage("Copy failed. Please copy the code manually.");
    }
});

// Create the Join Requests popup
function createRequestsPopup() {
    if (getElement("requestsModal")) return;

    const modal = document.createElement("div");
    modal.id = "requestsModal";

    modal.innerHTML = `
        <div class="requests-panel">
            <div class="requests-header">
                <h2>Join Requests</h2>
                <button id="closeRequests" aria-label="Close">✕</button>
            </div>
            <div id="requestsList">Loading requests...</div>
        </div>
    `;

    const style = document.createElement("style");
    style.textContent = `
        #requestsModal {
            position: fixed;
            inset: 0;
            z-index: 9999;
            background: rgba(0,0,0,.55);
            display: flex;
            justify-content: center;
            align-items: center;
            padding: 16px;
        }
        .requests-panel {
            width: 100%;
            max-width: 480px;
            max-height: 85vh;
            overflow-y: auto;
            background: white;
            color: #171717;
            border-radius: 16px;
            padding: 20px;
        }
        .requests-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 12px;
            margin-bottom: 16px;
        }
        .requests-header h2 {
            margin: 0;
            font-size: 21px;
        }
        #closeRequests {
            background: white;
            border: 1px solid #ddd;
            border-radius: 8px;
            padding: 8px 12px;
            cursor: pointer;
        }
        .request-item {
            border: 1px solid #e5e5e5;
            border-radius: 12px;
            padding: 14px;
            margin-bottom: 12px;
        }
        .request-item p {
            margin: 6px 0;
            overflow-wrap: anywhere;
        }
        .request-buttons {
            display: flex;
            gap: 8px;
            margin-top: 12px;
        }
        .request-buttons button {
            flex: 1;
            padding: 10px;
            border: 1px solid #222;
            border-radius: 8px;
            background: white;
            color: #171717;
            cursor: pointer;
        }
        .request-buttons .approve-request {
            background: #171717;
            color: white;
        }
        .request-buttons button:disabled {
            opacity: .5;
            cursor: wait;
        }
    `;

    document.head.appendChild(style);
    document.body.appendChild(modal);

    getElement("closeRequests").addEventListener("click", () => {
        modal.remove();
        style.remove();
    });

    modal.addEventListener("click", event => {
        if (event.target === modal) {
            modal.remove();
            style.remove();
        }
    });
}

// Display requests
async function openJoinRequests() {
    createRequestsPopup();

    const list = getElement("requestsList");
    list.textContent = "Loading requests...";

    try {
        const requestsQuery = query(
            collection(db, "joinRequests"),
            where("coachingId", "==", currentUser.uid)
        );

        const snapshot = await getDocs(requestsQuery);

        const pendingRequests = snapshot.docs.filter(
            item => item.data().status === "pending"
        );

        list.replaceChildren();

        if (pendingRequests.length === 0) {
            list.textContent = "No pending join requests.";
            return;
        }

        pendingRequests.forEach(requestDoc => {
            const request = requestDoc.data();

            const card = document.createElement("div");
            card.className = "request-item";

            const name = document.createElement("strong");
            name.textContent = request.studentName || "Student";

            const username = document.createElement("p");
            username.textContent =
                "Username: " + (request.username || "Not provided");

            const email = document.createElement("p");
            email.textContent =
                "Email: " + (request.email || "Not provided");

            const buttons = document.createElement("div");
            buttons.className = "request-buttons";

            const approve = document.createElement("button");
            approve.textContent = "Approve";
            approve.className = "approve-request";

            const reject = document.createElement("button");
            reject.textContent = "Reject";

            approve.addEventListener("click", () =>
                processRequest(requestDoc, request, "approved", approve, reject)
            );

            reject.addEventListener("click", () =>
                processRequest(requestDoc, request, "rejected", approve, reject)
            );

            buttons.append(approve, reject);
            card.append(name, username, email, buttons);
            list.appendChild(card);
        });
    } catch (error) {
        console.error("Join requests error:", error);
        list.textContent =
            "Could not load requests. Check your Firestore rules.";
    }
}

// Approve or reject a request
async function processRequest(
    requestDoc,
    request,
    decision,
    approveButton,
    rejectButton
) {
    if (!currentUser || request.coachingId !== currentUser.uid) {
        showMessage("You cannot manage this request.");
        return;
    }

    approveButton.disabled = true;
    rejectButton.disabled = true;

    try {
        const batch = writeBatch(db);

        batch.update(requestDoc.ref, {
            status: decision
        });

        // Create membership only when approving
        if (decision === "approved") {
            const membershipId =
                `${request.studentUid}_${currentUser.uid}`;

            const membershipRef = doc(
                db,
                "memberships",
                membershipId
            );

            batch.set(membershipRef, {
                studentUid: request.studentUid,
                studentName: request.studentName || "",
                username: request.username || "",
                email: request.email || "",
                coachingId: currentUser.uid,
                status: "active",
                joinedAt: serverTimestamp()
            });
        }

        // Both changes succeed together or neither does
        await batch.commit();

        showMessage(
            decision === "approved"
                ? "Student approved successfully!"
                : "Join request rejected."
        );

        await refreshCounts();
        await openJoinRequests();
    } catch (error) {
        console.error("Request update failed:", error);
        showMessage(
            "Action failed. Check Firestore rules and try again."
        );
        approveButton.disabled = false;
        rejectButton.disabled = false;
    }
}

// Button actions
getElement("joinRequestsButton").addEventListener(
    "click",
    openJoinRequests
);

getElement("studentManagementButton").addEventListener("click", () => {
    window.location.href = "student-management.html";
});

getElement("settingsButton").addEventListener("click", () => {
    window.location.href = "C-setting.html";
});

getElement("updatesButton").addEventListener("click", () => {
    showMessage("No new platform updates.");
});

// Bottom navigation
document.querySelectorAll(".nav-item").forEach(button => {
    button.addEventListener("click", () => {
        const page = button.dataset.page;

        if (page === "coaching") return;

        if (page === "profile") {
            window.location.href = "C-profile.html";
            return;
        }

        if (page === "customization") {
    window.location.href = "customizationF.html";
    return;
        }
        

        if (page === "C-leaderboard") {
    window.location.href = "C-leaderboard.html";
        }
    });
});

 // ==============================
 // PERFORMANCE ANALYTICS
 // ==============================

let analyticsResults = [];
let analyticsDays = 7;

const analyticsMetrics = {
    score: {
        label: "Average Score",
        field: "score",
        suffix: " points"
    },
    accuracy: {
        label: "Average Accuracy",
        field: "accuracy",
        suffix: "%"
    },
    distribution: {
        label: "Answer Distribution",
        type: "distribution"
    }
};

async function loadCoachingAnalytics() {
    const chart = getElement("analyticsChart");
    if (!chart) return;

    chart.textContent = "Loading analytics...";

    try {
        const resultsQuery = query(
            collection(db, "results"),
            where("coachingId", "==", currentUser.uid)
        );

        const snapshot = await getDocs(resultsQuery);
        analyticsResults = snapshot.docs.map(item => item.data());

        renderCoachingAnalytics();
    } catch (error) {
        console.error("Analytics loading failed:", error);
        chart.textContent = "Could not load analytics.";
    }
}

function renderCoachingAnalytics() {
    const metricKey = getElement("analyticsMetric")?.value || "score";
    const metric = analyticsMetrics[metricKey];

    const chart = getElement("analyticsChart");
    const valueEl = getElement("analyticsValue");
    const details = getElement("analyticsPointDetails");
    
    const distribution = getElement("analyticsDistribution");

    if (!metric) return;

    // ANSWER DISTRIBUTION
    if (metricKey === "distribution") {
        chart.style.display = "none";
        valueEl.style.display = "none";
        details.style.display = "none";
        distribution.style.display = "block";

        renderAnswerDistribution();
        return;
    }

    // LINE GRAPHS
    chart.style.display = "block";
    valueEl.style.display = "block";
    details.style.display = "block";
    distribution.style.display = "none";

    const now = new Date();
    const startDate = new Date(now);
    startDate.setDate(now.getDate() - analyticsDays + 1);
    startDate.setHours(0, 0, 0, 0);

    const dailyData = {};

    for (let i = 0; i < analyticsDays; i++) {
        const date = new Date(startDate);
        date.setDate(startDate.getDate() + i);

        dailyData[date.toDateString()] = {
            date,
            scoreTotal: 0,
            quizCount: 0,
            correct: 0,
            totalQuestions: 0
        };
    }

    analyticsResults.forEach(result => {
        if (!result.createdAt) return;

        const date = result.createdAt.toDate();
        date.setHours(0, 0, 0, 0);

        const day = dailyData[date.toDateString()];
        if (!day) return;

        day.scoreTotal += Number(result.score) || 0;
        day.quizCount++;

        day.correct += Number(result.correctAnswers) || 0;
        day.totalQuestions += Number(result.totalQuestions) || 0;
    });

// DAILY VALUES
let overallAverage = 0;
let points = [];

if (metricKey === "score") {

    // Calculate points earned before the selected graph period
    let cumulativeScore = 0;

    analyticsResults.forEach(result => {
        if (!result.createdAt) return;

        const date = result.createdAt.toDate();
        date.setHours(0, 0, 0, 0);

        if (date < startDate) {
            cumulativeScore += Number(result.score) || 0;
        }
    });

    // Every day gets a point + daily change
points = Object.values(dailyData).map(day => {

    const previousScore = cumulativeScore;
    cumulativeScore += day.scoreTotal;

    return {
        date: day.date,
        value: cumulativeScore,
        change: cumulativeScore - previousScore
    };
});

    // Total cumulative score
    overallAverage = cumulativeScore;

} else {

    // Accuracy — every day gets a point + daily change
let lastAccuracy = 0;

points = Object.values(dailyData).map(day => {

    const previousAccuracy = lastAccuracy;

    if (day.totalQuestions > 0) {
        lastAccuracy = (day.correct / day.totalQuestions) * 100;
    }

    return {
        date: day.date,
        value: lastAccuracy,
        change: lastAccuracy - previousAccuracy
    };
});

    // Overall average accuracy
    const totalCorrect = Object.values(dailyData)
        .reduce((sum, day) => sum + day.correct, 0);

    const totalQuestions = Object.values(dailyData)
        .reduce((sum, day) => sum + day.totalQuestions, 0);

    overallAverage = totalQuestions
        ? (totalCorrect / totalQuestions) * 100
        : 0;
}

valueEl.textContent =
    overallAverage.toFixed(1) + metric.suffix;

    drawAnalyticsChart(points, metric);
}



  function drawAnalyticsChart(points, metric) {
    const chart = getElement("analyticsChart");
const valueEl = getElement("analyticsValue");
const details = getElement("analyticsPointDetails");

    if (!chart || !details) return;

    const width = 340;
    const height = 220;
    const left = 42;
    const right = 12;
    const top = 15;
    const bottom = 38;

    const chartWidth = width - left - right;
    const chartHeight = height - top - bottom;

    const activePoints = points.filter(p => p.value !== null);

    let maxValue = 10;

if (metric.field === "accuracy") {
    maxValue = 100;
} else {
    const highest = Math.max(
        ...points.map(p => p.value ?? 0),
        0
    );

    maxValue = Math.max(
        10,
        Math.ceil(highest / 10) * 10
    );
}

    const coordinates = points.map((point, index) => ({
        x: left + index * (chartWidth / Math.max(points.length - 1, 1)),
        y: point.value === null
            ? null
            : top + chartHeight -
              (point.value / maxValue) * chartHeight,
        point,
        index
    }));

    // CONNECT GRAPH POINTS
let lineHTML = "";

if (metric.field === "accuracy") {

    const validPoints = coordinates.filter(p => p.y !== null);

    // Start baseline at 0% until first quiz
if (validPoints.length > 0) {
    const first = validPoints[0];
    const zeroY = top + chartHeight;

    // Horizontal 0% baseline
    lineHTML += `
        <line
            x1="${coordinates[0].x}"
            y1="${zeroY}"
            x2="${first.x}"
            y2="${zeroY}"
            stroke="#16A58A"
            stroke-width="3"
            stroke-linecap="round"
        />
    `;

    // Connect baseline to first actual accuracy point
    lineHTML += `
        <line
            x1="${first.x}"
            y1="${zeroY}"
            x2="${first.x}"
            y2="${first.y}"
            stroke="#16A58A"
            stroke-width="3"
            stroke-linecap="round"
        />
    `;
}

    // Connect actual accuracy points
    for (let i = 0; i < validPoints.length - 1; i++) {
        const a = validPoints[i];
        const b = validPoints[i + 1];

        lineHTML += `
            <line
                x1="${a.x}"
                y1="${a.y}"
                x2="${b.x}"
                y2="${b.y}"
                stroke="#16A58A"
                stroke-width="3"
                stroke-linecap="round"
            />
        `;
    }

    // Extend last accuracy value to today
    if (validPoints.length > 0) {
        const last = validPoints[validPoints.length - 1];
        const today = coordinates[coordinates.length - 1];

        if (last.x < today.x) {
            lineHTML += `
                <line
                    x1="${last.x}"
                    y1="${last.y}"
                    x2="${today.x}"
                    y2="${last.y}"
                    stroke="#16A58A"
                    stroke-width="3"
                    stroke-linecap="round"
                />
            `;
        }
    }

} else {

    // Score graph — unchanged
    for (let i = 0; i < coordinates.length - 1; i++) {
        const a = coordinates[i];
        const b = coordinates[i + 1];

        if (a.y === null || b.y === null) continue;

        lineHTML += `
            <line
                x1="${a.x}"
                y1="${a.y}"
                x2="${b.x}"
                y2="${b.y}"
                stroke="#16A58A"
                stroke-width="3"
                stroke-linecap="round"
            />
        `;
    }
}

    // GRID AND Y LABELS
    let gridHTML = "";

    for (let i = 0; i <= 4; i++) {
        const value = maxValue - (maxValue * i / 4);
        const y = top + (chartHeight * i / 4);

        gridHTML += `
            <line
                x1="${left}"
                y1="${y}"
                x2="${width - right}"
                y2="${y}"
                stroke="var(--border)"
                stroke-dasharray="3 4"
            />

            <text
                x="${left - 7}"
                y="${y + 4}"
                text-anchor="end"
                font-size="10"
                fill="var(--muted)">
                ${metric.field === "accuracy"
                    ? Math.round(value) + "%"
                    : Math.round(value)}
            </text>
        `;
    }

    // X LABELS
    const xLabels = coordinates.map((p, i) => {
        if (
            points.length > 7 &&
            i % Math.ceil(points.length / 7) !== 0 &&
            i !== points.length - 1
        ) return "";

        return `
            <text
                x="${p.x}"
                y="${height - 10}"
                text-anchor="middle"
                font-size="10"
                fill="var(--muted)">
                ${p.point.date.toLocaleDateString(
                    "en-IN",
                    { day: "numeric", month: "short" }
                )}
            </text>
        `;
    }).join("");

    // POINTS
    const circles = coordinates
        .filter(p => p.y !== null)
        .map(p => `
            <circle
                cx="${p.x}"
                cy="${p.y}"
                r="5"
                fill="#16A58A"
                stroke="white"
                stroke-width="2"
                data-point="${p.index}"
            />
        `).join("");

    chart.innerHTML = `
        <svg
            viewBox="0 0 ${width} ${height}"
            width="100%"
            style="display:block;height:auto;">

            ${gridHTML}
            ${lineHTML}
            ${circles}
            ${xLabels}

            ${activePoints.length === 0 ? `
                <text
                    x="${width / 2}"
                    y="${height / 2}"
                    text-anchor="middle"
                    font-size="13"
                    fill="var(--muted)">
                    No quizzes during this period
                </text>
            ` : ""}
        </svg>
    `;

    function showSelectedPoint(point) {
    valueEl.textContent = point.value.toFixed(1) + metric.suffix;

    const change = point.change || 0;
    const sign = change > 0 ? "+" : "";

    details.textContent =
        `${sign}${change.toFixed(1)}${metric.suffix} vs previous day`;
}

// Default selection: today's point
if (coordinates.length > 0) {
    showSelectedPoint(coordinates[coordinates.length - 1].point);
} else {
    details.textContent = "No data available.";
}

// Tap a point to update the big number and comparison
chart.querySelectorAll("[data-point]").forEach(circle => {
    circle.addEventListener("click", () => {
        const point = coordinates[
            Number(circle.dataset.point)
        ].point;

        showSelectedPoint(point);
    });
});
    }
// ANSWER DISTRIBUTION DONUT
function renderAnswerDistribution() {
    const container = getElement("analyticsDistribution");
    const donut = getElement("distributionDonut");
    const legend = getElement("distributionLegend");
    const dateLabel = getElement("distributionDate");

    if (!container || !donut || !legend || !dateLabel) return;

    const now = new Date();
    const days = [];

    for (let i = analyticsDays - 1; i >= 0; i--) {
        const date = new Date(now);
        date.setDate(now.getDate() - i);
        date.setHours(0, 0, 0, 0);
        days.push(date);
    }

    const dailyCounts = {};

    days.forEach(date => {
        dailyCounts[date.toDateString()] = {
            date,
            correct: 0,
            wrong: 0,
            skipped: 0
        };
    });

    analyticsResults.forEach(result => {
        if (!result.createdAt) return;

        const date = result.createdAt.toDate();
        date.setHours(0, 0, 0, 0);

        const day = dailyCounts[date.toDateString()];
        if (!day) return;

        day.correct += Number(result.correctAnswers) || 0;
        day.wrong += Number(result.wrongAnswers) || 0;
        day.skipped += Number(result.unansweredAnswers) || 0;
    });

    let selectedDay = days[days.length - 1];

    function drawDonut(day) {
        const data = dailyCounts[day.toDateString()];
        if (!data) return;

        const correct = data.correct;
        const wrong = data.wrong;
        const skipped = data.skipped;
        const total = correct + wrong + skipped;

        dateLabel.textContent = day.toLocaleDateString("en-IN", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        });

        const values = [
            { label: "Correct", count: correct, color: "#16A58A" },
            { label: "Wrong", count: wrong, color: "#E76B6B" },
            { label: "Skipped", count: skipped, color: "#E6B85C" }
        ];

        let currentAngle = 0;

        const segments = total > 0
            ? values.map(item => {
                const angle = (item.count / total) * 360;
                const start = currentAngle;
                currentAngle += angle;

                return `
                    <circle
                        cx="100"
                        cy="100"
                        r="72"
                        fill="none"
                        stroke="${item.color}"
                        stroke-width="28"
                        stroke-dasharray="${(angle / 360) * 452.39} 452.39"
                        stroke-dashoffset="${-(start / 360) * 452.39}"
                        transform="rotate(-90 100 100)"
                    />
                `;
            }).join("")
            : "";

        donut.innerHTML = `
            <svg viewBox="0 0 200 200">
                ${total > 0 ? segments : `
                    <circle
                        cx="100"
                        cy="100"
                        r="72"
                        fill="none"
                        stroke="var(--border)"
                        stroke-width="28"
                    />
                `}

                <text
                    x="100"
                    y="94"
                    text-anchor="middle"
                    font-size="25"
                    font-weight="700"
                    fill="var(--text)">
                    ${total}
                </text>

                <text
                    x="100"
                    y="117"
                    text-anchor="middle"
                    font-size="12"
                    fill="var(--muted)">
                    Total Answers
                </text>
            </svg>
        `;

        legend.innerHTML = values.map(item => {
            const percent = total
                ? ((item.count / total) * 100).toFixed(1)
                : "0.0";

            return `
                <div class="distribution-item">
                    <div class="distribution-label">
                        <span style="color:${item.color}">●</span>
                        ${item.label}
                    </div>
                    <div class="distribution-count">${item.count}</div>
                    <div class="distribution-percent">${percent}%</div>
                </div>
            `;
        }).join("");

        container.querySelectorAll(".distribution-day")
            .forEach(button => {
                button.classList.toggle(
                    "active",
                    button.dataset.date === day.toDateString()
                );
            });
    }

    // DATE SELECTOR
    let daySelector = getElement("distributionDays");

    if (!daySelector) {
        daySelector = document.createElement("div");
        daySelector.id = "distributionDays";
        daySelector.className = "distribution-days";
        container.appendChild(daySelector);
    }

    daySelector.innerHTML = days.map(day => `
        <button
            class="distribution-day"
            data-date="${day.toDateString()}">
            ${day.toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short"
            })}
        </button>
    `).join("");

    daySelector.querySelectorAll(".distribution-day")
        .forEach(button => {
            button.addEventListener("click", () => {
                selectedDay = days.find(
                    day => day.toDateString() === button.dataset.date
                );

                drawDonut(selectedDay);
            });
        });

    drawDonut(selectedDay);
}


// ANALYTICS CONTROLS
getElement("analyticsMetric")?.addEventListener(
    "change",
    renderCoachingAnalytics
);

getElement("analyticsRange")?.addEventListener("click", event => {
    const button = event.target.closest("button[data-days]");
    if (!button) return;

    analyticsDays = Number(button.dataset.days);

    getElement("analyticsRange")
        .querySelectorAll("button")
        .forEach(item => item.classList.remove("active"));

    button.classList.add("active");

    renderCoachingAnalytics();
});

// coaching logo
const logoInput = document.getElementById("coachingLogoInput");
const logoPreview = document.getElementById("coachingLogoPreview");
const logoPlaceholder = document.getElementById("logoPlaceholder");

const savedLogo = localStorage.getItem("coachingLogo");

if (savedLogo) {
    showCoachingLogo(savedLogo);
}

logoInput.addEventListener("change", function () {
    const file = this.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) return;

    const reader = new FileReader();

    reader.onload = function () {
        const image = new Image();

        image.onload = function () {
            const canvas = document.createElement("canvas");
            const maxSize = 400;

            let width = image.width;
            let height = image.height;

            const scale = Math.min(
                maxSize / width,
                maxSize / height,
                1
            );

            width = Math.round(width * scale);
            height = Math.round(height * scale);

            canvas.width = width;
            canvas.height = height;

            const ctx = canvas.getContext("2d");
            ctx.drawImage(image, 0, 0, width, height);

            const compressedLogo = canvas.toDataURL("image/jpeg", 0.8);

            try {
                localStorage.setItem("coachingLogo", compressedLogo);
                showCoachingLogo(compressedLogo);
            } catch (error) {
                alert("Image is too large to save. Please choose another image.");
            }
        };

        image.src = reader.result;
    };

    reader.readAsDataURL(file);
});

function showCoachingLogo(src) {
    logoPreview.src = src;
    logoPreview.style.display = "block";
    logoPlaceholder.style.display = "none";

    document.querySelector(".coaching-logo-placeholder")
        .classList.add("has-logo");
}

// Authentication and page startup
onAuthStateChanged(auth, async user => {
  
    if (!user) {
        window.location.href = "index.html";
        return;
    }

    currentUser = user;
  
    try {
        await loadCoaching(user);
    } catch (error) {
        console.error("Coaching page error:", error);
        showMessage("Could not load coaching details. Check Firestore rules.");
    }
  window.hideQuizzLoader();
});