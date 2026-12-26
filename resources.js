// FIREBASE IMPORTS

import { initializeApp } from
"https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";

import {
    getAuth,
    onAuthStateChanged
} from
"https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

import {
    getFirestore,
    doc,
    getDoc,
    getDocs,
    collection,
    query,
    where
} from
"https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";


// FIREBASE CONFIG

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


// ELEMENTS

const resourcesList =
    document.getElementById("resourcesList");

const breadcrumb =
    document.getElementById("breadcrumb");

const backButton =
    document.getElementById("backButton");

const emptyMessage =
    document.getElementById("emptyMessage");

const statusMessage =
    document.getElementById("statusMessage");


let coachingId = null;

let folderPath = [
    {
        id: "root",
        title: "Resources"
    }
];

let loadVersion = 0;


// UNIVERSAL COACHING THEMES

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

function applyTheme(theme) {

    const colors =
        READY_THEMES[theme] || READY_THEMES.green;

    const root = document.documentElement;

    [
        "--bg",
        "--surface",
        "--primary",
        "--soft",
        "--text",
        "--muted",
        "--accent",
        "--border"
    ].forEach((variable, index) => {
        root.style.setProperty(variable, colors[index]);
    });

    root.style.setProperty("--secondary", colors[6]);
    root.style.setProperty("--highlight", colors[6]);
}


// BREADCRUMB

function renderBreadcrumb() {

    breadcrumb.innerHTML = "";

    folderPath.forEach((folder, index) => {

        const last =
            index === folderPath.length - 1;

        if (last) {

            const span =
                document.createElement("span");

            span.className = "current";
            span.textContent = folder.title;

            breadcrumb.appendChild(span);

        } else {

            const button =
                document.createElement("button");

            button.textContent = folder.title;

            button.addEventListener("click", () => {

                folderPath =
                    folderPath.slice(0, index + 1);

                loadResources();

            });

            breadcrumb.appendChild(button);

            const separator =
                document.createElement("span");

            separator.textContent = "›";

            breadcrumb.appendChild(separator);

        }

    });

    backButton.hidden = folderPath.length === 1;

}


// RESOURCE ICONS

const folderIcon = `
<svg viewBox="0 0 24 24">
    <path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>
</svg>
`;

const pdfIcon = `
<svg viewBox="0 0 24 24">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/>
    <path d="M14 2v6h6"/>
    <path d="M8 13h8M8 17h6"/>
</svg>
`;

const arrowIcon = `
<svg class="resource-arrow" viewBox="0 0 24 24">
    <path d="m9 18 6-6-6-6"/>
</svg>
`;


// OPEN PDF

function openPDF(url) {

    try {

        const parsed = new URL(url);

        if (
            parsed.protocol !== "https:" &&
            parsed.protocol !== "http:"
        ) {
            throw new Error("Invalid URL");
        }

        const opened = window.open(
            parsed.href,
            "_blank",
            "noopener,noreferrer"
        );

        if (opened) {
            opened.opener = null;
        }

    } catch (error) {

        alert("This PDF link is invalid.");

    }

}


// CREATE RESOURCE CARD

function createResourceCard(resource) {

    const card =
        document.createElement("button");

    card.type = "button";
    card.className = "resource-card";

    const icon =
        document.createElement("div");

    icon.className = "resource-icon";

    const name =
        document.createElement("span");

    name.className = "resource-name";

    name.textContent =
        resource.title || "Untitled";

    if (resource.type === "folder") {

        icon.innerHTML = folderIcon;

        card.append(icon, name);

        card.addEventListener("click", () => {

            folderPath.push({
                id: resource.id,
                title: resource.title
            });

            loadResources();

        });

    } else if (resource.type === "link") {

        card.classList.add("pdf-card");

        icon.innerHTML = pdfIcon;

        card.append(icon, name);

        const arrow =
            document.createElement("span");

        arrow.innerHTML = arrowIcon;

        card.appendChild(arrow.firstElementChild);

        card.addEventListener("click", () => {
            openPDF(resource.url);
        });

    }

    return card;

}


