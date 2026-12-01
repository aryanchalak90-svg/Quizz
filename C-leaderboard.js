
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
    getDocs,
    query,
    where
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";


/* FIREBASE */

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


/* GLOBAL DATA */

let currentUser = null;
let coachingId = "";

let subjects = [];
let allResults = [];

let selectedSubjectId = "";
let selectedChapterId = "";

let countdownInterval = null;


/* ELEMENTS */

const subjectTabs = document.getElementById("subjectTabs");

const overallTitle = document.getElementById("overallTitle");
const rankingList = document.getElementById("rankingList");
const studentCount = document.getElementById("studentCount");

const chapterSubject = document.getElementById("chapterSubject");
const chapterSelect = document.getElementById("chapterSelect");
const selectedChapterTitle = document.getElementById("selectedChapterTitle");

const chapterRankingList = document.getElementById("chapterRankingList");
const chapterStudentCount = document.getElementById("chapterStudentCount");


/* HELPERS */

function setText(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.textContent = value;
    }
}

function showMessage(container, message) {
    container.replaceChildren();

    const p = document.createElement("p");
    p.className = "empty-text";
    p.textContent = message;

    container.appendChild(p);
}

function formatScore(score) {
    return `${score} pts`;
}

function getAccuracy(correct, wrong) {
    const total = correct + wrong;

    if (!total) return 0;

    return Math.round((correct / total) * 100);
}


/* MONTHLY SYSTEM */

function getResultDate(result) {
    if (!result.createdAt) return null;

    if (typeof result.createdAt.toDate === "function") {
        return result.createdAt.toDate();
    }

    const date = new Date(result.createdAt);

    return Number.isNaN(date.getTime()) ? null : date;
}

function isInCurrentMonth(result) {
    const date = getResultDate(result);
    const now = new Date();

    return !!date &&
        date.getFullYear() === now.getFullYear() &&
        date.getMonth() === now.getMonth();
}

function getMonthlyResults() {
    return allResults.filter(isInCurrentMonth);
}


/* MONTH RESET COUNTDOWN */

function createCountdownCard() {

    if (document.getElementById("monthlyResetCard")) return;

    const card = document.createElement("div");

    card.id = "monthlyResetCard";

    card.style.cssText = `
        background: var(--soft);
        border: 1px solid var(--border);
        border-radius: 16px;
        padding: 16px;
        margin: 12px 0;
        color: var(--text);
    `;

    card.innerHTML = `
        <div style="font-weight:600;margin-bottom:6px;">
            Monthly Leaderboard Reset
        </div>

        <div id="monthlyResetCountdown"
             style="font-size:22px;font-weight:700;color:var(--primary);">
            --
        </div>

        <div id="monthlyResetDate"
             style="font-size:12px;color:var(--muted);margin-top:5px;">
        </div>
    `;

    subjectTabs.parentElement.insertBefore(card, subjectTabs);
}

function updateResetCountdown() {

    const now = new Date();

    const nextMonth = new Date(
        now.getFullYear(),
        now.getMonth() + 1,
        1,
        0, 0, 0, 0
    );

    const difference = nextMonth - now;

    const days = Math.floor(difference / (1000 * 60 * 60 * 24));
    const hours = Math.floor(
        (difference / (1000 * 60 * 60)) % 24
    );
    const minutes = Math.floor(
        (difference / (1000 * 60)) % 60
    );

    setText(
        "monthlyResetCountdown",
        `${days}d ${hours}h ${minutes}m`
    );

    setText(
        "monthlyResetDate",
        `Resets on ${nextMonth.toLocaleDateString("en-IN", {
            day: "numeric",
            month: "long",
            year: "numeric"
        })}`
    );
}

function startCountdown() {

    createCountdownCard();
    updateResetCountdown();

    if (countdownInterval) {
        clearInterval(countdownInterval);
    }

    countdownInterval = setInterval(() => {

        updateResetCountdown();

        // Detect a new month and refresh rankings
        const currentMonthKey =
            `${new Date().getFullYear()}-${new Date().getMonth()}`;

        if (currentMonthKey !== lastMonthKey) {
            lastMonthKey = currentMonthKey;
            renderOverallLeaderboard();

            if (chapterSelect.value) {
                renderChapterLeaderboard();
            }
        }

    }, 60000);
}

