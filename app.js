const STORAGE_KEY = "odapbada-notes-v1";
const SETTINGS_KEY = "odapbada-settings-v1";

const seedNotes = [
  {
    id: "seed-1",
    subject: "정보처리기사",
    difficulty: "보통",
    question: "데이터베이스의 트랜잭션에서 원자성(Atomicity)이 의미하는 것은?",
    myAnswer: "트랜잭션은 동시에 실행된다",
    answer: "모든 연산이 전부 수행되거나 전부 수행되지 않아야 한다",
    explanation: "원자성은 트랜잭션의 전체 연산이 하나의 단위로 처리되어 모두 성공하거나 모두 실패해야 한다는 성질이다.",
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    nextReview: new Date().toISOString(),
    reviews: 0,
    correct: 0,
    mastered: false,
  },
  {
    id: "seed-2",
    subject: "토익",
    difficulty: "쉬움",
    question: "The proposal ___ by the board before the deadline.",
    myAnswer: "was approve",
    answer: "was approved",
    explanation: "수동태 과거형은 be동사 + 과거분사이므로 was approved가 올바른 형태이다.",
    createdAt: new Date(Date.now() - 172800000).toISOString(),
    nextReview: new Date().toISOString(),
    reviews: 0,
    correct: 0,
    mastered: false,
  },
  {
    id: "seed-3",
    subject: "사회복지사",
    difficulty: "어려움",
    question: "사회복지 실천의 기본 원리 중 '자기결정권'을 가장 잘 설명한 것은?",
    myAnswer: "전문가가 최선의 선택을 정한다",
    answer: "클라이언트가 자신의 삶에 대한 선택을 직접 결정하도록 지원한다",
    explanation: "자기결정권은 클라이언트가 자신의 욕구와 목표를 스스로 판단하고 선택할 권리를 존중하는 원리이다.",
    createdAt: new Date(Date.now() - 259200000).toISOString(),
    nextReview: new Date(Date.now() + 86400000).toISOString(),
    reviews: 1,
    correct: 1,
    mastered: false,
  },
];

let notes = loadNotes();
let settings = loadSettings();
let reviewQueue = [];
let reviewIndex = 0;
let todayReviewed = Number(localStorage.getItem("odapbada-today-count") || 0);
let todayDate = localStorage.getItem("odapbada-today-date") || "";

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function loadNotes() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved : seedNotes;
  } catch {
    return seedNotes;
  }
}

function loadSettings() {
  try {
    return { goal: 10, ...JSON.parse(localStorage.getItem(SETTINGS_KEY)) };
  } catch {
    return { goal: 10 };
  }
}

function saveNotes() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
}

function isToday(iso) {
  return new Date(iso).toDateString() === new Date().toDateString();
}

