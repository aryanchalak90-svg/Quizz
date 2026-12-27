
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
    getDocs,
    serverTimestamp,
    runTransaction
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";

// FIREBASE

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

// HTML ELEMENTS




const selectionScreen = document.getElementById("selectionScreen");
const selectionTitle = document.getElementById("selectionTitle");
const selectionDescription = document.getElementById("selectionDescription");
const selectionList = document.getElementById("selectionList");
const selectionListHeading = document.getElementById("selectionListHeading");
const suggestedQuizzesButton = document.getElementById("suggestedQuizzesButton");

const questionScreen = document.getElementById("questionScreen");
const questionCounter = document.getElementById("questionCounter");
const scoreCounter = document.getElementById("scoreCounter");
const progressBar = document.getElementById("progressBar");
const questionText = document.getElementById("questionText");
const optionsList = document.getElementById("optionsList");
const feedbackMessage = document.getElementById("feedbackMessage");
const nextButton = document.getElementById("nextButton");

const resultScreen = document.getElementById("resultScreen");
const finalScore = document.getElementById("finalScore");
const correctCount = document.getElementById("correctCount");
const wrongCount = document.getElementById("wrongCount");
const unansweredCount = document.getElementById("unansweredCount");
const timerValue = document.getElementById("timerValue");
const accuracyValue = document.getElementById("accuracyValue");
const resultMessage = document.getElementById("resultMessage");

const correctExpDisplay = document.getElementById("correctExp");
const wrongExpDisplay = document.getElementById("wrongExp");
const perfectBonusRow = document.getElementById("perfectBonusRow");
const perfectBonusDisplay = document.getElementById("perfectBonusExp");
const totalExpDisplay = document.getElementById("totalExpEarned");

const backToSubjects = document.getElementById("backToSubjects");
const statusMessage = document.getElementById("statusMessage");

// CURRENT DATA

let studentData = null;
let studentUid = null;
let coachingId = null;
let coachingName = "";

let subjects = [];
let selectedSubject = null;
let selectedChapter = null;

let questions = [];
let currentQuestionIndex = 0;
let totalQuestions = 20;

let correctAnswers = 0;
let wrongAnswers = 0;
let unansweredAnswers = 0;

const QUESTION_TIME_LIMIT = 15;
let timeRemaining = QUESTION_TIME_LIMIT;
let timerInterval = null;
let currentScore = 0;

let answered = false;

let selectionMode = "subjects";
let activeSuggestedQuiz = null;

// THEME SYSTEM

const READY_THEMES = {
    green: [
        "#F0F8F5", "#FFFFFF", "#075B50", "#EAF4F0",
        "#18352F", "#718A83", "#16A58A", "#DCEBE5"
    ],
    blue: [
        "#F0F9FC", "#FFFFFF", "#075985", "#E0F2FE",
        "#183344", "#718896", "#0891B2", "#DCEAF0"
    ],
    red: [
        "#F8F3EE", "#FFFFFF", "#653746", "#F1E5E0",
        "#40232E", "#927C78", "#A66B65", "#E9DCD5"
    ],
    yellow: [
        "#FFFBEB", "#FFFFFF", "#A16207", "#FEF3C7",
        "#422D12", "#927D5D", "#D97706", "#F3E5BD"
    ],
    pink: [
        "#FFF1F5", "#FFFFFF", "#9D174D", "#FCE7F3",
        "#4A1830", "#987487", "#DB2777", "#F3D5E2"
    ],
    purple: [
        "#F5F3FF", "#FFFFFF", "#5B21B6", "#EDE9FE",
        "#30204D", "#81749B", "#8B5CF6", "#E3DDF5"
    ]
};

function applyTheme(themeName) {
    const colors = READY_THEMES[themeName] || READY_THEMES.green;
    const root = document.documentElement;

    const variables = [
        "--background",
        "--surface",
        "--primary",
        "--soft",
        "--text",
        "--muted",
        "--accent",
        "--border"
    ];

    variables.forEach((variable, index) => {
        root.style.setProperty(variable, colors[index]);
    });

    root.style.setProperty("--bg", colors[0]);
    root.style.setProperty("--secondary", colors[6]);
    root.style.setProperty("--highlight", colors[6]);
}