let lastMonthKey =
    `${new Date().getFullYear()}-${new Date().getMonth()}`;


/* AUTHENTICATION */

onAuthStateChanged(auth, async (user) => {

    if (!user) {
        window.location.href = "index.html";
        return;
    }

    currentUser = user;

    try {
        await initializeLeaderboard();
    } catch (error) {
        console.error("Leaderboard error:", error);

        showMessage(
            rankingList,
            "Could not load leaderboard. Please check your internet and Firestore rules."
        );
    }
window.hideQuizzLoader();
});


/* INITIALIZE */

async function initializeLeaderboard() {

    coachingId = currentUser.uid;

    const coachingSnap = await getDoc(
        doc(db, "coachings", coachingId)
    );

    if (!coachingSnap.exists()) {
        throw new Error("Coaching profile not found.");
    }

    const coaching = coachingSnap.data();

    setText(
        "coachingName",
        coaching.coachingName || "Your Coaching"
    );


    /* THEMES */

    const READY_THEMES = {
        green: ["#F0F8F5", "#FFFFFF", "#075B50", "#EAF4F0", "#18352F", "#718A83", "#16A58A", "#DCEBE5"],
        blue: ["#F0F9FC", "#FFFFFF", "#075985", "#E0F2FE", "#183344", "#718896", "#0891B2", "#DCEAF0"],
        red: ["#F8F3EE", "#FFFFFF", "#653746", "#F1E5E0", "#40232E", "#927C78", "#A66B65", "#E9DCD5"],
        yellow: ["#FFFBEB", "#FFFFFF", "#A16207", "#FEF3C7", "#422D12", "#927D5D", "#D97706", "#F3E5BD"],
        pink: ["#FFF1F5", "#FFFFFF", "#9D174D", "#FCE7F3", "#4A1830", "#987487", "#DB2777", "#F3D5E2"],
        purple: ["#F5F3FF", "#FFFFFF", "#5B21B6", "#EDE9FE", "#30204D", "#81749B", "#8B5CF6", "#E3DDF5"]
    };

    const colors =
        READY_THEMES[coaching.selectedTheme] || READY_THEMES.green;

    const root = document.documentElement;

    [
        "--bg", "--card", "--primary", "--soft",
        "--text", "--muted", "--accent", "--border"
    ].forEach((variable, index) => {
        root.style.setProperty(variable, colors[index]);
    });

    root.style.setProperty("--secondary", colors[6]);
    root.style.setProperty("--highlight", colors[6]);


    /* LOAD SUBJECTS */

    const subjectQuery = query(
        collection(db, "questionBanks"),
        where("coachingId", "==", coachingId),
        where("type", "==", "subject")
    );

    const subjectSnap = await getDocs(subjectQuery);

    subjects = subjectSnap.docs.map(item => ({
        id: item.id,
        ...item.data()
    }));

    if (subjects.length === 0) {
        showMessage(subjectTabs, "No subjects created yet.");
        showMessage(rankingList, "No subjects available.");
        return;
    }


    /* LOAD RESULTS */

    const resultsQuery = query(
        collection(db, "results"),
        where("coachingId", "==", coachingId)
    );

    const resultsSnap = await getDocs(resultsQuery);

    allResults = resultsSnap.docs.map(item => ({
        id: item.id,
        ...item.data()
    }));


    /* BUILD INTERFACE */

    renderSubjectTabs();
    renderChapterSubjectOptions();

    selectedSubjectId = subjects[0].id;
    chapterSubject.value = selectedSubjectId;

    renderOverallLeaderboard();
    await loadChapters(selectedSubjectId);

    startCountdown();
}


/* SUBJECT TABS */

