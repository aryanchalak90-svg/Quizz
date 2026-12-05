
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
let distributionDays = [];
let selectedDistributionIndex = 0;
let graphPoints = [];
let selectedGraphIndex = 0;
let graphPointerActive = false;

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
        .map(item => item.data())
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

// DATE HELPERS

function getDateKey(date) {
    return new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate()
    ).toDateString();
}

function getMonthDates(includeFuture = true) {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();

    const totalDays = new Date(year, month + 1, 0).getDate();
    const lastDay = includeFuture ? totalDays : now.getDate();

    const dates = [];

    for (let day = 1; day <= lastDay; day++) {
        dates.push(new Date(year, month, day));
    }

    return dates;
}

function getResultDate(result) {
    if (!result.createdAt?.toDate) return null;

    const date = result.createdAt.toDate();
    date.setHours(0, 0, 0, 0);

    return date;
}

function getResultTotalQuestions(result) {
    return (
        Number(result.totalQuestions) ||
        (
            (Number(result.correctAnswers) || 0) +
            (Number(result.wrongAnswers) || 0) +
            (Number(result.unansweredAnswers) || 0)
        )
    );
}

// MONTHLY PERFORMANCE CARDS

function displayPerformance(results) {
    const now = new Date();

    const monthlyResults = results.filter(result => {
        const date = getResultDate(result);

        return date &&
            date.getFullYear() === now.getFullYear() &&
            date.getMonth() === now.getMonth();
    });

    let score = 0;
    let correct = 0;
    let wrong = 0;
    let totalQuestions = 0;

    monthlyResults.forEach(result => {
        score += Number(result.score) || 0;
        correct += Number(result.correctAnswers) || 0;
        wrong += Number(result.wrongAnswers) || 0;
        totalQuestions += getResultTotalQuestions(result);
    });

    const accuracy = totalQuestions > 0
        ? (correct / totalQuestions) * 100
        : 0;

    $("averageScore").textContent =
        Math.round(score).toLocaleString();

    $("bestScore").textContent =
        accuracy.toFixed(1) + "%";

    $("correctAnswers").textContent =
        correct.toLocaleString();

    $("wrongAnswers").textContent =
        wrong.toLocaleString();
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
        const date = getResultDate(result);
        if (!date) return;

        const day = dailyData[getDateKey(date)];
        if (!day) return;

        day.scoreTotal += Number(result.score) || 0;
        day.quizCount++;

        day.correct += Number(result.correctAnswers) || 0;
        day.wrong += Number(result.wrongAnswers) || 0;
        day.skipped += Number(result.unansweredAnswers) || 0;

        day.totalQuestions += getResultTotalQuestions(result);
    });

    return dailyData;
}

// GRAPH DATA

function buildGraphPoints(metricKey) {
    const dates = getMonthDates(true);
    const dailyData = buildDailyData(dates);

    const todayIndex = new Date().getDate() - 1;

    let cumulativeScore = 0;
    let cumulativeCorrect = 0;
    let cumulativeQuestions = 0;

    return dates.map((date, index) => {
        const day = dailyData[getDateKey(date)];

        const previousScore = cumulativeScore;
        const previousAccuracy = cumulativeQuestions > 0
            ? (cumulativeCorrect / cumulativeQuestions) * 100
            : 0;

        if (index <= todayIndex) {
            cumulativeScore += day.scoreTotal;
            cumulativeCorrect += day.correct;
            cumulativeQuestions += day.totalQuestions;
        }

        const cumulativeAccuracy = cumulativeQuestions > 0
            ? (cumulativeCorrect / cumulativeQuestions) * 100
            : 0;

        const dailyAccuracy = day.totalQuestions > 0
            ? (day.correct / day.totalQuestions) * 100
            : null;

        return {
            date,
            score: cumulativeScore,
            scoreChange: index <= todayIndex
                ? cumulativeScore - previousScore
                : 0,
            accuracy: cumulativeAccuracy,
            accuracyChange: cumulativeAccuracy - previousAccuracy,
            dailyAccuracy,
            count: day.quizCount,
            correct: day.correct,
            wrong: day.wrong,
            skipped: day.skipped,
            totalQuestions: day.totalQuestions
        };
    });
}

// GRAPH SWITCHING

$("graphMetric").addEventListener("change", renderGraph);

function renderGraph() {
    const metricKey = $("graphMetric").value;

    const graph = $("graphArea");
    const valueEl = $("graphValue");
    const details = $("graphPointDetails");
    const distribution = $("graphDistribution");

    graph.innerHTML = "";
    details.textContent = "";

    const period = $("graphPeriod");

    if (period) {
        period.textContent = new Date().toLocaleDateString("en-IN", {
            month: "long",
            year: "numeric"
        });
    }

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

    graphPoints = buildGraphPoints(metricKey);

    const todayIndex = new Date().getDate() - 1;
    selectedGraphIndex = todayIndex;

    const currentPoint = graphPoints[todayIndex];

    if (metricKey === "score") {
        valueEl.textContent =
            Math.round(currentPoint.score).toLocaleString() + " points";
    } else {
        valueEl.textContent =
            currentPoint.accuracy.toFixed(1) + "%";
    }

    drawGraph(metricKey);
}