// UTILITY

function showStatus(message) {
    statusMessage.textContent = message;
}

function shuffleArray(array) {
    const shuffled = [...array];

    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    return shuffled;
}

function showSelection(title, description, subtitle) {
    selectionScreen.hidden = false;
    questionScreen.hidden = true;
    resultScreen.hidden = true;

    selectionTitle.textContent = title;
    selectionDescription.textContent = description;
    

    selectionList.innerHTML = "";
    selectionList.classList.remove("chapters-mode");

    if (selectionMode === "chapters" || selectionMode === "suggested") {
        selectionList.classList.add("chapters-mode");
    }

    if (selectionListHeading) {
        selectionListHeading.textContent =
            selectionMode === "subjects"
                ? "All Subjects"
                : selectionMode === "chapters"
                    ? "All Chapters"
                    : "Published Quizzes";
    }

    showStatus("");
}

// CREATE SELECTION ITEM

function addSelectionItem(name, onClick, description = "") {
    const button = document.createElement("button");
    button.className = "selection-item";
    button.type = "button";

    const title = document.createElement("span");
    title.textContent = name;

    button.appendChild(title);

    if (description) {
        const detail = document.createElement("small");
        detail.textContent = description;
        detail.style.color = "var(--muted)";
        detail.style.fontSize = "11px";
        detail.style.lineHeight = "1.4";

        button.appendChild(detail);
    }

    button.addEventListener("click", onClick);

    selectionList.appendChild(button);
}

// LOAD STUDENT

onAuthStateChanged(auth, async (user) => {
    if (!user) {
        window.location.href = "index.html";
        return;
    }

    studentUid = user.uid;

    try {
        const studentSnap = await getDoc(
            doc(db, "students", studentUid)
        );

        if (!studentSnap.exists()) {
            throw new Error("Student profile not found.");
        }

        studentData = studentSnap.data();
        coachingId = studentData.currentCoachingId;

        if (!coachingId) {
            throw new Error("Your coaching is not selected.");
        }

        const coachingSnap = await getDoc(
            doc(db, "coachings", coachingId)
        );

        if (coachingSnap.exists()) {
            const coaching = coachingSnap.data();

            coachingName = coaching.coachingName || "";

            applyTheme(coaching.selectedTheme);
        }

        await loadSubjects();

    } catch (error) {
        console.error(error);
        showStatus(error.message || "Could not load your account.");
    }
  window.hideQuizzLoader();
});

// LOAD SUBJECTS

async function loadSubjects() {
    selectionMode = "subjects";
    selectedSubject = null;
    selectedChapter = null;
    activeSuggestedQuiz = null;

    showSelection(
        "Quizz",
        "Select a subject.",
        coachingName || "Your Learning Space"
    );

    suggestedQuizzesButton.hidden = false;

    try {
        const subjectsQuery = query(
            collection(db, "questionBanks"),
            where("coachingId", "==", coachingId),
            where("type", "==", "subject")
        );

        const snapshot = await getDocs(subjectsQuery);

        subjects = snapshot.docs.map(item => ({
    id: item.id,
    ...item.data()
})).sort((a, b) =>
    (a.createdAt?.toMillis() ?? 0) -
    (b.createdAt?.toMillis() ?? 0)
);
        if (subjects.length === 0) {
            showStatus("No subjects have been added yet.");
            return;
        }

        subjects.forEach(subject => {
            addSelectionItem(subject.name, () => {
                selectedSubject = subject;
                loadChapters();
            });
        });

    } catch (error) {
        console.error(error);
        showStatus("Could not load subjects. Check Firestore rules.");
    }
}

// LOAD CHAPTERS

async function loadChapters() {
    selectionMode = "chapters";

    showSelection(
       "Quizz",
       "Select a chapter.",
       selectedSubject.name
   );

    suggestedQuizzesButton.hidden = true;

    try {
        const chaptersRef = collection(
            db,
            "questionBanks",
            selectedSubject.id,
            "chapters"
        );

        const snapshot = await getDocs(chaptersRef);

        const chapters = snapshot.docs.map(item => ({
    id: item.id,
    ...item.data()
})).sort((a, b) =>
    (a.createdAt?.toMillis() ?? 0) -
    (b.createdAt?.toMillis() ?? 0)
);

        if (chapters.length === 0) {
            showStatus("No chapters available in this subject.");
            return;
        }

        chapters.forEach(chapter => {
            addSelectionItem(chapter.name, () => {
                selectedChapter = chapter;
                startRegularQuiz();
            });
        });

    } catch (error) {
        console.error(error);
        showStatus("Could not load chapters. Check Firestore rules.");
    }
}

