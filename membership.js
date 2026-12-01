
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";

import {
    getAuth,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

import {
    getFirestore,
    doc,
    getDoc
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";

// Use the same Firebase configuration as script.js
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

function formatDate(timestamp) {
    if (!timestamp?.toDate) return "--";

    return timestamp.toDate().toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}

function showError(message) {
    $("currentPlan").textContent = message;
    $("currentPlanInfo").textContent = "";
}

async function loadMembership(user) {
    try {
        const coachingRef = doc(db, "coachings", user.uid);
        const snapshot = await getDoc(coachingRef);

        if (!snapshot.exists()) {
            showError("Coaching account not found.");
            return;
        }

        const data = snapshot.data();

        const expiry = data.membershipExpiresAt?.toDate();
        const start = data.membershipStartAt;

        const active =
            data.membershipStatus === "active" &&
            expiry &&
            expiry > new Date();

        $("currentStatus").textContent = active
            ? "Active"
            : expiry && expiry <= new Date()
                ? "Expired"
                : "Pending";

        $("currentStatus").className = active
            ? "status-badge"
            : "status-badge inactive-status";

        $("currentPlan").textContent = data.planName || "No plan";
        $("currentPlanInfo").textContent =
            `${data.studentLimit || 0} students · ₹${data.planAmount ?? 0} paid`;

        let days = 0;

        if (active) {
            days = Math.ceil(
                (expiry.getTime() - Date.now()) /
                (1000 * 60 * 60 * 24)
            );
        }

        $("daysRemaining").textContent = days;
        $("currentExpiry").textContent = formatDate(data.membershipExpiresAt);

        $("membershipStarted").textContent = formatDate(start);
        $("detailsPlan").textContent = data.planName || "--";
        $("detailsStudents").textContent =
            data.studentLimit ? `${data.studentLimit} students` : "--";
        $("detailsAmount").textContent =
            data.planAmount != null ? `₹${data.planAmount}` : "--";

        if (!active) {
            $("daysRemaining").textContent = "0";
        }

    } catch (error) {
        console.error("Membership loading error:", error);
        showError("Could not load membership.");
    }
}

onAuthStateChanged(auth, user => {
    if (!user) {
        window.location.replace("index.html");
        return;
    }

    loadMembership(user);
});

