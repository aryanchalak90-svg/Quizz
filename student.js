
// =========================
// FIREBASE IMPORTS
// =========================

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
    collection,
    query,
    where,
    getDocs
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";


// =========================
// FIREBASE CONFIGURATION
// =========================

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


// =========================
// PAGE ELEMENTS
// =========================

const studentName = document.getElementById("studentName");
const studentClass = document.getElementById("studentClass");
const studentAvatar = document.getElementById("studentAvatar");
const noticeTitle = document.getElementById("noticeTitle");
const noticeMessage = document.getElementById("noticeMessage");
const noticeDate = document.querySelector(".notice-date");

const headerCoachingName =
    document.getElementById("headerCoachingName");
const headerStudentAvatar =
    document.getElementById("headerStudentAvatar");

const headerStudentName =
    document.getElementById("headerStudentName");

const headerStudentRank =
    document.getElementById("headerStudentRank");

const coachingLogo =
    document.getElementById("coachingLogo");

const settingsButton =
    document.getElementById("settingsButton");

const subjectGrid =
    document.getElementById("subjectGrid");

const suggestedQuizTitle =
    document.getElementById("suggestedQuizTitle");

const suggestedQuizChapter =
    document.getElementById("suggestedQuizChapter");

const suggestedQuizCard =
    document.getElementById("suggestedQuizCard");


// =========================
// STATUS MESSAGE
// =========================

function showStatus(message) {
    let statusBox = document.getElementById("studentStatus");

    if (!statusBox) {
        statusBox = document.createElement("div");
        statusBox.id = "studentStatus";

        statusBox.style.padding = "16px";
        statusBox.style.margin = "16px 0";
        statusBox.style.border = "1px solid #DCEBE5";
        statusBox.style.borderRadius = "12px";
        statusBox.style.background = "#FFFFFF";
        statusBox.style.color = "#18352F";
        statusBox.style.fontSize = "13px";

        const main = document.querySelector("main");

        if (main) {
            main.prepend(statusBox);
        } else {
            document.body.prepend(statusBox);
        }
    }

    statusBox.textContent = message;
}


// =========================
// STUDENT AVATAR
// =========================

function displayStudentAvatar(user, student) {
    if (!studentAvatar) return;

    if (user.photoURL) {
        studentAvatar.innerHTML = "";

        const image = document.createElement("img");
        image.src = user.photoURL;
        image.alt = "Student profile photo";

        studentAvatar.appendChild(image);
    } else {
        studentAvatar.textContent =
            (student.name || user.displayName || "S")
                .charAt(0)
                .toUpperCase();
    }
}
// =========================
// STUDENT HEADER RANK
// =========================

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

    return { level, rank };
}


// =========================
// UPDATE STUDENT HEADER
// =========================

function renderStudentHeader(user, student) {
    const name =
        student.name ||
        student.displayName ||
        user.displayName ||
        "Student";

    if (headerStudentName) {
        headerStudentName.textContent = name;
    }

    const totalExp = Math.max(
        0,
        Number(student.totalExp) || 0
    );

    const info = getLevelInfo(totalExp);

    if (headerStudentRank) {
        headerStudentRank.textContent =
            `${info.rank} · Lvl ${info.level}`;
    }

    if (headerStudentAvatar) {
        const photoURL =
            user.photoURL ||
            student.photoURL ||
            student.photoUrl;

        if (photoURL) {
            headerStudentAvatar.innerHTML = "";

            const image = document.createElement("img");
            image.src = photoURL;
            image.alt = "Student profile photo";

            image.onerror = () => {
                headerStudentAvatar.textContent =
                    name.charAt(0).toUpperCase();
            };

            headerStudentAvatar.appendChild(image);
        } else {
            headerStudentAvatar.textContent =
                name.charAt(0).toUpperCase();
        }
    }
}


// =========================
// SUBJECT PERFORMANCE
// =========================

