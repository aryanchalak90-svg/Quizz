import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";

import {
  getAuth,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

import {
  getFirestore,
  collection,
  doc,
  getDocs,
  getDoc,
  query,
  where,
  setDoc,
  deleteDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";


/* =====================================
   FIREBASE
===================================== */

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

const MIN_QUESTIONS = 20;

let currentUser = null;
let coachingData = {};

let questionBank = [];
let selectedSubject = null;
let selectedChapter = null;
let currentQuestionIndex = 0;

let suggestedSubjects = [];
let suggestedChapters = [];
let suggestedQuestions = [];
let selectedQuestionIds = new Set();


/* =====================================
   HELPERS
===================================== */

const $ = (id) => document.getElementById(id);

const screens = {
  home: $("homeScreen"),
  questionBank: $("questionBankScreen"),
  suggested: $("suggestedQuizScreen"),
  announcements: $("announcementsScreen"),
  themes: $("themeEditorScreen")
};

const bankScreens = [
  $("subjectsScreen"),
  $("chaptersScreen"),
  $("questionsScreen"),
  $("questionEditorScreen")
];

function showMainScreen(screen) {
  Object.values(screens).forEach(item => {
    item.classList.add("hidden");
  });

  screen.classList.remove("hidden");
}

function showBankScreen(screen) {
  bankScreens.forEach(item => {
    item.classList.add("hidden");
  });

  screen.classList.remove("hidden");
  showMainScreen(screens.questionBank);
}

function setHeader(title, subtitle) {
  // Header is now universal; no page title needed.
}

function showError(message) {
  $("questionError").textContent = message;
  $("questionError").classList.remove("hidden");
}

function clearError() {
  $("questionError").textContent = "";
  $("questionError").classList.add("hidden");
}

function showFeatureHome() {
  setHeader("Customization", "Manage your coaching experience");
  showMainScreen(screens.home);
}

function makeBlankQuestion(id = crypto.randomUUID()) {
  return {
    id,
    question: "",
    options: { A: "", B: "", C: "", D: "" },
    correctOption: ""
  };
}

function createItemCard(title, subtitle, onOpen, onDelete) {
  const card = document.createElement("div");
  card.className = "item-card";

  const info = document.createElement("div");

  const itemTitle = document.createElement("div");
  itemTitle.className = "item-title";
  itemTitle.textContent = title;

  const itemSubtitle = document.createElement("div");
  itemSubtitle.className = "item-subtitle";
  itemSubtitle.textContent = subtitle;

  info.append(itemTitle, itemSubtitle);

  const actions = document.createElement("div");
  actions.className = "item-actions";

  if (onOpen) {
    const openButton = document.createElement("button");
    openButton.type = "button";
    openButton.textContent = "Open";
    openButton.addEventListener("click", onOpen);
    actions.append(openButton);
  }

  if (onDelete) {
    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "Delete";
    deleteButton.addEventListener("click", onDelete);
    actions.append(deleteButton);
  }

  card.append(info, actions);
  return card;
}

function showFeatureError(id, message) {
  const element = $(id);
  element.textContent = message;
  element.classList.remove("hidden");
}

function clearFeatureError(id) {
  const element = $(id);
  element.textContent = "";
  element.classList.add("hidden");
}


/* =====================================
   FIRESTORE PATHS
===================================== */

function subjectCollection() {
  return collection(db, "questionBanks");
}

function chapterCollection(subjectId) {
  return collection(db, "questionBanks", subjectId, "chapters");
}

function questionCollection(subjectId, chapterId) {
  return collection(
    db,
    "questionBanks",
    subjectId,
    "chapters",
    chapterId,
    "questions"
  );
}


/* =====================================
   CUSTOMIZATION HOME
===================================== */

$("openQuestionBankBtn").addEventListener("click", async () => {
  setHeader("Question Bank", "Manage subjects and questions");

  try {
    await loadSubjects();
  } catch (error) {
    console.error(error);
    alert("Could not load Question Bank. Check Firestore rules/internet.");
  }
});

$("openSuggestedQuizBtn").addEventListener("click", async () => {
  setHeader("Suggested Quiz", "Create quizzes for your students");
  showMainScreen(screens.suggested);

  try {
    await loadSuggestedSubjects();
    await loadPublishedQuizzes();
  } catch (error) {
    console.error(error);
    alert("Could not load Suggested Quiz. Check Firestore rules/internet.");
  }
});

$("openAnnouncementsBtn").addEventListener("click", async () => {
  setHeader("Announcements", "Share updates with students");
  showMainScreen(screens.announcements);

  try {
    await loadPublishedAnnouncements();
  } catch (error) {
    console.error(error);
    alert("Could not load announcements. Check Firestore rules/internet.");
  }
});


/* =====================================
   QUESTION BANK
===================================== */

async function loadSubjects() {
  $("subjectsList").textContent = "Loading subjects...";

  const q = query(
    subjectCollection(),
    where("coachingId", "==", currentUser.uid),
    where("type", "==", "subject")
  );

  const snapshot = await getDocs(q);

  questionBank = snapshot.docs.map(item => ({
    id: item.id,
    name: item.data().name,
    chapters: []
  }));

  await Promise.all(questionBank.map(async subject => {
    const chaptersSnapshot = await getDocs(
      chapterCollection(subject.id)
    );

    subject.chapters = chaptersSnapshot.docs.map(item => ({
      id: item.id,
      name: item.data().name,
      questions: []
    }));
  }));

  renderSubjects();
  showBankScreen($("subjectsScreen"));
}

function renderSubjects() {
  $("subjectsList").replaceChildren();

  if (!questionBank.length) {
    $("subjectsList").textContent = "No subjects created yet.";
    return;
  }

  questionBank.forEach(subject => {
    $("subjectsList").appendChild(createItemCard(
      subject.name,
      `${subject.chapters.length} chapters`,
      () => openSubject(subject.id),
      () => deleteSubject(subject.id)
    ));
  });
}

async function openSubject(subjectId) {
  selectedSubject = questionBank.find(item => item.id === subjectId);
  if (!selectedSubject) return;

  $("selectedSubjectName").textContent = selectedSubject.name;

  renderChapters();
  $("chapterForm").classList.add("hidden");

  setHeader("Question Bank", "Manage chapters");
  showBankScreen($("chaptersScreen"));
}


/* SUBJECT CREATION */

$("addSubjectBtn").addEventListener("click", () => {
  $("subjectForm").classList.remove("hidden");
  $("subjectNameInput").focus();
});

$("cancelSubjectBtn").addEventListener("click", () => {
  $("subjectForm").classList.add("hidden");
  $("subjectNameInput").value = "";
});

$("saveSubjectBtn").addEventListener("click", async () => {
  const name = $("subjectNameInput").value.trim();

  if (!name) return alert("Enter a subject name.");

  if (questionBank.some(item =>
    item.name.toLowerCase() === name.toLowerCase()
  )) {
    return alert("This subject already exists.");
  }

  const button = $("saveSubjectBtn");
  button.disabled = true;
  button.textContent = "Saving...";

  try {
    const subjectRef = doc(subjectCollection());

    await setDoc(subjectRef, {
      coachingId: currentUser.uid,
      type: "subject",
      name,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    questionBank.push({
      id: subjectRef.id,
      name,
      chapters: []
    });

    $("subjectNameInput").value = "";
    $("subjectForm").classList.add("hidden");

    renderSubjects();

  } catch (error) {
    console.error(error);
    alert("Could not save subject. Check Firestore rules/internet.");
  } finally {
    button.disabled = false;
    button.textContent = "Save Subject";
  }
});


/* SUBJECT DELETION */

async function deleteSubject(subjectId) {
  if (!confirm("Delete this subject and all its chapters and questions?")) {
    return;
  }

  try {
    const chaptersSnapshot = await getDocs(
      chapterCollection(subjectId)
    );

    for (const chapterDoc of chaptersSnapshot.docs) {
      const questionsSnapshot = await getDocs(
        questionCollection(subjectId, chapterDoc.id)
      );

      await Promise.all(
        questionsSnapshot.docs.map(item => deleteDoc(item.ref))
      );

      await deleteDoc(chapterDoc.ref);
    }

    await deleteDoc(doc(db, "questionBanks", subjectId));

    questionBank = questionBank.filter(item => item.id !== subjectId);
    renderSubjects();

  } catch (error) {
    console.error(error);
    alert("Could not delete subject. Check Firestore rules/internet.");
  }
}


/* =====================================
   CHAPTERS
===================================== */

function renderChapters() {
  $("chaptersList").replaceChildren();

  if (!selectedSubject.chapters.length) {
    $("chaptersList").textContent = "No chapters created yet.";
    return;
  }

  selectedSubject.chapters.forEach(chapter => {
    $("chaptersList").appendChild(createItemCard(
      chapter.name,
      `${chapter.questions.length} questions`,
      () => openChapter(chapter.id),
      () => deleteChapter(chapter.id)
    ));
  });
}

$("addChapterBtn").addEventListener("click", () => {
  $("chapterForm").classList.remove("hidden");
  $("chapterNameInput").focus();
});

$("cancelChapterBtn").addEventListener("click", () => {
  $("chapterForm").classList.add("hidden");
  $("chapterNameInput").value = "";
});

$("saveChapterBtn").addEventListener("click", async () => {
  const name = $("chapterNameInput").value.trim();

  if (!name) return alert("Enter a chapter name.");

  if (selectedSubject.chapters.some(item =>
    item.name.toLowerCase() === name.toLowerCase()
  )) {
    return alert("This chapter already exists.");
  }

  const button = $("saveChapterBtn");
  button.disabled = true;
  button.textContent = "Saving...";

  try {
    const chapterRef = doc(chapterCollection(selectedSubject.id));

    await setDoc(chapterRef, {
      coachingId: currentUser.uid,
      subjectId: selectedSubject.id,
      name,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    selectedSubject.chapters.push({
      id: chapterRef.id,
      name,
      questions: []
    });

    $("chapterNameInput").value = "";
    $("chapterForm").classList.add("hidden");

    renderChapters();

  } catch (error) {
    console.error(error);
    alert("Could not save chapter. Check Firestore rules/internet.");
  } finally {
    button.disabled = false;
    button.textContent = "Save Chapter";
  }
});


async function deleteChapter(chapterId) {
  if (!confirm("Delete this chapter and all its questions?")) return;

  try {
    const questionsSnapshot = await getDocs(
      questionCollection(selectedSubject.id, chapterId)
    );

    await Promise.all(
      questionsSnapshot.docs.map(item => deleteDoc(item.ref))
    );

    await deleteDoc(
      doc(db, "questionBanks", selectedSubject.id, "chapters", chapterId)
    );

    selectedSubject.chapters =
      selectedSubject.chapters.filter(item => item.id !== chapterId);

    renderChapters();

  } catch (error) {
    console.error(error);
    alert("Could not delete chapter. Check Firestore rules/internet.");
  }
}


/* =====================================
   CHAPTER QUESTIONS
===================================== */

async function openChapter(chapterId) {
  selectedChapter = selectedSubject.chapters.find(
    item => item.id === chapterId
  );

  if (!selectedChapter) return;

  currentQuestionIndex = 0;
  $("selectedChapterPath").textContent =
    `${selectedSubject.name} / ${selectedChapter.name}`;

  try {
    $("questionsList").textContent = "Loading questions...";

    const snapshot = await getDocs(
      questionCollection(selectedSubject.id, selectedChapter.id)
    );

    selectedChapter.questions = snapshot.docs
      .map(item => ({
        id: item.id,
        ...item.data()
      }))
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    renderQuestions();
    renderChapters();
    setHeader("Question Bank", "Manage chapter questions");
    showBankScreen($("questionsScreen"));

  } catch (error) {
    console.error(error);
    alert("Could not load questions. Check Firestore rules/internet.");
  }
}

function renderQuestions() {
  $("questionsList").replaceChildren();
  $("questionCount").textContent =
    `${selectedChapter.questions.length} questions`;

  if (!selectedChapter.questions.length) {
    $("questionsList").textContent = "No questions added yet.";
    return;
  }

  selectedChapter.questions.forEach((question, index) => {
    $("questionsList").appendChild(createItemCard(
      `Question ${index + 1}: ${question.question || "Untitled question"}`,
      `Correct option: ${question.correctOption || "Not set"}`,
      () => editQuestion(index),
      () => deleteQuestion(index)
    ));
  });
}

/* ADD QUESTION */

$("addQuestionBtn").addEventListener("click", () => {
  if (!selectedChapter) return;

  if (selectedChapter.questions.length >= MIN_QUESTIONS) {
    alert(`This chapter already has ${MIN_QUESTIONS} questions.`);
    return;
  }

  currentQuestionIndex = selectedChapter.questions.length;
  selectedChapter.questions.push(makeBlankQuestion());
  openQuestionEditor();
});

function editQuestion(index) {
  currentQuestionIndex = index;
  openQuestionEditor();
}

async function deleteQuestion(index) {
  if (!confirm("Delete this question?")) return;

  const question = selectedChapter.questions[index];
  if (!question) return;

  try {
    if (question.id) {
      await deleteDoc(doc(
        db,
        "questionBanks",
        selectedSubject.id,
        "chapters",
        selectedChapter.id,
        "questions",
        question.id
      ));
    }

    selectedChapter.questions.splice(index, 1);
    selectedChapter.questions.forEach((item, order) => {
      item.order = order;
    });

    renderQuestions();
    renderChapters();

  } catch (error) {
    console.error(error);
    alert("Could not delete question. Check Firestore rules/internet.");
  }
}


/* =====================================
   QUESTION EDITOR
===================================== */

function openQuestionEditor() {
  const question = selectedChapter.questions[currentQuestionIndex];
  if (!question) return;

  $("editorChapterPath").textContent =
    `${selectedSubject.name} / ${selectedChapter.name}`;

  $("editorTitle").textContent =
    `Question ${currentQuestionIndex + 1}`;

  $("questionProgress").textContent =
    `${currentQuestionIndex + 1} / ${MIN_QUESTIONS}`;

  const progress = Math.min(
    (currentQuestionIndex + 1) / MIN_QUESTIONS * 100,
    100
  );

  $("progressBar").style.width = `${progress}%`;

  $("questionInput").value = question.question || "";
  $("optionA").value = question.options?.A || "";
  $("optionB").value = question.options?.B || "";
  $("optionC").value = question.options?.C || "";
  $("optionD").value = question.options?.D || "";
  $("correctOption").value = question.correctOption || "";

  $("previousQuestionBtn").disabled = currentQuestionIndex === 0;

  $("saveQuestionBankBtn").classList.toggle(
    "hidden",
    selectedChapter.questions.length < MIN_QUESTIONS
  );

  $("nextQuestionBtn").classList.remove("hidden");

  clearError();

  setHeader("Question Editor", "Create your question bank");
  showBankScreen($("questionEditorScreen"));
}

function collectQuestion() {
  const existing = selectedChapter.questions[currentQuestionIndex];

  return {
    id: existing.id,
    question: $("questionInput").value.trim(),
    options: {
      A: $("optionA").value.trim(),
      B: $("optionB").value.trim(),
      C: $("optionC").value.trim(),
      D: $("optionD").value.trim()
    },
    correctOption: $("correctOption").value
  };
}

function validateQuestion(question) {
  if (!question.question) return "Please enter the question.";

  for (const option of ["A", "B", "C", "D"]) {
    if (!question.options?.[option]) {
      return `Please enter Option ${option}.`;
    }
  }

  if (!question.correctOption) {
    return "Please select the correct option.";
  }

  return "";
}

function isBlankQuestion(question) {
  return !question.question &&
    !question.options?.A &&
    !question.options?.B &&
    !question.options?.C &&
    !question.options?.D &&
    !question.correctOption;
}

function saveCurrentQuestion() {
  const question = collectQuestion();
  const error = validateQuestion(question);

  if (error) {
    showError(error);
    return false;
  }

  selectedChapter.questions[currentQuestionIndex] = {
    ...question,
    order: currentQuestionIndex
  };

  clearError();
  return true;
}


/* NEXT AND PREVIOUS */

$("nextQuestionBtn").addEventListener("click", () => {
  if (!saveCurrentQuestion()) return;

  if (currentQuestionIndex === selectedChapter.questions.length - 1) {
    selectedChapter.questions.push(makeBlankQuestion());
  }

  currentQuestionIndex++;
  openQuestionEditor();
});

$("previousQuestionBtn").addEventListener("click", () => {
  if (!saveCurrentQuestion()) return;

  if (currentQuestionIndex > 0) {
    currentQuestionIndex--;
    openQuestionEditor();
  }
});


/* =====================================
   SAVE QUESTION BANK
===================================== */

$("questionForm").addEventListener("submit", async event => {
  event.preventDefault();

  const currentDraft = collectQuestion();

  if (!isBlankQuestion(currentDraft) && !saveCurrentQuestion()) {
    return;
  }

  const questions = selectedChapter.questions.filter(
    question => !isBlankQuestion(question)
  );

  if (questions.length < MIN_QUESTIONS) {
    showError(
      `Add at least ${MIN_QUESTIONS} complete questions before saving.`
    );
    return;
  }

  const incompleteIndex = selectedChapter.questions.findIndex(
    question => !isBlankQuestion(question) && validateQuestion(question)
  );

  if (incompleteIndex !== -1) {
    currentQuestionIndex = incompleteIndex;
    openQuestionEditor();

    showError(
      `Please complete Question ${incompleteIndex + 1} before saving.`
    );

    return;
  }

  const button = $("saveQuestionBankBtn");
  button.disabled = true;
  button.textContent = "Saving...";

  try {
    await Promise.all(questions.map((question, order) => {
      const questionRef = doc(
        db,
        "questionBanks",
        selectedSubject.id,
        "chapters",
        selectedChapter.id,
        "questions",
        question.id
      );

      return setDoc(questionRef, {
        coachingId: currentUser.uid,
        subjectId: selectedSubject.id,
        subjectName: selectedSubject.name,
        chapterId: selectedChapter.id,
        chapterName: selectedChapter.name,
        question: question.question,
        options: question.options,
        correctOption: question.correctOption,
        order,
        updatedAt: serverTimestamp()
      }, { merge: true });
    }));

    selectedChapter.questions = questions.map((item, order) => ({
      ...item,
      order
    }));

    alert(
      `Question Bank saved!\n${selectedChapter.name}: ${questions.length} questions`
    );

    renderQuestions();

    setHeader("Question Bank", "Manage chapter questions");
    showBankScreen($("questionsScreen"));

  } catch (error) {
    console.error(error);
    showError("Could not save questions. Check Firestore rules/internet.");
  } finally {
    button.disabled = false;
    button.textContent = "Save Question Bank";
  }
});


/* =====================================
   SUGGESTED QUIZ
===================================== */

async function loadSuggestedSubjects() {
  const subjectSelect = $("quizSubjectSelect");

  subjectSelect.innerHTML =
    '<option value="">Choose a subject</option>';

  $("quizChapterSelect").innerHTML =
    '<option value="">Choose a chapter</option>';

  $("quizChapterSelect").disabled = true;

  $("customQuestionsList").innerHTML =
    '<p class="empty-state">Select a subject and chapter to view questions.</p>';

  selectedQuestionIds.clear();
  suggestedQuestions = [];
  suggestedChapters = [];

  const q = query(
    collection(db, "questionBanks"),
    where("coachingId", "==", currentUser.uid),
    where("type", "==", "subject")
  );

  const snapshot = await getDocs(q);

  suggestedSubjects = snapshot.docs.map(item => ({
    id: item.id,
    name: item.data().name
  }));

  suggestedSubjects.forEach(subject => {
    const option = document.createElement("option");
    option.value = subject.id;
    option.textContent = subject.name;
    subjectSelect.appendChild(option);
  });

  $("selectedQuestionCount").textContent = "0 questions selected";

  updateQuizTypeUI();
}


/* SUBJECT SELECTION */

$("quizSubjectSelect").addEventListener("change", async () => {
  const subjectId = $("quizSubjectSelect").value;

  const chapterSelect = $("quizChapterSelect");

  chapterSelect.innerHTML =
    '<option value="">Choose a chapter</option>';

  chapterSelect.disabled = true;

  suggestedChapters = [];
  suggestedQuestions = [];
  selectedQuestionIds.clear();

  renderCustomQuestions();

  if (!subjectId) return;

  try {
    const snapshot = await getDocs(
      chapterCollection(subjectId)
    );

    suggestedChapters = snapshot.docs.map(item => ({
      id: item.id,
      name: item.data().name
    }));

    suggestedChapters.forEach(chapter => {
      const option = document.createElement("option");
      option.value = chapter.id;
      option.textContent = chapter.name;
      chapterSelect.appendChild(option);
    });

    chapterSelect.disabled = false;

  } catch (error) {
    console.error(error);
    alert("Could not load chapters.");
  }
});


/* CHAPTER SELECTION */

$("quizChapterSelect").addEventListener("change", async () => {
  const subjectId = $("quizSubjectSelect").value;
  const chapterId = $("quizChapterSelect").value;

  suggestedQuestions = [];
  selectedQuestionIds.clear();

  if (!subjectId || !chapterId) {
    renderCustomQuestions();
    return;
  }

  try {
    $("customQuestionsList").innerHTML =
      '<p class="empty-state">Loading questions...</p>';

    const snapshot = await getDocs(
      questionCollection(subjectId, chapterId)
    );

    suggestedQuestions = snapshot.docs
      .map(item => ({
        id: item.id,
        ...item.data()
      }))
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    renderCustomQuestions();

  } catch (error) {
    console.error(error);
    $("customQuestionsList").textContent =
      "Could not load chapter questions.";
  }
});


/* QUIZ TYPE */

function getQuizType() {
  return document.querySelector(
    'input[name="quizType"]:checked'
  )?.value || "custom";
}

function updateQuizTypeUI() {
  const isCustom = getQuizType() === "custom";

  $("customQuestionSection").classList.toggle(
    "hidden",
    !isCustom
  );
}

document.querySelectorAll('input[name="quizType"]').forEach(input => {
  input.addEventListener("change", updateQuizTypeUI);
});


/* CUSTOM QUESTION LIST */

function renderCustomQuestions() {
  const list = $("customQuestionsList");
  list.replaceChildren();

  if (!suggestedQuestions.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "No questions available in this chapter.";
    list.appendChild(empty);
  } else {
    suggestedQuestions.forEach((question, index) => {
      const card = document.createElement("label");
      card.className = "item-card";
      card.style.cursor = "pointer";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = selectedQuestionIds.has(question.id);

      const info = document.createElement("div");
      info.style.flex = "1";

      const title = document.createElement("div");
      title.className = "item-title";
      title.textContent =
        `Question ${index + 1}: ${question.question || "Untitled question"}`;

      info.appendChild(title);

      card.append(checkbox, info);

      checkbox.addEventListener("change", () => {
        if (checkbox.checked) {
          selectedQuestionIds.add(question.id);
        } else {
          selectedQuestionIds.delete(question.id);
        }

        updateSelectedQuestionCount();
      });

      list.appendChild(card);
    });
  }

  updateSelectedQuestionCount();
  }

function updateSelectedQuestionCount() {
  $("selectedQuestionCount").textContent =
    `${selectedQuestionIds.size} questions selected`;
}


/* PUBLISH SUGGESTED QUIZ */

$("suggestedQuizForm").addEventListener("submit", async event => {
  event.preventDefault();

  clearFeatureError("suggestedQuizError");

  const title = $("quizTitleInput").value.trim();
  const subjectId = $("quizSubjectSelect").value;
  const chapterId = $("quizChapterSelect").value;
  const type = getQuizType();

  const subject = suggestedSubjects.find(item => item.id === subjectId);
  const chapter = suggestedChapters.find(item => item.id === chapterId);

  if (!title || !subject || !chapter) {
    showFeatureError(
      "suggestedQuizError",
      "Please complete the quiz title, subject and chapter."
    );
    return;
  }

  let questionIds = [];

  if (type === "custom") {
    questionIds = suggestedQuestions
      .filter(question => selectedQuestionIds.has(question.id))
      .map(question => question.id);

    if (!questionIds.length) {
      showFeatureError(
        "suggestedQuizError",
        "Please select at least one question."
      );
      return;
    }
  } else {
    if (suggestedQuestions.length < MIN_QUESTIONS) {
      showFeatureError(
        "suggestedQuizError",
        `This chapter needs at least ${MIN_QUESTIONS} questions.`
      );
      return;
    }
  }

  const button = $("publishSuggestedQuizBtn");
  button.disabled = true;
  button.textContent = "Publishing...";

  try {
    const quizRef = doc(collection(db, "quizzes"));

    await setDoc(quizRef, {
      coachingId: currentUser.uid,
      title,
      subjectId,
      subjectName: subject.name,
      chapterId,
      chapterName: chapter.name,

      type,
      questionIds,

      questionCount: type === "custom"
        ? questionIds.length
        : MIN_QUESTIONS,

      status: "published",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    alert("Suggested Quiz published successfully!");

    $("quizTitleInput").value = "";
    selectedQuestionIds.clear();
    updateSelectedQuestionCount();

    await loadPublishedQuizzes();

  } catch (error) {
    console.error(error);

    showFeatureError(
      "suggestedQuizError",
      "Could not publish quiz. Check Firestore rules/internet."
    );

  } finally {
    button.disabled = false;
    button.textContent = "Publish Suggested Quiz";
  }
});


/* PUBLISHED QUIZZES */

async function loadPublishedQuizzes() {
  const list = $("publishedQuizzesList");
  list.textContent = "Loading published quizzes...";

  const q = query(
    collection(db, "quizzes"),
    where("coachingId", "==", currentUser.uid),
    where("status", "==", "published")
  );

  const snapshot = await getDocs(q);

  list.replaceChildren();

  if (snapshot.empty) {
    list.textContent = "No quizzes published yet.";
    return;
  }

  snapshot.docs.forEach(item => {
    const quiz = item.data();

    list.appendChild(createItemCard(
      quiz.title || "Untitled Quiz",
      `${quiz.subjectName} / ${quiz.chapterName} • ${quiz.questionCount} questions`,
      null,
      () => deletePublishedQuiz(item.id)
    ));
  });
}

async function deletePublishedQuiz(quizId) {
  if (!confirm("Delete this published quiz?")) return;

  try {
    await deleteDoc(doc(db, "quizzes", quizId));
    await loadPublishedQuizzes();
  } catch (error) {
    console.error(error);
    alert("Could not delete quiz.");
  }
}


/* =====================================
   ANNOUNCEMENTS
===================================== */

$("announcementTextInput").addEventListener("input", () => {
  $("announcementCharCount").textContent =
    $("announcementTextInput").value.length;
});


/* PUBLISH ANNOUNCEMENT */

$("announcementForm").addEventListener("submit", async event => {
  event.preventDefault();

  clearFeatureError("announcementError");

  const title = $("announcementTitleInput").value.trim();
  const message = $("announcementTextInput").value.trim();

  if (!title || !message) {
    showFeatureError(
      "announcementError",
      "Please enter both a title and announcement."
    );
    return;
  }

  const button = $("publishAnnouncementBtn");
  button.disabled = true;
  button.textContent = "Publishing...";

  try {
    const announcementRef = doc(
      collection(db, "announcements")
    );

    await setDoc(announcementRef, {
      coachingId: currentUser.uid,
      title,
      message,
      active: true,
      createdAt: serverTimestamp()
    });

    alert("Announcement published successfully!");

    $("announcementTitleInput").value = "";
    $("announcementTextInput").value = "";
    $("announcementCharCount").textContent = "0";

    await loadPublishedAnnouncements();

  } catch (error) {
    console.error(error);

    showFeatureError(
      "announcementError",
      "Could not publish announcement. Check Firestore rules/internet."
    );

  } finally {
    button.disabled = false;
    button.textContent = "Publish Announcement";
  }
});


/* LOAD ANNOUNCEMENTS */

async function loadPublishedAnnouncements() {
  const list = $("publishedAnnouncementsList");
  list.textContent = "Loading announcements...";

  const q = query(
    collection(db, "announcements"),
    where("coachingId", "==", currentUser.uid)
  );

  const snapshot = await getDocs(q);

  list.replaceChildren();

  if (snapshot.empty) {
    list.textContent = "No announcements published yet.";
    return;
  }

  const announcements = snapshot.docs
    .map(item => ({
      id: item.id,
      ...item.data()
    }))
    .sort((a, b) => {
      const timeA = a.createdAt?.seconds || 0;
      const timeB = b.createdAt?.seconds || 0;
      return timeB - timeA;
    });

  announcements.forEach(announcement => {
    list.appendChild(createItemCard(
      announcement.title || "Announcement",
      announcement.message || "",
      null,
      () => deleteAnnouncement(announcement.id)
    ));
  });
}


/* DELETE ANNOUNCEMENT */

async function deleteAnnouncement(announcementId) {
  if (!confirm("Delete this announcement?")) return;

  try {
    await deleteDoc(
      doc(db, "announcements", announcementId)
    );

    await loadPublishedAnnouncements();

  } catch (error) {
    console.error(error);
    alert("Could not delete announcement.");
  }
}



/* =====================================
   READY-MADE WEBSITE THEMES
===================================== */

const READY_THEMES = {
  green: {
    background: "#F0F8F5",
    card: "#FFFFFF",
    primary: "#075B50",
    buttons: "#EAF4F0",
    text: "#18352F",
    secondaryText: "#718A83",
    accent: "#16A58A",
    border: "#DCEBE5"
  },

  blue: {
    background: "#F0F9FC",
    card: "#FFFFFF",
    primary: "#075985",
    buttons: "#E0F2FE",
    text: "#183344",
    secondaryText: "#718896",
    accent: "#0891B2",
    border: "#DCEAF0"
  },

  red: {
    background: "#F8F3EE",
    card: "#FFFFFF",
    primary: "#653746",
    buttons: "#F1E5E0",
    text: "#40232E",
    secondaryText: "#927C78",
    accent: "#A66B65",
    border: "#E9DCD5"
  },

  yellow: {
    background: "#FFFBEB",
    card: "#FFFFFF",
    primary: "#A16207",
    buttons: "#FEF3C7",
    text: "#422D12",
    secondaryText: "#927D5D",
    accent: "#D97706",
    border: "#F3E5BD"
  },

  pink: {
    background: "#FFF1F5",
    card: "#FFFFFF",
    primary: "#9D174D",
    buttons: "#FCE7F3",
    text: "#4A1830",
    secondaryText: "#987487",
    accent: "#DB2777",
    border: "#F3D5E2"
  },

  purple: {
    background: "#F5F3FF",
    card: "#FFFFFF",
    primary: "#5B21B6",
    buttons: "#EDE9FE",
    text: "#30204D",
    secondaryText: "#81749B",
    accent: "#8B5CF6",
    border: "#E3DDF5"
  }
};
function applyCustomizationTheme() {
  const theme = READY_THEMES[coachingData.selectedTheme || "green"];
  if (!theme) return;

  const root = document.documentElement;

  root.style.setProperty("--bg", theme.background);
  root.style.setProperty("--surface", theme.card);
  root.style.setProperty("--primary", theme.primary);
  root.style.setProperty("--soft", theme.buttons);
  root.style.setProperty("--secondary", theme.accent);
  root.style.setProperty("--accent", theme.accent);
  root.style.setProperty("--highlight", theme.accent);
  root.style.setProperty("--text", theme.text);
  root.style.setProperty("--muted", theme.secondaryText);
  root.style.setProperty("--border", theme.border);
}
let selectedTheme = "green";

let savedPageThemes = {};

function previewReadyTheme(themeName) {
  const theme = READY_THEMES[themeName] || READY_THEMES.green;
  const preview = $("themeLivePreview");

  preview.style.setProperty("--preview-bg", theme.background);
  preview.style.setProperty("--preview-card", theme.card);
  preview.style.setProperty("--preview-primary", theme.primary);
  preview.style.setProperty("--preview-buttons", theme.buttons);
  preview.style.setProperty("--preview-text", theme.text);
  preview.style.setProperty("--preview-muted", theme.secondaryText);
  preview.style.setProperty("--preview-accent", theme.accent);
  preview.style.setProperty("--preview-border", theme.border);

  $("themeSaveMessage").classList.add("hidden");
}




async function openThemeEditor() {
  setHeader("Website Theme", "Choose a theme for your entire website");
  showMainScreen(screens.themes);
  $("themeSaveMessage").classList.add("hidden");

  try {
    const coachingRef = doc(db, "coachings", currentUser.uid);
    const coachingSnapshot = await getDoc(coachingRef);

    const coachingData = coachingSnapshot.exists()
      ? coachingSnapshot.data()
      : {};

    selectedTheme = coachingData.selectedTheme || "green";

    $("readyThemeSelect").value = selectedTheme;
    previewReadyTheme(selectedTheme);

  } catch (error) {
    console.error("Could not load saved theme:", error);
    selectedTheme = "green";
    $("readyThemeSelect").value = "green";
    previewReadyTheme("green");
  }
}

$("openThemeEditorBtn").addEventListener("click", openThemeEditor);



$("readyThemeSelect").addEventListener("change", (event) => {
  selectedTheme = event.target.value;
  previewReadyTheme(selectedTheme);
});

$("saveThemeBtn").addEventListener("click", async () => {
  const button = $("saveThemeBtn");

  button.disabled = true;
  button.textContent = "Applying...";

  try {
    await setDoc(
      doc(db, "coachings", currentUser.uid),
      { selectedTheme: selectedTheme },
      { merge: true }
    );

    $("themeSaveMessage").textContent = "Theme applied successfully!";
    $("themeSaveMessage").classList.remove("hidden");

  } catch (error) {
    console.error("Could not save theme:", error);
    alert("Could not save theme. Check internet connection and Firestore rules.");
  } finally {
    button.disabled = false;
    button.textContent = "Apply Theme";
  }
});



/* =====================================
   AUTHENTICATION
===================================== */

onAuthStateChanged(auth, async user => {
  if (!user) {
    window.location.replace("index.html");
    return;
  }

  currentUser = user;

try {
    const coachingRef = doc(db, "coachings", user.uid);
    const coachingSnapshot = await getDoc(coachingRef);

    if (coachingSnapshot.exists()) {
        coachingData = coachingSnapshot.data();
        applyCustomizationTheme();
    }

    showFeatureHome();

} catch (error) {
    console.error("Customization theme error:", error);
    showFeatureHome();
}

  try {
    // Authentication confirmed.
    // Feature data loads when its section is opened.
  } catch (error) {
    console.error("Customization startup error:", error);
  }
  window.hideQuizzLoader();
});
const settingsButton =
    document.getElementById("settingsButton");
if (settingsButton) {
    settingsButton.addEventListener("click", () => {
        window.location.href = "C-setting.html";
    });
}