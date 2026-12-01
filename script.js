const STORAGE_KEY = "surgiwatch_ward_patients_v3";

const SCENARIO_PRESETS = {
  normal: {
    hr: 76,
    bp: 120,
    temp: 36.9,
    spo2: 98,
    site: "Normal",
    hrHistory: [74, 75, 76, 75, 77, 76]
  },
  sepsis: {
    hr: 114,
    bp: 102,
    temp: 38.6,
    spo2: 95,
    site: "Mild Redness",
    hrHistory: [84, 89, 95, 102, 109, 114]
  },
  hypoxia: {
    hr: 106,
    bp: 116,
    temp: 37.2,
    spo2: 89,
    site: "Normal",
    hrHistory: [82, 86, 91, 97, 102, 106]
  },
  wound: {
    hr: 94,
    bp: 118,
    temp: 38.1,
    spo2: 97,
    site: "Pus/Discharge",
    hrHistory: [78, 81, 85, 89, 92, 94]
  }
};

let patients = loadPatients();
let currentPatientId = patients.length > 0 ? patients[0].id : null;
let hrChartInstance = null;

// DOM Elements
const addPatientForm = document.getElementById("addPatientForm");
const newBedInput = document.getElementById("newBedInput");
const newNameInput = document.getElementById("newNameInput");
const newSurgeryInput = document.getElementById("newSurgeryInput");

const clearWardBtn = document.getElementById("clearWardBtn");
const patientListEl = document.getElementById("patientList");
const handoverListEl = document.getElementById("handoverList");
const selectedNameEl = document.getElementById("selectedPatientName");
const selectedSurgeryEl = document.getElementById("selectedPatientSurgery");
const vitalsForm = document.getElementById("vitalsForm");
const simulateBtn = document.getElementById("simulateBtn");
const presetButtons = document.querySelectorAll(".btn-preset");

// Form Inputs
const editPatientNameInput = document.getElementById("editPatientName");
const hrInput = document.getElementById("heartRate");
const bpInput = document.getElementById("systolicBP");
const tempInput = document.getElementById("temperature");
const spo2Input = document.getElementById("spo2");
const siteInput = document.getElementById("surgicalSite");

// Alert Panel Elements
const alertBox = document.getElementById("alertBox");
const alertBadge = document.getElementById("alertBadge");
const alertTitle = document.getElementById("alertTitle");
const escalationTierEl = document.getElementById("escalationTier");
const lastAssessedTimeEl = document.getElementById("lastAssessedTime");
const alertSummary = document.getElementById("alertSummary");
const checklistCounterEl = document.getElementById("checklistCounter");
const checklistEl = document.getElementById("nursingChecklist");

function getCurrentTimeString() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function loadPatients() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch (err) {
    return [];
  }
}

function savePatients() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(patients));
  } catch (err) {
    // Ignore storage errors in restricted browser modes
  }
}

function resetCenterAndAlert() {
  currentPatientId = null;
  selectedNameEl.textContent = "Select or Add a Patient";
  selectedSurgeryEl.textContent = "No patient selected";
  vitalsForm.reset();

  alertBox.className = "alert-box status-stable";
  alertBadge.className = "badge badge-stable";
  alertBadge.textContent = "STABLE";
  escalationTierEl.className = "escalation-pill tier-routine";
  escalationTierEl.textContent = "Escalation: Routine Ward Care";
  lastAssessedTimeEl.textContent = "Assessed: --:--";
  alertTitle.textContent = "No Acute Complications Detected";
  alertSummary.textContent = "Vitals are within acceptable post-operative parameters. Continue routine ward monitoring.";
  checklistEl.innerHTML = `
    <li><input type="checkbox"> <span>Record routine vitals every 4 hours.</span></li>
    <li><input type="checkbox"> <span>Assess pain score and administer prescribed analgesia.</span></li>
    <li><input type="checkbox"> <span>Encourage early ambulation and incentive spirometry.</span></li>
  `;
  updateChecklistCounter();
  updateHeartRateChart([75, 75, 75, 75, 75, 75], "stable");
}

function dischargePatient(id) {
  patients = patients.filter(p => p.id !== id);
  savePatients();

  if (patients.length === 0) {
    renderPatientList();
    resetCenterAndAlert();
    return;
  }

  if (currentPatientId === id) {
    selectPatient(patients[0].id);
  } else {
    renderPatientList();
  }
}