// LOAD SUGGESTED QUIZZES

async function loadSuggestedQuizzes() {
    selectionMode = "suggested";
    activeSuggestedQuiz = null;

    showSelection(
        "Suggested Quizzes",
        "Choose a quiz published by your teacher.",
        "Teacher's Suggestions"
    );

    suggestedQuizzesButton.hidden = true;

    try {
        const quizzesQuery = query(
            collection(db, "quizzes"),
            where("coachingId", "==", coachingId),
            where("status", "==", "published")
        );

        const snapshot = await getDocs(quizzesQuery);

        const publishedQuizzes = snapshot.docs.map(item => ({
            id: item.id,
            ...item.data()
        }));

        publishedQuizzes.sort((a, b) => {
            const dateA = a.createdAt?.toMillis?.() || 0;
            const dateB = b.createdAt?.toMillis?.() || 0;
            return dateB - dateA;
        });

        if (publishedQuizzes.length === 0) {
            showStatus("Your teacher has not published any quizzes yet.");
            return;
        }

        publishedQuizzes.forEach(quiz => {
            const typeLabel = quiz.type === "random"
                ? `${Number(quiz.questionCount) || 20} random questions`
                : `${quiz.questionCount || quiz.questionIds?.length || 0} selected questions`;

            addSelectionItem(
                quiz.title || "Suggested Quiz",
                () => startSuggestedQuiz(quiz),
                `${quiz.subjectName || "Subject"} • ${quiz.chapterName || "Chapter"} • ${typeLabel}`
            );
        });

    } catch (error) {
        console.error(error);
        showStatus("Could not load suggested quizzes. Check Firestore rules.");
    }
}

// GET CHAPTER QUESTIONS

async function getChapterQuestions(subjectId, chapterId) {
    const questionsRef = collection(
        db,
        "questionBanks",
        subjectId,
        "chapters",
        chapterId,
        "questions"
    );

    const snapshot = await getDocs(questionsRef);

    return snapshot.docs.map(item => ({
        id: item.id,
        ...item.data()
    }));
}

// START REGULAR QUIZ

async function startRegularQuiz() {
    activeSuggestedQuiz = null;

    showSelection(
        "Loading Questions",
        "Please wait while we prepare your quiz.",
        selectedChapter.name
    );

    suggestedQuizzesButton.hidden = true;

    try {
        const allQuestions = await getChapterQuestions(
            selectedSubject.id,
            selectedChapter.id
        );

        if (allQuestions.length < 20) {
            showStatus(
                `This chapter has only ${allQuestions.length} questions. At least 20 are required.`
            );
            return;
        }

        questions = shuffleArray(allQuestions).slice(0, 20);
        totalQuestions = 20;

        beginQuiz();

    } catch (error) {
        console.error(error);
        showStatus("Could not load questions. Check Firestore rules.");
    }
}

// START SUGGESTED QUIZ

async function startSuggestedQuiz(quiz) {
    activeSuggestedQuiz = quiz;

    selectedSubject = {
        id: quiz.subjectId,
        name: quiz.subjectName
    };

    selectedChapter = {
        id: quiz.chapterId,
        name: quiz.chapterName
    };

    showSelection(
        "Preparing Suggested Quiz",
        "Please wait while we prepare your questions.",
        quiz.title || "Suggested Quiz"
    );

    try {
        const allQuestions = await getChapterQuestions(
            quiz.subjectId,
            quiz.chapterId
        );

        if (quiz.type === "random") {
            const count = Number(quiz.questionCount) || 20;

            if (allQuestions.length < count) {
                showStatus(
                    `This chapter has only ${allQuestions.length} questions. This quiz requires ${count}.`
                );
                return;
            }

            questions = shuffleArray(allQuestions).slice(0, count);

        } else if (quiz.type === "custom") {
            const questionIds = quiz.questionIds || [];

            if (questionIds.length === 0) {
                showStatus("This suggested quiz has no selected questions.");
                return;
            }

            const questionMap = new Map(
                allQuestions.map(question => [question.id, question])
            );

            questions = questionIds
                .map(id => questionMap.get(id))
                .filter(Boolean);

            if (questions.length !== questionIds.length) {
                showStatus(
                    "Some questions in this quiz are no longer available. Please contact your teacher."
                );
                return;
            }

        } else {
            showStatus("This quiz has an unsupported quiz type.");
            return;
        }

        if (questions.length === 0) {
            showStatus("No questions are available for this quiz.");
            return;
        }

        totalQuestions = questions.length;
        beginQuiz();

    } catch (error) {
        console.error(error);
        showStatus("Could not prepare this suggested quiz.");
    }
}

