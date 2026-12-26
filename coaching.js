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
        if (page === "resources") {
            window.location.href = "C-resources.html";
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
let analyticsStudentCount = 0;
let graphPoints = [];
let selectedGraphIndex = 0;
let graphPointerActive = false;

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
function getAnalyticsDateKey(date) {
    return new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate()
    ).toDateString();
}

function getAnalyticsMonthDates() {
    const now = new Date();
    const totalDays = new Date(
        now.getFullYear(),
        now.getMonth() + 1,
        0
    ).getDate();

    const dates = [];

    for (let day = 1; day <= totalDays; day++) {
        dates.push(new Date(
            now.getFullYear(),
            now.getMonth(),
            day
        ));
    }

    return dates;
}

function getAnalyticsResultDate(result) {
    if (!result.createdAt?.toDate) return null;

    const date = result.createdAt.toDate();
    date.setHours(0, 0, 0, 0);

    return date;
}

function getAnalyticsTotalQuestions(result) {
    return Number(result.totalQuestions) ||
        (Number(result.correctAnswers || 0) +
         Number(result.wrongAnswers || 0) +
         Number(result.unansweredAnswers || 0));
}

async function loadCoachingAnalytics() {
    try {
        const membershipsQuery = query(
            collection(db, "memberships"),
            where("coachingId", "==", currentUser.uid),
            where("status", "==", "active")
        );

        const resultsQuery = query(
            collection(db, "results"),
            where("coachingId", "==", currentUser.uid)
        );

        const [membershipSnapshot, resultsSnapshot] =
            await Promise.all([
                getDocs(membershipsQuery),
                getDocs(resultsQuery)
            ]);

        const studentIds = new Set();

        membershipSnapshot.forEach(docSnap => {
            const data = docSnap.data();
            if (data.studentUid) {
                studentIds.add(data.studentUid);
            }
        });

        analyticsStudentCount = studentIds.size;

        analyticsResults = [];

        resultsSnapshot.forEach(docSnap => {
            const data = docSnap.data();

            if (studentIds.has(data.studentUid)) {
                analyticsResults.push(data);
            }
        });

        renderCoachingAnalytics();

    } catch (error) {
        console.error("Coaching analytics error:", error);
        getElement("analyticsChart").textContent =
            "Unable to load analytics.";
    }
}
function buildCoachingGraphPoints() {
    const dates = getAnalyticsMonthDates();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const studentStats = new Map();

    analyticsResults.forEach(result => {
        const studentId = result.studentUid;
        const date = getAnalyticsResultDate(result);

        if (!studentId || !date) return;

        const dateKey = getAnalyticsDateKey(date);

        if (!studentStats.has(studentId)) {
            studentStats.set(studentId, new Map());
        }

        const dailyStats = studentStats.get(studentId);

        if (!dailyStats.has(dateKey)) {
            dailyStats.set(dateKey, {
                score: 0,
                correct: 0,
                questions: 0
            });
        }

        const stats = dailyStats.get(dateKey);

        stats.score += Number(result.score) || 0;
        stats.correct += Number(result.correctAnswers) || 0;
        stats.questions += getAnalyticsTotalQuestions(result);
    });

    const points = [];
    let cumulativeScore = 0;
    let cumulativeCorrect = 0;
    let cumulativeQuestions = 0;

    dates.forEach(date => {
        const dateKey = getAnalyticsDateKey(date);

        let totalStudentScore = 0;
        let totalStudentAccuracy = 0;

        studentStats.forEach(dailyStats => {
            let studentScore = 0;
            let studentCorrect = 0;
            let studentQuestions = 0;

            dailyStats.forEach((stats, key) => {
                const resultDate = new Date(key);

                if (resultDate >= dates[0] && resultDate <= date) {
                    studentScore += stats.score;
                    studentCorrect += stats.correct;
                    studentQuestions += stats.questions;
                }
            });

            totalStudentScore += studentScore;

            totalStudentAccuracy += studentQuestions > 0
                ? (studentCorrect / studentQuestions) * 100
                : 0;
        });

        const count = analyticsStudentCount;

        cumulativeScore = count > 0
            ? totalStudentScore / count
            : 0;

        cumulativeCorrect = totalStudentAccuracy;

        cumulativeQuestions = count > 0
            ? totalStudentAccuracy / count
            : 0;

        points.push({
            date,
            score: cumulativeScore,
            accuracy: cumulativeQuestions
        });
    });

    return points;
}
function renderCoachingAnalytics() {
    const metricKey = getElement("analyticsMetric")?.value || "score";
    const metric = analyticsMetrics[metricKey];

    const chart = getElement("analyticsChart");
    const valueEl = getElement("analyticsValue");
    const details = getElement("analyticsPointDetails");
    const distribution = getElement("analyticsDistribution");
    const period = getElement("graphPeriod");

    if (!metric) return;

    if (metricKey === "distribution") {
        chart.style.display = "none";
        valueEl.style.display = "none";
        details.style.display = "none";
        distribution.style.display = "block";

        period.textContent = "Answer Distribution";
        renderAnswerDistribution();
        return;
    }

    chart.style.display = "block";
    valueEl.style.display = "block";
    details.style.display = "block";
    distribution.style.display = "none";

    const now = new Date();

    period.textContent = now.toLocaleDateString("en-IN", {
        month: "long",
        year: "numeric"
    });

    graphPoints = buildCoachingGraphPoints();

    const todayIndex = now.getDate() - 1;
    selectedGraphIndex = todayIndex;

    const selectedPoint = graphPoints[todayIndex];

    if (!selectedPoint) return;

    const value = selectedPoint[metricKey];

    valueEl.textContent = value.toFixed(1) + metric.suffix;

    drawAnalyticsChart(
        graphPoints.map((point, index) => ({
            date: point.date,
            value: index <= todayIndex ? point[metricKey] : null,
            change: index === 0
                ? point[metricKey]
                : point[metricKey] - graphPoints[index - 1][metricKey]
        })),
        metric
    );
}

