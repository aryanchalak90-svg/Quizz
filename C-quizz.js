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

const $ = id => document.getElementById(id);


/* SCREEN MANAGEMENT */

const screens = {
  home: $("homeScreen"),
  questionBank: $("questionBankScreen"),
  suggested: $("suggestedQuizScreen")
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

function showError(message) {
  $("questionError").textContent = message;
  $("questionError").classList.remove("hidden");
}

function clearError() {
  $("questionError").textContent = "";
  $("questionError").classList.add("hidden");
}

function showFeatureError(id, message) {
  $(id).textContent = message;
  $(id).classList.remove("hidden");
}

function clearFeatureError(id) {
  $(id).textContent = "";
  $(id).classList.add("hidden");
}


/* ITEM CARDS */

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

    const button = document.createElement("button");

    button.type = "button";
    button.textContent = "Open";
    button.addEventListener("click", onOpen);

    actions.append(button);
  }

  if (onDelete) {

    const button = document.createElement("button");

    button.type = "button";
    button.textContent = "Delete";
    button.addEventListener("click", onDelete);

    actions.append(button);
  }

  card.append(info, actions);

  return card;
}


/* FIRESTORE PATHS */

function subjectCollection() {
  return collection(db, "questionBanks");
}

function chapterCollection(subjectId) {
  return collection(
    db, "questionBanks", subjectId, "chapters"
  );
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


/* HOME */

$("openQuestionBankBtn").addEventListener("click", async () => {

  try {

    await loadSubjects();

  } catch (error) {

    console.error(error);
    alert("Could not load Question Bank.");
  }
});

$("openSuggestedQuizBtn").addEventListener("click", async () => {

  showMainScreen(screens.suggested);

  try {

    await loadSuggestedSubjects();
    await loadPublishedQuizzes();

  } catch (error) {

    console.error(error);
    alert("Could not load Suggested Quiz.");
  }
});


/* BACK BUTTONS */

$("bankHomeBtn").onclick = () => {
  showMainScreen(screens.home);
};

$("suggestedHomeBtn").onclick = () => {
  showMainScreen(screens.home);
};

$("backToSubjectsBtn").onclick = () => {
  showBankScreen($("subjectsScreen"));
};

$("backToChaptersBtn").onclick = () => {
  renderChapters();
  showBankScreen($("chaptersScreen"));
};

$("backToQuestionsBtn").onclick = () => {
  renderQuestions();
  showBankScreen($("questionsScreen"));
};


/* QUESTION BANK */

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

    const snapshot = await getDocs(
      chapterCollection(subject.id)
    );

    subject.chapters = snapshot.docs.map(item => ({
      id: item.id,
      name: item.data().name,
      questions: []
    }));

  }));

  renderSubjects();

  showBankScreen($("subjectsScreen"));
}

function renderSubjects() {

  const list = $("subjectsList");

  list.replaceChildren();

  if (!questionBank.length) {
    list.textContent = "No subjects created yet.";
    return;
  }

  questionBank.forEach(subject => {

    list.append(createItemCard(
      subject.name,
      `${subject.chapters.length} chapters`,
      () => openSubject(subject.id),
      () => deleteSubject(subject.id)
    ));

  });
}

function openSubject(subjectId) {

  selectedSubject = questionBank.find(
    item => item.id === subjectId
  );

  if (!selectedSubject) return;

  $("selectedSubjectName").textContent =
    selectedSubject.name;

  $("chapterForm").classList.add("hidden");

  renderChapters();

  showBankScreen($("chaptersScreen"));
}


/* CREATE SUBJECT */

$("addSubjectBtn").onclick = () => {
  $("subjectForm").classList.remove("hidden");
  $("subjectNameInput").focus();
};

$("cancelSubjectBtn").onclick = () => {
  $("subjectForm").classList.add("hidden");
  $("subjectNameInput").value = "";
};