function updateChecklistCounter() {
  const checkboxes = checklistEl.querySelectorAll('input[type="checkbox"]');
  const total = checkboxes.length;
  let checkedCount = 0;

  checkboxes.forEach(box => {
    const li = box.closest("li");
    if (box.checked) {
      checkedCount += 1;
      if (li) li.classList.add("completed");
    } else {
      if (li) li.classList.remove("completed");
    }
  });

  checklistCounterEl.textContent = `${checkedCount} / ${total} completed`;
}

function renderHandoverSummary() {
  const flaggedPatients = patients.filter(p => p.status === "monitor" || p.status === "high");

  if (flaggedPatients.length === 0) {
    handoverListEl.innerHTML = '<p class="empty-state">No elevated-risk patients flagged for handover.</p>';
    return;
  }

  handoverListEl.innerHTML = flaggedPatients
    .map(p => {
      const tierLabel = p.status === "high" ? "STAT Escalation" : "Re-check 30m";
      return `
        <div class="handover-item ${p.status === "high" ? "high" : ""}">
          <strong>${p.bed}: ${p.name}</strong> (${tierLabel})<br>
          <span>${p.alertTitle || "Elevated observation"}</span>
        </div>
      `;
    })
    .join("");
}

function updateHeartRateChart(historyData, status) {
  const ctx = document.getElementById("hrChart").getContext("2d");

  let lineColor = "#16a34a";
  let fillColor = "rgba(22, 163, 74, 0.12)";
  if (status === "monitor") {
    lineColor = "#eab308";
    fillColor = "rgba(234, 179, 8, 0.15)";
  } else if (status === "high") {
    lineColor = "#dc2626";
    fillColor = "rgba(220, 38, 38, 0.15)";
  }

  if (hrChartInstance) {
    hrChartInstance.destroy();
  }

  hrChartInstance = new Chart(ctx, {
    type: "line",
    data: {
      labels: ["-5 hrs", "-4 hrs", "-3 hrs", "-2 hrs", "-1 hr", "Now"],
      datasets: [
        {
          label: "Heart Rate (bpm)",
          data: historyData,
          borderColor: lineColor,
          backgroundColor: fillColor,
          borderWidth: 3,
          pointRadius: 4,
          pointBackgroundColor: lineColor,
          fill: true,
          tension: 0.3
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        y: {
          min: 50,
          max: 150,
          grid: { color: "#e2e8f0" }
        },
        x: {
          grid: { display: false }
        }
      }
    }
  });
}

function renderPatientList() {
  patientListEl.innerHTML = "";

  if (patients.length === 0) {
    patientListEl.innerHTML = '<p class="empty-state">No patients added yet. Use the form above to enter a patient.</p>';
    renderHandoverSummary();
    return;
  }

  patients.forEach(patient => {
    const card = document.createElement("div");
    card.className = `patient-card ${patient.id === currentPatientId ? "active" : ""}`;

    let badgeClass = "badge-stable";
    let badgeText = "Stable";
    if (patient.status === "monitor") { badgeClass = "badge-monitor"; badgeText = "Monitor"; }
    if (patient.status === "high") { badgeClass = "badge-high"; badgeText = "High Risk"; }

    card.innerHTML = `
      <div class="patient-card-top">
        <h3>${patient.bed}: ${patient.name}</h3>
        <div class="patient-card-actions">
          <span class="badge ${badgeClass}">${badgeText}</span>
          <button type="button" class="btn-discharge" title="Discharge patient">Discharge</button>
        </div>
      </div>
      <p>${patient.surgery}</p>
    `;

    const dischargeBtn = card.querySelector(".btn-discharge");
    dischargeBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      dischargePatient(patient.id);
    });

    card.addEventListener("click", () => selectPatient(patient.id));
    patientListEl.appendChild(card);
  });

  renderHandoverSummary();
}

function selectPatient(id) {
  currentPatientId = id;
  const p = patients.find(item => item.id === id);
  if (!p) return;

  selectedNameEl.textContent = `${p.bed}: ${p.name}`;
  selectedSurgeryEl.textContent = p.surgery;

  editPatientNameInput.value = p.name;
  hrInput.value = p.hr;
  bpInput.value = p.bp;
  tempInput.value = p.temp;
  spo2Input.value = p.spo2;
  siteInput.value = p.site;

  renderPatientList();
  evaluateVitals(p.hr, p.bp, p.temp, p.spo2, p.site, false, p.name, p.lastAssessed || null);
}