// BEGIN QUIZ

function beginQuiz() {
    currentQuestionIndex = 0;
    correctAnswers = 0;
    wrongAnswers = 0;
    currentScore = 0;
    unansweredAnswers = 0;

    showQuestion();
}
function stopQuestionTimer() {
    clearInterval(timerInterval);
    timerInterval = null;
}

function startQuestionTimer() {
    stopQuestionTimer();

    timeRemaining = QUESTION_TIME_LIMIT;
    timerValue.textContent = `${timeRemaining}s`;

    timerInterval = setInterval(() => {
        timeRemaining--;

        timerValue.textContent = `${timeRemaining}s`;

        if (timeRemaining <= 0) {
            stopQuestionTimer();
            handleQuestionTimeout();
        }
    }, 1000);
}

function handleQuestionTimeout() {
    if (answered) return;

    answered = true;
    unansweredAnswers++;

    const allButtons = optionsList.querySelectorAll(".option-button");

    allButtons.forEach(button => {
        button.disabled = true;
    });

    feedbackMessage.textContent = "Time's up! Question unanswered.";
    feedbackMessage.className = "timed-out";

    nextButton.disabled = false;
}

// SHOW QUESTION

function showQuestion() {
    answered = false;

    selectionScreen.hidden = true;
    questionScreen.hidden = false;
    resultScreen.hidden = true;

    const question = questions[currentQuestionIndex];

  

    questionCounter.textContent =
        `Question ${currentQuestionIndex + 1} of ${totalQuestions}`;

    scoreCounter.textContent = `Score: ${currentScore}`;

    progressBar.style.width =
        `${((currentQuestionIndex + 1) / totalQuestions) * 100}%`;

    questionText.textContent = question.question || "";

    optionsList.innerHTML = "";

    feedbackMessage.textContent = "";
    feedbackMessage.className = "";

    nextButton.disabled = true;

    nextButton.innerHTML =
        currentQuestionIndex === totalQuestions - 1
            ? 'Finish Quiz <span>→</span>'
            : 'Next Question <span>→</span>';

    const options = question.options || {};

    ["A", "B", "C", "D"].forEach(letter => {
        const button = document.createElement("button");
        button.className = "option-button";
        button.type = "button";

        const optionLetter = document.createElement("span");
        optionLetter.className = "option-letter";
        optionLetter.textContent = letter;

        const optionText = document.createElement("span");
        optionText.textContent = options[letter] || "";

        button.append(optionLetter, optionText);

        button.addEventListener("click", () => {
            checkAnswer(letter, button);
        });

        optionsList.appendChild(button);
    });

    showStatus("");
  startQuestionTimer();
}

// CHECK ANSWER

function checkAnswer(selectedOption, selectedButton) {
    if (answered) return;

    answered = true;
    stopQuestionTimer();

    const question = questions[currentQuestionIndex];

    const correctOption = String(
        question.correctOption
    ).trim().toUpperCase();

    const allButtons = optionsList.querySelectorAll(".option-button");

    allButtons.forEach(button => {
        button.disabled = true;

        const letter = button.querySelector(
            ".option-letter"
        ).textContent;

        if (letter === correctOption) {
            button.classList.add("correct");
        }
    });

    if (selectedOption === correctOption) {
        correctAnswers++;
        currentScore += 4;

        feedbackMessage.textContent = "Correct answer! +4 points";
        feedbackMessage.classList.add("correct");

    } else {
        wrongAnswers++;
        currentScore -= 1;

        selectedButton.classList.add("wrong");

        feedbackMessage.textContent = "Incorrect answer. -1 point";
        feedbackMessage.classList.add("wrong");
    }

    scoreCounter.textContent = `Score: ${currentScore}`;

    nextButton.disabled = false;
}