async function loadSubjectPerformance(coachingId, studentUid) {
    if (!subjectGrid) return;

    subjectGrid.innerHTML =
        '<div class="subject-loading">Loading your subjects...</div>';

    try {
        const subjectQuery = query(
            collection(db, "questionBanks"),
            where("coachingId", "==", coachingId),
            where("type", "==", "subject")
        );

        const subjectSnapshot = await getDocs(subjectQuery);

        if (subjectSnapshot.empty) {
            subjectGrid.innerHTML =
                '<div class="subject-empty">Your teacher has not added any subjects yet.</div>';
            return;
        }

        const resultsQuery = query(
            collection(db, "results"),
            where("studentUid", "==", studentUid)
        );

        const resultsSnapshot = await getDocs(resultsQuery);

        const results = resultsSnapshot.docs
            .map(item => item.data())
            .filter(item => item.coachingId === coachingId);

        subjectGrid.innerHTML = "";

        subjectSnapshot.docs.forEach(subjectDoc => {
            const subject = subjectDoc.data();
            const subjectId = subjectDoc.id;

            const now = new Date();

const monthStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    1
);

const nextMonthStart = new Date(
    now.getFullYear(),
    now.getMonth() + 1,
    1
);

const subjectResults = results.filter(result => {
    const resultDate = result.createdAt?.toDate?.();

    return (
        result.subjectId === subjectId &&
        resultDate &&
        resultDate >= monthStart &&
        resultDate < nextMonthStart
    );
});

            let totalScore = 0;
            let totalCorrect = 0;
            let totalQuestions = 0;

            subjectResults.forEach(result => {
                totalScore += Number(result.score) || 0;
                totalCorrect += Number(result.correctAnswers) || 0;
                totalQuestions += Number(result.totalQuestions) || 0;
            });

            const accuracy = totalQuestions > 0
                ? Math.round((totalCorrect / totalQuestions) * 100)
                : 0;

            createSubjectCard(
                subject.name || "Subject",
                totalScore,
                accuracy
            );
        });

    } catch (error) {
        console.error("Subject performance error:", error);

        subjectGrid.innerHTML =
            '<div class="subject-empty">Unable to load subject performance. Please refresh the page.</div>';
    }
}


// =========================
// CREATE SUBJECT CARD
// =========================

function createSubjectCard(name, score, accuracy) {
    const card = document.createElement("article");
    card.className = "subject-card";

    const top = document.createElement("div");
    top.className = "subject-top";

    const icon = document.createElement("div");
    icon.className = "subject-icon";
    icon.textContent = name.charAt(0).toUpperCase();

    const subjectNameElement = document.createElement("span");
    subjectNameElement.className = "subject-status";
    subjectNameElement.textContent = name;

    top.append(icon, subjectNameElement);

    const scoreContainer = document.createElement("div");
    scoreContainer.className = "subject-score";

    const scoreLabel = document.createElement("span");
    scoreLabel.className = "score-label";
    scoreLabel.textContent = "Universal Score";

    const scoreValue = document.createElement("strong");
    scoreValue.textContent = score;

    scoreContainer.append(scoreLabel, scoreValue);

    const accuracyRow = document.createElement("div");
    accuracyRow.className = "accuracy-row";

    const accuracyInfo = document.createElement("div");
    accuracyInfo.className = "accuracy-info";

    const accuracyLabel = document.createElement("span");
    accuracyLabel.textContent = "Accuracy";

    const accuracyValue = document.createElement("strong");
    accuracyValue.textContent = accuracy + "%";

    accuracyInfo.append(accuracyLabel, accuracyValue);

    const circle = document.createElement("div");
    circle.className = "accuracy-circle";
    circle.style.setProperty("--accuracy", accuracy);

    const circleInner = document.createElement("div");
    circleInner.className = "accuracy-circle-inner";
    circleInner.textContent = accuracy + "%";

    circle.appendChild(circleInner);

    accuracyRow.append(accuracyInfo, circle);

    card.append(top, scoreContainer, accuracyRow);

    subjectGrid.appendChild(card);
}