function resetTodayCounter() {
  const today = new Date().toLocaleDateString("sv-SE");
  if (todayDate !== today) {
    todayDate = today;
    todayReviewed = 0;
    localStorage.setItem("odapbada-today-date", today);
    localStorage.setItem("odapbada-today-count", "0");
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function relativeDate(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / 86400000);
  if (days <= 0) return "오늘";
  if (days === 1) return "어제";
  return `${days}일 전`;
}

function renderNoteCard(note) {
  const reviewDue = new Date(note.nextReview) <= new Date();
  return `
    <article class="note-card">
      <div class="note-card-head">
        <span class="subject-pill">${escapeHtml(note.subject)}</span>
        <span class="difficulty">${escapeHtml(note.difficulty)}</span>
      </div>
      <h3>${escapeHtml(note.question)}</h3>
      <p>${escapeHtml(note.explanation)}</p>
      <div class="note-card-foot">
        <span class="${note.mastered ? "mastered-badge" : ""}">
          ${note.mastered ? "완료" : reviewDue ? "복습 필요" : relativeDate(note.createdAt)}
        </span>
        <div class="card-actions">
          <button data-review="${note.id}" title="복습">↻</button>
          <button data-delete="${note.id}" title="삭제">×</button>
        </div>
      </div>
    </article>`;
}

function renderDashboard() {
  const due = notes.filter((note) => !note.mastered && new Date(note.nextReview) <= new Date());
  const totalReviews = notes.reduce((sum, note) => sum + note.reviews, 0);
  const totalCorrect = notes.reduce((sum, note) => sum + note.correct, 0);
  const rate = totalReviews ? Math.round((totalCorrect / totalReviews) * 100) : 0;

  $("#stat-total").textContent = notes.length;
  $("#stat-review").textContent = due.length;
  $("#stat-rate").textContent = `${rate}%`;
  $("#stat-streak").textContent = calculateStreak();
  $("#nav-note-count").textContent = notes.length;
  $("#nav-review-count").textContent = due.length;
  $("#hero-message").textContent = due.length
    ? `오늘 복습할 문제는 ${due.length}개입니다. 짧게 집중해서 학습 효과를 높여보세요.`
    : "오늘 복습할 문제가 없습니다. 새 오답을 추가해보세요.";

  $("#dashboard-notes").innerHTML = due.length
    ? due.slice(0, 3).map(renderNoteCard).join("")
    : `<div class="empty-card">복습할 문제가 없습니다. 오답을 추가해보세요.</div>`;
  updateGoal();
}

function calculateStreak() {
  const days = new Set(notes.map((note) => new Date(note.createdAt).toDateString()));
  let streak = 0;
  let cursor = new Date();
  while (days.has(cursor.toDateString())) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function updateGoal() {
  const percent = Math.min(100, Math.round((todayReviewed / settings.goal) * 100));
  $("#today-reviewed").textContent = todayReviewed;
  $("#goal-target").textContent = settings.goal;
  $("#goal-percent").textContent = `${percent}%`;
  $("#goal-progress").style.width = `${percent}%`;
}

function renderNotes() {
  const query = $("#search-input").value.trim().toLowerCase();
  const subject = $("#subject-filter").value;
  const status = $("#status-filter").value;
  const filtered = notes.filter((note) => {
    const searchable = `${note.subject} ${note.question} ${note.explanation}`.toLowerCase();
    const matchesQuery = searchable.includes(query);
    const matchesSubject = !subject || note.subject === subject;
    const matchesStatus = !status
      || (status === "review" && !note.mastered)
      || (status === "mastered" && note.mastered);
    return matchesQuery && matchesSubject && matchesStatus;
  });

  $("#filtered-count").textContent = filtered.length;
  $("#all-notes").innerHTML = filtered.length
    ? filtered.map(renderNoteCard).join("")
    : `<div class="empty-card">조건에 맞는 오답노트가 없습니다.</div>`;
}

function populateSubjects() {
  const current = $("#subject-filter").value;
  const subjects = [...new Set(notes.map((note) => note.subject))].sort();
  $("#subject-filter").innerHTML = `<option value="">모든 과목</option>${subjects
    .map((subject) => `<option value="${escapeHtml(subject)}">${escapeHtml(subject)}</option>`).join("")}`;
  $("#subject-filter").value = subjects.includes(current) ? current : "";
}

function switchView(view) {
  $$(".view").forEach((el) => el.classList.remove("active"));
  $(`#${view}-view`).classList.add("active");
  $$(".nav-item").forEach((el) => el.classList.toggle("active", el.dataset.view === view));
  const titles = { dashboard: "오늘의 학습", notes: "오답노트", review: "복습하기" };
  $("#page-title").textContent = titles[view];
  $(".sidebar").classList.remove("open");
  if (view === "notes") {
    populateSubjects();
    renderNotes();
  }
  if (view === "review") startReviewSession();
}

function startReviewSession(singleNote = null) {
  reviewQueue = singleNote ? [singleNote] : notes.filter((note) =>
    !note.mastered && new Date(note.nextReview) <= new Date()
  );
  reviewIndex = 0;
  $("#review-empty").hidden = reviewQueue.length > 0;
  $("#review-session").hidden = reviewQueue.length === 0;
  if (reviewQueue.length) renderReviewCard();
}

function renderReviewCard() {
  const note = reviewQueue[reviewIndex];
  $("#review-step").textContent = `${reviewIndex + 1} / ${reviewQueue.length}`;
  $("#review-progress").style.width = `${((reviewIndex + 1) / reviewQueue.length) * 100}%`;
  $("#review-subject").textContent = note.subject;
  $("#review-difficulty").textContent = note.difficulty;
  $("#review-question").textContent = note.question;
  $("#review-answer").textContent = note.answer;
  $("#review-explanation").textContent = note.explanation;
  $("#answer-content").hidden = true;
  $("#review-actions").hidden = true;
  $("#reveal-answer").hidden = false;
}

function completeReview(correct) {
  const note = reviewQueue[reviewIndex];
  note.reviews += 1;
  if (correct) note.correct += 1;
  note.mastered = correct && note.correct >= 2;
  const interval = correct ? Math.min(30, 2 ** note.correct) : 1;
  note.nextReview = new Date(Date.now() + interval * 86400000).toISOString();
  todayReviewed += 1;
  localStorage.setItem("odapbada-today-count", String(todayReviewed));
  saveNotes();
  reviewIndex += 1;
  if (reviewIndex < reviewQueue.length) {
    renderReviewCard();
  } else {
    $("#review-session").hidden = true;
    $("#review-empty").hidden = false;
    $("#review-empty h2").textContent = "복습을 모두 완료했어요!";
    showToast(correct ? "정답 처리되었습니다." : "다시 복습하도록 기록했습니다.");
  }
  renderDashboard();
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2200);
}

function openNoteModal() {
  $("#note-modal").hidden = false;
  $("#note-form").reset();
  setTimeout(() => $("#note-form input").focus(), 0);
}

function closeModal(modal) {
  modal.hidden = true;
}

function bindEvents() {
  $$(".nav-item").forEach((button) => button.addEventListener("click", () => switchView(button.dataset.view)));
  $$("[data-go]").forEach((button) => button.addEventListener("click", () => switchView(button.dataset.go)));
  $("#add-note-button").addEventListener("click", openNoteModal);
  $("#empty-add-note").addEventListener("click", openNoteModal);
  $("#start-review-button").addEventListener("click", () => switchView("review"));
  $("#mobile-menu").addEventListener("click", () => $(".sidebar").classList.toggle("open"));
  $("#open-settings").addEventListener("click", () => {
    $("#goal-input").value = settings.goal;
    $("#settings-modal").hidden = false;
  });

  $$("[data-close-modal]").forEach((button) => button.addEventListener("click", () => closeModal($("#note-modal"))));
  $$("[data-close-settings]").forEach((button) => button.addEventListener("click", () => closeModal($("#settings-modal"))));

  $("#note-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    notes.unshift({
      id: `note-${Date.now()}`,
      ...data,
      createdAt: new Date().toISOString(),
      nextReview: new Date().toISOString(),
      reviews: 0,
      correct: 0,
      mastered: false,
    });
    saveNotes();
    closeModal($("#note-modal"));
    renderAll();
    showToast("오답노트가 저장되었습니다.");
  });

  $("#search-input").addEventListener("input", renderNotes);
  $("#subject-filter").addEventListener("change", renderNotes);
  $("#status-filter").addEventListener("change", renderNotes);
  $("#clear-filter").addEventListener("click", () => {
    $("#search-input").value = "";
    $("#subject-filter").value = "";
    $("#status-filter").value = "";
    renderNotes();
  });

  document.addEventListener("click", (event) => {
    const reviewButton = event.target.closest("[data-review]");
    const deleteButton = event.target.closest("[data-delete]");
    if (reviewButton) {
      const note = notes.find((item) => item.id === reviewButton.dataset.review);
      switchView("review");
      startReviewSession(note);
    }
    if (deleteButton) {
      const id = deleteButton.dataset.delete;
      if (confirm("이 오답노트를 삭제할까요?")) {
        notes = notes.filter((note) => note.id !== id);
        saveNotes();
        renderAll();
        showToast("오답노트가 삭제되었습니다.");
      }
    }
  });

  $("#reveal-answer").addEventListener("click", () => {
    $("#reveal-answer").hidden = true;
    $("#answer-content").hidden = false;
    $("#review-actions").hidden = false;
  });
  $$("[data-result]").forEach((button) => button.addEventListener("click", () =>
    completeReview(button.dataset.result === "correct")
  ));

  $("#save-settings").addEventListener("click", () => {
    const goal = Math.max(1, Math.min(100, Number($("#goal-input").value) || 10));
    settings.goal = goal;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    closeModal($("#settings-modal"));
    updateGoal();
    showToast("학습 목표가 저장되었습니다.");
  });
  $("#reset-data").addEventListener("click", () => {
    if (confirm("모든 오답노트와 학습 기록을 삭제할까요?")) {
      notes = [];
      saveNotes();
      closeModal($("#settings-modal"));
      renderAll();
      showToast("모든 기록이 삭제되었습니다.");
    }
  });

  [$("#note-modal"), $("#settings-modal")].forEach((modal) => modal.addEventListener("click", (event) => {
    if (event.target === modal) closeModal(modal);
  }));
}

function renderAll() {
  populateSubjects();
  renderDashboard();
  renderNotes();
}

function init() {
  resetTodayCounter();
  $("#today-date").textContent = new Intl.DateTimeFormat("ko-KR", {
    month: "long", day: "numeric", weekday: "long"
  }).format(new Date());
  bindEvents();
  renderAll();
}

init();
