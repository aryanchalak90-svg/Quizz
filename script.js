
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";

import {
    getAuth,
    GoogleAuthProvider,
    signInWithPopup,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

import {
    getFirestore,
    doc,
    getDoc,
    setDoc,
    serverTimestamp,
    query,
    where,
    collection,
    getDocs,
    addDoc
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";

import { getAnalytics } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-analytics.js";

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

try {
    getAnalytics(app);
} catch (error) {
    console.warn("Analytics unavailable:", error);
}

const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

const studentTab = document.getElementById("studentTab");
const coachingTab = document.getElementById("coachingTab");
const studentForm = document.getElementById("studentForm");
const coachingForm = document.getElementById("coachingForm");
const studentGoogleButton = document.getElementById("studentGoogleButton");
const coachingGoogleButton = document.getElementById("coachingGoogleButton");
const selectPlanButton = document.getElementById("selectPlanButton");
const authMessage = document.getElementById("authMessage");

const studentName = document.getElementById("studentName");
const studentUsername = document.getElementById("studentUsername");
const coachingCode = document.getElementById("coachingCode");
const coachingName = document.getElementById("coachingName");
const teacherName = document.getElementById("teacherName");

let studentLoginInProgress = false;
let coachingLoginInProgress = false;
let firstAuthCheck = true;

function showStudentAccount() {
    studentTab.classList.add("active");
    coachingTab.classList.remove("active");
    studentTab.setAttribute("aria-selected", "true");
    coachingTab.setAttribute("aria-selected", "false");
    studentForm.classList.remove("hidden");
    coachingForm.classList.add("hidden");
    clearMessage();
}

function showCoachingAccount() {
    coachingTab.classList.add("active");
    studentTab.classList.remove("active");
    coachingTab.setAttribute("aria-selected", "true");
    studentTab.setAttribute("aria-selected", "false");
    coachingForm.classList.remove("hidden");
    studentForm.classList.add("hidden");
    clearMessage();
}

studentTab.addEventListener("click", showStudentAccount);
coachingTab.addEventListener("click", showCoachingAccount);

function showMessage(message) {
    authMessage.textContent = message;
    authMessage.classList.add("show");
}

function clearMessage() {
    authMessage.textContent = "";
    authMessage.classList.remove("show");
}

function generateCoachingCode() {
    return `CLASS-${Math.floor(1000 + Math.random() * 9000)}`;
}

async function getActiveMemberships(uid) {
    const membershipQuery = query(
        collection(db, "memberships"),
        where("studentUid", "==", uid)
    );

    const snapshot = await getDocs(membershipQuery);

    return snapshot.docs
        .map(item => item.data())
        .filter(item => item.status === "active");
}

async function openSavedAccount(user) {
    try {
        const accountType = localStorage.getItem("accountType");

        if (accountType === "student") {
            window.location.replace("student.html");
            return;
        }

        const coachingRef = doc(db, "coachings", user.uid);
        const coachingSnap = await getDoc(coachingRef);

        if (coachingSnap.exists()) {
            const coaching = coachingSnap.data();
            const expiryDate = coaching.membershipExpiresAt?.toDate();

            if (
                coaching.membershipStatus === "active" &&
                expiryDate &&
                expiryDate > new Date()
            ) {
                window.location.replace("coaching.html");
                return;
            }

            showMessage(
                "Your coaching membership is pending or expired. Please contact Quizz Admin."
            );
            return;
        }

        const studentRef = doc(db, "students", user.uid);
        const studentSnap = await getDoc(studentRef);

        if (!studentSnap.exists()) return;

        const student = studentSnap.data();
        const memberships = await getActiveMemberships(user.uid);

        if (memberships.length === 0) return;

        const membership = memberships.find(
            item => item.coachingId === student.currentCoachingId
        ) || memberships[0];

        if (student.currentCoachingId !== membership.coachingId) {
            await setDoc(studentRef, {
                currentCoachingId: membership.coachingId
            }, { merge: true });
        }

        window.location.replace("student.html");

    } catch (error) {
        console.error("Saved account check failed:", error);
        showMessage("Could not load your saved account. Please try again.");
    }
}

async function signInStudent() {
    clearMessage();
    localStorage.setItem("accountType", "student");

    const name = studentName.value.trim();
    const username = studentUsername.value.trim();
    const code = coachingCode.value.trim();

    if (!name || !username || !code) {
        showMessage("Please fill in all fields.");
        return;
    }

    studentLoginInProgress = true;
    studentGoogleButton.disabled = true;

    try {
        const result = await signInWithPopup(auth, googleProvider);
        const user = result.user;

        const coachingQuery = query(
            collection(db, "coachings"),
            where("coachingCode", "==", code)
        );

        const coachingSnapshot = await getDocs(coachingQuery);

        if (coachingSnapshot.empty) {
            showMessage("Invalid coaching code.");
            return;
        }

        const coachingId = coachingSnapshot.docs[0].id;
        const studentRef = doc(db, "students", user.uid);
        const existingStudent = await getDoc(studentRef);

        const savedStudent = existingStudent.exists()
            ? existingStudent.data()
            : {};

        await setDoc(studentRef, {
            uid: user.uid,
            name: savedStudent.name || name,
            username: savedStudent.username || username,
            email: user.email || "",
            currentCoachingId: coachingId
        }, { merge: true });

        const memberships = await getActiveMemberships(user.uid);

        const alreadyJoined = memberships.some(
            item => item.coachingId === coachingId
        );

        if (alreadyJoined) {
            window.location.replace("student.html");
            return;
        }

        const requestQuery = query(
            collection(db, "joinRequests"),
            where("studentUid", "==", user.uid)
        );

        const requestSnapshot = await getDocs(requestQuery);

        const existingRequest = requestSnapshot.docs.find(item => {
            const data = item.data();
            return data.coachingId === coachingId &&
                data.status === "pending";
        });

        if (existingRequest) {
            showMessage(
                "Your request is already pending. Please wait for teacher approval."
            );
            return;
        }

        await addDoc(collection(db, "joinRequests"), {
            studentUid: user.uid,
            studentName: savedStudent.name || name,
            username: savedStudent.username || username,
            email: user.email || "",
            coachingId,
            coachingCode: code,
            status: "pending",
            createdAt: serverTimestamp()
        });

        showMessage("Join request sent! Waiting for coaching approval.");

    } catch (error) {
        console.error("Student sign-in error:", error);
        showMessage("Error: " + error.message);

    } finally {
        studentLoginInProgress = false;
        studentGoogleButton.disabled = false;
    }
}

async function signInCoaching() {
    clearMessage();
    localStorage.setItem("accountType", "coaching");

    coachingLoginInProgress = true;
    coachingGoogleButton.disabled = true;

    try {
        const result = await signInWithPopup(auth, googleProvider);
        const user = result.user;

        const coachingRef = doc(db, "coachings", user.uid);
        const existingCoaching = await getDoc(coachingRef);

        if (existingCoaching.exists()) {
            const coaching = existingCoaching.data();
            const expiry = coaching.membershipExpiresAt?.toDate();

            if (
                coaching.membershipStatus === "active" &&
                expiry &&
                expiry > new Date()
            ) {
                window.location.replace("coaching.html");
                return;
            }

            showMessage(
                "Your coaching account is registered. Membership activation is pending or expired. Please contact Quizz Admin."
            );
            return;
        }

        const name = coachingName.value.trim();
        const teacher = teacherName.value.trim();
        const savedPlan = localStorage.getItem("selectedPlan");

        if (!name || !teacher || !savedPlan) {
            showMessage(
                "New coaching registration: enter coaching name, teacher name and select a plan."
            );
            return;
        }

        const plan = JSON.parse(savedPlan);

        if (!plan.amount || !plan.students || !plan.duration) {
            showMessage("Invalid plan. Please select your plan again.");
            return;
        }

        let code;
        let codeExists = true;

        while (codeExists) {
            code = generateCoachingCode();

            const codeQuery = query(
                collection(db, "coachings"),
                where("coachingCode", "==", code)
            );

            const codeSnapshot = await getDocs(codeQuery);
            codeExists = !codeSnapshot.empty;
        }

        await setDoc(coachingRef, {
            ownerUid: user.uid,
            coachingName: name,
            teacherName: teacher,
            email: user.email || "",
            coachingCode: code,
            planName: plan.name,
            studentLimit: plan.students,
            planDurationMonths: plan.duration,
            planAmount: plan.amount,
            membershipStatus: "pending",
            membershipDays: 0,
            membershipStartAt: null,
            membershipExpiresAt: null,
            createdAt: serverTimestamp()
        });

        localStorage.removeItem("selectedPlan");

        showMessage(
            "Registration submitted! Your coaching is waiting for activation."
        );

    } catch (error) {
        console.error("Coaching login error:", error);
        showMessage("Error: " + error.message);

    } finally {
        coachingLoginInProgress = false;
        coachingGoogleButton.disabled = false;
    }
}

studentGoogleButton.addEventListener("click", signInStudent);
coachingGoogleButton.addEventListener("click", signInCoaching);

selectPlanButton.addEventListener("click", () => {
    const name = coachingName.value.trim();
    const teacher = teacherName.value.trim();

    if (!name || !teacher) {
        showMessage("Please enter coaching name and teacher name first.");
        return;
    }

    localStorage.setItem("savedCoachingName", name);
    localStorage.setItem("savedTeacherName", teacher);

    window.location.href = "plans.html";
});

onAuthStateChanged(auth, user => {
    if (firstAuthCheck) {
        firstAuthCheck = false;

        if (
            user &&
            !studentLoginInProgress &&
            !coachingLoginInProgress
        ) {
            openSavedAccount(user);
        }
    }
});

showStudentAccount();

const coachingRegistration =
    localStorage.getItem("coachingRegistration");

if (coachingRegistration === "true") {
    const savedCoachingName =
        localStorage.getItem("savedCoachingName");

    const savedTeacherName =
        localStorage.getItem("savedTeacherName");

    if (savedCoachingName) {
        coachingName.value = savedCoachingName;
    }

    if (savedTeacherName) {
        teacherName.value = savedTeacherName;
    }

    localStorage.setItem("accountType", "coaching");
    coachingTab.click();

    const savedPlan = localStorage.getItem("selectedPlan");

    if (savedPlan) {
        const plan = JSON.parse(savedPlan);
        const planTitle = document.getElementById("planSelectionTitle");
        const planDescription = document.getElementById("planSelectionDescription");

        if (planTitle && planDescription) {
            planTitle.textContent = plan.name;
            planDescription.textContent =
                plan.students + " students · " +
                (plan.duration === 12
                    ? "1 year"
                    : plan.duration + " months");
        }
    }
}