// =========================
// SUGGESTED QUIZ
// =========================

async function loadSuggestedQuiz(coachingId) {
    if (!suggestedQuizCard) return;

    try {
        const quizQuery = query(
            collection(db, "quizzes"),
            where("coachingId", "==", coachingId),
            where("status", "==", "published")
        );

        const quizSnapshot = await getDocs(quizQuery);

        if (quizSnapshot.empty) {
            if (suggestedQuizTitle) {
                suggestedQuizTitle.textContent = "No Quiz Yet";
            }

            if (suggestedQuizChapter) {
                suggestedQuizChapter.textContent =
                    "Your teacher has not suggested a quiz yet.";
            }

            return;
        }

        // Sort quizzes by latest creation date
        const quizzes = quizSnapshot.docs.map(item => ({
            id: item.id,
            ...item.data()
        }));

        quizzes.sort((a, b) => {
            const dateA = a.createdAt?.toMillis?.() || 0;
            const dateB = b.createdAt?.toMillis?.() || 0;

            return dateB - dateA;
        });

        const latestQuiz = quizzes[0];

        if (suggestedQuizTitle) {
            suggestedQuizTitle.textContent =
                latestQuiz.title || latestQuiz.subjectName || "Suggested Quiz";
        }

        if (suggestedQuizChapter) {
            suggestedQuizChapter.textContent =
                `${latestQuiz.subjectName || "Subject"} • ${latestQuiz.chapterName || "Chapter"}`;
        }

        const description =
            suggestedQuizCard.querySelector(".suggested-quiz-description");

        if (description) {
            description.textContent =
                `${latestQuiz.questionCount || 20} questions • Selected by your teacher`;
        }

    } catch (error) {
        console.error("Suggested quiz error:", error);

        if (suggestedQuizChapter) {
            suggestedQuizChapter.textContent =
                "Unable to load suggested quiz. Please refresh.";
        }
    }
}


// =========================
// LOAD STUDENT PAGE
// =========================

async function loadStudentPage(user) {
    try {
        showStatus("Loading your student account...");

        const studentRef = doc(db, "students", user.uid);
        const studentSnap = await getDoc(studentRef);

        if (!studentSnap.exists()) {
            showStatus(
                "Student profile not found. Please sign in again."
            );
            return;
        }

        const student = studentSnap.data();
        renderStudentHeader(user, student);

        if (studentName) {
            studentName.textContent =
                student.name ||
                student.displayName ||
                user.displayName ||
                "Student";
        }

        if (studentClass) {
            studentClass.textContent =
                student.class ||
                student.grade ||
                "Student";
        }

        displayStudentAvatar(user, student);

        const membershipQuery = query(
            collection(db, "memberships"),
            where("studentUid", "==", user.uid),
            where("status", "==", "active")
        );

        const membershipSnapshot =
            await getDocs(membershipQuery);

        if (membershipSnapshot.empty) {
            await showMembershipStatus(user.uid);
            return;
        }

        const memberships = membershipSnapshot.docs
            .map(item => item.data())
            .filter(item => item.status === "active");

        const membership = memberships.find(
            item => item.coachingId === student.currentCoachingId
        ) || memberships[0];

        const coachingId = membership.coachingId;

        const coachingRef = doc(db, "coachings", coachingId);
        const coachingSnap = await getDoc(coachingRef);

        if (!coachingSnap.exists()) {
            showStatus(
                "Your coaching information could not be found."
            );
            return;
        }

        const coaching = coachingSnap.data();
      if (headerCoachingName) {
    headerCoachingName.textContent =
        coaching.coachingName || "My Coaching";
      }
        
// Apply selected universal coaching theme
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
    "--bg", "--surface", "--primary", "--soft",
    "--text", "--muted", "--accent", "--border"
].forEach((variable, index) => {
    root.style.setProperty(variable, colors[index]);
});

root.style.setProperty("--secondary", colors[6]);
root.style.setProperty("--highlight", colors[6]);

        // Load dashboard sections
        await Promise.all([
    loadSubjectPerformance(coachingId, user.uid),
    loadSuggestedQuiz(coachingId),
    loadAnnouncements(coachingId)
]);

        const statusBox = document.getElementById("studentStatus");

        if (statusBox) {
            statusBox.remove();
        }

        console.log("Student page loaded successfully.");

    } catch (error) {
        console.error("Student page error:", error);

        showStatus(
            "Unable to load your account. Please refresh and try again."
        );
    }
}

