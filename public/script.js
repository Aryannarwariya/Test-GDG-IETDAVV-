// Relative URLs work both locally (http://localhost:3000) and on live deployments
const CHECK_EMAIL_URL = "/check-email";
const SUBMIT_URL = "/submit";
const CHEAT_URL = "/cheat";
const STATUS_URL = "/status";

// Flip to true to restrict attempts to IET-DAVV student emails (e.g., 23bcs001@ietdavv.edu.in)
const RESTRICT_TO_IETDAVV = false;
const IETDAVV_EMAIL_PATTERN = /^[0-9][a-zA-Z0-9]*[0-9]@ietdavv\.edu\.in$/;
const STANDARD_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Dummy quiz questions (edit this array to customize the quiz)
const DUMMY_QUESTIONS = [
  {
    id: "q1",
    text: "What does AI stand for?",
    options: [
      { value: "a", label: "Artificial Intelligence" },
      { value: "b", label: "Actual Intelligence" },
      { value: "c", label: "Analog Interface" },
      { value: "d", label: "Automated Indexing" },
    ],
    correct: "a",
  },
  {
    id: "q2",
    text: "Who is widely regarded as the father of Artificial Intelligence?",
    options: [
      { value: "a", label: "Alan Turing" },
      { value: "b", label: "John McCarthy" },
      { value: "c", label: "Tim Berners-Lee" },
      { value: "d", label: "Linus Torvalds" },
    ],
    correct: "b",
  },
  {
    id: "q3",
    text: "Which programming language is most popular for machine learning and AI?",
    options: [
      { value: "a", label: "C++" },
      { value: "b", label: "Python" },
      { value: "c", label: "PHP" },
      { value: "d", label: "HTML" },
    ],
    correct: "b",
  },
  {
    id: "q4",
    text: "What does HTTP status code 200 indicate?",
    options: [
      { value: "a", label: "Resource Not Found" },
      { value: "b", label: "Internal Server Error" },
      { value: "c", label: "OK (Request Succeeded)" },
      { value: "d", label: "Forbidden" },
    ],
    correct: "c",
  },
  {
    id: "q5",
    text: "Which of these is a commonly used AI application?",
    options: [
      { value: "a", label: "Google Maps traffic prediction" },
      { value: "b", label: "Basic pocket calculator" },
      { value: "c", label: "Static plain-text file" },
      { value: "d", label: "Mechanical stopwatch" },
    ],
    correct: "a",
  },
];

// DOM references
const demoBanner = document.getElementById("demo-banner");
const form = document.getElementById("user-form");
const nameInput = document.getElementById("name");
const branchInput = document.getElementById("branch");
const emailInput = document.getElementById("email");
const yearSelect = document.getElementById("year");
const emailStatus = document.getElementById("email-status");
const formError = document.getElementById("form-error");
const startBtn = document.getElementById("startBtn");

const quizSection = document.getElementById("quiz-section");
const questionsContainer = document.getElementById("questions-container");
const progressText = document.getElementById("progress-text");
const answeredText = document.getElementById("answered-text");
const progressBar = document.getElementById("progress-bar");
const cheatWarning = document.getElementById("cheat-warning");
const prevBtn = document.getElementById("prevBtn");
const nextBtn = document.getElementById("nextBtn");
const submitBtn = document.getElementById("submitBtn");

// Quiz state
let questionElements = [];
const hiddenQuestions = new Set();
let currentQuestion = 0;
let quizStarted = false;
let submitted = false;
let emailAlreadyUsed = false;
let isDemoMode = false;
let emailCheckTimer = null;

function renderQuestions() {
  questionsContainer.innerHTML = "";
  questionElements = DUMMY_QUESTIONS.map((q, index) => {
    const wrapper = document.createElement("div");
    wrapper.className = "question";
    wrapper.dataset.index = String(index);

    const prompt = document.createElement("p");
    prompt.textContent = `Q${index + 1}: ${q.text}`;
    wrapper.appendChild(prompt);

    q.options.forEach((opt) => {
      const label = document.createElement("label");
      label.className = "option-label";

      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = q.id;
      radio.value = opt.value;
      radio.addEventListener("change", updateQuizMeta);

      const span = document.createElement("span");
      span.textContent = opt.label;

      label.appendChild(radio);
      label.appendChild(span);
      wrapper.appendChild(label);
    });

    questionsContainer.appendChild(wrapper);
    return wrapper;
  });
}

