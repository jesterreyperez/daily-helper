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

const emergencyCardEl = document.getElementById("emergencyCard");
const emergencyDialog = document.getElementById("emergencyDialog");
const emergencyForm = document.getElementById("emergencyForm");
const emergencyFields = [
  "name",
  "address",
  "conditions",
  "doctor",
  "doctorPhone",
  "contact1Name",
  "contact1Phone",
  "contact2Name",
  "contact2Phone",
  "number",
];

// One object per screen, so we can loop over them instead of repeating code
const views = {
  checklist: document.getElementById("checklistView"),
  people: document.getElementById("peopleView"),
  journal: document.getElementById("journalView"),
  emergency: document.getElementById("emergencyView"),
};
const tabs = {
  checklist: document.getElementById("tabChecklist"),
  people: document.getElementById("tabPeople"),
  journal: document.getElementById("tabJournal"),
  emergency: document.getElementById("tabEmergency"),
};

// ---------- Data ----------
let state = loadState();

function emptyEmergency() {
  const info = {};
  emergencyFields.forEach(function (field) {
    info[field] = "";
  });
  return info;
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved) {
      if (!Array.isArray(saved.tasks)) saved.tasks = [];
      // Migration: older saved data may be missing newer parts
      if (!Array.isArray(saved.people)) saved.people = [];
      if (!Array.isArray(saved.journal)) saved.journal = [];
      if (!saved.emergency) saved.emergency = emptyEmergency();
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
    emergency: emptyEmergency(),
    lastDate: "",
    highContrast: false,
    view: "checklist",
  };
}

function saveState() {
  try {
    // This data now lives on the server, so we don't store it here
    const { tasks, people, journal, emergency, ...rest } = state;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rest));
  } catch (error) {
    console.error("Could not save:", error);
    alert("Could not save. The storage may be full.");
  }
}

// Talks to the server. "async" lets us use "await" to wait for the answer.
async function api(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) {
    throw new Error("Server error " + response.status);
  }
  // 204 means "success, nothing to send back"
  return response.status === 204 ? null : response.json();
}

// Sends JSON to the server (for POST, PUT)
function sendJson(url, method, data) {
  return api(url, {
    method: method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

async function loadAll() {
  try {
    // Promise.all starts all four requests at once and waits for all of them
    const results = await Promise.all([
      api("/api/tasks"),
      api("/api/people"),
      api("/api/journal"),
      api("/api/emergency"),
    ]);
    state.tasks = results[0];
    state.people = results[1];
    state.journal = results[2];
    state.emergency = results[3];
  } catch (error) {
    console.error("Could not load data:", error);
    alert("Could not reach the server. Is it running?");
  }
  render();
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
  renderEmergency();
  // The + button makes no sense on the emergency screen, so hide it there
  document.getElementById("addBtn").hidden = state.view === "emergency";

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
      toggleTask(task.id);
    });

    const text = document.createElement("span");
    text.className = "task-text";
    text.textContent = task.text;

    const del = document.createElement("button");
    del.className = "delete-btn";
    del.textContent = "Delete";
    del.addEventListener("click", function () {
      deleteTask(task.id);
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
      deletePerson(person.id);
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
      deleteJournalEntry(entry.id);
    });

    card.append(date, mood, chips, note, del);
    journalListEl.appendChild(card);
  });

  emptyJournalMsg.hidden = state.journal.length > 0;
}

// Adds a labeled box like "ADDRESS / 12 Main St"
function addInfoRow(parent, label, value) {
  if (!value) return;
  const row = document.createElement("div");
  row.className = "info-row";

  const labelEl = document.createElement("div");
  labelEl.className = "info-label";
  labelEl.textContent = label;

  const valueEl = document.createElement("div");
  valueEl.className = "info-value";
  valueEl.textContent = value;

  row.append(labelEl, valueEl);
  parent.appendChild(row);
}

// Adds a big button that opens the phone's dialer
function addCallLink(parent, label, phone, extraClass) {
  const digits = phone.replace(/[^\d+]/g, ""); // keep only digits and +
  if (digits === "") return;
  const link = document.createElement("a");
  link.className = "call-btn " + (extraClass || "");
  link.href = "tel:" + digits;
  link.textContent = label;
  parent.appendChild(link);
}