// =========================
// TEACHER'S ANNOUNCEMENTS
// =========================


async function loadAnnouncements(coachingId) {
    try {
        const announcementQuery = query(
            collection(db, "announcements"),
            where("coachingId", "==", coachingId),
            where("active", "==", true)
        );

        const snapshot = await getDocs(announcementQuery);

        const announcements = snapshot.docs.map(item => ({
            id: item.id,
            ...item.data()
        }));

        announcements.sort((a, b) => {
            const dateA = a.createdAt?.toMillis?.() || 0;
            const dateB = b.createdAt?.toMillis?.() || 0;
            return dateB - dateA;
        });

        if (announcements.length === 0) {
            noticeTitle.textContent = "No announcements yet";
            noticeMessage.textContent =
                "Your teacher's announcements will appear here.";
            if (noticeDate) noticeDate.textContent = "Latest";
            return;
        }

        const latest = announcements[0];

        noticeTitle.textContent = latest.title || "Announcement";
        noticeMessage.textContent = latest.message || "";

        if (noticeDate) noticeDate.textContent = "Latest";

    } catch (error) {
        console.error("Announcement loading error:", error);

        noticeTitle.textContent = "Unable to load announcements";
        noticeMessage.textContent = "Please refresh the page.";
    }
}

// =========================
// MEMBERSHIP STATUS
// =========================

async function showMembershipStatus(uid) {
    try {
        const requestQuery = query(
            collection(db, "joinRequests"),
            where("studentUid", "==", uid)
        );

        const requestSnapshot = await getDocs(requestQuery);

        if (requestSnapshot.empty) {
            showStatus(
                "You are not connected to a coaching yet. Sign in using a coaching code to request access."
            );
            return;
        }

        const requests = requestSnapshot.docs.map(
            item => item.data()
        );

        if (requests.some(item => item.status === "pending")) {
            showStatus(
                "Your coaching join request is waiting for teacher approval."
            );
        } else if (
            requests.some(item => item.status === "rejected")
        ) {
            showStatus(
                "Your join request was rejected. You can try another coaching code from the sign-in page."
            );
        } else {
            showStatus(
                "No approved coaching membership found. Please sign in again."
            );
        }

    } catch (error) {
        console.error("Membership status error:", error);

        showStatus(
            "Could not check your coaching status. Please try again."
        );

    }
}


// =========================
// SETTING BTN
// =========================

if (settingsButton) {
    settingsButton.addEventListener("click", () => {
        window.location.href = "settings.html";
    });
}


// =========================
// QUIZ NAVIGATION
// =========================

document.getElementById("quizNavButton")
    ?.addEventListener("click", () => {
        window.location.href = "quiz.html";
    });
document.querySelector('[data-page="profile"]')
    ?.addEventListener("click", () => {
        window.location.href = "student-profile.html";
    });

document.querySelector('[data-page="resources"]')
    ?.addEventListener("click", () => {
        window.location.href = "C-resources.html";
    });

document.getElementById("startSuggestedQuiz")
    ?.addEventListener("click", () => {
        window.location.href = "quiz.html";
    });


// =========================
// AUTHENTICATION
// =========================

onAuthStateChanged(auth, async user => {
    if (!user) {
        window.location.href = "index.html";
        return;
    }

    await loadStudentPage(user);

    window.hideQuizzLoader();
});
