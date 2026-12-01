import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import {
    getAuth,
    onAuthStateChanged,
    signOut,
    sendPasswordResetEmail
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

const READY_THEMES = {
    green: ["#F0F8F5", "#FFFFFF", "#075B50", "#EAF4F0", "#18352F", "#718A83", "#16A58A", "#DCEBE5"],
    blue: ["#F0F9FC", "#FFFFFF", "#075985", "#E0F2FE", "#183344", "#718896", "#0891B2", "#DCEAF0"],
    red: ["#F8F3EE", "#FFFFFF", "#653746", "#F1E5E0", "#40232E", "#927C78", "#A66B65", "#E9DCD5"],
    yellow: ["#FFFBEB", "#FFFFFF", "#A16207", "#FEF3C7", "#422D12", "#927D5D", "#D97706", "#F3E5BD"],
    pink: ["#FFF1F5", "#FFFFFF", "#9D174D", "#FCE7F3", "#4A1830", "#987487", "#DB2777", "#F3D5E2"],
    purple: ["#F5F3FF", "#FFFFFF", "#5B21B6", "#EDE9FE", "#30204D", "#81749B", "#8B5CF6", "#E3DDF5"]
};

const $ = id => document.getElementById(id);
const modal = $("infoModal");
const modalTitle = $("modalTitle");
const modalContent = $("modalContent");

let currentStudent = null;
let currentUser = null;

function getLevelInfo(totalExp) {
    let level = 1;
    let nextLevelExp = 100;
    let previousLevelExp = 0;

    while (totalExp >= nextLevelExp) {
        level++;
        previousLevelExp = nextLevelExp;
        nextLevelExp += 80 + (level - 1) * 20;
    }

    let rank = "Bronze";

    if (level >= 41) rank = "Elite";
    else if (level >= 26) rank = "Diamond";
    else if (level >= 16) rank = "Gold";
    else if (level >= 8) rank = "Silver";

    return {
        level,
        rank,
        previousLevelExp,
        nextLevelExp
    };
}

function renderMedalHistory(medals) {
    const container = $("medalHistory");
    if (!container) return;

    const counts = { gold: 0, silver: 0, bronze: 0 };
    medals.forEach(medal => {
        if (counts[medal.medalType] !== undefined) counts[medal.medalType]++;
    });

    $("goldMedals").textContent = counts.gold;
    $("silverMedals").textContent = counts.silver;
    $("bronzeMedals").textContent = counts.bronze;

    container.replaceChildren();

    if (!medals.length) {
        const empty = document.createElement("p");
        empty.className = "medal-empty";
        empty.textContent = "No subject medals earned yet.";
        container.appendChild(empty);
        return;
    }

    const symbols = { gold: "🥇", silver: "🥈", bronze: "🥉" };
    const labels = { gold: "Gold", silver: "Silver", bronze: "Bronze" };

    medals.sort((a, b) =>
        (Number(b.year) - Number(a.year)) ||
        (Number(b.month) - Number(a.month)) ||
        (Number(a.rank) - Number(b.rank))
    );

    medals.forEach(medal => {
        const type = ["gold", "silver", "bronze"].includes(medal.medalType)
            ? medal.medalType
            : "bronze";

        const item = document.createElement("article");
        item.className = `medal-history-item ${type}`;

        const symbol = document.createElement("div");
        symbol.className = "medal-history-symbol";
        symbol.textContent = symbols[type];

        const copy = document.createElement("div");
        copy.className = "medal-history-copy";

        const subject = document.createElement("strong");
        subject.textContent = `${medal.subjectName || "Subject"} — ${labels[type]} Medal`;

        const period = document.createElement("span");
        const monthName = new Date(Number(medal.year), Number(medal.month) - 1, 1)
            .toLocaleString("en", { month: "long" });
        period.textContent = `Rank #${medal.rank} · ${monthName} ${medal.year}`;

        copy.append(subject, period);
        item.append(symbol, copy);
        container.appendChild(item);
    });
}

async function loadMedalHistory(uid) {
    try {
        const medalQuery = query(
            collection(db, "medals"),
            where("studentUid", "==", uid)
        );
        const medalSnap = await getDocs(medalQuery);
        const medals = medalSnap.docs.map(item => item.data());
        renderMedalHistory(medals);
    } catch (error) {
        console.error("Medal history error:", error);
        const container = $("medalHistory");
        if (container) {
            container.textContent = "Medals could not be loaded. Check Firestore rules.";
        }
    }
}

function renderRank(totalExp) {
    totalExp = Math.max(0, Number(totalExp) || 0);

    const info = getLevelInfo(totalExp);
    const progress = totalExp - info.previousLevelExp;
    const required = info.nextLevelExp - info.previousLevelExp;
    const percentage = Math.min(100, (progress / required) * 100);

    $("profileRank").textContent = info.rank;
    $("profileLevel").textContent = info.level;
    $("profileExp").textContent = totalExp.toLocaleString() + " EXP";
    $("expProgress").style.width = percentage + "%";
    $("expProgressText").textContent =
        `${progress.toLocaleString()} / ${required.toLocaleString()} EXP to Level ${info.level + 1}`;
}

function applyTheme(themeName) {
    const colors = READY_THEMES[themeName] || READY_THEMES.green;
    const root = document.documentElement;
    ["--bg", "--surface", "--primary", "--soft", "--text", "--muted", "--accent", "--border"]
        .forEach((variable, index) => root.style.setProperty(variable, colors[index]));
    root.style.setProperty("--secondary", colors[6]);
    root.style.setProperty("--highlight", colors[6]);
}

function openModal(title, content) {
    modalTitle.textContent = title;
    modalContent.innerHTML = content;
    modal.hidden = false;
}

function closeModal() {
    modal.hidden = true;
}

$("closeModal").addEventListener("click", closeModal);
modal.addEventListener("click", event => {
    if (event.target === modal) closeModal();
});

function detailRow(label, value) {
    const safeValue = String(value || "Not added").replace(/[&<>"']/g, char => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
    return `<div class="detail-row"><small>${label}</small><strong>${safeValue}</strong></div>`;
}

function showAccountDetails() {
    if (!currentStudent || !currentUser) return;
    openModal("My Account", `
        <div class="detail-list">
            ${detailRow("Full name", currentStudent.name || currentStudent.displayName || currentUser.displayName)}
            ${detailRow("Username", currentStudent.username ? "@" + currentStudent.username : "")}
            ${detailRow("Email", currentStudent.email || currentUser.email)}
            ${detailRow("Class", currentStudent.class || currentStudent.grade)}
            ${detailRow("Coaching", currentStudent.coachingName)}
        </div>
    `);
}

async function showSecurity() {
    if (!currentUser?.email) {
        openModal("Security", '<p class="modal-note">No email address is available for this account.</p>');
        return;
    }
    openModal("Security", `
        <p class="modal-note">A password reset link can be sent to your registered email address:</p>
        <div class="detail-row"><strong>${currentUser.email}</strong></div>
        <button class="modal-action" id="sendResetButton">Send password reset link</button>
        <p class="modal-note" id="securityMessage"></p>
    `);
    $("sendResetButton").addEventListener("click", async () => {
        const button = $("sendResetButton");
        const message = $("securityMessage");
        button.disabled = true;
        button.textContent = "Sending...";
        try {
            await sendPasswordResetEmail(auth, currentUser.email);
            message.textContent = "Password reset email sent. Check your inbox.";
        } catch (error) {
            console.error("Password reset error:", error);
            message.textContent = error.code === "auth/too-many-requests"
                ? "Too many attempts. Please try again later."
                : "Could not send the email. Please try again.";
            button.disabled = false;
            button.textContent = "Try again";
        }
    });
}

async function loadProfile(user) {
    try {
        const studentSnap = await getDoc(doc(db, "students", user.uid));
        if (!studentSnap.exists()) {
            $("profileName").textContent = "Student profile not found";
            $("profileUsername").textContent = "";
            $("profileCoaching").textContent = "Please sign in again";
            return;
        }

        currentStudent = studentSnap.data();
        currentUser = user;
        renderRank(currentStudent.totalExp);

        const name = currentStudent.name || currentStudent.displayName || user.displayName || "Student";
        $("profileName").textContent = name;
        $("profileUsername").textContent = currentStudent.username
            ? "@" + currentStudent.username
            : (user.email || "");
        $("profileAvatar").textContent = name.charAt(0).toUpperCase();

        const photoURL = user.photoURL || currentStudent.photoURL || currentStudent.photoUrl;
        if (photoURL) {
            const image = document.createElement("img");
            image.src = photoURL;
            image.alt = "Student profile";
            image.onerror = () => { image.remove(); $("profileAvatar").textContent = name.charAt(0).toUpperCase(); };
            $("profileAvatar").textContent = "";
            $("profileAvatar").appendChild(image);
        }

        $("profileCoaching").textContent = "Student";
        let coachingId = currentStudent.currentCoachingId || "";

        const membershipQuery = query(
            collection(db, "memberships"),
            where("studentUid", "==", user.uid),
            where("status", "==", "active")
        );
        const membershipSnap = await getDocs(membershipQuery);
        const memberships = membershipSnap.docs.map(item => item.data());
        const membership = memberships.find(item => item.coachingId === coachingId) || memberships[0];

        if (membership?.coachingId) {
            coachingId = membership.coachingId;
            const coachingSnap = await getDoc(doc(db, "coachings", coachingId));
            if (coachingSnap.exists()) {
                const coaching = coachingSnap.data();
                $("profileCoaching").textContent = coaching.coachingName || "My Coaching";
                currentStudent.coachingName = coaching.coachingName || "";
                applyTheme(coaching.selectedTheme);
            }
        }

        await loadMedalHistory(user.uid);

    } catch (error) {
        console.error("Profile loading error:", error);
        $("profileName").textContent = "Unable to load profile";
        $("profileUsername").textContent = "Please refresh the page";
    }
}

$("accountButton").addEventListener("click", showAccountDetails);
$("securityButton").addEventListener("click", showSecurity);
$("termsButton").addEventListener("click", () => {
    openModal("Terms & Conditions", '<p class="modal-note">The official Quiz terms and conditions will be added here.</p>');
});
$("aboutButton").addEventListener("click", () => {
    openModal("About Quiz", '<p class="modal-note">Quiz is a learning and practice platform that helps students practise questions and track their progress.</p>');
});
$("logoutButton").addEventListener("click", async () => {
    if (!confirm("Do you want to log out?")) return;
    try {
        await signOut(auth);
        window.location.href = "index.html";
    } catch (error) {
        console.error("Logout error:", error);
        alert("Logout failed. Please try again.");
    }

});

onAuthStateChanged(auth, async user => {
    if (!user) {
        window.location.href = "index.html";
        return;
    }

    await loadProfile(user);

    window.hideQuizzLoader();
});