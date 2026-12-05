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
    where,
    setDoc,
    serverTimestamp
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
let studentData = {};
let coachingId = "";

let subjects = [];
let allResults = [];

let selectedSubjectId = "";
let selectedChapterId = "";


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

/* MONTHLY RESET COUNTDOWN */

function updateResetCountdown() {
    const now = new Date();

    const nextReset = new Date(
        now.getFullYear(),
        now.getMonth() + 1,
        1,
        0, 0, 0
    );

    const remaining = nextReset - now;

    const days = Math.floor(remaining / (1000 * 60 * 60 * 24));
    const hours = Math.floor((remaining / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((remaining / (1000 * 60)) % 60);

    setText(
        "resetCountdown",
        `${days}d ${hours}h ${minutes}m`
    );

    setText(
        "resetDate",
        `Reset: ${nextReset.toLocaleDateString("en-IN", {
            day: "numeric",
            month: "long"
        })}, 12:00 AM`
    );
}

updateResetCountdown();
setInterval(updateResetCountdown, 60000);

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

function getResultDate(result) {
    if (!result.createdAt) return null;
    if (typeof result.createdAt.toDate === "function") return result.createdAt.toDate();

    const date = new Date(result.createdAt);
    return Number.isNaN(date.getTime()) ? null : date;
}

function isInMonth(result, year, month) {
    const date = getResultDate(result);
    return !!date && date.getFullYear() === year && date.getMonth() === month;
}

function getMonthResults(year, month) {
    return allResults.filter(result => isInMonth(result, year, month));
}

function getPreviousMonth() {
    const date = new Date();
    date.setDate(1);
    date.setHours(0, 0, 0, 0);
    date.setMonth(date.getMonth() - 1);
    return { year: date.getFullYear(), month: date.getMonth() };
}

function getRankedStudents(studentMap) {
    const students = [...studentMap.values()].map(student => ({
        ...student,
        accuracy: getAccuracy(student.correct, student.wrong)
    }));

    students.sort((a, b) => (b.score - a.score) || (b.accuracy - a.accuracy));

    let previousScore = null;
    let previousAccuracy = null;
    let currentRank = 0;

    students.forEach((student, index) => {
        if (
            index === 0 ||
            student.score !== previousScore ||
            student.accuracy !== previousAccuracy
        ) {
            currentRank = index + 1;
        }
        student.rank = currentRank;
        previousScore = student.score;
        previousAccuracy = student.accuracy;
    });

    return students;
}

/*
 * Free monthly medal finalization.
 * The first leaderboard visit in a new month calculates the previous month.
 */
async function finalizePreviousMonthMedals() {
    const { year, month } = getPreviousMonth();
    const previousMonthResults = getMonthResults(year, month);
    if (!previousMonthResults.length) return;

    for (const subject of subjects) {
        const subjectResults = previousMonthResults.filter(
            result => result.subjectId === subject.id
        );
        const studentMap = new Map();

        subjectResults.forEach(result => {
            const uid = result.studentUid;
            if (!uid) return;

            if (!studentMap.has(uid)) {
                studentMap.set(uid, {
                    uid,
                    name: result.studentName || "Student",
                    score: 0,
                    correct: 0,
                    wrong: 0
                });
            }

            const student = studentMap.get(uid);
            student.score += Number(result.score) || 0;
            student.correct += Number(result.correctAnswers) || 0;
            student.wrong += Number(result.wrongAnswers) || 0;
            if (result.studentName) student.name = result.studentName;
        });

        const winners = getRankedStudents(studentMap).filter(
    student => student.rank <= 3 && student.uid === currentUser.uid
);

        for (const winner of winners) {
            const medalType = winner.rank === 1
                ? "gold"
                : winner.rank === 2
                    ? "silver"
                    : "bronze";

            const medalId = [
                coachingId,
                subject.id,
                year,
                String(month + 1).padStart(2, "0"),
                winner.uid
            ].join("_").replace(/[^a-zA-Z0-9_-]/g, "_");

            await setDoc(doc(db, "medals", medalId), {
                studentUid: winner.uid,
                studentName: winner.name,
                coachingId,
                subjectId: subject.id,
                subjectName: subject.name || "Subject",
                rank: winner.rank,
                medalType,
                month: month + 1,
                year,
                awardedAt: serverTimestamp()
            });
        }
    }
}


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

    const studentRef = doc(db, "students", currentUser.uid);
    const studentSnap = await getDoc(studentRef);

    if (!studentSnap.exists()) {
        throw new Error("Student profile not found.");
    }

    studentData = studentSnap.data();
    coachingId = studentData.currentCoachingId;

    if (!coachingId) {
        throw new Error("No coaching selected.");
    }

    setText("yourOverallName", studentData.name || "You");
    setText("yourChapterName", studentData.name || "You");

    // Coaching name

    const coachingSnap = await getDoc(
        doc(db, "coachings", coachingId)
    );

    if (coachingSnap.exists()) {
        const coaching = coachingSnap.data();

        setText(
            "coachingName",
            coaching.coachingName || "Your Coaching"
        );

        const READY_THEMES = {
            green: ["#F0F8F5", "#FFFFFF", "#075B50", "#EAF4F0", "#18352F", "#718A83", "#16A58A", "#DCEBE5"],
            blue: ["#F0F9FC", "#FFFFFF", "#075985", "#E0F2FE", "#183344", "#718896", "#0891B2", "#DCEAF0"],
            red: ["#F8F3EE", "#FFFFFF", "#653746", "#F1E5E0", "#40232E", "#927C78", "#A66B65", "#E9DCD5"],
            yellow: ["#FFFBEB", "#FFFFFF", "#A16207", "#FEF3C7", "#422D12", "#927D5D", "#D97706", "#F3E5BD"],
            pink: ["#FFF1F5", "#FFFFFF", "#9D174D", "#FCE7F3", "#4A1830", "#987487", "#DB2777", "#F3D5E2"],
            purple: ["#F5F3FF", "#FFFFFF", "#5B21B6", "#EDE9FE", "#30204D", "#81749B", "#8B5CF6", "#E3DDF5"]
        };

        const colors = READY_THEMES[coaching.selectedTheme] || READY_THEMES.green;
        const root = document.documentElement;

        [
            "--bg", "--card", "--primary", "--soft",
            "--text", "--muted", "--accent", "--border"
        ].forEach((variable, index) => {
            root.style.setProperty(variable, colors[index]);
        });

        root.style.setProperty("--secondary", colors[6]);
        root.style.setProperty("--highlight", colors[6]);
    }

    // Load subjects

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

    // Load all coaching results

    const resultsQuery = query(
        collection(db, "results"),
        where("coachingId", "==", coachingId)
    );

    const resultsSnap = await getDocs(resultsQuery);

    allResults = resultsSnap.docs.map(item => ({
        id: item.id,
        ...item.data()
    }));

    // Finalize the previous month's medals after the month has ended.
     try {
    await finalizePreviousMonthMedals();
} catch (error) {
    console.error("Medal generation error:", error);
     }

    // Build interface

    renderSubjectTabs();
    renderChapterSubjectOptions();

    selectedSubjectId = subjects[0].id;
    chapterSubject.value = selectedSubjectId;

    renderOverallLeaderboard();
    await loadChapters(selectedSubjectId);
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

    const now = new Date();
    const subjectResults = getMonthResults(
        now.getFullYear(),
        now.getMonth()
    ).filter(result => result.subjectId === subjectId);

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

    return getRankedStudents(studentMap);

}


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

    setText(
        "studentCount",
        `${rankings.length} students`
    );

    renderPodium(rankings);

    renderRankingList(
        rankingList,
        rankings,
        currentUser.uid
    );

    renderYourPosition(
        rankings,
        "yourOverallRank",
        "yourOverallAccuracy",
        "yourOverallScore"
    );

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
            avatar: "firstAvatar"
        },
        {
            item: rankings[1],
            name: "secondName",
            username: "secondUsername",
            score: "secondScore",
            avatar: "secondAvatar"
        },
        {
            item: rankings[2],
            name: "thirdName",
            username: "thirdUsername",
            score: "thirdScore",
            avatar: "thirdAvatar"
        }
    ];

    places.forEach(place => {

        const student = place.item;

        setText(
            place.name,
            student ? student.name : "—"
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

function renderRankingList(container, rankings, uid) {

    container.replaceChildren();

    if (rankings.length === 0) {
        showMessage(container, "No quiz attempts yet.");
        return;
    }

    rankings.forEach((student, index) => {

        const row = document.createElement("div");

        row.className = "ranking-row";

        if (student.uid === uid) {
            row.classList.add("current-user");
        }

        const rank = document.createElement("div");
        rank.className = "rank-number";
        rank.textContent = student.rank || index + 1;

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


/* YOUR POSITION */

function renderYourPosition(
    rankings,
    rankId,
    accuracyId,
    scoreId
) {

    const index = rankings.findIndex(
        student => student.uid === currentUser.uid
    );

    if (index === -1) {

        setText(rankId, "—");
        setText(accuracyId, "Accuracy: 0%");
        setText(scoreId, "0 pts");

        return;
    }

    const student = rankings[index];

    setText(rankId, `#${student.rank || index + 1}`);
    setText(
        accuracyId,
        `Accuracy: ${student.accuracy}%`
    );
    setText(
        scoreId,
        formatScore(student.score)
    );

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

    setText("chapterStudentCount", "0 students");

    setText("yourChapterRank", "—");
    setText("yourChapterAccuracy", "Accuracy: 0%");
    setText("yourChapterScore", "0 pts");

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

    const now = new Date();

    const chapterResults = getMonthResults(
        now.getFullYear(),
        now.getMonth()
    ).filter(result =>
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
        .sort((a, b) => b.score - a.score);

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

    setText(
        "chapterStudentCount",
        `${rankings.length} students`
    );

    renderRankingList(
        chapterRankingList,
        rankings,
        currentUser.uid
    );

    renderYourPosition(
        rankings,
        "yourChapterRank",
        "yourChapterAccuracy",
        "yourChapterScore"
    );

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
        window.location.href = "settings.html";
    });
}
