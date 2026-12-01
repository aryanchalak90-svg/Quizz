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


/* =========================================
   FIREBASE
========================================= */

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


/* =========================================
   ELEMENTS
========================================= */

const $ = id => document.getElementById(id);

const coachingNameEl = $("coachingName");
const teacherNameEl = $("teacherName");
const coachingCodeEl = $("coachingCode");

const coverImage = $("coverImage");
const logoImage = $("logoImage");

const coverPlaceholder = $("coverPlaceholder");
const logoPlaceholder = $("logoPlaceholder");

const coverInput = $("coverInput");
const logoInput = $("logoInput");

const subjectsContainer = $("subjectsContainer");

const aboutDisplay = $("aboutDisplay");
const aboutEditor = $("aboutEditor");
const aboutInput = $("aboutInput");
const aboutCount = $("aboutCount");


let currentUser = null;
let coachingData = {};


/* =========================================
   THEMES
========================================= */

const THEMES = {

    green: {
        bg: "#F0F8F5",
        surface: "#FFFFFF",
        primary: "#075B50",
        soft: "#EAF4F0",
        text: "#18352F",
        muted: "#718A83",
        accent: "#16A58A",
        border: "#DCEBE5"
    },

    blue: {
        bg: "#F0F9FC",
        surface: "#FFFFFF",
        primary: "#075985",
        soft: "#E0F2FE",
        text: "#183344",
        muted: "#718896",
        accent: "#0891B2",
        border: "#DCEAF0"
    },

    red: {
        bg: "#F8F3EE",
        surface: "#FFFFFF",
        primary: "#653746",
        soft: "#F1E5E0",
        text: "#40232E",
        muted: "#927C78",
        accent: "#A66B65",
        border: "#E9DCD5"
    },

    yellow: {
        bg: "#FFFBEB",
        surface: "#FFFFFF",
        primary: "#A16207",
        soft: "#FEF3C7",
        text: "#422D12",
        muted: "#927D5D",
        accent: "#D97706",
        border: "#F3E5BD"
    },

    pink: {
        bg: "#FFF1F5",
        surface: "#FFFFFF",
        primary: "#9D174D",
        soft: "#FCE7F3",
        text: "#4A1830",
        muted: "#987487",
        accent: "#DB2777",
        border: "#F3D5E2"
    },

    purple: {
        bg: "#F5F3FF",
        surface: "#FFFFFF",
        primary: "#5B21B6",
        soft: "#EDE9FE",
        text: "#30204D",
        muted: "#81749B",
        accent: "#8B5CF6",
        border: "#E3DDF5"
    }

};


function applyTheme(themeName) {

    const theme = THEMES[themeName] || THEMES.green;

    const root = document.documentElement;

    root.style.setProperty("--bg", theme.bg);
    root.style.setProperty("--surface", theme.surface);
    root.style.setProperty("--primary", theme.primary);
    root.style.setProperty("--soft", theme.soft);
    root.style.setProperty("--text", theme.text);
    root.style.setProperty("--muted", theme.muted);
    root.style.setProperty("--accent", theme.accent);
    root.style.setProperty("--secondary", theme.accent);
    root.style.setProperty("--highlight", theme.accent);
    root.style.setProperty("--border", theme.border);

}


/* =========================================
   LOCAL STORAGE
========================================= */

function getLocalKey(type) {

    return `quizz_profile_${type}_${currentUser.uid}`;

}


function loadAbout() {

    const saved = localStorage.getItem(getLocalKey("about"));

    aboutDisplay.textContent =
        saved || "No information added yet.";

    aboutDisplay.classList.toggle("empty", !saved);

}


function saveAboutLocally() {

    const text = aboutInput.value.trim();

    localStorage.setItem(getLocalKey("about"), text);

    aboutDisplay.textContent =
        text || "No information added yet.";

    aboutDisplay.classList.toggle("empty", !text);

    aboutEditor.classList.add("hidden");
    aboutDisplay.classList.remove("hidden");

}


/* =========================================
   IMAGE DATABASE - INDEXEDDB
========================================= */

const DB_NAME = "QuizzCoachingProfile";
const DB_VERSION = 1;
const STORE_NAME = "images";