function showDemoBannerIfNeeded(demoFlag) {
  if (demoFlag) {
    isDemoMode = true;
    demoBanner.style.display = "block";
  }
}

async function loadServerStatus() {
  try {
    const res = await fetch(STATUS_URL);
    if (!res.ok) return;
    const data = await res.json();
    showDemoBannerIfNeeded(Boolean(data.demoMode));
  } catch (err) {
    console.warn("Could not check server status:", err);
  }
}

async function checkEmailAvailability(rawEmail) {
  const email = rawEmail.trim().toLowerCase();
  if (!email || !STANDARD_EMAIL_PATTERN.test(email)) {
    emailAlreadyUsed = false;
    emailStatus.textContent = "";
    emailStatus.className = "helper-text";
    startBtn.disabled = false;
    submitBtn.disabled = false;
    return false;
  }

  emailStatus.textContent = "Checking email availability...";
  emailStatus.className = "helper-text";

  try {
    const res = await fetch(CHECK_EMAIL_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = await res.json();
    showDemoBannerIfNeeded(Boolean(data.demoMode));
    emailAlreadyUsed = Boolean(data.exists);

    if (emailAlreadyUsed) {
      emailStatus.textContent = "This email has already submitted the quiz.";
      emailStatus.className = "helper-text error-text";
      startBtn.disabled = true;
      submitBtn.disabled = true;
      return false;
    }

    emailStatus.textContent = "Email available.";
    emailStatus.className = "helper-text success-text";
    startBtn.disabled = false;
    submitBtn.disabled = false;
    return true;
  } catch (err) {
    console.error("Error checking email:", err);
    emailStatus.textContent = "Could not verify email right now. Please try again.";
    emailStatus.className = "helper-text error-text";
    startBtn.disabled = false;
    submitBtn.disabled = false;
    return true;
  }
}

emailInput.addEventListener("input", () => {
  clearTimeout(emailCheckTimer);
  formError.style.display = "none";
  emailCheckTimer = setTimeout(() => {
    checkEmailAvailability(emailInput.value);
  }, 300);
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  formError.style.display = "none";

  const email = emailInput.value.trim().toLowerCase();
  const validFormat = RESTRICT_TO_IETDAVV
    ? IETDAVV_EMAIL_PATTERN.test(email)
    : STANDARD_EMAIL_PATTERN.test(email);

  if (!validFormat) {
    formError.textContent = RESTRICT_TO_IETDAVV
      ? "Invalid email! Use your IET-DAVV email (e.g., 23bcs001@ietdavv.edu.in)."
      : "Please enter a valid email address.";
    formError.style.display = "block";
    return;
  }

  const available = await checkEmailAvailability(email);
  if (!available) {
    formError.textContent = "This email has already attempted the quiz.";
    formError.style.display = "block";
    return;
  }

  form.style.display = "none";
  quizSection.style.display = "block";
  quizStarted = true;
  currentQuestion = 0;
  showQuestion(currentQuestion);
});

function findVisibleIndex(startIndex, direction) {
  let idx = startIndex;
  while (idx >= 0 && idx < questionElements.length) {
    if (!hiddenQuestions.has(idx)) {
      return idx;
    }
    idx += direction;
  }
  return -1;
}

function updateQuizMeta() {
  const answeredCount = DUMMY_QUESTIONS.reduce((count, q) => {
    const selected = document.querySelector(`input[name="${q.id}"]:checked`);
    return count + (selected ? 1 : 0);
  }, 0);

  const visibleCount = questionElements.length - hiddenQuestions.size;
  if (visibleCount === 0) {
    progressText.textContent = "No remaining questions";
  } else {
    progressText.textContent = `Question ${currentQuestion + 1} of ${questionElements.length}`;
  }
  answeredText.textContent = `${answeredCount} of ${DUMMY_QUESTIONS.length} answered`;
  const pct = Math.round(((currentQuestion + 1) / questionElements.length) * 100);
  progressBar.style.width = `${pct}%`;

  prevBtn.disabled = findVisibleIndex(currentQuestion - 1, -1) === -1;
  nextBtn.disabled = findVisibleIndex(currentQuestion + 1, 1) === -1;
}

function showQuestion(index) {
  if (index < 0 || index >= questionElements.length) return;
  questionElements.forEach((el, i) => {
    el.classList.toggle("active", i === index && !hiddenQuestions.has(i));
    el.classList.toggle("hide", hiddenQuestions.has(i));
  });
  currentQuestion = index;
  updateQuizMeta();
}

function hideQuestion(index) {
  hiddenQuestions.add(index);
  if (questionElements[index]) {
    questionElements[index].classList.remove("active");
    questionElements[index].classList.add("hide");
  }
}

function nextQuestion() {
  const nextIdx = findVisibleIndex(currentQuestion + 1, 1);
  if (nextIdx !== -1) {
    showQuestion(nextIdx);
  }
}

function prevQuestion() {
  const prevIdx = findVisibleIndex(currentQuestion - 1, -1);
  if (prevIdx !== -1) {
    showQuestion(prevIdx);
  }
}

async function reportCheating(reason) {
  const lockedQuestionNumber = currentQuestion + 1;

  try {
    await fetch(CHEAT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: nameInput.value.trim(),
        email: emailInput.value.trim().toLowerCase(),
        cheating: true,
        reason,
      }),
    });
  } catch (err) {
    console.error("Failed to report cheating:", err);
  }

  hideQuestion(currentQuestion);
  cheatWarning.textContent = `Tab switched or minimized. Question ${lockedQuestionNumber} has been locked.`;
  cheatWarning.style.display = "block";

  const nextAvailable = findVisibleIndex(currentQuestion + 1, 1);
  const prevAvailable = findVisibleIndex(currentQuestion - 1, -1);

  if (nextAvailable !== -1) {
    showQuestion(nextAvailable);
  } else if (prevAvailable !== -1) {
    showQuestion(prevAvailable);
  } else {
    updateQuizMeta();
  }
}