function evaluateVitals(hr, bp, temp, spo2, site, updateLatestGraphPoint = true, updatedName = null, timestampOverride = null) {
  let status = "stable";
  let badgeText = "STABLE";
  let escalationText = "Escalation: Routine Ward Care";
  let escalationClass = "tier-routine";
  let title = "No Acute Complications Detected";
  let summary = "Vitals are within acceptable post-operative parameters. Continue routine ward monitoring.";
  let steps = [
    "Record routine vitals every 4 hours.",
    "Assess pain score and administer prescribed analgesia.",
    "Encourage early ambulation and incentive spirometry."
  ];

  if (bp < 90 && hr > 110) {
    status = "high";
    badgeText = "HIGH RISK";
    escalationText = "Escalation: STAT Surgical Resident Alert";
    escalationClass = "tier-stat";
    title = "Alert: Internal Bleeding / Hypovolemic Shock";
    summary = `Critical hypotension (BP ${bp} mmHg) paired with tachycardia (HR ${hr} bpm) suggests active post-op bleeding.`;
    steps = [
      "STAT: Page on-call surgical resident immediately.",
      "Place patient in supine position with legs elevated.",
      "Inspect surgical dressing and surgical drains for fresh blood output.",
      "Ensure two large-bore IV cannulas are patent and prepare isotonic IV fluid bolus.",
      "Check latest Hemoglobin/Cross-match status."
    ];
  } else if (temp > 38.0 && hr > 100) {
    status = "high";
    badgeText = "HIGH RISK";
    escalationText = "Escalation: STAT Surgical & Sepsis Team Alert";
    escalationClass = "tier-stat";
    title = "Alert: Suspected Post-Op Sepsis";
    summary = `Fever (${temp}°C) combined with elevated heart rate (${hr} bpm) meets early SIRS/Sepsis warning criteria.`;
    steps = [
      "Initiate Sepsis Bundle and notify surgical team immediately.",
      "Draw 2 sets of blood cultures before starting broad-spectrum IV antibiotics.",
      "Measure serum lactate and monitor hourly urine output.",
      "Repeat vitals every 15 minutes until stabilized."
    ];
  } else if (spo2 < 92) {
    status = "high";
    badgeText = "HIGH RISK";
    escalationText = "Escalation: STAT Duty Doctor / Respiratory Alert";
    escalationClass = "tier-stat";
    title = "Alert: Post-Op Respiratory Distress / Hypoxia";
    summary = `Oxygen saturation dropped to ${spo2}%. Risk of atelectasis, pneumonia, or pulmonary embolism.`;
    steps = [
      "Sit patient upright (High-Fowler's position) to ease breathing.",
      "Administer supplemental oxygen via nasal cannula/face mask to keep SpO₂ > 94%.",
      "Auscultate lung bases and check respiratory rate.",
      "Alert duty doctor for urgent chest evaluation / ABG."
    ];
  } else if (site === "Pus/Discharge") {
    status = "high";
    badgeText = "HIGH RISK";
    escalationText = "Escalation: STAT Surgical Wound Review";
    escalationClass = "tier-stat";
    title = "Alert: Surgical Site Infection (SSI)";
    summary = "Purulent discharge observed at incision site. High likelihood of localized wound infection.";
    steps = [
      "Collect a sterile wound swab for culture and sensitivity.",
      "Inform surgeon for wound inspection and possible suture removal/drainage.",
      "Apply sterile dressing using strict aseptic technique.",
      "Monitor temperature every 2 hours for systemic spread."
    ];
  } else if (site === "Mild Redness" || temp > 37.6 || hr > 95 || spo2 < 95) {
    status = "monitor";
    badgeText = "MONITOR";
    escalationText = "Escalation: Notify Charge Nurse / Re-check in 30 Min";
    escalationClass = "tier-monitor";
    title = "Early Warning: Borderline Vitals / Local Inflammation";
    summary = "Minor deviation from baseline detected. Increased observation frequency recommended.";
    steps = [
      "Re-check vitals in 30 minutes to observe trend.",
      "Outline redness border on skin with a surgical marker to track spread.",
      "Encourage deep breathing exercises and hydration."
    ];
  }

  const assessedAt = updateLatestGraphPoint
    ? getCurrentTimeString()
    : (timestampOverride || getCurrentTimeString());

  const currentPatient = patients.find(p => p.id === currentPatientId);
  if (currentPatient) {
    if (updatedName && updatedName.trim()) {
      currentPatient.name = updatedName.trim();
      selectedNameEl.textContent = `${currentPatient.bed}: ${currentPatient.name}`;
    }
    currentPatient.status = status;
    currentPatient.hr = hr;
    currentPatient.bp = bp;
    currentPatient.temp = temp;
    currentPatient.spo2 = spo2;
    currentPatient.site = site;
    currentPatient.alertTitle = title;
    currentPatient.lastAssessed = assessedAt;

    if (updateLatestGraphPoint) {
      currentPatient.hrHistory[currentPatient.hrHistory.length - 1] = hr;
    }

    savePatients();
    renderPatientList();
    updateHeartRateChart(currentPatient.hrHistory, status);
  } else {
    updateHeartRateChart([75, 75, 75, 75, 75, hr], status);
  }

  alertBox.className = `alert-box status-${status}`;
  alertBadge.className = `badge badge-${status}`;
  alertBadge.textContent = badgeText;
  escalationTierEl.className = `escalation-pill ${escalationClass}`;
  escalationTierEl.textContent = escalationText;
  lastAssessedTimeEl.textContent = `Assessed: ${assessedAt}`;
  alertTitle.textContent = title;
  alertSummary.textContent = summary;

  checklistEl.innerHTML = steps
    .map(step => `<li><input type="checkbox"> <span>${step}</span></li>`)
    .join("");

  updateChecklistCounter();
}