$("saveSubjectBtn").onclick = async () => {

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

    const ref = doc(subjectCollection());

    await setDoc(ref, {
      coachingId: currentUser.uid,
      type: "subject",
      name,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    questionBank.push({
      id: ref.id,
      name,
      chapters: []
    });

    $("subjectNameInput").value = "";
    $("subjectForm").classList.add("hidden");

    renderSubjects();

  } catch (error) {

    console.error(error);
    alert("Could not save subject.");

  } finally {

    button.disabled = false;
    button.textContent = "Save Subject";
  }
};


/* DELETE SUBJECT */

async function deleteSubject(subjectId) {

  if (!confirm(
    "Delete this subject and all its chapters and questions?"
  )) return;

  try {

    const chapters = await getDocs(
      chapterCollection(subjectId)
    );

    for (const chapter of chapters.docs) {

      const questions = await getDocs(
        questionCollection(subjectId, chapter.id)
      );

      await Promise.all(
        questions.docs.map(item => deleteDoc(item.ref))
      );

      await deleteDoc(chapter.ref);
    }

    await deleteDoc(
      doc(db, "questionBanks", subjectId)
    );

    questionBank = questionBank.filter(
      item => item.id !== subjectId
    );

    renderSubjects();

  } catch (error) {

    console.error(error);
    alert("Could not delete subject.");
  }
}


/* CHAPTERS */

function renderChapters() {

  const list = $("chaptersList");

  list.replaceChildren();

  if (!selectedSubject.chapters.length) {
    list.textContent = "No chapters created yet.";
    return;
  }

  selectedSubject.chapters.forEach(chapter => {

    list.append(createItemCard(
      chapter.name,
      `${chapter.questions.length} questions`,
      () => openChapter(chapter.id),
      () => deleteChapter(chapter.id)
    ));

  });
}

$("addChapterBtn").onclick = () => {
  $("chapterForm").classList.remove("hidden");
  $("chapterNameInput").focus();
};

$("cancelChapterBtn").onclick = () => {
  $("chapterForm").classList.add("hidden");
  $("chapterNameInput").value = "";
};

$("saveChapterBtn").onclick = async () => {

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

    const ref = doc(
      chapterCollection(selectedSubject.id)
    );

    await setDoc(ref, {
      coachingId: currentUser.uid,
      subjectId: selectedSubject.id,
      name,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    selectedSubject.chapters.push({
      id: ref.id,
      name,
      questions: []
    });

    $("chapterNameInput").value = "";
    $("chapterForm").classList.add("hidden");

    renderChapters();

  } catch (error) {

    console.error(error);
    alert("Could not save chapter.");

  } finally {

    button.disabled = false;
    button.textContent = "Save Chapter";
  }
};


async function deleteChapter(chapterId) {

  if (!confirm(
    "Delete this chapter and all its questions?"
  )) return;

  try {

    const snapshot = await getDocs(
      questionCollection(selectedSubject.id, chapterId)
    );

    await Promise.all(
      snapshot.docs.map(item => deleteDoc(item.ref))
    );

    await deleteDoc(
      doc(
        db,
        "questionBanks",
        selectedSubject.id,
        "chapters",
        chapterId
      )
    );

    selectedSubject.chapters =
      selectedSubject.chapters.filter(
        item => item.id !== chapterId
      );

    renderChapters();

  } catch (error) {

    console.error(error);
    alert("Could not delete chapter.");
  }
}


/* QUESTIONS */

async function openChapter(chapterId) {

  selectedChapter = selectedSubject.chapters.find(
    item => item.id === chapterId
  );

  if (!selectedChapter) return;

  $("selectedChapterPath").textContent =
    `${selectedSubject.name} / ${selectedChapter.name}`;

  showBankScreen($("questionsScreen"));

  $("questionsList").textContent = "Loading questions...";

  try {

    const snapshot = await getDocs(
      questionCollection(
        selectedSubject.id,
        selectedChapter.id
      )
    );

    selectedChapter.questions = snapshot.docs
      .map(item => ({
        id: item.id,
        ...item.data()
      }))
      .sort((a, b) =>
        (a.order ?? 0) - (b.order ?? 0)
      );

    renderQuestions();
    renderChapters();

  } catch (error) {

    console.error(error);
    alert("Could not load questions.");
  }
}

function renderQuestions() {

  const list = $("questionsList");

  list.replaceChildren();

  $("questionCount").textContent =
    `${selectedChapter.questions.length} questions`;

  if (!selectedChapter.questions.length) {
    list.textContent = "No questions added yet.";
    return;
  }

  selectedChapter.questions.forEach((question, index) => {

    list.append(createItemCard(
      `Question ${index + 1}: ${question.question}`,
      `Correct option: ${question.correctOption}`,
      () => {
        currentQuestionIndex = index;
        openQuestionEditor();
      },
      () => deleteQuestion(index)
    ));

  });
}

async function deleteQuestion(index) {

  if (!confirm("Delete this question?")) return;

  const question = selectedChapter.questions[index];

  try {

    await deleteDoc(doc(
      db,
      "questionBanks",
      selectedSubject.id,
      "chapters",
      selectedChapter.id,
      "questions",
      question.id
    ));

    selectedChapter.questions.splice(index, 1);

    selectedChapter.questions.forEach((item, order) => {
      item.order = order;
    });

    renderQuestions();
    renderChapters();

  } catch (error) {

    console.error(error);
    alert("Could not delete question.");
  }
}


/* QUESTION EDITOR */

function makeBlankQuestion() {

  return {
    id: crypto.randomUUID(),
    question: "",
    options: {
      A: "",
      B: "",
      C: "",
      D: ""
    },
    correctOption: ""
  };
}

$("addQuestionBtn").onclick = () => {

  currentQuestionIndex =
    selectedChapter.questions.length;

  selectedChapter.questions.push(
    makeBlankQuestion()
  );

  openQuestionEditor();
};

function openQuestionEditor() {

  const question =
    selectedChapter.questions[currentQuestionIndex];

  if (!question) return;

  $("editorChapterPath").textContent =
    `${selectedSubject.name} / ${selectedChapter.name}`;

  $("editorTitle").textContent =
    `Question ${currentQuestionIndex + 1}`;

  $("questionProgress").textContent =
    `${currentQuestionIndex + 1} / ${MIN_QUESTIONS}`;

  $("progressBar").style.width =
    `${Math.min(
      (currentQuestionIndex + 1) / MIN_QUESTIONS * 100,
      100
    )}%`;

  $("questionInput").value = question.question || "";

  $("optionA").value = question.options?.A || "";
  $("optionB").value = question.options?.B || "";
  $("optionC").value = question.options?.C || "";
  $("optionD").value = question.options?.D || "";

  $("correctOption").value =
    question.correctOption || "";

  $("previousQuestionBtn").disabled =
    currentQuestionIndex === 0;

  $("saveQuestionBankBtn").classList.toggle(
    "hidden",
    selectedChapter.questions.length < MIN_QUESTIONS
  );

  clearError();

  showBankScreen($("questionEditorScreen"));
}

function collectQuestion() {

  const existing =
    selectedChapter.questions[currentQuestionIndex];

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

  if (!question.question) {
    return "Please enter the question.";
  }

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

$("nextQuestionBtn").onclick = () => {

  if (!saveCurrentQuestion()) return;

  if (
    currentQuestionIndex ===
    selectedChapter.questions.length - 1
  ) {
    selectedChapter.questions.push(
      makeBlankQuestion()
    );
  }

  currentQuestionIndex++;

  openQuestionEditor();
};

$("previousQuestionBtn").onclick = () => {

  if (!saveCurrentQuestion()) return;

  if (currentQuestionIndex > 0) {
    currentQuestionIndex--;
    openQuestionEditor();
  }
};


/* SAVE QUESTION BANK */

$("questionForm").addEventListener(
  "submit",
  async event => {

    event.preventDefault();

    const draft = collectQuestion();

    if (
      !isBlankQuestion(draft) &&
      !saveCurrentQuestion()
    ) return;

    const questions =
      selectedChapter.questions.filter(
        question => !isBlankQuestion(question)
      );

    if (questions.length < MIN_QUESTIONS) {

      showError(
        `Add at least ${MIN_QUESTIONS} complete questions.`
      );

      return;
    }

    const incomplete = questions.findIndex(
      question => validateQuestion(question)
    );

    if (incomplete !== -1) {

      currentQuestionIndex = incomplete;

      openQuestionEditor();

      showError(
        `Complete Question ${incomplete + 1}.`
      );

      return;
    }

    const button = $("saveQuestionBankBtn");

    button.disabled = true;
    button.textContent = "Saving...";

    try {

      await Promise.all(
        questions.map((question, order) => {

          const ref = doc(
            db,
            "questionBanks",
            selectedSubject.id,
            "chapters",
            selectedChapter.id,
            "questions",
            question.id
          );

          return setDoc(ref, {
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

        })
      );

      selectedChapter.questions = questions.map(
        (item, order) => ({ ...item, order })
      );

      alert(
        `Question Bank saved!\n${questions.length} questions`
      );

      renderQuestions();

      showBankScreen($("questionsScreen"));

    } catch (error) {

      console.error(error);
      showError("Could not save questions.");

    } finally {

      button.disabled = false;
      button.textContent = "Save Question Bank";
    }
  }
);


/* SUGGESTED QUIZ SUBJECTS */

async function loadSuggestedSubjects() {

  const subjectSelect = $("quizSubjectSelect");
  const chapterSelect = $("quizChapterSelect");

  subjectSelect.innerHTML =
    '<option value="">Choose a subject</option>';

  chapterSelect.innerHTML =
    '<option value="">Choose a chapter</option>';

  chapterSelect.disabled = true;

  suggestedQuestions = [];
  suggestedChapters = [];

  selectedQuestionIds.clear();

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

    subjectSelect.append(option);
  });

  renderCustomQuestions();
  updateQuizTypeUI();
}

$("quizSubjectSelect").onchange = async () => {

  const subjectId = $("quizSubjectSelect").value;
  const chapterSelect = $("quizChapterSelect");

  chapterSelect.innerHTML =
    '<option value="">Choose a chapter</option>';

  chapterSelect.disabled = true;

  suggestedQuestions = [];
  suggestedChapters = [];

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

      chapterSelect.append(option);
    });

    chapterSelect.disabled = false;

  } catch (error) {

    console.error(error);
    alert("Could not load chapters.");
  }
};


