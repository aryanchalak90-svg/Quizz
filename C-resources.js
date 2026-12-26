import { initializeApp } from
"https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";

import {
    getAuth,
    onAuthStateChanged
} from
"https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

import {
    getFirestore,
    collection,
    doc,
    getDoc,
    addDoc,
    updateDoc,
    deleteDoc,
    getDocs,
    query,
    where,
    serverTimestamp
} from
"https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";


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

let coachingId = null;
let currentParent = "root";
let navigation = [];
let editingId = null;
let resourcesRef = null;


// UNIVERSAL COACHING THEMES
// Exact values from coaching.js

const READY_THEMES = {

    green: [
        "#F0F8F5", "#FFFFFF", "#075B50", "#EAF4F0",
        "#18352F", "#718A83", "#16A58A", "#DCEBE5"
    ],

    blue: [
        "#F0F9FC", "#FFFFFF", "#075985", "#E0F2FE",
        "#183344", "#718896", "#0891B2", "#DCEAF0"
    ],

    red: [
        "#F8F3EE", "#FFFFFF", "#653746", "#F1E5E0",
        "#40232E", "#927C78", "#A66B65", "#E9DCD5"
    ],

    yellow: [
        "#FFFBEB", "#FFFFFF", "#A16207", "#FEF3C7",
        "#422D12", "#927D5D", "#D97706", "#F3E5BD"
    ],

    pink: [
        "#FFF1F5", "#FFFFFF", "#9D174D", "#FCE7F3",
        "#4A1830", "#987487", "#DB2777", "#F3D5E2"
    ],

    purple: [
        "#F5F3FF", "#FFFFFF", "#5B21B6", "#EDE9FE",
        "#30204D", "#81749B", "#8B5CF6", "#E3DDF5"
    ]
};

function applyTheme(selectedTheme) {

    const colors =
        READY_THEMES[selectedTheme] ||
        READY_THEMES.green;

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

    const root = document.documentElement;

    variables.forEach((variable, index) => {
        root.style.setProperty(variable, colors[index]);
    });

    root.style.setProperty("--secondary", colors[6]);
    root.style.setProperty("--highlight", colors[6]);
}


// DOM

const list = document.getElementById("resources-list");
const empty = document.getElementById("empty-message");
const breadcrumb = document.getElementById("breadcrumb");

const folderModal = document.getElementById("folder-modal");
const linkModal = document.getElementById("link-modal");

const folderName = document.getElementById("folder-name");
const linkName = document.getElementById("link-name");
const linkUrl = document.getElementById("link-url");


// AUTH

onAuthStateChanged(auth, async user => {

    if (!user) {
        location.href = "index.html";
        return;
    }

    try {

        const coachingDoc = await getDoc(
            doc(db, "coachings", user.uid)
        );

        if (!coachingDoc.exists()) {
            location.href = "index.html";
            return;
        }

        coachingId = user.uid;

        resourcesRef = collection(
            db,
            "coachings",
            coachingId,
            "resources"
        );

        const data = coachingDoc.data();

        applyTheme(data.selectedTheme);

        await loadResources();

    } catch (error) {
        console.error(error);
        alert("Could not load resources.");
    } finally {

        window.hideQuizzLoader();

    }

});


// LOAD RESOURCES

async function loadResources() {

    list.innerHTML = "";

    const q = query(
        resourcesRef,
        where("parentId", "==", currentParent)
    );

    const snapshot = await getDocs(q);

    empty.style.display =
        snapshot.empty ? "block" : "none";

    const items = snapshot.docs.sort((a, b) => {

    const aData = a.data();
    const bData = b.data();

    // Folders first
    if (aData.type !== bData.type) {
        return aData.type === "folder" ? -1 : 1;
    }

    // Oldest first
    return (aData.createdAt?.toMillis() || 0) -
           (bData.createdAt?.toMillis() || 0);
});

items.forEach(item => {

        const data = item.data();

        const card = document.createElement("div");

        card.className =
            "resource-item " +
            (data.type === "folder" ? "folder" : "pdf");


        // Resource name

        const name = document.createElement("button");

        name.className = "resource-name";

        const icon = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "svg"
        );

        icon.setAttribute("viewBox", "0 0 24 24");
        icon.classList.add("resource-icon");

        if (data.type === "folder") {

            icon.innerHTML = `
                <path d="M3 6h6l2 2h10v12H3z"/>
                <path d="M3 8V5h7l2 2"/>
            `;

        } else {

            icon.innerHTML = `
                <path d="M6 3h8l4 4v14H6z"/>
                <path d="M14 3v5h4"/>
                <path d="M9 13h6M9 16h6"/>
            `;
        }

        const title = document.createElement("span");
        title.textContent = data.title;

        name.append(icon, title);

        name.onclick = () => {

            if (data.type === "folder") {

                navigation.push({
                    id: item.id,
                    title: data.title
                });

                currentParent = item.id;

                updateBreadcrumb();
                loadResources();

            } else {

                window.open(
                    data.url,
                    "_blank",
                    "noopener,noreferrer"
                );
            }
        };


        // Three-dot menu

        const actions = document.createElement("div");
        actions.className = "resource-actions";

        const menuButton = document.createElement("button");
        menuButton.className = "menu-button";
        menuButton.textContent = "⋮";

        const menu = document.createElement("div");
        menu.className = "resource-menu";

        const edit = document.createElement("button");
        edit.textContent = "Edit";

        const remove = document.createElement("button");
        remove.textContent = "Delete";
        remove.className = "delete-action";

        menuButton.onclick = event => {

            event.stopPropagation();

            document.querySelectorAll(".resource-menu")
                .forEach(other => {

                    if (other !== menu) {
                        other.classList.remove("open");
                    }
                });

            menu.classList.toggle("open");
        };

        edit.onclick = () => {

            menu.classList.remove("open");
            openEdit(item.id, data);
        };

        remove.onclick = () => {

            menu.classList.remove("open");
            removeResource(item.id, data.type);
        };

        menu.append(edit, remove);

        actions.append(menuButton, menu);

        card.append(name, actions);

        list.appendChild(card);
    });
}