function renderEmergency() {
  const info = state.emergency;
  emergencyCardEl.innerHTML = "";

  if (!info.name && !info.address && !info.contact1Phone) {
    const msg = document.createElement("p");
    msg.textContent = "No info yet. Tap Edit info to fill this in.";
    emergencyCardEl.appendChild(msg);
    return;
  }

  addCallLink(
    emergencyCardEl,
    "Call emergency: " + info.number,
    info.number,
    "danger",
  );
  addInfoRow(emergencyCardEl, "Name", info.name);
  addInfoRow(emergencyCardEl, "Address", info.address);
  addInfoRow(emergencyCardEl, "Health notes", info.conditions);
  addCallLink(
    emergencyCardEl,
    "Call " + (info.contact1Name || "contact 1"),
    info.contact1Phone,
  );
  addCallLink(
    emergencyCardEl,
    "Call " + (info.contact2Name || "contact 2"),
    info.contact2Phone,
  );
  addCallLink(
    emergencyCardEl,
    "Call Dr. " + (info.doctor || ""),
    info.doctorPhone,
  );
}

// ---------- Actions ----------
async function addTask(text) {
  try {
    const task = await api("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: text }),
    });
    state.tasks.push(task);
    render();
  } catch (error) {
    console.error(error);
    alert("Could not add the task.");
  }
}

async function toggleTask(id) {
  const task = state.tasks.find(function (t) {
    return t.id === id;
  });
  try {
    await api("/api/tasks/" + id, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ done: !task.done }),
    });
    task.done = !task.done;
    render();
  } catch (error) {
    console.error(error);
    alert("Could not update the task.");
    render(); // put the checkbox back how it was
  }
}

async function deleteTask(id) {
  const task = state.tasks.find(function (t) {
    return t.id === id;
  });
  if (!confirm(`Delete "${task.text}"?`)) return;
  try {
    await api("/api/tasks/" + id, { method: "DELETE" });
    state.tasks = state.tasks.filter(function (t) {
      return t.id !== id;
    });
    render();
  } catch (error) {
    console.error(error);
    alert("Could not delete the task.");
  }
}

async function addPerson(name, relation, photo) {
  try {
    const person = await sendJson("/api/people", "POST", {
      name,
      relation,
      photo,
    });
    state.people.push(person);
    render();
  } catch (error) {
    console.error(error);
    alert("Could not save the person.");
  }
}

async function deletePerson(id) {
  const person = state.people.find(function (p) {
    return p.id === id;
  });
  if (!confirm(`Delete "${person.name}"?`)) return;
  try {
    await api("/api/people/" + id, { method: "DELETE" });
    state.people = state.people.filter(function (p) {
      return p.id !== id;
    });
    render();
  } catch (error) {
    console.error(error);
    alert("Could not delete the person.");
  }
}

async function addJournalEntry(mood, tags, note) {
  try {
    // The server adds the id and the date
    const entry = await sendJson("/api/journal", "POST", { mood, tags, note });
    state.journal.push(entry);
    render();
  } catch (error) {
    console.error(error);
    alert("Could not save the journal entry.");
  }
}

async function deleteJournalEntry(id) {
  if (!confirm("Delete this journal entry?")) return;
  try {
    await api("/api/journal/" + id, { method: "DELETE" });
    state.journal = state.journal.filter(function (e) {
      return e.id !== id;
    });
    render();
  } catch (error) {
    console.error(error);
    alert("Could not delete the entry.");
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

tabs.emergency.addEventListener("click", function () {
  showView("emergency");
});

document
  .getElementById("editEmergencyBtn")
  .addEventListener("click", function () {
    // Fill each box with the saved value. The box ids look like "eName", "eDoctorPhone"...
    emergencyFields.forEach(function (field) {
      const id = "e" + field.charAt(0).toUpperCase() + field.slice(1);
      document.getElementById(id).value = state.emergency[field];
    });
    emergencyDialog.showModal();
  });

document
  .getElementById("cancelEmergencyBtn")
  .addEventListener("click", function () {
    emergencyDialog.close();
  });

emergencyForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  const info = {};
  emergencyFields.forEach(function (field) {
    const id = "e" + field.charAt(0).toUpperCase() + field.slice(1);
    info[field] = document.getElementById(id).value.trim();
  });

  try {
    state.emergency = await sendJson("/api/emergency", "PUT", info);
    render();
    emergencyDialog.close();
  } catch (error) {
    console.error(error);
    // The dialog stays open, so nothing the user typed is lost
    alert("Could not save the emergency info.");
  }
});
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

  await addPerson(name, relation, photo);
  personDialog.close();
});

document
  .getElementById("cancelJournalBtn")
  .addEventListener("click", function () {
    journalDialog.close();
  });

journalForm.addEventListener("submit", async function (event) {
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

  await addJournalEntry(journalMoodInput.value, tags, note);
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

// When the person returns to this tab or app, reload from the server
document.addEventListener("visibilitychange", function () {
  if (document.visibilityState === "visible") loadAll();
});

// ---------- Start the app ----------
render();
loadAll();