/* SUGGESTED QUIZ QUESTIONS */

$("quizChapterSelect").onchange = async () => {

  const subjectId = $("quizSubjectSelect").value;
  const chapterId = $("quizChapterSelect").value;

  suggestedQuestions = [];

  selectedQuestionIds.clear();

  if (!subjectId || !chapterId) {
    renderCustomQuestions();
    return;
  }

  try {

    $("customQuestionsList").textContent =
      "Loading questions...";

    const snapshot = await getDocs(
      questionCollection(subjectId, chapterId)
    );

    suggestedQuestions = snapshot.docs
      .map(item => ({
        id: item.id,
        ...item.data()
      }))
      .sort((a, b) =>
        (a.order ?? 0) - (b.order ?? 0)
      );

    renderCustomQuestions();

  } catch (error) {

    console.error(error);

    $("customQuestionsList").textContent =
      "Could not load questions.";
  }
};

function getQuizType() {

  return document.querySelector(
    'input[name="quizType"]:checked'
  )?.value || "custom";
}

function updateQuizTypeUI() {

  $("customQuestionSection").classList.toggle(
    "hidden",
    getQuizType() !== "custom"
  );
}

document.querySelectorAll(
  'input[name="quizType"]'
).forEach(input => {

  input.addEventListener("change", updateQuizTypeUI);

});

