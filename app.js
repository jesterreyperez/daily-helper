// ---------- Setup ----------
const STORAGE_KEY = "dailyHelper";

const todayEl = document.getElementById("today");
const listEl = document.getElementById("list");
const emptyMsg = document.getElementById("emptyMsg");
const progressText = document.getElementById("progressText");
const progressBar = document.getElementById("progressBar");

const addDialog = document.getElementById("addDialog");
const addForm = document.getElementById("addForm");
const newTaskInput = document.getElementById("newTask");

const peopleListEl = document.getElementById("peopleList");
const emptyPeopleMsg = document.getElementById("emptyPeopleMsg");
const personDialog = document.getElementById("personDialog");
const personForm = document.getElementById("personForm");
const personNameInput = document.getElementById("personName");
const personRelationInput = document.getElementById("personRelation");
const personPhotoInput = document.getElementById("personPhoto");

const journalListEl = document.getElementById("journalList");
const emptyJournalMsg = document.getElementById("emptyJournalMsg");
const journalDialog = document.getElementById("journalDialog");
const journalForm = document.getElementById("journalForm");
const journalMoodInput = document.getElementById("journalMood");
const journalNoteInput = document.getElementById("journalNote");

// One object per screen, so we can loop over them instead of repeating code
const views = {
  checklist: document.getElementById("checklistView"),
  people: document.getElementById("peopleView"),
  journal: document.getElementById("journalView"),
};
const tabs = {
  checklist: document.getElementById("tabChecklist"),
  people: document.getElementById("tabPeople"),
  journal: document.getElementById("tabJournal"),
};

// ---------- Data ----------
let state = loadState();

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.tasks)) {
      // Migration: older saved data may be missing newer parts
      if (!Array.isArray(saved.people)) saved.people = [];
      if (!Array.isArray(saved.journal)) saved.journal = [];
      if (!saved.view || !views[saved.view]) saved.view = "checklist";
      return saved;
    }
  } catch (error) {
    console.error("Could not read saved data:", error);
  }
  return {
    tasks: [],
    people: [],
    journal: [],
    lastDate: "",
    highContrast: false,
    view: "checklist",
  };
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.error("Could not save:", error);
    alert("Could not save. The storage may be full.");
  }
}

function todayKey() {
  return new Date().toLocaleDateString("en-CA");
}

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

  renderTasks();
  renderPeople();
  renderJournal();

  // Show only the active view and highlight its tab
  Object.keys(views).forEach(function (name) {
    views[name].hidden = name !== state.view;
    tabs[name].classList.toggle("active", name === state.view);
  });

  document.body.classList.toggle("high-contrast", state.highContrast);
}

function renderTasks() {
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
    text.textContent = task.text;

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
}

function renderPeople() {
  peopleListEl.innerHTML = "";

  state.people.forEach(function (person, index) {
    const card = document.createElement("div");
    card.className = "person-card";

    let photo;
    if (person.photo) {
      photo = document.createElement("img");
      photo.className = "person-photo";
      photo.src = person.photo;
      photo.alt = person.name;
    } else {
      photo = document.createElement("div");
      photo.className = "person-photo avatar";
      photo.textContent = person.name.charAt(0).toUpperCase();
    }

    const name = document.createElement("div");
    name.className = "person-name";
    name.textContent = person.name;

    const relation = document.createElement("div");
    relation.className = "person-relation";
    relation.textContent = person.relation;

    const del = document.createElement("button");
    del.className = "delete-btn";
    del.textContent = "Delete";
    del.addEventListener("click", function () {
      deletePerson(index);
    });

    card.append(photo, name, relation, del);
    peopleListEl.appendChild(card);
  });

  emptyPeopleMsg.hidden = state.people.length > 0;
}