// CLOSE MENUS

document.addEventListener("click", event => {

    if (!event.target.closest(".resource-actions")) {

        document.querySelectorAll(".resource-menu")
            .forEach(menu => {
                menu.classList.remove("open");
            });
    }
});


// BREADCRUMB

function updateBreadcrumb() {

    breadcrumb.innerHTML = "";

    const root = document.createElement("span");

    root.textContent = "Resources";

    root.onclick = () => {

        currentParent = "root";
        navigation = [];

        updateBreadcrumb();
        loadResources();
    };

    breadcrumb.appendChild(root);

    navigation.forEach((folder, index) => {

        breadcrumb.append(" / ");

        const part = document.createElement("span");

        part.textContent = folder.title;

        part.onclick = () => {

            currentParent = folder.id;

            navigation = navigation.slice(0, index + 1);

            updateBreadcrumb();
            loadResources();
        };

        breadcrumb.appendChild(part);
    });
}


// ADD SECTION

document.getElementById("add-folder-btn").onclick = () => {

    editingId = null;
    folderName.value = "";

    document.getElementById("folder-modal-title")
        .textContent = "Add Section";

    folderModal.style.display = "flex";
};


// ADD PDF

document.getElementById("add-link-btn").onclick = () => {

    editingId = null;

    linkName.value = "";
    linkUrl.value = "";

    document.getElementById("link-modal-title")
        .textContent = "Add PDF";

    linkModal.style.display = "flex";
};


// EDIT

function openEdit(id, data) {

    editingId = id;

    if (data.type === "folder") {

        folderName.value = data.title;

        document.getElementById("folder-modal-title")
            .textContent = "Edit Section";

        folderModal.style.display = "flex";

    } else {

        linkName.value = data.title;
        linkUrl.value = data.url;

        document.getElementById("link-modal-title")
            .textContent = "Edit PDF";

        linkModal.style.display = "flex";
    }
}


// SAVE SECTION

document.getElementById("save-folder-btn").onclick =
async () => {

    const title = folderName.value.trim();

    if (!title) {
        return alert("Enter section name.");
    }

    try {

        if (editingId) {

            await updateDoc(
                doc(resourcesRef, editingId),
                { title }
            );

        } else {

            await addDoc(resourcesRef, {
                title,
                type: "folder",
                parentId: currentParent,
                createdAt: serverTimestamp()
            });
        }

        folderModal.style.display = "none";

        await loadResources();

    } catch (error) {

        alert(error.message);
    }
};


// SAVE PDF

document.getElementById("save-link-btn").onclick =
async () => {

    const title = linkName.value.trim();
    const url = linkUrl.value.trim();

    if (!title || !url) {
        return alert("Enter PDF name and link.");
    }

    try {

        const parsed = new URL(url);

        if (!["https:", "http:"].includes(parsed.protocol)) {
            return alert("Enter a valid PDF link.");
        }

        if (editingId) {

            await updateDoc(
                doc(resourcesRef, editingId),
                { title, url }
            );

        } else {

            await addDoc(resourcesRef, {
                title,
                url,
                type: "link",
                parentId: currentParent,
                createdAt: serverTimestamp()
            });
        }

        linkModal.style.display = "none";

        await loadResources();

    } catch (error) {

        alert(error.message);
    }
};


// DELETE

async function removeResource(id, type) {

    try {

        if (type === "folder") {

            const children = await getDocs(
                query(
                    resourcesRef,
                    where("parentId", "==", id)
                )
            );

            if (!children.empty) {

                return alert(
                    "Delete the contents of this section first."
                );
            }
        }

        if (!confirm("Delete this resource?")) return;

        await deleteDoc(doc(resourcesRef, id));

        await loadResources();

    } catch (error) {

        alert(error.message);
    }
}


// CLOSE POPUPS

document.getElementById("cancel-folder-btn").onclick = () => {
    folderModal.style.display = "none";
};

document.getElementById("cancel-link-btn").onclick = () => {
    linkModal.style.display = "none";
};


// BACK BUTTON

document.getElementById("back-btn").onclick = () => {

    if (navigation.length > 0) {

        navigation.pop();

        currentParent = navigation.length
            ? navigation[navigation.length - 1].id
            : "root";

        updateBreadcrumb();
        loadResources();

    } else {

        location.href = "coaching.html";
    }
};


// HEADER ACTIONS

document.getElementById("settingsButton").onclick = () => {
    location.href = "C-setting.html";
};

document.getElementById("updatesButton").onclick = () => {
    alert("No new platform updates.");
};


// BOTTOM NAVIGATION

document.querySelectorAll(".nav-item").forEach(button => {

    button.addEventListener("click", () => {

        const page = button.dataset.page;

        if (page === "C-resources") return;

        if (page === "coaching") {
            location.href = "coaching.html";
        }

        if (page === "customization") {
            location.href = "customizationF.html";
        }

        if (page === "C-leaderboard") {
            location.href = "C-leaderboard.html";
        }

        if (page === "profile") {
            location.href = "C-profile.html";
        }
    });
});