function openImageDB() {

    return new Promise((resolve, reject) => {

        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = event => {

            const db = event.target.result;

            if (!db.objectStoreNames.contains(STORE_NAME)) {

                db.createObjectStore(STORE_NAME);

            }

        };

        request.onsuccess = () => resolve(request.result);

        request.onerror = () => reject(request.error);

    });

}


async function saveImage(key, blob) {

    const db = await openImageDB();

    return new Promise((resolve, reject) => {

        const transaction =
            db.transaction(STORE_NAME, "readwrite");

        transaction.objectStore(STORE_NAME).put(blob, key);

        transaction.oncomplete = () => {
            db.close();
            resolve();
        };

        transaction.onerror = () => {
            db.close();
            reject(transaction.error);
        };

    });

}


async function getImage(key) {

    const db = await openImageDB();

    return new Promise((resolve, reject) => {

        const transaction =
            db.transaction(STORE_NAME, "readonly");

        const request =
            transaction.objectStore(STORE_NAME).get(key);

        request.onsuccess = () => {

            const result = request.result || null;

            db.close();
            resolve(result);

        };

        request.onerror = () => {

            db.close();
            reject(request.error);

        };

    });

}


/* =========================================
   IMAGE COMPRESSION
========================================= */

function compressImage(file) {

    return new Promise((resolve, reject) => {

        const reader = new FileReader();

        reader.onload = () => {

            const image = new Image();

            image.onload = () => {

                const maxSize = 1400;

                let width = image.width;
                let height = image.height;

                if (width > maxSize || height > maxSize) {

                    const ratio = Math.min(
                        maxSize / width,
                        maxSize / height
                    );

                    width *= ratio;
                    height *= ratio;

                }

                const canvas = document.createElement("canvas");

                canvas.width = width;
                canvas.height = height;

                const context = canvas.getContext("2d");

                context.drawImage(image, 0, 0, width, height);

                canvas.toBlob(
                    blob => {

                        if (blob) {
                            resolve(blob);
                        } else {
                            reject(new Error("Image compression failed."));
                        }

                    },
                    "image/jpeg",
                    0.82
                );

            };

            image.onerror = () => reject(
                new Error("Could not load image.")
            );

            image.src = reader.result;

        };

        reader.onerror = () => reject(reader.error);

        reader.readAsDataURL(file);

    });

}


/* =========================================
   SHOW IMAGES
========================================= */

function showCover(blob) {

    if (!blob) {

        coverImage.classList.remove("visible");
        coverPlaceholder.classList.remove("hidden");

        coverImage.removeAttribute("src");

        return;

    }

    const url = URL.createObjectURL(blob);

    coverImage.src = url;

    coverImage.classList.add("visible");
    coverPlaceholder.classList.add("hidden");

}


function showLogo(blob) {

    if (!blob) {

        logoImage.classList.remove("visible");
        logoPlaceholder.classList.remove("hidden");

        logoImage.removeAttribute("src");

        return;

    }

    const url = URL.createObjectURL(blob);

    logoImage.src = url;

    logoImage.classList.add("visible");
    logoPlaceholder.classList.add("hidden");

}


async function loadSavedImages() {

    try {

        const cover = await getImage(getLocalKey("cover"));

        const logo = await getImage(getLocalKey("logo"));

        showCover(cover);
        showLogo(logo);

    } catch (error) {

        console.error("Image loading error:", error);

    }

}


/* =========================================
   UPLOAD COVER
========================================= */

$("coverUploadBtn").addEventListener("click", () => {

    coverInput.click();

});


coverInput.addEventListener("change", async () => {

    const file = coverInput.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {

        alert("Please select an image.");
        coverInput.value = "";
        return;

    }

    try {

        const compressed = await compressImage(file);

        await saveImage(getLocalKey("cover"), compressed);

        showCover(compressed);

    } catch (error) {

        console.error(error);

        alert("Could not save cover image.");

    }

    coverInput.value = "";

});


/* =========================================
   UPLOAD LOGO
========================================= */

$("logoUploadBtn").addEventListener("click", () => {

    logoInput.click();

});


logoInput.addEventListener("change", async () => {

    const file = logoInput.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {

        alert("Please select an image.");
        logoInput.value = "";
        return;

    }

    try {

        const compressed = await compressImage(file);

        await saveImage(getLocalKey("logo"), compressed);

        showLogo(compressed);

    } catch (error) {

        console.error(error);

        alert("Could not save logo image.");

    }

    logoInput.value = "";

});