// GRAPH DETAILS

function showGraphDetails(index, metricKey) {
    const point = graphPoints[index];
    if (!point) return;

    selectedGraphIndex = index;

    const valueEl = $("graphValue");
    const details = $("graphPointDetails");

    const dateText = point.date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });

    if (metricKey === "score") {
        valueEl.textContent =
            Math.round(point.score).toLocaleString() + " points";

        const change = Math.round(point.scoreChange);
        const sign = change > 0 ? "+" : "";

        details.textContent =
    `${dateText} · ${sign}${change} today · ${point.count} quizzes`;

    } else {
        valueEl.textContent =
            point.accuracy.toFixed(1) + "%";

        details.textContent =
            `${dateText} · ${point.accuracy.toFixed(1)}% cumulative accuracy · ${
                point.dailyAccuracy === null
                    ? "No quizzes"
                    : "Daily accuracy: " + point.dailyAccuracy.toFixed(1) + "%"
            } · ${point.count} quizzes`;
    }
}

// GRAPH DRAWING AND DRAGGING

function drawGraph(metricKey) {
    const graph = $("graphArea");

    const width = 360;
    const height = 250;

    const left = 48;
    const right = 12;
    const top = 18;
    const bottom = 38;

    const chartWidth = width - left - right;
    const chartHeight = height - top - bottom;

    const isAccuracy = metricKey === "accuracy";
    const todayIndex = new Date().getDate() - 1;

    const visiblePoints = graphPoints.slice(0, todayIndex + 1);

    const highest = Math.max(
        ...visiblePoints.map(point =>
            isAccuracy ? point.accuracy : point.score
        ),
        0
    );

    function niceStep(value) {
        const power = Math.pow(
            10,
            Math.floor(Math.log10(Math.max(value, 1)))
        );

        const fraction = value / power;

        if (fraction <= 1) return power;
        if (fraction <= 2) return 2 * power;
        if (fraction <= 5) return 5 * power;

        return 10 * power;
    }

    const step = isAccuracy
        ? 25
        : niceStep(Math.max(highest / 5, 1));

    const maxValue = isAccuracy
        ? 100
        : Math.max(
            step * 4,
            Math.ceil((highest * 1.3) / step) * step
        );

    const coordinates = visiblePoints.map((point, index) => {
        const value = isAccuracy ? point.accuracy : point.score;

        return {
            x: left + index * (chartWidth / Math.max(graphPoints.length - 1, 1)),
            y: top + chartHeight - (value / maxValue) * chartHeight,
            point,
            index
        };
    });

    // GRID

    let gridHTML = "";

    const divisions = maxValue / step;

    for (let i = 0; i <= divisions; i++) {
        const value = maxValue - i * step;
        const y = top + chartHeight * i / divisions;

        gridHTML += `
            <line
                x1="${left}"
                y1="${y}"
                x2="${width - right}"
                y2="${y}"
                stroke="var(--border)"
                stroke-width="1"
                stroke-dasharray="3 4"
            />

            <text
                x="${left - 8}"
                y="${y + 4}"
                text-anchor="end"
                font-size="10"
                fill="var(--muted)">
                ${Math.round(value)}${isAccuracy ? "%" : ""}
            </text>
        `;
    }

    // EXACT CURRENT VALUE HIGHLIGHT

    const currentPoint = coordinates[todayIndex];

    const currentValue = isAccuracy
        ? currentPoint.point.accuracy
        : currentPoint.point.score;

    const currentY = currentPoint.y;

    const currentLineHTML = `
        <line
            x1="${left}"
            y1="${currentY}"
            x2="${width - right}"
            y2="${currentY}"
            stroke="var(--accent)"
            stroke-width="1.5"
            stroke-dasharray="4 3"
            opacity="0.8"
        />

        <text
            x="${left - 7}"
            y="${Math.max(top + 4, currentY - 7)}"
            text-anchor="end"
            font-size="10"
            font-weight="700"
            fill="var(--accent)">
            ${isAccuracy ? currentValue.toFixed(0) + "%" : Math.round(currentValue)}
        </text>
    `;

    // SMOOTH LINE

    let linePath = "";

    if (coordinates.length > 0) {
        linePath = `M ${coordinates[0].x} ${coordinates[0].y}`;

        for (let i = 0; i < coordinates.length - 1; i++) {
            const a = coordinates[i];
            const b = coordinates[i + 1];

            const middleX = (a.x + b.x) / 2;

            linePath += `
                C ${middleX} ${a.y},
                  ${middleX} ${b.y},
                  ${b.x} ${b.y}
            `;
        }
    }

    const areaPath = coordinates.length > 0
        ? `
            ${linePath}
            L ${coordinates[coordinates.length - 1].x} ${top + chartHeight}
            L ${coordinates[0].x} ${top + chartHeight}
            Z
        `
        : "";

    const lineHTML = `
        <defs>
            <linearGradient id="monthlyGraphGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.22"/>
                <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.01"/>
            </linearGradient>
        </defs>

        <path d="${areaPath}" fill="url(#monthlyGraphGradient)"/>

        <path
            d="${linePath}"
            fill="none"
            stroke="var(--accent)"
            stroke-width="3"
            stroke-linecap="round"
            stroke-linejoin="round"
        />
    `;

    // DATE LABELS

    const totalDays = graphPoints.length;

    const xLabels = graphPoints.map((point, index) => {
        const day = point.date.getDate();

        if (
            day !== 1 &&
            day % 5 !== 0 &&
            day !== totalDays
        ) {
            return "";
        }

        const x =
            left + index * (chartWidth / Math.max(totalDays - 1, 1));

        return `
            <text
                x="${x}"
                y="${height - 10}"
                text-anchor="middle"
                font-size="10"
                fill="var(--muted)">
                ${day}
            </text>
        `;
    }).join("");

    // ONLY ONE VISIBLE DOT

    const selected = coordinates[selectedGraphIndex];

    const selectedHTML = `
        <line
            x1="${selected.x}"
            y1="${top}"
            x2="${selected.x}"
            y2="${top + chartHeight}"
            stroke="var(--accent)"
            stroke-width="1"
            stroke-dasharray="3 4"
            opacity="0.6"
            id="selectedGraphLine"
        />

        <circle
            cx="${selected.x}"
            cy="${selected.y}"
            r="6"
            fill="var(--primary)"
            stroke="var(--surface)"
            stroke-width="2.5"
            id="selectedGraphDot"
        />
    `;

    graph.innerHTML = `
        <svg
            id="monthlyGraphSvg"
            viewBox="0 0 ${width} ${height}"
            width="100%"
            height="100%"
            role="img"
            aria-label="Monthly ${isAccuracy ? "accuracy" : "score"} graph">

            ${gridHTML}
            ${currentLineHTML}
            ${lineHTML}
            ${selectedHTML}
            ${xLabels}

        </svg>
    `;

    const svg = $("monthlyGraphSvg");

    svg.style.touchAction = "none";
    svg.style.cursor = "grab";

    showGraphDetails(selectedGraphIndex, metricKey);

    // SELECT A DAY BY TOUCH OR DRAG

    function selectNearestDay(event) {
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;

    const svgPoint = point.matrixTransform(
        svg.getScreenCTM().inverse()
    );

    const relativeX = Math.max(
        0,
        Math.min(chartWidth, svgPoint.x - left)
    );

    const nearestIndex = Math.round(
        relativeX / (
            chartWidth / Math.max(graphPoints.length - 1, 1)
        )
    );

    const safeIndex = Math.max(
        0,
        Math.min(todayIndex, nearestIndex)
    );

    if (safeIndex !== selectedGraphIndex) {
        selectedGraphIndex = safeIndex;

        const selected = coordinates[safeIndex];

        $("selectedGraphLine").setAttribute("x1", selected.x);
        $("selectedGraphLine").setAttribute("x2", selected.x);

        $("selectedGraphDot").setAttribute("cx", selected.x);
        $("selectedGraphDot").setAttribute("cy", selected.y);

        showGraphDetails(safeIndex, metricKey);
    }
    }

    svg.addEventListener("pointerdown", event => {
        graphPointerActive = true;
        svg.style.cursor = "grabbing";

        event.preventDefault();

        try {
            svg.setPointerCapture(event.pointerId);
        } catch (error) {}

        selectNearestDay(event);
    });

    svg.addEventListener("pointermove", event => {
        if (!graphPointerActive) return;

        selectNearestDay(event);
    });

    function stopGraphDragging() {
        graphPointerActive = false;

        const currentSvg = $("monthlyGraphSvg");

        if (currentSvg) {
            currentSvg.style.cursor = "grab";
        }
    }

    svg.addEventListener("pointerup", stopGraphDragging);
    svg.addEventListener("pointercancel", stopGraphDragging);
    svg.addEventListener("lostpointercapture", stopGraphDragging);
}

// ANSWER DISTRIBUTION

function renderDistribution() {
    distributionDays = getMonthDates(false);
    selectedDistributionIndex = distributionDays.length - 1;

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
                cx="100"
                cy="100"
                r="70"
                fill="none"
                stroke="var(--border)"
                stroke-width="28"
            />
        `;

    donut.innerHTML = `
        <svg viewBox="0 0 200 200">
            ${segments}

            <text
                x="100"
                y="96"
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