function renderCustomQuestions() {

  const list = $("customQuestionsList");

  list.replaceChildren();

  if (!suggestedQuestions.length) {

    const empty = document.createElement("p");

    empty.className = "empty-state";

    empty.textContent =
      "No questions available in this chapter.";

    list.append(empty);

  } else {

    suggestedQuestions.forEach((question, index) => {

      const card = document.createElement("label");

      card.className = "item-card";

      const checkbox = document.createElement("input");

      checkbox.type = "checkbox";

      checkbox.checked =
        selectedQuestionIds.has(question.id);

      const title = document.createElement("div");

      title.className = "item-title";

      title.style.flex = "1";

      title.textContent =
        `Question ${index + 1}: ${question.question}`;

      card.append(checkbox, title);

      checkbox.addEventListener("change", () => {

        if (checkbox.checked) {
          selectedQuestionIds.add(question.id);
        } else {
          selectedQuestionIds.delete(question.id);
        }

        updateSelectedQuestionCount();

      });

      list.append(card);
    });
  }

  updateSelectedQuestionCount();
}

function updateSelectedQuestionCount() {

  $("selectedQuestionCount").textContent =
    `${selectedQuestionIds.size} questions selected`;
}


/* PUBLISH QUIZ */

$("suggestedQuizForm").addEventListener(
  "submit",
  async event => {

    event.preventDefault();

    clearFeatureError("suggestedQuizError");

    const title = $("quizTitleInput").value.trim();

    const subjectId = $("quizSubjectSelect").value;
    const chapterId = $("quizChapterSelect").value;

    const type = getQuizType();

    const subject = suggestedSubjects.find(
      item => item.id === subjectId
    );

    const chapter = suggestedChapters.find(
      item => item.id === chapterId
    );

    if (!title || !subject || !chapter) {

      showFeatureError(
        "suggestedQuizError",
        "Complete the title, subject and chapter."
      );

      return;
    }

    let questionIds = [];

    if (type === "custom") {

      questionIds = suggestedQuestions
        .filter(question =>
          selectedQuestionIds.has(question.id)
        )
        .map(question => question.id);

      if (!questionIds.length) {

        showFeatureError(
          "suggestedQuizError",
          "Select at least one question."
        );

        return;
      }

    } else if (
      suggestedQuestions.length < MIN_QUESTIONS
    ) {

      showFeatureError(
        "suggestedQuizError",
        `This chapter needs at least ${MIN_QUESTIONS} questions.`
      );

      return;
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
        "Could not publish quiz."
      );

    } finally {

      button.disabled = false;

      button.textContent =
        "Publish Suggested Quiz";
    }
  }
);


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

    list.append(createItemCard(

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


/* UNIVERSAL THEMES */

const READY_THEMES = {

  green: [
    "#F0F8F5", "#FFFFFF", "#075B50",
    "#EAF4F0", "#18352F", "#718A83",
    "#16A58A", "#DCEBE5"
  ],

  blue: [
    "#F0F9FC", "#FFFFFF", "#075985",
    "#E0F2FE", "#183344", "#718896",
    "#0891B2", "#DCEAF0"
  ],

  red: [
    "#F8F3EE", "#FFFFFF", "#653746",
    "#F1E5E0", "#40232E", "#927C78",
    "#A66B65", "#E9DCD5"
  ],

  yellow: [
    "#FFFBEB", "#FFFFFF", "#A16207",
    "#FEF3C7", "#422D12", "#927D5D",
    "#D97706", "#F3E5BD"
  ],

  pink: [
    "#FFF1F5", "#FFFFFF", "#9D174D",
    "#FCE7F3", "#4A1830", "#987487",
    "#DB2777", "#F3D5E2"
  ],

  purple: [
    "#F5F3FF", "#FFFFFF", "#5B21B6",
    "#EDE9FE", "#30204D", "#81749B",
    "#8B5CF6", "#E3DDF5"
  ]
};

function applyTheme() {

  const theme =
    READY_THEMES[coachingData.selectedTheme] ||
    READY_THEMES.green;

  const root = document.documentElement;

  const variables = [
    "--bg",
    "--surface",
    "--primary",
    "--soft",
    "--text",
    "--muted",
    "--accent",
    "--border"
  ];

  variables.forEach((variable, index) => {

    root.style.setProperty(
      variable,
      theme[index]
    );

  });

  root.style.setProperty("--secondary", theme[6]);
  root.style.setProperty("--highlight", theme[6]);
}


/* AUTHENTICATION */

onAuthStateChanged(auth, async user => {

  if (!user) {

    window.location.replace("index.html");

    return;
  }

  currentUser = user;

  try {

    const snapshot = await getDoc(
      doc(db, "coachings", user.uid)
    );

    if (snapshot.exists()) {

      coachingData = snapshot.data();

      applyTheme();
    }

  } catch (error) {

    console.error("Theme error:", error);

  } finally {

    showMainScreen(screens.home);

    if (window.hideQuizzLoader) {
      window.hideQuizzLoader();
    }
  }
});


/* SETTINGS */

$("settingsButton").addEventListener("click", () => {

  window.location.href = "C-setting.html";

});
/* BULK IMPORT */

let importedQuestions = [];

const importPanel = $("bulkImportPanel");
const importInput = $("bulkImportInput");
const importStatus = $("importStatus");
const importPreview = $("importPreview");
const confirmImportBtn = $("confirmImportBtn");

$("bulkImportBtn").onclick = () => {

  importPanel.classList.remove("hidden");

  importInput.value = "";
  importStatus.textContent = "";
  importPreview.replaceChildren();

  confirmImportBtn.classList.add("hidden");

  importedQuestions = [];
};

$("cancelImportBtn").onclick = () => {

  importPanel.classList.add("hidden");

  importedQuestions = [];
};

importInput.addEventListener("input", () => {

  importedQuestions = [];

  importPreview.replaceChildren();
  importStatus.textContent = "";

  confirmImportBtn.classList.add("hidden");
});


function parseBulkQuestions(text) {

  text = text.replace(
    /[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g,
    ""
  );

  const lines = text.split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);

  const questions = [];
  let current = null;

  for (const line of lines) {

    const questionMatch =
      line.match(/^\d+[.)]\s*(.+)$/);

    const optionMatch =
      line.match(/^([A-D])[.)]\s*(.+)$/i);

    const answerMatch =
      line.match(/^Answer\s*:\s*([A-D])$/i);

    if (questionMatch) {

      if (current) questions.push(current);

      current = {
        question: questionMatch[1],
        options: {},
        correctOption: ""
      };

    } else if (optionMatch && current) {

      current.options[
        optionMatch[1].toUpperCase()
      ] = optionMatch[2];

    } else if (answerMatch && current) {

      current.correctOption =
        answerMatch[1].toUpperCase();

    } else {

      throw new Error(
        `Invalid line: ${line}`
      );
    }
  }

  if (current) questions.push(current);

  if (!questions.length) {
    throw new Error("No questions found.");
  }

  questions.forEach((question, index) => {

    if (validateQuestion(question)) {

      throw new Error(
        `Question ${index + 1} is incomplete.`
      );
    }
  });

  return questions;
}


