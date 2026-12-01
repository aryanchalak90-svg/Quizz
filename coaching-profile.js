
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";

import {
    getAuth,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

import {
    getFirestore,
    doc,
    getDoc,
    updateDoc,
    serverTimestamp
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


// Theme colors
const READY_THEMES = {
    green: ["#F0F8F5", "#FFFFFF", "#075B50", "#EAF4F0", "#18352F", "#718A83", "#16A58A", "#DCEBE5"],
    blue: ["#F0F9FC", "#FFFFFF", "#075985", "#E0F2FE", "#183344", "#718896", "#0891B2", "#DCEAF0"],
    red: ["#F8F3EE", "#FFFFFF", "#653746", "#F1E5E0", "#40232E", "#927C78", "#A66B65", "#E9DCD5"],
    yellow: ["#FFFBEB", "#FFFFFF", "#A16207", "#FEF3C7", "#422D12", "#927D5D", "#D97706", "#F3E5BD"],
    pink: ["#FFF1F5", "#FFFFFF", "#9D174D", "#FCE7F3", "#4A1830", "#987487", "#DB2777", "#F3D5E2"],
    purple: ["#F5F3FF", "#FFFFFF", "#5B21B6", "#EDE9FE", "#30204D", "#81749B", "#8B5CF6", "#E3DDF5"]
};

const root = document.documentElement;

function applyTheme(themeName) {
    const colors = READY_THEMES[themeName] || READY_THEMES.green;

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

    root.style.setProperty("--secondary", colors[6]);
    root.style.setProperty("--highlight", colors[6]);
}


// Elements
const profileForm = document.getElementById("profileForm");

const coachingNameInput = document.getElementById("coachingName");
const teacherNameInput = document.getElementById("teacherName");
const logoUrlInput = document.getElementById("logoUrl");
const descriptionInput = document.getElementById("description");
const cityInput = document.getElementById("city");
const subjectsInput = document.getElementById("subjects");
const discoverableInput = document.getElementById("isDiscoverable");

const previewCoachingName = document.getElementById("previewCoachingName");
const previewTeacherName = document.getElementById("previewTeacherName");
const previewCode = document.getElementById("previewCode");
const logoPreview = document.getElementById("logoPreview");
const logoInitial = document.getElementById("logoInitial");

const saveButton = document.getElementById("saveButton");
const saveMessage = document.getElementById("saveMessage");

let currentUser = null;
let originalData = {};


// Update live preview
function updatePreview() {
    const name = coachingNameInput.value.trim() || "Your Coaching";
    const teacher = teacherNameInput.value.trim() || "Teacher Name";
    const logoUrl = logoUrlInput.value.trim();

    previewCoachingName.textContent = name;
    previewTeacherName.textContent = teacher;

    logoPreview.innerHTML = "";

    if (logoUrl) {
        const image = document.createElement("img");
        image.alt = "Coaching logo";
        image.src = logoUrl;

        image.onerror = () => {
            logoPreview.innerHTML = "";
            logoPreview.appendChild(logoInitial);
            logoInitial.textContent = name.charAt(0).toUpperCase();
        };

        logoPreview.appendChild(image);
    } else {
        logoInitial.textContent = name.charAt(0).toUpperCase();
        logoPreview.appendChild(logoInitial);
    }
}

coachingNameInput.addEventListener("input", updatePreview);
teacherNameInput.addEventListener("input", updatePreview);
logoUrlInput.addEventListener("input", updatePreview);


// Load coaching profile
onAuthStateChanged(auth, async user => {
    if (!user) {
        window.location.href = "index.html";
        return;
    }

    currentUser = user;

    try {
        const coachingRef = doc(db, "coachings", user.uid);
        const snapshot = await getDoc(coachingRef);

        if (!snapshot.exists()) {
            saveMessage.textContent = "Coaching profile not found.";
            saveButton.disabled = true;
            return;
        }

        const data = snapshot.data();
        originalData = data;

        applyTheme(data.selectedTheme);

        coachingNameInput.value = data.coachingName || "";
        teacherNameInput.value = data.teacherName || "";
        logoUrlInput.value = data.logoUrl || "";
        descriptionInput.value = data.description || "";
        cityInput.value = data.city || "";

        subjectsInput.value = Array.isArray(data.subjects)
            ? data.subjects.join(", ")
            : "";

        discoverableInput.checked = data.isDiscoverable === true;

        previewCode.textContent = data.coachingCode || "CLASS-0000";

        updatePreview();

    } catch (error) {
        console.error("Profile loading error:", error);
        saveMessage.textContent = "Could not load profile. Please try again.";
    }
});


// Save profile
profileForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (!currentUser) return;

    const coachingName = coachingNameInput.value.trim();
    const teacherName = teacherNameInput.value.trim();

    if (!coachingName || !teacherName) {
        saveMessage.textContent = "Please enter coaching and teacher names.";
        return;
    }

    const subjects = subjectsInput.value
        .split(",")
        .map(subject => subject.trim())
        .filter(subject => subject.length > 0);

    saveButton.disabled = true;
    saveButton.textContent = "Saving...";
    saveMessage.textContent = "";

    try {
        const coachingRef = doc(db, "coachings", currentUser.uid);

        await updateDoc(coachingRef, {
            coachingName,
            teacherName,
            logoUrl: logoUrlInput.value.trim(),
            description: descriptionInput.value.trim(),
            city: cityInput.value.trim(),
            subjects,
            isDiscoverable: discoverableInput.checked,
            profileUpdatedAt: serverTimestamp()
        });

        saveMessage.textContent = "Profile saved successfully.";
        originalData = {
            ...originalData,
            coachingName,
            teacherName,
            logoUrl: logoUrlInput.value.trim(),
            description: descriptionInput.value.trim(),
            city: cityInput.value.trim(),
            subjects,
            isDiscoverable: discoverableInput.checked
        };

        updatePreview();

    } catch (error) {
        console.error("Profile saving error:", error);
        saveMessage.textContent = "Error: " + error.code + " — " + error.message;
    }

    saveButton.disabled = false;
    saveButton.textContent = "Save Profile";
});


// Navigation
document.getElementById("backButton").addEventListener("click", () => {
    window.location.href = "coaching.html";
});

document.getElementById("cancelButton").addEventListener("click", () => {
    window.location.href = "coaching.html";
});
