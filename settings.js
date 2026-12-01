import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import {
    getAuth, onAuthStateChanged, signOut, sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import {
    getFirestore, doc, getDoc, collection, query, where, getDocs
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

const READY_THEMES = {
    green:["#F0F8F5","#FFFFFF","#075B50","#EAF4F0","#18352F","#718A83","#16A58A","#DCEBE5"],
    blue:["#F0F9FC","#FFFFFF","#075985","#E0F2FE","#183344","#718896","#0891B2","#DCEAF0"],
    red:["#F8F3EE","#FFFFFF","#653746","#F1E5E0","#40232E","#927C78","#A66B65","#E9DCD5"],
    yellow:["#FFFBEB","#FFFFFF","#A16207","#FEF3C7","#422D12","#927D5D","#D97706","#F3E5BD"],
    pink:["#FFF1F5","#FFFFFF","#9D174D","#FCE7F3","#4A1830","#987487","#DB2777","#F3D5E2"],
    purple:["#F5F3FF","#FFFFFF","#5B21B6","#EDE9FE","#30204D","#81749B","#8B5CF6","#E3DDF5"]
};

let currentUser = null;
let currentStudent = null;
let currentCoaching = null;

function applyTheme(themeName) {
    const colors = READY_THEMES[themeName] || READY_THEMES.green;
    const root = document.documentElement;
    ["--bg","--surface","--primary","--soft","--text","--muted","--accent","--border"]
        .forEach((key,index) => root.style.setProperty(key,colors[index]));
    root.style.setProperty("--secondary",colors[6]);
}

function openModal(title, content) {
    $("modalTitle").textContent = title;
    $("modalContent").innerHTML = content;
    $("settingsModal").hidden = false;
}
function closeModal() { $("settingsModal").hidden = true; }

$("closeModal").addEventListener("click",closeModal);
$("settingsModal").addEventListener("click",event => {
    if (event.target === $("settingsModal")) closeModal();
});

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g,char => ({
        "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
    })[char]);
}
function detailRow(label,value) {
    return `<div class="detail-row"><small>${escapeHTML(label)}</small><strong>${escapeHTML(value || "Not added")}</strong></div>`;
}

function showAccount() {
    if (!currentStudent || !currentUser) return;
    openModal("Account",`<div class="detail-list">
        ${detailRow("Full name",currentStudent.name || currentStudent.displayName || currentUser.displayName)}
        ${detailRow("Username",currentStudent.username ? "@"+currentStudent.username : "")}
        ${detailRow("Email",currentStudent.email || currentUser.email)}
        ${detailRow("Class",currentStudent.class || currentStudent.grade)}
        ${detailRow("Coaching",currentCoaching?.coachingName || "")}
    </div>`);
}

function showSecurity() {
    if (!currentUser?.email) {
        openModal("Password & Security",'<p class="modal-note">No email address is available for this account.</p>');
        return;
    }
    openModal("Password & Security",`
        <p class="modal-note">Send a password reset link to your registered email address:</p>
        <div class="detail-row"><strong>${escapeHTML(currentUser.email)}</strong></div>
        <button class="modal-action" id="sendResetButton">Send password reset link</button>
        <p class="modal-note" id="securityMessage"></p>
    `);
    $("sendResetButton").addEventListener("click",async () => {
        const button = $("sendResetButton");
        const message = $("securityMessage");
        button.disabled = true;
        button.textContent = "Sending...";
        try {
            await sendPasswordResetEmail(auth,currentUser.email);
            message.textContent = "Password reset email sent. Check your inbox.";
        } catch (error) {
            console.error("Password reset error:",error);
            message.textContent = "Could not send the email. Please try again later.";
            button.disabled = false;
            button.textContent = "Try again";
        }
    });
}

function showInfo(action) {
    const info = {
        notifications:["Notifications","Notification preferences will be available when the Quiz notice system is added."],
        theme:["Appearance",`Your coaching currently uses the ${escapeHTML(currentCoaching?.selectedTheme || "green")} theme. The theme is managed by your coaching teacher.`],
        privacy:["Privacy Policy","The official Quiz privacy policy will be added here."],
        terms:["Terms & Conditions","The official Quiz terms and conditions will be added here."],
        help:["Help & Support","For help with your account or quizzes, please contact your coaching teacher."],
        about:["About Quiz","Quiz is a learning and practice platform that helps students practise questions and track their progress."]
    };
    const [title,message] = info[action];
    openModal(title,`<p class="modal-note">${message}</p>`);
}

