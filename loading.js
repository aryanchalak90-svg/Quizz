// ===== QUIZZ GLOBAL LOADER =====

window.hideQuizzLoader = function () {
    const loader = document.getElementById("quizz-loader");

    document.body.classList.remove("quizz-loading");

    if (!loader) return;

    loader.classList.add("hide");

    setTimeout(() => {
        loader.remove();
    }, 300);
};