/* =========================================
   ABOUT US
========================================= */

$("editAboutBtn").addEventListener("click", () => {

    aboutInput.value =
        localStorage.getItem(getLocalKey("about")) || "";

    updateAboutCount();

    aboutDisplay.classList.add("hidden");
    aboutEditor.classList.remove("hidden");

});


$("cancelAboutBtn").addEventListener("click", () => {

    aboutEditor.classList.add("hidden");
    aboutDisplay.classList.remove("hidden");

});


$("saveAboutBtn").addEventListener("click", saveAboutLocally);


aboutInput.addEventListener("input", updateAboutCount);


function updateAboutCount() {

    aboutCount.textContent =
        `${aboutInput.value.length}/1000`;

}


/* =========================================
   COACHING DATA
========================================= */

async function loadCoachingData() {

    const coachingRef = doc(
        db,
        "coachings",
        currentUser.uid
    );

    const snapshot = await getDoc(coachingRef);

    if (!snapshot.exists()) {

        alert("Coaching account not found.");

        window.location.replace("index.html");

        return;

    }

    coachingData = snapshot.data();

    coachingNameEl.textContent =
        coachingData.coachingName || "Coaching";

    teacherNameEl.textContent =
        coachingData.teacherName
            ? `Teacher: ${coachingData.teacherName}`
            : "";

    coachingCodeEl.textContent =
        coachingData.coachingCode ||
        coachingData.coachingId ||
        currentUser.uid;

    applyTheme(coachingData.selectedTheme || "green");

}


/* =========================================
   SUBJECTS FROM QUESTION BANK
========================================= */

async function loadSubjects() {

    subjectsContainer.replaceChildren();

    const loading = document.createElement("span");

    loading.className = "loading-text";
    loading.textContent = "Loading subjects...";

    subjectsContainer.appendChild(loading);


    try {

        const subjectsQuery = query(
            collection(db, "questionBanks"),
            where("coachingId", "==", currentUser.uid),
            where("type", "==", "subject")
        );

        const snapshot = await getDocs(subjectsQuery);

        subjectsContainer.replaceChildren();


        if (snapshot.empty) {

            const empty = document.createElement("span");

            empty.className = "empty-text";
            empty.textContent = "No subjects added yet.";

            subjectsContainer.appendChild(empty);

            return;

        }


        snapshot.docs.forEach(item => {

            const data = item.data();

            if (!data.name) return;

            const chip = document.createElement("span");

            chip.className = "subject-chip";
            chip.textContent = data.name;

            subjectsContainer.appendChild(chip);

        });


        if (!subjectsContainer.children.length) {

            const empty = document.createElement("span");

            empty.className = "empty-text";
            empty.textContent = "No subjects added yet.";

            subjectsContainer.appendChild(empty);

        }

    } catch (error) {

        console.error("Subjects loading error:", error);

        subjectsContainer.replaceChildren();

        const errorText = document.createElement("span");

        errorText.className = "subject-error";
        errorText.textContent = "Unable to load subjects.";

        subjectsContainer.appendChild(errorText);

    }

}


/* =========================================
   NAVIGATION
========================================= */

document.querySelectorAll(".nav-item").forEach(button => {

    button.addEventListener("click", () => {

        const page = button.dataset.page;

        switch (page) {

            case "coaching":
                window.location.href = "coaching.html";
                break;

            case "customization":
                window.location.href = "customizationF.html";
                break;

            case "leaderboard":
                window.location.href = "C-leaderboard.html";
                break;

            case "profile":
                window.location.href = "coaching-profile.html";
                break;

        }

    });

});


/* =========================================
   AUTHENTICATION
========================================= */

onAuthStateChanged(auth, async user => {

    if (!user) {

        window.location.replace("index.html");

        return;

    }

    currentUser = user;

    try {

        await loadCoachingData();

        loadAbout();

        await loadSavedImages();

        await loadSubjects();

    } catch (error) {

        console.error("Profile loading error:", error);

        coachingNameEl.textContent = "Unable to load profile";

    }
  window.hideQuizzLoader();

});