async function logout() {
    if (!confirm("Do you want to log out?")) return;
    try {
        await signOut(auth);
        window.location.href = "index.html";
    } catch (error) {
        console.error("Logout error:",error);
        alert("Logout failed. Please try again.");
    }
}

$("backButton").addEventListener("click",() => {
    if (window.history.length > 1) window.history.back();
    else window.location.href = "student.html";
});
$("profileCard").addEventListener("click",() => window.location.href = "profile.html");

document.querySelectorAll("[data-action]").forEach(button => {
    button.addEventListener("click",() => {
        const action = button.dataset.action;
        if (action === "account") showAccount();
        else if (action === "security") showSecurity();
        else if (action === "logout") logout();
        else showInfo(action);
    });
});

const searchInput = $("settingsSearch");
const clearSearch = $("clearSearch");
const settingRows = [...document.querySelectorAll(".setting-row")];
function filterSettings() {
    const term = searchInput.value.trim().toLowerCase();
    clearSearch.hidden = !term;
    let visibleCount = 0;
    settingRows.forEach(row => {
        const matches = !term || row.dataset.search.includes(term) ||
            row.innerText.toLowerCase().includes(term);
        row.hidden = !matches;
        if (matches) visibleCount++;
    });
    document.querySelectorAll(".settings-group").forEach(group => {
        group.hidden = ![...group.querySelectorAll(".setting-row")].some(row => !row.hidden);
    });
    $("noResults").hidden = visibleCount !== 0;
}
searchInput.addEventListener("input",filterSettings);
clearSearch.addEventListener("click",() => {
    searchInput.value = "";
    filterSettings();
    searchInput.focus();
});

async function loadStudent(user) {
    try {
        const studentSnap = await getDoc(doc(db,"students",user.uid));
        if (!studentSnap.exists()) {
            $("accountName").textContent = "Student profile not found";
            $("accountUsername").textContent = "";
            return;
        }
        currentStudent = studentSnap.data();
        currentUser = user;
        const name = currentStudent.name || currentStudent.displayName || user.displayName || "Student";
        $("accountName").textContent = name;
        $("accountUsername").textContent = currentStudent.username ? "@"+currentStudent.username : (user.email || "");
        $("accountAvatar").textContent = name.charAt(0).toUpperCase();

        const photoURL = user.photoURL || currentStudent.photoURL || currentStudent.photoUrl;
        if (photoURL) {
            const img = document.createElement("img");
            img.src = photoURL;
            img.alt = "Student profile";
            img.onerror = () => { img.remove(); $("accountAvatar").textContent = name.charAt(0).toUpperCase(); };
            $("accountAvatar").textContent = "";
            $("accountAvatar").appendChild(img);
        }

        let coachingId = currentStudent.currentCoachingId || "";
        const membershipQuery = query(
            collection(db,"memberships"),
            where("studentUid","==",user.uid),
            where("status","==","active")
        );
        const membershipSnap = await getDocs(membershipQuery);
        const memberships = membershipSnap.docs.map(item => item.data());
        const membership = memberships.find(item => item.coachingId === coachingId) || memberships[0];
        if (membership?.coachingId) {
            coachingId = membership.coachingId;
            const coachingSnap = await getDoc(doc(db,"coachings",coachingId));
            if (coachingSnap.exists()) {
                currentCoaching = coachingSnap.data();
                applyTheme(currentCoaching.selectedTheme);
                $("themeDescription").textContent = `Current theme: ${currentCoaching.selectedTheme || "green"}`;
            }
        }
    } catch (error) {
        console.error("Settings loading error:",error);
        $("accountName").textContent = "Unable to load account";
        $("accountUsername").textContent = "Please refresh the page";
    }
}

onAuthStateChanged(auth,user => {
    if (!user) {
        window.location.href = "index.html";
        return;
    }
    loadStudent(user);
});
