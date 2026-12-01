
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";

import {
    getAuth,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

import {
    getFirestore,
    collection,
    addDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";

// Firebase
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

// Data
const planData = JSON.parse(
    localStorage.getItem("pendingCoachingRegistration") || "null"
);

const plan = planData?.plan;

const payButton = document.getElementById("submitPaymentButton");
const referenceInput = document.getElementById("transactionReference");
const message = document.getElementById("paymentMessage");

let currentUser = null;
let calculatedAmount = null;

// Pricing
function calculatePrice(students, duration) {
    const monthlyRates = {
        20: 69, 50: 149, 100: 249,
        150: 399, 200: 549, 300: 799, 500: 1299
    };

    const yearlyRates = {
        20: 659, 50: 1429, 100: 2389,
        150: 3829, 200: 5269, 300: 7669, 500: 12469
    };

    if (duration === 12) {
        return yearlyRates[students] ?? null;
    }

    const base = monthlyRates[students];

    if (!base) return null;

    const discounts = {
        1: 0,
        2: 0.05,
        3: 0.10,
        6: 0.15
    };

    return Math.round(
        base * duration * (1 - (discounts[duration] ?? 0))
    );
}

// Display order
if (planData && plan) {
    calculatedAmount = calculatePrice(
        Number(plan.students),
        Number(plan.duration)
    );

    document.getElementById("paymentPlanName").textContent =
        plan.name || "Custom Plan";

    document.getElementById("paymentStudents").textContent =
        plan.students + " students";

    document.getElementById("paymentDuration").textContent =
        plan.duration === 12 ? "1 Year" : plan.duration + " Months";

    document.getElementById("paymentCoachingName").textContent =
        planData.coachingName || "—";

    document.getElementById("paymentTeacherName").textContent =
        planData.teacherName || "—";

    document.getElementById("paymentPrice").textContent =
        calculatedAmount === null
            ? "Price unavailable"
            : "₹" + calculatedAmount.toLocaleString("en-IN");
} else {
    document.getElementById("paymentPlanName").textContent =
        "Registration data missing";
}

// Authentication
onAuthStateChanged(auth, user => {
    currentUser = user;

    const validRegistration =
        user &&
        planData &&
        plan &&
        planData.ownerUid === user.uid &&
        calculatedAmount !== null;

    payButton.disabled = !validRegistration;

    if (!validRegistration) {
        message.textContent =
            "Registration session invalid. Please start again.";
    } else {
        message.textContent = "";
    }
});

// Submit payment request
payButton.addEventListener("click", async () => {
    const reference = referenceInput.value.trim();

    if (!currentUser || !planData || calculatedAmount === null) {
        message.textContent = "Registration details are invalid.";
        return;
    }

    if (reference.length < 8 || reference.length > 50) {
        message.textContent =
            "Please enter a valid transaction reference.";
        return;
    }

    payButton.disabled = true;
    message.textContent = "Submitting your request...";

    try {
        await addDoc(collection(db, "paymentRequests"), {
            ownerUid: currentUser.uid,
            coachingName: planData.coachingName,
            teacherName: planData.teacherName,
            email: currentUser.email || "",
            planName: plan.name || "Custom Plan",
            students: Number(plan.students),
            duration: Number(plan.duration),
            amount: calculatedAmount,
            transactionReference: reference,
            status: "pending",
            createdAt: serverTimestamp()
        });

        message.textContent =
            "Payment details submitted. Waiting for verification.";

        referenceInput.disabled = true;

    } catch (error) {
        console.error("Payment submission error:", error);

        message.textContent =
            "Could not submit. Please try again.";

        payButton.disabled = false;
    }
});
