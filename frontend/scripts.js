/* ================================================================
   ResumeHub — scripts.js
   Handles: Student form submission + Recruiter dashboard logic
   ================================================================ */

const API_BASE = "https://resumehub-production.up.railway.app"; //"http://127.0.0.1:8000";

// ─── Shortlist stored in localStorage ──────────────────────────────────────
const getShortlist = () => JSON.parse(localStorage.getItem("shortlist") || "[]");

const saveShortlist = (list) => localStorage.setItem("shortlist", JSON.stringify(list));

const isShortlisted = (email) => getShortlist().includes(email);

const toggleShortlist = (email) => {
  let list = getShortlist();
  if (list.includes(email)) {
    list = list.filter(e => e !== email);
  } else {
    list.push(email);
  }
  saveShortlist(list);
  return list.includes(email);
};

// ─── Toast notification ─────────────────────────────────────────────────────
function showToast(msg, type = "success") {
  const toast = document.getElementById("toast");
  const icons = { success: "✅", error: "❌", info: "⭐" };
  toast.innerHTML = `<span>${icons[type] || "ℹ️"}</span> ${msg}`;
  toast.className = `toast ${type} show`;
  setTimeout(() => { toast.classList.remove("show"); }, 3000);
}

// ─── Utilities ──────────────────────────────────────────────────────────────
function splitToArray(str) {
  return str.split(",").map(s => s.trim()).filter(s => s !== "");
}

function getInitials(name) {
  return name.split(" ").map(w => w[0]).slice(0, 2).join("").toUpperCase();
}

// ═══════════════════════════════════════════════════════════════════════════
//  STUDENT PAGE
// ═══════════════════════════════════════════════════════════════════════════
function initStudentPage() {
  const form    = document.getElementById("resumeForm");
  const btn     = document.getElementById("submitBtn");
  const btnText = document.getElementById("btnText");

  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const cgpaRaw = document.getElementById("cgpa").value.trim();

    // Build data object (cgpa included)
    const data = {
      name:         document.getElementById("name").value.trim(),
      email:        document.getElementById("email").value.trim(),
      college:      document.getElementById("college").value.trim(),
      branch:       document.getElementById("branch").value.trim(),
      year:         document.getElementById("year").value.trim(),
      cgpa:         cgpaRaw ? parseFloat(cgpaRaw) : null,
      skills:       splitToArray(document.getElementById("skills").value),
      projects:     document.getElementById("projects").value.trim(),
      achievements: splitToArray(document.getElementById("achievements").value),
    };

    // Loading state
    btn.classList.add("loading");
    btn.disabled = true;
    btnText.innerHTML = `<span class="spinner"></span> Submitting...`;

    try {
      const res = await fetch(`${API_BASE}/add-resume`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify(data),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || "Server error");
      }

      form.reset();
      showSuccessCard(data);
      showToast("Resume submitted successfully! 🎉");
    } catch (err) {
      showToast(err.message || "Failed to submit. Is the backend running?", "error");
    } finally {
      btn.classList.remove("loading");
      btn.disabled = false;
      btnText.innerHTML = "Submit Resume";
    }
  });
}