checklistEl.addEventListener("change", function (e) {
  if (e.target && e.target.matches('input[type="checkbox"]')) {
    updateChecklistCounter();
  }
});

presetButtons.forEach(btn => {
  btn.addEventListener("click", function () {
    const key = btn.getAttribute("data-preset");
    const preset = SCENARIO_PRESETS[key];
    if (!preset) return;

    const currentPatient = patients.find(p => p.id === currentPatientId);
    if (currentPatient) {
      currentPatient.hrHistory = [...preset.hrHistory];
    }

    hrInput.value = preset.hr;
    bpInput.value = preset.bp;
    tempInput.value = preset.temp;
    spo2Input.value = preset.spo2;
    siteInput.value = preset.site;

    evaluateVitals(
      preset.hr,
      preset.bp,
      preset.temp,
      preset.spo2,
      preset.site,
      true,
      editPatientNameInput.value
    );
  });
});

clearWardBtn.addEventListener("click", function () {
  patients = [];
  savePatients();
  renderPatientList();
  resetCenterAndAlert();
});

addPatientForm.addEventListener("submit", function (e) {
  e.preventDefault();

  const bed = newBedInput.value.trim();
  const name = newNameInput.value.trim();
  const surgery = newSurgeryInput.value.trim();
  if (!bed || !name || !surgery) return;

  const newPatient = {
    id: Date.now(),
    bed,
    name,
    surgery,
    status: "stable",
    hr: 76,
    bp: 118,
    temp: 37.0,
    spo2: 98,
    site: "Normal",
    alertTitle: "No Acute Complications Detected",
    lastAssessed: getCurrentTimeString(),
    hrHistory: [74, 75, 76, 75, 77, 76]
  };

  patients.push(newPatient);
  savePatients();

  newBedInput.value = "";
  newNameInput.value = "";
  newSurgeryInput.value = "";

  selectPatient(newPatient.id);
});

vitalsForm.addEventListener("submit", function (e) {
  e.preventDefault();
  const hr = parseFloat(hrInput.value);
  const bp = parseFloat(bpInput.value);
  const temp = parseFloat(tempInput.value);
  const spo2 = parseFloat(spo2Input.value);
  const site = siteInput.value;
  const updatedName = editPatientNameInput.value;

  evaluateVitals(hr, bp, temp, spo2, site, true, updatedName);
});

simulateBtn.addEventListener("click", function () {
  const currentPatient = patients.find(p => p.id === currentPatientId);
  if (currentPatient) {
    currentPatient.hrHistory = [82, 88, 96, 105, 114, 126];
  }

  hrInput.value = 126;
  bpInput.value = 84;
  tempInput.value = 37.4;
  spo2Input.value = 93;
  siteInput.value = "Normal";

  evaluateVitals(126, 84, 37.4, 93, "Normal", true, editPatientNameInput.value);
});

renderPatientList();
updateChecklistCounter();
if (currentPatientId !== null) {
  selectPatient(currentPatientId);
} else {
  updateHeartRateChart([75, 75, 75, 75, 75, 75], "stable");
}