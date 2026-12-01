
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";

import {
    getAuth,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

import {
    getFirestore,
    doc,
    getDoc,
    collection,
    query,
    where,
    getDocs
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyBXcMqUKJ4dYtnKtTeLFnZuImWacqMIWGo",
    authDomain: "quiz-1802.firebaseapp.com",
    projectId: "quiz-1802",
    storageBucket: "quiz-1802.firebasestorage.app",
    messagingSenderId: "779463656920",
    appId: "1:779463656920:web:a83f77e22d5a9951be5ead",
    measurementId: "G-467CXSHLGK"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const $ = id => document.getElementById(id);

const params = new URLSearchParams(window.location.search);
const view = params.get("view") || "student";
const requestedStudentUid = params.get("studentUid");

let allResults = [];
let selectedRange = 7;
let distributionDays = [];
let selectedDistributionIndex = 0;

const READY_THEMES = {
    green: ["#F0F8F5","#FFFFFF","#075B50","#EAF4F0","#18352F","#718A83","#16A58A","#DCEBE5"],
    blue: ["#F0F9FC","#FFFFFF","#075985","#E0F2FE","#183344","#718896","#0891B2","#DCEAF0"],
    red: ["#F8F3EE","#FFFFFF","#653746","#F1E5E0","#40232E","#927C78","#A66B65","#E9DCD5"],
    yellow: ["#FFFBEB","#FFFFFF","#A16207","#FEF3C7","#422D12","#927D5D","#D97706","#F3E5BD"],
    pink: ["#FFF1F5","#FFFFFF","#9D174D","#FCE7F3","#4A1830","#987487","#DB2777","#F3D5E2"],
    purple: ["#F5F3FF","#FFFFFF","#5B21B6","#EDE9FE","#30204D","#81749B","#8B5CF6","#E3DDF5"]
};

function applyTheme(themeName) {
    const colors = READY_THEMES[themeName] || READY_THEMES.green;
    const root = document.documentElement;

    [
        "--background", "--surface", "--primary", "--soft",
        "--text", "--muted", "--accent", "--border"
    ].forEach((variable, index) => {
        root.style.setProperty(variable, colors[index]);
    });

    root.style.setProperty("--bg", colors[0]);
    root.style.setProperty("--secondary", colors[6]);
    root.style.setProperty("--highlight", colors[6]);
}

function showError(message) {
    const main = document.querySelector("main") || document.body;

    let box = $("profileStatus");

    if (!box) {
        box = document.createElement("div");
        box.id = "profileStatus";
        box.style.padding = "16px";
        box.style.margin = "16px";
        box.style.border = "1px solid var(--border)";
        box.style.borderRadius = "10px";
        main.prepend(box);
    }

    box.textContent = message;
}

// EXP SYSTEM

function getLevelInfo(totalExp) {
    let level = 1;
    let previousLevelExp = 0;
    let nextLevelExp = 100;

    while (totalExp >= nextLevelExp) {
        level++;
        previousLevelExp = nextLevelExp;
        nextLevelExp += 80 + (level * 20);
    }

    let rank = "Bronze";

    if (level >= 41) rank = "Elite";
    else if (level >= 26) rank = "Diamond";
    else if (level >= 16) rank = "Gold";
    else if (level >= 8) rank = "Silver";

    return {
        level,
        rank,
        previousLevelExp,
        nextLevelExp
    };
}

function displayIdentity(user, student, coachingName) {
    const name =
        student.name ||
        student.displayName ||
        user.displayName ||
        "Student";

    $("studentName").textContent = name;

    $("studentUsername").textContent =
        student.username ? "@" + student.username : "Username not added";

    $("coachingName").textContent =
        coachingName || "Coaching not available";

    const avatar = $("studentAvatar");

    const photoURL =
        user.photoURL ||
        student.photoURL ||
        student.photoUrl;

    if (photoURL) {
        const image = document.createElement("img");
        image.src = photoURL;
        image.alt = "Student profile photo";

        image.onerror = () => {
            avatar.textContent = name.charAt(0).toUpperCase();
        };

        avatar.innerHTML = "";
        avatar.appendChild(image);
    } else {
        avatar.textContent = name.charAt(0).toUpperCase();
    }
}

function displayLevel(totalExp) {
    totalExp = Math.max(0, Number(totalExp) || 0);

    const info = getLevelInfo(totalExp);

    $("studentRank").textContent = info.rank;
    $("studentLevel").textContent = info.level;
    $("totalExp").textContent = totalExp.toLocaleString() + " EXP";

    const progress =
        info.nextLevelExp > info.previousLevelExp
            ? ((totalExp - info.previousLevelExp) /
                (info.nextLevelExp - info.previousLevelExp)) * 100
            : 0;

    $("levelProgressBar").style.width =
        Math.min(100, Math.max(0, progress)) + "%";

    $("currentLevelExp").textContent =
        info.previousLevelExp.toLocaleString() + " EXP";

    $("nextLevelExp").textContent =
        info.nextLevelExp.toLocaleString() + " EXP";

    $("levelProgressText").textContent =
        `${Math.floor(progress)}% completed · ${info.nextLevelExp - totalExp} EXP to next level`;
}

function displayAchievements(student) {
    const container = $("achievementsList");
    container.innerHTML = "";

    const message = document.createElement("p");
    message.className = "loading-text";
    message.textContent = "No achievements available yet.";

    container.appendChild(message);
}

// MEDALS

async function loadMedals(studentUid, coachingId) {
    const container = $("medalList");
    container.innerHTML = "";

    const medalsQuery = query(
    collection(db, "medals"),
    where("studentUid", "==", studentUid),
    where("coachingId", "==", coachingId)
);

    const snapshot = await getDocs(medalsQuery);

    const medals = snapshot.docs
        .map(doc => doc.data())
        .filter(medal => medal.coachingId === coachingId)
        .sort((a, b) =>
            (b.year * 12 + b.month) - (a.year * 12 + a.month)
        );

    const gold = medals.filter(m => m.medalType === "gold").length;
    const silver = medals.filter(m => m.medalType === "silver").length;
    const bronze = medals.filter(m => m.medalType === "bronze").length;

    $("goldCount").textContent = gold;
    $("silverCount").textContent = silver;
    $("bronzeCount").textContent = bronze;
    $("totalMedals").textContent = `${medals.length} Medals`;

    if (medals.length === 0) {
        container.innerHTML = `
            <p class="loading-text">
                No medals earned yet. Keep practicing!
            </p>
        `;
        return;
    }

    const medalIcons = {
        gold: "🥇",
        silver: "🥈",
        bronze: "🥉"
    };

    medals.forEach(medal => {
        const item = document.createElement("div");
        item.className = "medal-item";

        const icon = document.createElement("div");
        icon.className = "medal-item-icon";
        icon.textContent = medalIcons[medal.medalType] || "🏅";

        const info = document.createElement("div");
        info.className = "medal-item-info";

        const subject = document.createElement("strong");
        subject.textContent = medal.subjectName || "Subject";

        const date = document.createElement("p");

        const monthName = new Date(
            medal.year,
            medal.month - 1
        ).toLocaleString("en-IN", { month: "long" });

        date.textContent = `${monthName} ${medal.year}`;

        const rank = document.createElement("div");
        rank.className = "medal-item-rank";
        rank.textContent = `#${medal.rank}`;

        info.append(subject, date);
        item.append(icon, info, rank);
        container.appendChild(item);
    });
}

// PERFORMANCE

function displayPerformance(results) {
    if (results.length === 0) {
        $("averageScore").textContent = "0%";
        $("bestScore").textContent = "0%";
        $("correctAnswers").textContent = "0";
        $("wrongAnswers").textContent = "0";
        return;
    }

    let totalAccuracy = 0;
    let bestAccuracy = 0;
    let correct = 0;
    let wrong = 0;

    results.forEach(result => {
        const accuracy = Number(result.accuracy) || 0;

        totalAccuracy += accuracy;
        bestAccuracy = Math.max(bestAccuracy, accuracy);

        correct += Number(result.correctAnswers) || 0;
        wrong += Number(result.wrongAnswers) || 0;
    });

    $("averageScore").textContent =
        Math.round(totalAccuracy / results.length) + "%";

    $("bestScore").textContent =
        Math.round(bestAccuracy) + "%";

    $("correctAnswers").textContent = correct.toLocaleString();
    $("wrongAnswers").textContent = wrong.toLocaleString();
}

// DATE HELPERS

function getDateKey(date) {
    return new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate()
    ).toDateString();
}

function getRangeDates() {
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    const startDate = new Date(now);
    startDate.setDate(now.getDate() - selectedRange + 1);

    const dates = [];

    for (let i = 0; i < selectedRange; i++) {
        const date = new Date(startDate);
        date.setDate(startDate.getDate() + i);
        dates.push(date);
    }

    return dates;
}

// DAILY ANALYTICS DATA

function buildDailyData(dates) {
    const dailyData = {};

    dates.forEach(date => {
        dailyData[getDateKey(date)] = {
            date,
            scoreTotal: 0,
            quizCount: 0,
            correct: 0,
            wrong: 0,
            skipped: 0,
            totalQuestions: 0
        };
    });

    allResults.forEach(result => {
        if (!result.createdAt?.toDate) return;

        const date = result.createdAt.toDate();
        date.setHours(0, 0, 0, 0);

        const day = dailyData[getDateKey(date)];
        if (!day) return;

        day.scoreTotal += Number(result.score) || 0;
        day.quizCount++;

        day.correct += Number(result.correctAnswers) || 0;
        day.wrong += Number(result.wrongAnswers) || 0;
        day.skipped += Number(result.unansweredAnswers) || 0;

        day.totalQuestions += Number(result.totalQuestions) || 0;
    });

    return dailyData;
}

// GRAPH SWITCHING

$("graphMetric").addEventListener("change", renderGraph);

document.querySelectorAll(".range-button").forEach(button => {
    button.addEventListener("click", () => {
        selectedRange = Number(button.dataset.range);

        document.querySelectorAll(".range-button")
            .forEach(item => item.classList.remove("active"));

        button.classList.add("active");

        renderGraph();
    });
});

function renderGraph() {
    const metricKey = $("graphMetric").value;

    const graph = $("graphArea");
    const valueEl = $("graphValue");
    const details = $("graphPointDetails");
    const distribution = $("graphDistribution");

    graph.innerHTML = "";
    details.textContent = "";

    if (metricKey === "distribution") {
        graph.style.display = "none";
        valueEl.style.display = "none";
        details.style.display = "none";
        distribution.style.display = "block";

        renderDistribution();
        return;
    }

    graph.style.display = "flex";
    valueEl.style.display = "block";
    details.style.display = "block";
    distribution.style.display = "none";

    const dates = getRangeDates();
    const dailyData = buildDailyData(dates);

    const startDate = dates[0];

    let points = [];
    let overallValue = 0;

    // SCORE: CUMULATIVE SCORE INCLUDING PREVIOUS HISTORY

    if (metricKey === "score") {
        let cumulativeScore = 0;

        allResults.forEach(result => {
            if (!result.createdAt?.toDate) return;

            const date = result.createdAt.toDate();
            date.setHours(0, 0, 0, 0);

            if (date < startDate) {
                cumulativeScore += Number(result.score) || 0;
            }
        });

        points = dates.map(date => {
            const day = dailyData[getDateKey(date)];
            const previousScore = cumulativeScore;

            cumulativeScore += day.scoreTotal;

            return {
                date,
                value: cumulativeScore,
                change: cumulativeScore - previousScore,
                count: day.quizCount
            };
        });

        overallValue = cumulativeScore;
    }

    // ACCURACY: DAILY ACCURACY WITH CARRY FORWARD

    else if (metricKey === "accuracy") {
        let lastAccuracy = 0;

        points = dates.map(date => {
            const day = dailyData[getDateKey(date)];
            const previousAccuracy = lastAccuracy;

            if (day.totalQuestions > 0) {
                lastAccuracy =
                    (day.correct / day.totalQuestions) * 100;
            }

            return {
                date,
                value: lastAccuracy,
                change: lastAccuracy - previousAccuracy,
                count: day.quizCount
            };
        });

        const totalCorrect = dates.reduce(
            (sum, date) => sum + dailyData[getDateKey(date)].correct,
            0
        );

        const totalQuestions = dates.reduce(
            (sum, date) => sum + dailyData[getDateKey(date)].totalQuestions,
            0
        );

        overallValue = totalQuestions
            ? (totalCorrect / totalQuestions) * 100
            : 0;
    }

    if (!points.some(point => point.count > 0)) {
        graph.textContent = "No quiz data for this time range.";
        valueEl.textContent = metricKey === "score" ? "0 points" : "0.0%";
        details.textContent = "No quiz activity in this period.";
        return;
    }

    const suffix = metricKey === "score" ? " points" : "%";

    valueEl.textContent = overallValue.toFixed(1) + suffix;

    drawGraph(points, metricKey, suffix);
}

// GRAPH DRAWING

function drawGraph(points, metricKey, suffix) {
    const graph = $("graphArea");
    const details = $("graphPointDetails");

    const width = 340;
    const height = 220;

    const left = 42;
    const right = 12;
    const top = 15;
    const bottom = 38;

    const chartWidth = width - left - right;
    const chartHeight = height - top - bottom;

    const isAccuracy = metricKey === "accuracy";

    let maxValue;

    if (isAccuracy) {
        maxValue = 100;
    } else {
        const highest = Math.max(...points.map(point => point.value), 0);
        maxValue = Math.max(10, Math.ceil(highest / 10) * 10);
    }

    const coordinates = points.map((point, index) => ({
        x: left + index * (chartWidth / Math.max(points.length - 1, 1)),
        y: top + chartHeight -
            (point.value / maxValue) * chartHeight,
        point,
        index
    }));

    let lineHTML = "";

    if (isAccuracy) {
        const validPoints = coordinates.filter(p => p.point.count > 0);

        if (validPoints.length > 0) {
            const first = validPoints[0];
            const zeroY = top + chartHeight;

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

            for (let i = 0; i < validPoints.length - 1; i++) {
                const a = validPoints[i];
                const b = validPoints[i + 1];

                lineHTML += `
                    <line
                        x1="${a.x}" y1="${a.y}"
                        x2="${b.x}" y2="${b.y}"
                        stroke="#16A58A"
                        stroke-width="3"
                        stroke-linecap="round"
                    />
                `;
            }

            const last = validPoints[validPoints.length - 1];
            const today = coordinates[coordinates.length - 1];

            if (last.x < today.x) {
                lineHTML += `
                    <line
                        x1="${last.x}" y1="${last.y}"
                        x2="${today.x}" y2="${last.y}"
                        stroke="#16A58A"
                        stroke-width="3"
                        stroke-linecap="round"
                    />
                `;
            }
        }
    } else {
        for (let i = 0; i < coordinates.length - 1; i++) {
            const a = coordinates[i];
            const b = coordinates[i + 1];

            lineHTML += `
                <line
                    x1="${a.x}" y1="${a.y}"
                    x2="${b.x}" y2="${b.y}"
                    stroke="#16A58A"
                    stroke-width="3"
                    stroke-linecap="round"
                />
            `;
        }
    }

    // GRID

    let gridHTML = "";

    for (let i = 0; i <= 4; i++) {
        const value = maxValue - (maxValue * i / 4);
        const y = top + chartHeight * i / 4;

        gridHTML += `
            <line
                x1="${left}" y1="${y}"
                x2="${width - right}" y2="${y}"
                stroke="var(--border)"
                stroke-dasharray="3 4"
            />

            <text
                x="${left - 7}"
                y="${y + 4}"
                text-anchor="end"
                font-size="10"
                fill="var(--muted)">
                ${isAccuracy ? Math.round(value) + "%" : Math.round(value)}
            </text>
        `;
    }

    // DATE LABELS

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

    const circles = coordinates.map(p => `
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

    graph.innerHTML = `
        <svg viewBox="0 0 ${width} ${height}" width="100%">

            ${gridHTML}
            ${lineHTML}
            ${circles}
            ${xLabels}

        </svg>
    `;

    function showSelectedPoint(point) {
        $("graphValue").textContent = point.value.toFixed(1) + suffix;

        const change = point.change || 0;
        const sign = change > 0 ? "+" : "";

        details.textContent =
            `${point.date.toLocaleDateString("en-IN")} · ${sign}${change.toFixed(1)}${suffix} vs previous day · ${point.count} quiz${point.count === 1 ? "" : "zes"}`;
    }

    // DEFAULT: TODAY

    if (coordinates.length > 0) {
        showSelectedPoint(coordinates[coordinates.length - 1].point);
    }

    // CLICK POINT

    graph.querySelectorAll("[data-point]").forEach(circle => {
        circle.addEventListener("click", () => {
            const index = Number(circle.dataset.point);
            showSelectedPoint(coordinates[index].point);
        });
    });
}

// ANSWER DISTRIBUTION

function renderDistribution() {
    const dates = getRangeDates();
    const dailyData = buildDailyData(dates);

    distributionDays = dates;
    selectedDistributionIndex = dates.length - 1;

    drawDistribution();
}

function drawDistribution() {
    const dateLabel = $("distributionDate");
    const donut = $("distributionDonut");
    const legend = $("distributionLegend");
    const totalEl = $("distributionTotal");

    if (!distributionDays.length) return;

    const date = distributionDays[selectedDistributionIndex];
    const data = buildDailyData(distributionDays)[getDateKey(date)];

    const correct = data.correct;
    const wrong = data.wrong;
    const skipped = data.skipped;
    const total = correct + wrong + skipped;

    dateLabel.textContent = date.toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    });

    totalEl.textContent = `${total} Answers`;

    const values = [
        { label: "Correct", count: correct, color: "#16A58A" },
        { label: "Wrong", count: wrong, color: "#E76B6B" },
        { label: "Skipped", count: skipped, color: "#E6B85C" }
    ];

    let currentAngle = 0;

    const segments = total > 0
        ? values.map(item => {
            const angle = item.count / total * 360;
            const start = currentAngle;
            currentAngle += angle;

            return `
                <circle
                    cx="100"
                    cy="100"
                    r="70"
                    fill="none"
                    stroke="${item.color}"
                    stroke-width="28"
                    stroke-dasharray="${angle} ${360 - angle}"
                    transform="rotate(${start - 90} 100 100)"
                />
            `;
        }).join("")
        : `
            <circle
                cx="100" cy="100" r="70"
                fill="none"
                stroke="var(--border)"
                stroke-width="28"
            />
        `;

    donut.innerHTML = `
        <svg viewBox="0 0 200 200">
            ${segments}
            <text
                x="100" y="96"
                text-anchor="middle"
                font-size="25"
                font-weight="700"
                fill="var(--text)">
                ${total}
            </text>
            <text
                x="100" y="117"
                text-anchor="middle"
                font-size="11"
                fill="var(--muted)">
                Answers
            </text>
        </svg>
    `;

    legend.innerHTML = values.map(item => {
        const percent = total
            ? Math.round(item.count / total * 100)
            : 0;

        return `
            <div class="distribution-legend-item">
                <span
                    class="legend-dot"
                    style="background:${item.color}">
                </span>

                <span>${item.label}</span>

                <strong>
                    ${item.count} · ${percent}%
                </strong>
            </div>
        `;
    }).join("");

    $("distributionPrev").disabled =
        selectedDistributionIndex <= 0;

    $("distributionNext").disabled =
        selectedDistributionIndex >= distributionDays.length - 1;
}

$("distributionPrev").addEventListener("click", () => {
    if (selectedDistributionIndex > 0) {
        selectedDistributionIndex--;
        drawDistribution();
    }
});

$("distributionNext").addEventListener("click", () => {
    if (selectedDistributionIndex < distributionDays.length - 1) {
        selectedDistributionIndex++;
        drawDistribution();
    }
});

// BACK BUTTON

$("backButton").addEventListener("click", () => {
    window.location.href =
        view === "teacher" ? "student-management.html" : "student.html";
});

// AUTHENTICATION & PROFILE LOADING

onAuthStateChanged(auth, async user => {
    if (!user) {
        window.location.href = "index.html";
        return;
    }

    try {
        let targetUid;
        let coachingId;

        if (view === "teacher") {
            if (!requestedStudentUid) {
                throw new Error("Student was not selected.");
            }

            const teacherSnap = await getDoc(
                doc(db, "coachings", user.uid)
            );

            if (!teacherSnap.exists()) {
                throw new Error("Coaching account not found.");
            }

            coachingId = user.uid;

            // Verify membership

            const membershipQuery = query(
                collection(db, "memberships"),
                where("studentUid", "==", requestedStudentUid),
                where("coachingId", "==", coachingId)
            );

            const membershipSnap = await getDocs(membershipQuery);

            if (membershipSnap.empty) {
                throw new Error(
                    "This student does not belong to your coaching."
                );
            }

            targetUid = requestedStudentUid;

            const coaching = teacherSnap.data();

            $("coachingName").textContent =
                coaching.coachingName || "My Coaching";

            applyTheme(coaching.selectedTheme);

        } else {
            targetUid = user.uid;
        }

        // LOAD STUDENT PROFILE

        const studentSnap = await getDoc(
            doc(db, "students", targetUid)
        );

        if (!studentSnap.exists()) {
            throw new Error("Student profile not found.");
        }

        const student = studentSnap.data();

        // STUDENT VIEW

        if (view !== "teacher") {
            coachingId = student.currentCoachingId;

            if (!coachingId) {
                throw new Error("Your coaching is not selected.");
            }

            const coachingSnap = await getDoc(
                doc(db, "coachings", coachingId)
            );

            if (coachingSnap.exists()) {
                const coaching = coachingSnap.data();

                $("coachingName").textContent =
                    coaching.coachingName || "My Coaching";

                applyTheme(coaching.selectedTheme);
            }
        }

        displayIdentity(user, student, $("coachingName").textContent);

        displayLevel(student.totalExp);
        displayAchievements(student);

        // FETCH RESULTS FOR THIS STUDENT

        const resultsQuery = query(
    collection(db, "results"),
    where("studentUid", "==", targetUid),
    where("coachingId", "==", coachingId)
);

        const resultsSnap = await getDocs(resultsQuery);

        allResults = resultsSnap.docs
            .map(item => item.data())
            
            .sort((a, b) => {
                const dateA = a.createdAt?.toMillis?.() || 0;
                const dateB = b.createdAt?.toMillis?.() || 0;
                return dateA - dateB;
            });

        displayPerformance(allResults);
        renderGraph();

        await loadMedals(targetUid, coachingId);

    } catch (error) {
        console.error("Student profile error:", error);
        showError(error.message || "Could not load student profile.");
    }
  window.hideQuizzLoader();
});