// NEXT QUESTION

nextButton.addEventListener("click", async () => {
    if (!answered) return;

    if (currentQuestionIndex < totalQuestions - 1) {
        currentQuestionIndex++;
        showQuestion();
    } else {
        await finishQuiz();
    }
});

// FINISH AND SAVE RESULT

async function finishQuiz() {
    stopQuestionTimer();
unansweredCount.textContent = unansweredAnswers;
    questionScreen.hidden = true;
    resultScreen.hidden = false;

    

    const accuracy = Math.round(
        (correctAnswers / totalQuestions) * 100
    );

    const maxScore = totalQuestions * 4;

    // EXP CALCULATION

    const correctExp = correctAnswers * 10;
    const wrongExp = wrongAnswers * 1;

    const perfectBonusExp =
        correctAnswers === totalQuestions ? 30 : 0;

    const totalExpEarned =
        correctExp + wrongExp + perfectBonusExp;

    // DISPLAY RESULT

    finalScore.textContent = `${currentScore} / ${maxScore}`;

    correctCount.textContent = correctAnswers;
    wrongCount.textContent = wrongAnswers;
    accuracyValue.textContent = `${accuracy}%`;

    correctExpDisplay.textContent = `+${correctExp} EXP`;
    wrongExpDisplay.textContent = `+${wrongExp} EXP`;
    perfectBonusDisplay.textContent = `+${perfectBonusExp} EXP`;
    totalExpDisplay.textContent = `+${totalExpEarned} EXP`;

    perfectBonusRow.hidden = perfectBonusExp === 0;

    resultMessage.textContent =
        `You completed ${totalQuestions} questions in ${selectedChapter.name}.`;

    backToSubjects.disabled = true;
    showStatus("Saving your result and EXP...");

    try {
        const resultData = {
            unansweredAnswers,
            studentUid,
            studentName: studentData.name || "",
            studentUsername: studentData.username || "",
            coachingId,
            coachingName,

            subjectId: selectedSubject.id,
            subjectName: selectedSubject.name,

            chapterId: selectedChapter.id,
            chapterName: selectedChapter.name,

            totalQuestions,
            correctAnswers,
            wrongAnswers,

            score: currentScore,
            maxScore,
            accuracy,

            correctExp,
            wrongExp,
            perfectBonusExp,
            expEarned: totalExpEarned,

            createdAt: serverTimestamp()
        };

        if (activeSuggestedQuiz) {
            resultData.quizId = activeSuggestedQuiz.id;
            resultData.quizTitle = activeSuggestedQuiz.title || "";
            resultData.quizType = activeSuggestedQuiz.type || "";
        }

        const studentRef = doc(db, "students", studentUid);
        const resultRef = doc(collection(db, "results"));

        await runTransaction(db, async (transaction) => {
            const studentSnap = await transaction.get(studentRef);

            if (!studentSnap.exists()) {
                throw new Error("Student document not found.");
            }

            const currentTotalExp =
                Number(studentSnap.data().totalExp) || 0;

            transaction.update(studentRef, {
                totalExp: currentTotalExp + totalExpEarned
            });

            transaction.set(resultRef, resultData);
        });

        studentData.totalExp =
            (Number(studentData.totalExp) || 0) + totalExpEarned;

        showStatus("Result and EXP saved successfully!");

    } catch (error) {
        console.error("EXP saving error:", error);
        showStatus("Could not save result and EXP: " + error.message);
    }

    backToSubjects.disabled = false;
}



// SUGGESTED QUIZZES BUTTON

suggestedQuizzesButton.addEventListener("click", () => {
    loadSuggestedQuizzes();
});

// RETURN TO SUBJECTS

backToSubjects.addEventListener("click", () => {
    loadSubjects();
});
const settingsButton =
    document.getElementById("settingsButton");
if (settingsButton) {
    settingsButton.addEventListener("click", () => {
        window.location.href = "settings.html";
    });
}