const visibilityHandler = () => {
  if (!quizStarted || submitted) return;
  if (document.visibilityState === "hidden") {
    reportCheating("Tab switched or minimized");
  }
};

document.addEventListener("visibilitychange", visibilityHandler);

async function submitForm() {
  if (emailAlreadyUsed) return;

  submitBtn.disabled = true;
  submitBtn.textContent = "Submitting...";

  const answers = DUMMY_QUESTIONS.map((q) => {
    return document.querySelector(`input[name="${q.id}"]:checked`)?.value || "";
  });

  const score = DUMMY_QUESTIONS.reduce((acc, q, idx) => {
    return acc + (answers[idx] === q.correct ? 1 : 0);
  }, 0);

  const payload = {
    name: nameInput.value.trim(),
    branch: branchInput.value.trim(),
    year: yearSelect.value,
    email: emailInput.value.trim().toLowerCase(),
    answers,
    score,
    total: DUMMY_QUESTIONS.length,
  };

  try {
    const res = await fetch(SUBMIT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Submission failed (HTTP ${res.status})`);
    }

    submitted = true;
    document.removeEventListener("visibilitychange", visibilityHandler);

    sessionStorage.setItem(
      "quizResult",
      JSON.stringify({
        name: payload.name,
        email: payload.email,
        score,
        total: DUMMY_QUESTIONS.length,
        demoMode: Boolean(data.demoMode || isDemoMode),
      })
    );

    window.location.href = "/thankyou.html";
  } catch (err) {
    console.error("Submit error:", err);
    cheatWarning.textContent = err.message || "Submission failed. Please try again.";
    cheatWarning.style.display = "block";
    submitBtn.disabled = false;
    submitBtn.textContent = "Submit Quiz";
  }
}

prevBtn.addEventListener("click", prevQuestion);
nextBtn.addEventListener("click", nextQuestion);
submitBtn.addEventListener("click", submitForm);

renderQuestions();
loadServerStatus();