function renderJournal() {
  journalListEl.innerHTML = "";

  // Newest first. slice() makes a copy so we don't reorder the saved list.
  const entries = state.journal.slice().sort(function (a, b) {
    return new Date(b.date) - new Date(a.date);
  });

  entries.forEach(function (entry) {
    const card = document.createElement("div");
    card.className = "journal-card";

    const date = document.createElement("div");
    date.className = "journal-date";
    date.textContent = new Date(entry.date).toLocaleString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });

    const mood = document.createElement("div");
    mood.className = "journal-mood";
    mood.textContent = "Memory: " + entry.mood;

    const chips = document.createElement("div");
    chips.className = "chips";
    entry.tags.forEach(function (tag) {
      const chip = document.createElement("span");
      chip.className = "chip";
      chip.textContent = tag;
      chips.appendChild(chip);
    });

    const note = document.createElement("p");
    note.className = "journal-note";
    note.textContent = entry.note;

    const del = document.createElement("button");
    del.className = "delete-btn";
    del.textContent = "Delete";
    del.addEventListener("click", function () {
      deleteJournalEntry(entry.date);
    });

    card.append(date, mood, chips, note, del);
    journalListEl.appendChild(card);
  });

  emptyJournalMsg.hidden = state.journal.length > 0;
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

function addPerson(name, relation, photo) {
  state.people.push({ name: name, relation: relation, photo: photo });
  saveState();
  render();
}

function deletePerson(index) {
  if (confirm(`Delete "${state.people[index].name}"?`)) {
    state.people.splice(index, 1);
    saveState();
    render();
  }
}

function addJournalEntry(mood, tags, note) {
  state.journal.push({
    date: new Date().toISOString(), // exact date and time, also used to find the entry later
    mood: mood,
    tags: tags,
    note: note,
  });
  saveState();
  render();
}

function deleteJournalEntry(date) {
  if (confirm("Delete this journal entry?")) {
    // filter keeps every entry EXCEPT the one with this date
    state.journal = state.journal.filter(function (entry) {
      return entry.date !== date;
    });
    saveState();
    render();
  }
}

function showView(viewName) {
  state.view = viewName;
  saveState();
  render();
}

function shrinkImage(file, maxSize) {
  return new Promise(function (resolve, reject) {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = function () {
      const img = new Image();
      img.onerror = reject;
      img.onload = function () {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas
          .getContext("2d")
          .drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.7));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// ---------- Events ----------
// The + button does a different thing depending on the current view
document.getElementById("addBtn").addEventListener("click", function () {
  if (state.view === "people") {
    personForm.reset();
    personDialog.showModal();
    personNameInput.focus();
  } else if (state.view === "journal") {
    journalForm.reset();
    journalDialog.showModal();
  } else {
    newTaskInput.value = "";
    addDialog.showModal();
    newTaskInput.focus();
  }
});

document.getElementById("cancelBtn").addEventListener("click", function () {
  addDialog.close();
});

addForm.addEventListener("submit", function () {
  const text = newTaskInput.value.trim();
  if (text !== "") addTask(text);
});

document
  .getElementById("cancelPersonBtn")
  .addEventListener("click", function () {
    personDialog.close();
  });

personForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  const name = personNameInput.value.trim();
  const relation = personRelationInput.value.trim();
  if (name === "" || relation === "") return;

  let photo = "";
  const file = personPhotoInput.files[0];
  if (file) {
    try {
      photo = await shrinkImage(file, 300);
    } catch (error) {
      console.error("Photo failed:", error);
      alert("Could not read that photo. The person will be saved without one.");
    }
  }

  addPerson(name, relation, photo);
  personDialog.close();
});

document
  .getElementById("cancelJournalBtn")
  .addEventListener("click", function () {
    journalDialog.close();
  });

journalForm.addEventListener("submit", function (event) {
  event.preventDefault();

  // Collect the text of every checked box
  const checked = journalForm.querySelectorAll('input[name="tag"]:checked');
  const tags = Array.from(checked).map(function (box) {
    return box.value;
  });
  const note = journalNoteInput.value.trim();

  // Don't save a completely empty entry
  if (tags.length === 0 && note === "") {
    alert("Please tick something or write a short note.");
    return;
  }

  addJournalEntry(journalMoodInput.value, tags, note);
  journalDialog.close();
});

tabs.checklist.addEventListener("click", function () {
  showView("checklist");
});
tabs.people.addEventListener("click", function () {
  showView("people");
});
tabs.journal.addEventListener("click", function () {
  showView("journal");
});

document.getElementById("contrastBtn").addEventListener("click", function () {
  state.highContrast = !state.highContrast;
  saveState();
  render();
});

// ---------- Start the app ----------
resetIfNewDay();
render();