function renderSubjectTabs() {

    subjectTabs.replaceChildren();

    subjects.forEach(subject => {

        const button = document.createElement("button");

        button.className = "subject-tab";
        button.textContent = subject.name;

        button.addEventListener("click", async () => {

            selectedSubjectId = subject.id;
            selectedChapterId = "";

            renderSubjectTabs();
            renderOverallLeaderboard();

            chapterSubject.value = subject.id;

            await loadChapters(subject.id);

        });

        subjectTabs.appendChild(button);

    });

    updateActiveSubjectTab();
}

function updateActiveSubjectTab() {

    const buttons = subjectTabs.querySelectorAll(".subject-tab");

    buttons.forEach((button, index) => {

        button.classList.toggle(
            "active",
            subjects[index]?.id === selectedSubjectId
        );

    });

}


/* OVERALL RANKINGS */

function getOverallRankings(subjectId) {

    const studentMap = new Map();

    const subjectResults = getMonthlyResults().filter(
        result => result.subjectId === subjectId
    );

    subjectResults.forEach(result => {

        const uid = result.studentUid;

        if (!uid) return;

        if (!studentMap.has(uid)) {

            studentMap.set(uid, {
                uid,
                name: result.studentName || "Student",
                username: result.studentUsername || result.username || "",
                score: 0,
                correct: 0,
                wrong: 0
            });

        }

        const student = studentMap.get(uid);

        student.score += Number(result.score) || 0;
        student.correct += Number(result.correctAnswers) || 0;
        student.wrong += Number(result.wrongAnswers) || 0;

        if (result.studentName) {
            student.name = result.studentName;
        }

        if (result.studentUsername || result.username) {
            student.username =
                result.studentUsername || result.username;
        }

    });

    return [...studentMap.values()]
        .map(student => ({
            ...student,
            accuracy: getAccuracy(student.correct, student.wrong)
        }))
        .sort((a, b) =>
            b.score - a.score || b.accuracy - a.accuracy
        );

}


/* RENDER OVERALL */

function renderOverallLeaderboard() {

    const subject = subjects.find(
        item => item.id === selectedSubjectId
    );

    if (!subject) return;

    setText(
        "overallTitle",
        `${subject.name} — Monthly Rankings`
    );

    const rankings = getOverallRankings(selectedSubjectId);

    renderPodium(rankings);
    renderRankingList(rankingList, rankings);

    if (studentCount) {
        studentCount.textContent = `${rankings.length} students`;
    }

    updateActiveSubjectTab();
}


/* TOP THREE */

function renderPodium(rankings) {

    const places = [
        {
            item: rankings[0],
            name: "firstName",
            username: "firstUsername",
            score: "firstScore",
            avatar: "firstAvatar",
            medal: "🥇"
        },
        {
            item: rankings[1],
            name: "secondName",
            username: "secondUsername",
            score: "secondScore",
            avatar: "secondAvatar",
            medal: "🥈"
        },
        {
            item: rankings[2],
            name: "thirdName",
            username: "thirdUsername",
            score: "thirdScore",
            avatar: "thirdAvatar",
            medal: "🥉"
        }
    ];

    places.forEach(place => {

        const student = place.item;

        setText(
            place.name,
            student ? `${place.medal} ${student.name}` : "—"
        );

        setText(
            place.username,
            student?.username ? `@${student.username}` : "@—"
        );

        setText(
            place.score,
            student ? formatScore(student.score) : "0 pts"
        );

        setText(
            place.avatar,
            student ? student.name.charAt(0).toUpperCase() : "—"
        );

    });

}


/* RANKING LIST */

function renderRankingList(container, rankings) {

    container.replaceChildren();

    if (rankings.length === 0) {
        showMessage(container, "No quiz attempts this month.");
        return;
    }

    rankings.forEach((student, index) => {

        const row = document.createElement("div");
        row.className = "ranking-row";

        const rank = document.createElement("div");
        rank.className = "rank-number";

        const medals = ["🥇", "🥈", "🥉"];
        rank.textContent = medals[index] || index + 1;

        const details = document.createElement("div");
        details.className = "student-details";

        const name = document.createElement("strong");
        name.textContent = student.name;

        const username = document.createElement("span");
        username.textContent = student.username
            ? `@${student.username}`
            : `Accuracy: ${student.accuracy}%`;

        details.append(name, username);

        const score = document.createElement("div");
        score.className = "student-score";

        const points = document.createElement("strong");
        points.textContent = formatScore(student.score);

        const accuracy = document.createElement("span");
        accuracy.textContent = `${student.accuracy}% accuracy`;

        score.append(points, accuracy);

        row.append(rank, details, score);

        container.appendChild(row);

    });

}


