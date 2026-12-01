
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";

import {
    getAuth,
    GoogleAuthProvider,
    signInWithPopup,
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

import {
    getFirestore,
    collection,
    getDocs,
    doc,
    updateDoc,
    Timestamp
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

const ADMIN_UID = "Py7WRrLQVVWBy3yWCDeJHlNbMv82";
const provider = new GoogleAuthProvider();

const coachingList = document.getElementById("coachingList");
const refreshBtn = document.getElementById("refreshBtn");

let currentAdmin = null;

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function showMessage(message) {
    coachingList.innerHTML = `<p>${escapeHTML(message)}</p>`;
}

function formatDate(date) {
    if (!date) return "--";

    return date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

onAuthStateChanged(auth, async user => {
    if (!user) {
        try {
            const result = await signInWithPopup(auth, provider);

            if (result.user.uid !== ADMIN_UID) {
                alert("Access denied.");
                await signOut(auth);
                return;
            }
        } catch (error) {
            showMessage("Admin login failed: " + error.message);
        }

        return;
    }

    if (user.uid !== ADMIN_UID) {
        showMessage("Access denied. This account is not an admin.");
        await signOut(auth);
        return;
    }

    currentAdmin = user;
    loadCoachings();
});

// COACHING ACCOUNTS
async function loadCoachings() {
    if (!currentAdmin) return;

    showMessage("Loading coaching accounts...");

    try {
        const snapshot = await getDocs(collection(db, "coachings"));

        if (snapshot.empty) {
            showMessage("No coaching registrations found.");
            return;
        }

        coachingList.innerHTML = "";

        snapshot.forEach(item => {
            const data = item.data();
            const expiry = data.membershipExpiresAt?.toDate();

            const isActive =
                data.membershipStatus === "active" &&
                expiry &&
                expiry > new Date();

            const status = isActive
                ? "Active"
                : data.membershipStatus === "pending"
                    ? "Pending"
                    : expiry && expiry <= new Date()
                        ? "Expired"
                        : "Inactive";

            const card = document.createElement("div");
            card.className = "coaching-card";

            card.innerHTML = `
                <h3>${escapeHTML(data.coachingName || "Unnamed Coaching")}</h3>
                <p>Teacher: ${escapeHTML(data.teacherName || "-")}</p>
                <p>Email: ${escapeHTML(data.email || "-")}</p>
                <p>Code: ${escapeHTML(data.coachingCode || "-")}</p>
                <p>Plan: ${escapeHTML(data.planName || "-")}</p>
                <p>Students: ${data.studentLimit || "-"}</p>
                <p>Amount: ₹${data.planAmount ?? "-"}</p>
                <p>Status: ${status}</p>
                <p>Expiry: ${expiry ? formatDate(expiry) : "Not activated"}</p>

                <div class="card-actions">
                    <input type="number" min="1"
                        placeholder="Days" class="days-input">
                    <button class="activate-btn">Activate</button>
                    <button class="deactivate deactivate-btn">Deactivate</button>
                </div>
            `;

            const daysInput = card.querySelector(".days-input");

            card.querySelector(".activate-btn").addEventListener("click", async () => {
                const days = Number(daysInput.value);

                if (!Number.isInteger(days) || days < 1) {
                    alert("Enter a valid number of days.");
                    return;
                }

                if (!confirm(`Activate ${data.coachingName} for ${days} days?`)) {
                    return;
                }

                try {
                    const start = new Date();
                    const end = new Date(
                        start.getTime() + days * 86400000
                    );

                    await updateDoc(doc(db, "coachings", item.id), {
                        membershipStatus: "active",
                        membershipDays: days,
                        membershipStartAt: Timestamp.fromDate(start),
                        membershipExpiresAt: Timestamp.fromDate(end)
                    });

                    alert("Membership activated.");
                    loadCoachings();

                } catch (error) {
                    alert("Activation failed: " + error.message);
                }
            });

            card.querySelector(".deactivate-btn").addEventListener("click", async () => {
                if (!confirm(`Deactivate ${data.coachingName}?`)) return;

                try {
                    await updateDoc(doc(db, "coachings", item.id), {
                        membershipStatus: "inactive"
                    });

                    alert("Membership deactivated.");
                    loadCoachings();

                } catch (error) {
                    alert("Deactivation failed: " + error.message);
                }
            });

            coachingList.appendChild(card);
        });

    } catch (error) {
        showMessage("Could not load accounts: " + error.message);
    }
}

refreshBtn.addEventListener("click", loadCoachings);
