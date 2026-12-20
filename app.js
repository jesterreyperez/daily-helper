// ---------- Setup ----------
const STORAGE_KEY = "dailyHelper";

// Grab the page elements we need, once
const todayEl = document.getElementById("today");
const listEl = document.getElementById("list");
const emptyMsg = document.getElementById("emptyMsg");
const progressText = document.getElementById("progressText");
const progressBar = document.getElementById("progressBar");
const dialog = document.getElementById("addDialog");
const form = document.getElementById("addForm");
const newTaskInput = document.getElementById("newTask");

// ---------- Data ----------
// "state" is the single source of truth for the whole app
let state = loadState();

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.tasks)) return saved;
  } catch (error) {
    console.error("Could not read saved data:", error);
  }
  return { tasks: [], lastDate: "", highContrast: false };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// Today's date as text like "2026-12-21" (in the user's local time)
function todayKey() {
  return new Date().toLocaleDateString("en-CA");
}

// New day = uncheck everything, so the checklist starts fresh each morning
function resetIfNewDay() {
  if (state.lastDate !== todayKey()) {
    state.tasks.forEach(function (task) {
      task.done = false;
    });
    state.lastDate = todayKey();
    saveState();
  }
}

// ---------- Drawing the screen ----------
function render() {
  todayEl.textContent = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  listEl.innerHTML = "";

  state.tasks.forEach(function (task, index) {
    const li = document.createElement("li");
    if (task.done) li.classList.add("done");

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = task.done;
    checkbox.addEventListener("change", function () {
      toggleTask(index);
    });

    const text = document.createElement("span");
    text.className = "task-text";
    text.textContent = task.text; // textContent is safe; innerHTML with user text is not

    const del = document.createElement("button");
    del.className = "delete-btn";
    del.textContent = "Delete";
    del.addEventListener("click", function () {
      deleteTask(index);
    });

    li.append(checkbox, text, del);
    listEl.appendChild(li);
  });

  const doneCount = state.tasks.filter(function (t) {
    return t.done;
  }).length;
  progressText.textContent = `${doneCount} of ${state.tasks.length} done`;
  progressBar.max = Math.max(state.tasks.length, 1);
  progressBar.value = doneCount;
  emptyMsg.hidden = state.tasks.length > 0;

  document.body.classList.toggle("high-contrast", state.highContrast);
}

// ---------- Actions ----------
function addTask(text) {
  state.tasks.push({ text: text, done: false });
  saveState();
  render();
}

function toggleTask(index) {
  state.tasks[index].done = !state.tasks[index].done;
  saveState();
  render();
}

function deleteTask(index) {
  if (confirm(`Delete "${state.tasks[index].text}"?`)) {
    state.tasks.splice(index, 1);
    saveState();
    render();
  }
}

// ---------- Events ----------
document.getElementById("addBtn").addEventListener("click", function () {
  newTaskInput.value = "";
  dialog.showModal();
  newTaskInput.focus();
});

document.getElementById("cancelBtn").addEventListener("click", function () {
  dialog.close();
});

form.addEventListener("submit", function () {
  const text = newTaskInput.value.trim();
  if (text !== "") addTask(text);
});

document.getElementById("contrastBtn").addEventListener("click", function () {
  state.highContrast = !state.highContrast;
  saveState();
  render();
});

// ---------- Start the app ----------
resetIfNewDay();
render();