/* CHAPTER SUBJECT OPTIONS */

function renderChapterSubjectOptions() {

    chapterSubject.replaceChildren();

    subjects.forEach(subject => {

        const option = document.createElement("option");

        option.value = subject.id;
        option.textContent = subject.name;

        chapterSubject.appendChild(option);

    });

}


/* LOAD CHAPTERS */

async function loadChapters(subjectId) {

    chapterSelect.replaceChildren();

    const defaultOption = document.createElement("option");
    defaultOption.value = "";
    defaultOption.textContent = "Select chapter";

    chapterSelect.appendChild(defaultOption);

    chapterSelect.disabled = true;

    selectedChapterId = "";

    setText("selectedChapterTitle", "Select a chapter");

    showMessage(
        chapterRankingList,
        "Select a chapter to view rankings."
    );

    const chapterSnap = await getDocs(
        collection(
            db,
            "questionBanks",
            subjectId,
            "chapters"
        )
    );

    chapterSnap.forEach(item => {

        const chapter = item.data();

        const option = document.createElement("option");

        option.value = item.id;
        option.textContent = chapter.name || "Chapter";

        chapterSelect.appendChild(option);

    });

    if (chapterSnap.empty) {
        defaultOption.textContent = "No chapters available";
        return;
    }

    chapterSelect.disabled = false;

}


/* CHAPTER RANKINGS */

function getChapterRankings(subjectId, chapterId) {

    const studentMap = new Map();

    const chapterResults = getMonthlyResults().filter(result =>
        result.subjectId === subjectId &&
        result.chapterId === chapterId
    );

    chapterResults.forEach(result => {

        const uid = result.studentUid;

        if (!uid) return;

        if (!studentMap.has(uid)) {

            studentMap.set(uid, {
                uid,
                name: result.studentName || "Student",
                username: result.studentUsername || result.username || "",
                score: 0,
                correct: 0,
                wrong: 0
            });

        }

        const student = studentMap.get(uid);

        student.score += Number(result.score) || 0;
        student.correct += Number(result.correctAnswers) || 0;
        student.wrong += Number(result.wrongAnswers) || 0;

        if (result.studentName) {
            student.name = result.studentName;
        }

        if (result.studentUsername || result.username) {
            student.username =
                result.studentUsername || result.username;
        }

    });

    return [...studentMap.values()]
        .map(student => ({
            ...student,
            accuracy: getAccuracy(student.correct, student.wrong)
        }))
        .sort((a, b) =>
            b.score - a.score || b.accuracy - a.accuracy
        );

}


function renderChapterLeaderboard() {

    const subjectId = chapterSubject.value;
    const chapterId = chapterSelect.value;

    if (!subjectId || !chapterId) return;

    selectedChapterId = chapterId;

    const chapterName =
        chapterSelect.options[chapterSelect.selectedIndex].textContent;

    setText("selectedChapterTitle", chapterName);

    const rankings = getChapterRankings(
        subjectId,
        chapterId
    );

    renderRankingList(chapterRankingList, rankings);

    if (chapterStudentCount) {
        chapterStudentCount.textContent =
            `${rankings.length} students`;
    }

}


/* SELECTOR EVENTS */

chapterSubject.addEventListener("change", async () => {

    const subjectId = chapterSubject.value;

    selectedSubjectId = subjectId;

    renderSubjectTabs();
    renderOverallLeaderboard();

    await loadChapters(subjectId);

});


chapterSelect.addEventListener("change", () => {

    if (!chapterSelect.value) return;

    renderChapterLeaderboard();

});


/* SETTINGS */

const settingsButton =
    document.getElementById("settingsButton");
if (settingsButton) {
    settingsButton.addEventListener("click", () => {
        window.location.href = "C-setting.html";
    });
}