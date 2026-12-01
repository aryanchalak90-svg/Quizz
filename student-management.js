
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";

import {
    getAuth,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

import {
    getFirestore,
    doc,
    getDoc,
    getDocs,
    collection,
    query,
    where,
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

const $ = id => document.getElementById(id);

let allStudents = [];

const themes = {
    green: ["#F0F8F5", "#FFFFFF", "#075B50", "#18352F", "#718A83", "#16A58A", "#DCEBE5"],
    blue: ["#F0F9FC", "#FFFFFF", "#075985", "#183344", "#718896", "#0891B2", "#DCEAF0"],
    red: ["#F8F3EE", "#FFFFFF", "#653746", "#40232E", "#927C78", "#A66B65", "#E9DCD5"],
    yellow: ["#FFFBEB", "#FFFFFF", "#A16207", "#422D12", "#927D5D", "#D97706", "#F3E5BD"],
    pink: ["#FFF1F5", "#FFFFFF", "#9D174D", "#4A1830", "#987487", "#DB2777", "#F3D5E2"],
    purple: ["#F5F3FF", "#FFFFFF", "#5B21B6", "#30204D", "#81749B", "#8B5CF6", "#E3DDF5"]
};

function applyTheme(themeName) {
    const colors = themes[themeName] || themes.green;
    const root = document.documentElement;

    root.style.setProperty("--background", colors[0]);
    root.style.setProperty("--surface", colors[1]);
    root.style.setProperty("--primary", colors[2]);
    root.style.setProperty("--text", colors[3]);
    root.style.setProperty("--muted", colors[4]);
    root.style.setProperty("--accent", colors[5]);
    root.style.setProperty("--secondary", colors[5]);
    root.style.setProperty("--border", colors[6]);
}

// Remove button styling
const removeStyle = document.createElement("style");

removeStyle.textContent = `
    .remove-student-btn {
        border: 1px solid #E5B8B8;
        background: #FFF5F5;
        color: #B42318;
        border-radius: 8px;
        padding: 8px 10px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        flex-shrink: 0;
    }

    .remove-student-btn:disabled {
        opacity: 0.5;
        cursor: wait;
    }
`;

document.head.appendChild(removeStyle);

// Render students
function renderStudents(students) {
    const list = $("studentsList");
    list.innerHTML = "";

    if (students.length === 0) {
        list.innerHTML = `<p class="status-message">No students found.</p>`;
        return;
    }

    students.forEach(student => {
        const item = document.createElement("div");
        item.className = "student-item";

        const avatar = document.createElement("div");
        avatar.className = "student-avatar";
        avatar.textContent = student.name.charAt(0).toUpperCase();

        const info = document.createElement("div");
        info.className = "student-info";

        const name = document.createElement("h3");
        name.textContent = student.name;

        const username = document.createElement("p");
        username.textContent = student.username
            ? `@${student.username}`
            : "No username";

        info.append(name, username);

        const removeButton = document.createElement("button");
        removeButton.className = "remove-student-btn";
        removeButton.textContent = "Remove";

        removeButton.addEventListener("click", event => {
            event.stopPropagation();
            removeStudent(student, removeButton);
        });

        item.append(avatar, info, removeButton);

        item.addEventListener("click", () => {
            window.location.href =
                `student-profile.html?studentUid=${encodeURIComponent(student.studentUid)}&view=teacher`;
        });

        list.appendChild(item);
    });
}

// Remove student from coaching
async function removeStudent(student, button) {
    const confirmed = confirm(
        `Remove ${student.name} from your coaching?\n\nTheir account, scores and quiz history will remain safe. They can request to join again later.`
    );

    if (!confirmed) return;

    button.disabled = true;
    button.textContent = "Removing...";

    try {
        const membershipRef = doc(
            db,
            "memberships",
            student.membershipId
        );

        await updateDoc(membershipRef, {
            status: "removed",
            removedAt: serverTimestamp()
        });

        allStudents = allStudents.filter(
            item => item.membershipId !== student.membershipId
        );

        $("studentTotal").textContent = allStudents.length;

        filterStudents();

        alert(`${student.name} has been removed from your coaching.`);

    } catch (error) {
        console.error("Remove student error:", error);

        alert("Could not remove student. Please check Firestore rules and try again.");

        button.disabled = false;
        button.textContent = "Remove";
    }
}

// Search students
function filterStudents() {
    const search = $("studentSearch").value.trim().toLowerCase();

    const filtered = allStudents.filter(student =>
        student.name.toLowerCase().includes(search)
    );

    renderStudents(filtered);
}

// Load active students only
async function loadStudents(coachingId) {
    $("studentsList").innerHTML =
        `<p class="status-message">Loading students...</p>`;

    const q = query(
        collection(db, "memberships"),
        where("coachingId", "==", coachingId),
        where("status", "==", "active")
    );

    const snapshot = await getDocs(q);

    allStudents = snapshot.docs.map(document => {
        const data = document.data();

        return {
            membershipId: document.id,
            studentUid: data.studentUid || "",
            name: (data.studentName || data.name || data.username || "Student").trim(),
            username: (data.username || "").trim()
        };
    }).filter(student => student.studentUid);

    allStudents.sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
    );

    $("studentTotal").textContent = allStudents.length;

    filterStudents();
}

$("backButton").addEventListener("click", () => {
    window.location.href = "coaching.html";
});

$("studentSearch").addEventListener("input", filterStudents);

// Authentication
onAuthStateChanged(auth, async user => {
    if (!user) {
        window.location.href = "index.html";
        return;
    }

    try {
        const coachingSnap = await getDoc(
            doc(db, "coachings", user.uid)
        );

        if (!coachingSnap.exists()) {
            window.location.href = "index.html";
            return;
        }

        const coaching = coachingSnap.data();

        $("coachingName").textContent =
            coaching.coachingName || "Your Coaching";

        applyTheme(coaching.selectedTheme || "green");

        await loadStudents(user.uid);

    } catch (error) {
        console.error("Student management error:", error);

        $("studentsList").innerHTML =
            `<p class="status-message">Could not load students. Check your internet connection.</p>`;
    }

    window.hideQuizzLoader();
});