// ── Show the submitted data as a summary card ────────────────────────────────
function showSuccessCard(data) {
  // Hide the form card
  document.querySelector(".form-card").style.display = "none";

  // Populate summary fields
  document.getElementById("s-name").textContent    = data.name;
  document.getElementById("s-email").textContent   = data.email;
  document.getElementById("s-college").textContent = data.college;
  document.getElementById("s-branch").textContent  = data.branch;
  document.getElementById("s-year").textContent    = data.year;
  document.getElementById("s-projects").textContent = data.projects || "—";

  // CGPA badge
  const cgpaEl = document.getElementById("s-cgpa");
  cgpaEl.innerHTML = data.cgpa != null
    ? `<span class="cgpa-badge">⭐ ${data.cgpa} / 10</span>`
    : "—";

  // Skills tags
  const skillsEl = document.getElementById("s-skills");
  skillsEl.innerHTML = data.skills.length
    ? data.skills.map(s => `<span class="summary-tag skill-tag">${s}</span>`).join("")
    : "<span style='color:var(--muted);font-size:.8rem'>None provided</span>";

  // Achievements tags
  const achievEl = document.getElementById("s-achievements");
  achievEl.innerHTML = data.achievements.length
    ? data.achievements.map(a => `<span class="summary-tag achiev-tag">${a}</span>`).join("")
    : "<span style='color:var(--muted);font-size:.8rem'>None provided</span>";

  // Show the card
  document.getElementById("successCard").classList.add("visible");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// ── "Submit Another" resets everything ──────────────────────────────────────
function submitAnother() {
  document.getElementById("successCard").classList.remove("visible");
  document.querySelector(".form-card").style.display = "block";
  document.getElementById("resumeForm").reset();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// ═══════════════════════════════════════════════════════════════════════════
//  RECRUITER PAGE
// ═══════════════════════════════════════════════════════════════════════════

let allResumes       = [];      // full list from API
let filteredResumes  = [];      // currently displayed
let showingShortlist = false;   // toggle state

async function initRecruiterPage() {
  await loadResumes();

  // Live search on Enter key
  ["searchName", "searchSkill", "searchBranch", "searchYear"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener("keyup", e => { if (e.key === "Enter") applyFilters(); });
  });
}

// ── Fetch all resumes from backend ──────────────────────────────────────────
async function loadResumes() {
  try {
    const res  = await fetch(`${API_BASE}/resumes`);
    const data = await res.json();
    allResumes      = data;
    filteredResumes = data;
    renderCards(data);
    updateCount(data.length);
  } catch (err) {
    document.getElementById("resumeGrid").innerHTML = `
      <div class="empty-state">
        <div class="emoji">⚠️</div>
        <p>Could not connect to backend.<br>Make sure FastAPI is running on port 8000.</p>
      </div>`;
  }
}

// ── Render resume cards ──────────────────────────────────────────────────────
function renderCards(resumes) {
  const grid = document.getElementById("resumeGrid");

  if (resumes.length === 0) {
    grid.innerHTML = `
      <div class="empty-state">
        <div class="emoji">🔍</div>
        <p>No resumes match your search.</p>
      </div>`;
    return;
  }

  grid.innerHTML = "";

  resumes.forEach((r, i) => {
    const shortlisted = isShortlisted(r.email);
    const card = document.createElement("div");
    card.className = `resume-card ${shortlisted ? "shortlisted" : ""}`;
    card.style.animationDelay = `${i * 0.04}s`;

    const skillTags = (r.skills || [])
      .map(s => `<span class="tag skill-tag">${s}</span>`)
      .join("");

    const achievTags = (r.achievements || [])
      .map(a => `<span class="tag achiev-tag">${a}</span>`)
      .join("");

    card.innerHTML = `
      <div class="card-top">
        <div class="card-avatar">${getInitials(r.name)}</div>
        <div class="card-name-wrap">
          <p class="card-name">${r.name}</p>
          <p class="card-email">${r.email}</p>
        </div>
        <div class="card-actions">
          <button
            class="icon-btn shortlist-btn ${shortlisted ? "active" : ""}"
            title="${shortlisted ? "Remove from shortlist" : "Add to shortlist"}"
            onclick="handleShortlist('${r.email}', this)">
            ${shortlisted ? "⭐" : "☆"}
          </button>
          <button
            class="icon-btn delete-btn"
            title="Delete resume"
            onclick="handleDelete('${r.email}', this)">
            🗑
          </button>
        </div>
      </div>

      <div class="card-meta">
        <span>🏛 ${r.college}</span>
        <span>📘 ${r.branch}</span>
        <span>🎓 ${r.year}</span>
        ${r.cgpa != null ? `<span>⭐ CGPA ${r.cgpa}</span>` : ""}
      </div>

      ${skillTags ? `<div class="tags-row">${skillTags}</div>` : ""}
      ${achievTags ? `<div class="tags-row">${achievTags}</div>` : ""}
      ${r.projects ? `<p class="card-projects">📁 ${r.projects}</p>` : ""}
    `;

    grid.appendChild(card);
  });

  updateShortlistCount();
}

// ── Apply search / filter ────────────────────────────────────────────────────
function applyFilters() {
  const name   = document.getElementById("searchName").value.trim().toLowerCase();
  const skill  = document.getElementById("searchSkill").value.trim().toLowerCase();
  const branch = document.getElementById("searchBranch").value.trim().toLowerCase();
  const year   = document.getElementById("searchYear").value.trim();

  filteredResumes = allResumes.filter(r => {
    const matchName   = !name   || r.name.toLowerCase().includes(name);
    const matchSkill  = !skill  || (r.skills || []).some(s => s.toLowerCase().includes(skill));
    const matchBranch = !branch || r.branch.toLowerCase().includes(branch);
    const matchYear   = !year   || r.year === year;
    return matchName && matchSkill && matchBranch && matchYear;
  });

  renderCards(filteredResumes);
  updateCount(filteredResumes.length);
}

// ── Clear filters ────────────────────────────────────────────────────────────
function clearFilters() {
  ["searchName", "searchSkill", "searchBranch", "searchYear"].forEach(id => {
    document.getElementById(id).value = "";
  });
  showingShortlist = false;
  filteredResumes  = allResumes;
  renderCards(allResumes);
  updateCount(allResumes.length);
}

// ── Toggle shortlist view ────────────────────────────────────────────────────
function toggleShortlistView() {
  if (showingShortlist) {
    showingShortlist = false;
    renderCards(filteredResumes);
    updateCount(filteredResumes.length);
    showToast("Showing all candidates", "info");
  } else {
    showingShortlist = true;
    const sl = allResumes.filter(r => isShortlisted(r.email));
    renderCards(sl);
    updateCount(sl.length);
    showToast(`Showing ${sl.length} shortlisted candidate(s)`, "info");
  }
}

// ── Shortlist button handler ─────────────────────────────────────────────────
function handleShortlist(email, btn) {
  const added = toggleShortlist(email);
  const card  = btn.closest(".resume-card");
  btn.textContent = added ? "⭐" : "☆";
  btn.classList.toggle("active", added);
  card.classList.toggle("shortlisted", added);
  btn.title = added ? "Remove from shortlist" : "Add to shortlist";
  updateShortlistCount();
  showToast(added ? "Added to shortlist ⭐" : "Removed from shortlist", added ? "info" : "success");
}

// ── Delete handler ───────────────────────────────────────────────────────────
async function handleDelete(email, btn) {
  if (!confirm("Delete this resume permanently?")) return;

  try {
    const res = await fetch(`${API_BASE}/resume/${encodeURIComponent(email)}`, {
      method: "DELETE",
    });

    if (!res.ok) throw new Error();

    // Remove from local arrays
    allResumes      = allResumes.filter(r => r.email !== email);
    filteredResumes = filteredResumes.filter(r => r.email !== email);

    // Animate card out
    const card = btn.closest(".resume-card");
    card.style.transition = "opacity .3s, transform .3s";
    card.style.opacity    = "0";
    card.style.transform  = "scale(.95)";
    setTimeout(() => {
      card.remove();
      updateCount(filteredResumes.length);
    }, 300);

    showToast("Resume deleted.", "success");
  } catch {
    showToast("Could not delete. Backend error.", "error");
  }
}

// ── Helper: update displayed count ──────────────────────────────────────────
function updateCount(n) {
  const el = document.getElementById("countDisplay");
  if (el) el.textContent = n;
}

function updateShortlistCount() {
  const el = document.getElementById("shortlistCountDisplay");
  if (el) el.textContent = getShortlist().length;
}