$("previewImportBtn").onclick = () => {

  importPreview.replaceChildren();

  confirmImportBtn.classList.add("hidden");

  try {

    importedQuestions = parseBulkQuestions(
      importInput.value
    );

    importStatus.textContent =
      `${importedQuestions.length} valid questions found.`;

    importedQuestions.forEach((question, index) => {

      const card = document.createElement("div");

      card.className = "import-card";

      const title = document.createElement("strong");

      title.textContent =
        `${index + 1}. ${question.question}`;

      card.append(title);

      ["A", "B", "C", "D"].forEach(option => {

        const row = document.createElement("p");

        row.textContent =
          `${option}) ${question.options[option]}`;

        if (option === question.correctOption) {
          row.className = "import-answer";
        }

        card.append(row);
      });

      importPreview.append(card);
    });

    confirmImportBtn.classList.remove("hidden");

  } catch (error) {

    importedQuestions = [];

    importStatus.textContent = error.message;
  }
};


confirmImportBtn.onclick = async () => {

  if (!importedQuestions.length) return;

  if (!confirm(
    `Import ${importedQuestions.length} questions?`
  )) return;

  confirmImportBtn.disabled = true;

  confirmImportBtn.textContent = "Importing...";

  try {

    const startingOrder =
      selectedChapter.questions.length;

    for (let i = 0; i < importedQuestions.length; i++) {

      const question = importedQuestions[i];

      const ref = doc(
        questionCollection(
          selectedSubject.id,
          selectedChapter.id
        )
      );

      await setDoc(ref, {

        coachingId: currentUser.uid,

        subjectId: selectedSubject.id,
        subjectName: selectedSubject.name,

        chapterId: selectedChapter.id,
        chapterName: selectedChapter.name,

        question: question.question,
        options: question.options,
        correctOption: question.correctOption,

        order: startingOrder + i,

        updatedAt: serverTimestamp()

      });
    }

    alert("Questions imported successfully!");

    importPanel.classList.add("hidden");

    importedQuestions = [];

    await openChapter(selectedChapter.id);

  } catch (error) {

    console.error(error);

    importStatus.textContent =
      "Import failed. Some questions may already be saved.";

  } finally {

    confirmImportBtn.disabled = false;

    confirmImportBtn.textContent =
      "Import Questions";
  }
};
