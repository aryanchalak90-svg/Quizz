const planCards = document.querySelectorAll(".plan-card");
const selectPlanButtons = document.querySelectorAll(".select-plan-button");

const studentButtons = document.querySelectorAll(
"#studentOptions button"
);

const durationButtons = document.querySelectorAll(
"#durationOptions button"
);

const continueButton = document.getElementById(
"continuePlanButton"
);

let selectedPlan = null;

function calculatePrice(students, duration) {

const monthlyRates = {  
    20: 69,  
    50: 149,  
    100: 249,  
    150: 399,  
    200: 549,  
    300: 799,  
    500: 1299  
};  

const yearlyRates = {  
    20: 659,  
    50: 1429,  
    100: 2389,  
    150: 3829,  
    200: 5269,  
    300: 7669,  
    500: 12469  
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

const discount = discounts[duration] ?? 0;  

return Math.round(base * duration * (1 - discount));

}

/* Recommended Plan Selection */

selectPlanButtons.forEach(button => {

button.addEventListener("click", () => {  

    const card = button.closest(".plan-card");  

    planCards.forEach(item =>  
        item.classList.remove("selected")  
    );  

    studentButtons.forEach(item =>  
        item.classList.remove("selected")  
    );  

    durationButtons.forEach(item =>  
        item.classList.remove("selected")  
    );  

    card.classList.add("selected");  

    selectedPlan = {  
        name: card.dataset.plan,  
        students: Number(card.dataset.students),  
        duration: Number(card.dataset.duration)  
    };  

    updatePlanSummary();  

});

});

/* Custom Student Selection */

studentButtons.forEach(button => {

button.addEventListener("click", () => {  

    studentButtons.forEach(item =>  
        item.classList.remove("selected")  
    );  

    button.classList.add("selected");  

    planCards.forEach(card =>  
        card.classList.remove("selected")  
    );  

    updateCustomPlan();  

});

});

/* Custom Duration Selection */

durationButtons.forEach(button => {

button.addEventListener("click", () => {  

    durationButtons.forEach(item =>  
        item.classList.remove("selected")  
    );  

    button.classList.add("selected");  

    planCards.forEach(card =>  
        card.classList.remove("selected")  
    );  

    updateCustomPlan();  

});

});

/* Custom Plan */

function updateCustomPlan() {

const studentsButton = document.querySelector(  
    "#studentOptions button.selected"  
);  

const durationButton = document.querySelector(  
    "#durationOptions button.selected"  
);  

if (!studentsButton || !durationButton) {  
    selectedPlan = null;  
    updatePlanSummary();  
    return;  
}  

selectedPlan = {  
    name: "Custom Plan",  
    students: Number(studentsButton.dataset.students),  
    duration: Number(durationButton.dataset.duration)  
};  

updatePlanSummary();

}

/* Plan Summary */

function updatePlanSummary() {

const name = document.getElementById("summaryPlanName");  
const students = document.getElementById("summaryStudents");  
const duration = document.getElementById("summaryDuration");  
const price = document.getElementById("summaryPrice");  

if (!selectedPlan) {  

    name.textContent = "No plan selected";  
    students.textContent = "Student capacity: —";  
    duration.textContent = "Duration: —";  
    price.textContent = "Price: —";  

    continueButton.disabled = true;  
    return;  
}  

name.textContent = selectedPlan.name;  

students.textContent =  
    "Student capacity: " + selectedPlan.students;  

duration.textContent =  
    "Duration: " +  
    (selectedPlan.duration === 12  
        ? "1 Year"  
        : selectedPlan.duration + " Months");  

const calculatedPrice = calculatePrice(  
    selectedPlan.students,  
    selectedPlan.duration  
);  

price.textContent = calculatedPrice !== null  
    ? "Price: ₹" + calculatedPrice.toLocaleString("en-IN")  
    : "Price unavailable";  

continueButton.disabled = calculatedPrice === null;

}

/* Continue */

continueButton.addEventListener("click", () => {

if (!selectedPlan) return;  

const amount = calculatePrice(  
    selectedPlan.students,  
    selectedPlan.duration  
);  

if (amount === null) return;  

const finalPlan = {  
    ...selectedPlan,  
    amount: amount  
};  

localStorage.setItem(  
    "selectedPlan",  
    JSON.stringify(finalPlan)  
);  

localStorage.setItem("accountType", "coaching");  
localStorage.setItem("coachingRegistration", "true");  

window.location.href = "index.html";

});