function drawAnalyticsChart(points, metric) {
    const chart = getElement("analyticsChart");
    const valueEl = getElement("analyticsValue");
    const details = getElement("analyticsPointDetails");

    if (!chart || !details) return;

    const width = 360;
    const height = 250;
    const left = 48;
    const right = 12;
    const top = 18;
    const bottom = 38;

    const chartWidth = width - left - right;
    const chartHeight = height - top - bottom;

    const todayIndex = new Date().getDate() - 1;
    const visiblePoints = points.slice(0, todayIndex + 1);

    if (!visiblePoints.length) return;

    const highest = Math.max(
        ...visiblePoints.map(p => p.value || 0),
        0
    );

    const maxValue = metric.field === "accuracy"
        ? 100
        : Math.max(10, Math.ceil(highest / 10) * 10);

    const coordinates = points.map((point, index) => ({
        x: left + index * (
            chartWidth / Math.max(points.length - 1, 1)
        ),
        y: point.value === null
            ? null
            : top + chartHeight -
              (point.value / maxValue) * chartHeight,
        point,
        index
    }));

    const visible = coordinates.slice(0, todayIndex + 1);

    // Smooth curve
    let path = "";

    visible.forEach((p, i) => {
        if (i === 0) {
            path += `M ${p.x} ${p.y}`;
        } else {
            const previous = visible[i - 1];
            const middleX = (previous.x + p.x) / 2;

            path += ` C ${middleX} ${previous.y},
                ${middleX} ${p.y}, ${p.x} ${p.y}`;
        }
    });

    const first = visible[0];
    const last = visible[visible.length - 1];
    const baseY = top + chartHeight;

    const areaPath = path +
        ` L ${last.x} ${baseY} L ${first.x} ${baseY} Z`;

    // Grid
    let gridHTML = "";

    for (let i = 0; i <= 4; i++) {
        const value = maxValue - (maxValue * i / 4);
        const y = top + chartHeight * i / 4;

        gridHTML += `
            <line x1="${left}" y1="${y}"
                x2="${width - right}" y2="${y}"
                stroke="var(--border)"
                stroke-dasharray="3 4"/>

            <text x="${left - 8}" y="${y + 4}"
                text-anchor="end" font-size="10"
                fill="var(--muted)">
                ${metric.field === "accuracy"
                    ? Math.round(value) + "%"
                    : Math.round(value)}
            </text>
        `;
    }

    // Date labels
    const labels = coordinates.map((p, i) => {
        const day = i + 1;

        if (
            day !== 1 &&
            day % 5 !== 0 &&
            day !== todayIndex + 1
        ) return "";

        return `
            <text x="${p.x}" y="${height - 10}"
                text-anchor="middle" font-size="10"
                fill="var(--muted)">
                ${day}
            </text>
        `;
    }).join("");

    const selected = visible[todayIndex] || last;

    chart.innerHTML = `
        <svg viewBox="0 0 ${width} ${height}"
            style="display:block;width:100%;height:250px;">

            <defs>
                <linearGradient id="coachingGraphGradient"
                    x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#16A58A"
                        stop-opacity=".25"/>
                    <stop offset="100%" stop-color="#16A58A"
                        stop-opacity="0"/>
                </linearGradient>
            </defs>

            ${gridHTML}

            <path d="${areaPath}"
                fill="url(#coachingGraphGradient)"/>

            <path d="${path}" fill="none"
                stroke="#16A58A" stroke-width="3"
                stroke-linecap="round"
                stroke-linejoin="round"/>

            <line id="coachingGraphGuide"
                x1="${selected.x}" y1="${top}"
                x2="${selected.x}" y2="${baseY}"
                stroke="#16A58A"
                stroke-dasharray="4 4"/>

            <circle id="coachingGraphDot"
                cx="${selected.x}" cy="${selected.y}"
                r="6" fill="#16A58A"
                stroke="white" stroke-width="3"/>

            ${labels}
        </svg>
    `;

    const svg = chart.querySelector("svg");
    const dot = svg.querySelector("#coachingGraphDot");
    const guide = svg.querySelector("#coachingGraphGuide");

    function selectDay(index) {
        index = Math.max(0, Math.min(index, todayIndex));

        const point = coordinates[index];
        if (!point || point.y === null) return;

        selectedGraphIndex = index;

        dot.setAttribute("cx", point.x);
        dot.setAttribute("cy", point.y);

        guide.setAttribute("x1", point.x);
        guide.setAttribute("x2", point.x);

        valueEl.textContent =
            point.point.value.toFixed(1) + metric.suffix;

        details.textContent =
            point.point.date.toLocaleDateString("en-IN", {
                weekday: "short",
                day: "numeric",
                month: "short"
            });
    }

    function selectNearestDay(event) {
        const rect = svg.getBoundingClientRect();
        const scaleX = width / rect.width;
        const x = (event.clientX - rect.left) * scaleX;

        const index = Math.round(
            (x - left) / (chartWidth / Math.max(points.length - 1, 1))
        );

        selectDay(index);
    }

    svg.addEventListener("pointerdown", event => {
        graphPointerActive = true;
        svg.setPointerCapture(event.pointerId);
        selectNearestDay(event);
    });

    svg.addEventListener("pointermove", event => {
        if (graphPointerActive) {
            selectNearestDay(event);
        }
    });

    svg.addEventListener("pointerup", () => {
        graphPointerActive = false;
    });

    svg.addEventListener("pointercancel", () => {
        graphPointerActive = false;
    });

    selectDay(todayIndex);
}
    
// ANSWER DISTRIBUTION DONUT
function renderAnswerDistribution() {
    const container = getElement("analyticsDistribution");
    const donut = getElement("distributionDonut");
    const legend = getElement("distributionLegend");
    const dateLabel = getElement("distributionDate");

    if (!container || !donut || !legend || !dateLabel) return;

    const now = new Date();
now.setHours(0, 0, 0, 0);

const days = getAnalyticsMonthDates()
    .filter(date => date <= now);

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