// LOAD RESOURCES

async function loadResources() {

    if (!coachingId) return;

    const currentVersion = ++loadVersion;

    const currentFolder =
        folderPath[folderPath.length - 1];

    resourcesList.innerHTML = "";

    emptyMessage.hidden = true;
    statusMessage.hidden = false;

    statusMessage.textContent =
        "Loading resources...";

    renderBreadcrumb();

    try {

        const resourcesRef = collection(
            db,
            "coachings",
            coachingId,
            "resources"
        );

        const resourceQuery = query(
            resourcesRef,
            where("parentId", "==", currentFolder.id)
        );

        const snapshot =
            await getDocs(resourceQuery);

        if (currentVersion !== loadVersion) return;

        const resources = snapshot.docs.map(item => ({
            id: item.id,
            ...item.data()
        }));

        const folders = resources.filter(
            item => item.type === "folder"
        );

        const pdfs = resources
    .filter(item => item.type === "link")
    .sort((a, b) =>
        (a.createdAt?.seconds || 0) -
        (b.createdAt?.seconds || 0)
    );

        const items = [...folders, ...pdfs];

        statusMessage.hidden = true;

        if (items.length === 0) {

            emptyMessage.hidden = false;
            return;

        }

        items.forEach(resource => {

            resourcesList.appendChild(
                createResourceCard(resource)
            );

        });

    } catch (error) {

        if (currentVersion !== loadVersion) return;

        console.error("Resource loading error:", error);

        statusMessage.textContent =
            "Unable to load resources. Please refresh.";

    }

}


// BACK BUTTON

backButton.addEventListener("click", () => {

    if (folderPath.length <= 1) return;

    folderPath.pop();

    loadResources();

});


// AUTHENTICATION

onAuthStateChanged(auth, async user => {

    if (!user) {

        window.location.href = "index.html";
        return;

    }

    try {

        const studentSnap = await getDoc(
            doc(db, "students", user.uid)
        );

        if (!studentSnap.exists()) {

            statusMessage.textContent =
                "Student profile not found.";

            return;

        }

        const student = studentSnap.data();

        

        const membershipQuery = query(
            collection(db, "memberships"),
            where("studentUid", "==", user.uid),
            where("status", "==", "active")
        );

        const membershipSnapshot =
            await getDocs(membershipQuery);

        if (membershipSnapshot.empty) {

            statusMessage.textContent =
                "No active coaching membership found.";

            return;

        }

        const memberships =
            membershipSnapshot.docs.map(
                item => item.data()
            );

        const membership = memberships.find(
            item =>
                item.coachingId ===
                student.currentCoachingId
        ) || memberships[0];

        coachingId = membership.coachingId;

        const coachingSnap = await getDoc(
            doc(db, "coachings", coachingId)
        );

        if (!coachingSnap.exists()) {

            statusMessage.textContent =
                "Coaching not found.";

            return;

        }

        const coaching = coachingSnap.data();

        applyTheme(coaching.selectedTheme);

        await loadResources();
      

         } catch (error) {

        console.error("Student resources error:", error);

        statusMessage.textContent =
            "Unable to load your account. Please refresh.";

    } finally {

        window.hideQuizzLoader();

    }

});
  



// HEADER AND NAVIGATION

document.getElementById("settingsButton")
    ?.addEventListener("click", () => {

        window.location.href = "settings.html";

    });

document.querySelector('[data-page="student"]')
    ?.addEventListener("click", () => {

        window.location.href = "student.html";

    });

document.getElementById("quizNavButton")
    ?.addEventListener("click", () => {

        window.location.href = "quiz.html";

    });

document.querySelector('[data-page="profile"]')
    ?.addEventListener("click", () => {

        window.location.href = "student-profile.html";

    });
