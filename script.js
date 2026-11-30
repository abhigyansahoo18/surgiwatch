// Mock Patient Data with 6-Hour Heart Rate History
const patients = [
  {
    id: 1,
    bed: "Bed 01",
    name: "Suresh Reddy (54M)",
    surgery: "Emergency Laparotomy (Post-Op Day 1",
    status: "stable",
    hr: 78,
    bp: 118,
    temp: 37.0,
    spo2: 98,
    site: "Normal",
    hrHistory: [74, 75, 76, 79, 77, 78]
  },
  {
    id: 2,
    bed: "Bed 02",
    name: "Ananya Sharma",
    surgery: "Total Knee Replacement (Post-Op Day 2)",
    status: "monitor",
    hr: 96,
    bp: 110,
    temp: 37.8,
    spo2: 94,
    site: "Mild Redness",
    hrHistory: [80, 84, 88, 91, 94, 96]
  },
  {
    id: 3,
    bed: "Bed 03",
    name: "Vikram Patel",
    surgery: "Exploratory Laparotomy (Post-Op Day 1)",
    status: "stable",
    hr: 82,
    bp: 122,
    temp: 36.9,
    spo2: 97,
    site: "Normal",
    hrHistory: [85, 84, 81, 83, 82, 82]
  },
  {
    id: 4,
    bed: "Bed 04",
    name: "Meera Nair",
    surgery: "Cholecystectomy (Post-Op Day 3)",
    status: "stable",
    hr: 74,
    bp: 116,
    temp: 36.8,
    spo2: 99,
    site: "Normal",
    hrHistory: [76, 75, 75, 74, 73, 74]
  }
];

let currentPatientId = 1;
let hrChartInstance = null;

// DOM Elements
const patientListEl = document.getElementById("patientList");
const selectedNameEl = document.getElementById("selectedPatientName");
const selectedSurgeryEl = document.getElementById("selectedPatientSurgery");
const vitalsForm = document.getElementById("vitalsForm");
const simulateBtn = document.getElementById("simulateBtn");

// Inputs
const hrInput = document.getElementById("heartRate");
const bpInput = document.getElementById("systolicBP");
const tempInput = document.getElementById("temperature");
const spo2Input = document.getElementById("spo2");
const siteInput = document.getElementById("surgicalSite");

// Alert Panel Elements
const alertBox = document.getElementById("alertBox");
const alertBadge = document.getElementById("alertBadge");
const alertTitle = document.getElementById("alertTitle");
const alertSummary = document.getElementById("alertSummary");
const checklistEl = document.getElementById("nursingChecklist");

// Render or Update the 6-Hour Heart Rate Line Chart
function updateHeartRateChart(historyData, status) {
  const ctx = document.getElementById("hrChart").getContext("2d");

  // Match line colour to patient's clinical status
  let lineColor = "#16a34a"; // Green (Stable)
  let fillColor = "rgba(22, 163, 74, 0.12)";
  if (status === "monitor") {
    lineColor = "#eab308"; // Yellow (Monitor)
    fillColor = "rgba(234, 179, 8, 0.15)";
  } else if (status === "high") {
    lineColor = "#dc2626"; // Red (High Risk)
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

// Render Left Sidebar Patient Cards
function renderPatientList() {
  patientListEl.innerHTML = "";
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
        <span class="badge ${badgeClass}">${badgeText}</span>
      </div>
      <p>${patient.surgery}</p>
    `;

    card.addEventListener("click", () => selectPatient(patient.id));
    patientListEl.appendChild(card);
  });
}

// Load Selected Patient into Center Form
function selectPatient(id) {
  currentPatientId = id;
  const p = patients.find(item => item.id === id);

  selectedNameEl.textContent = `${p.bed}: ${p.name}`;
  selectedSurgeryEl.textContent = p.surgery;

  hrInput.value = p.hr;
  bpInput.value = p.bp;
  tempInput.value = p.temp;
  spo2Input.value = p.spo2;
  siteInput.value = p.site;

  renderPatientList();
  evaluateVitals(p.hr, p.bp, p.temp, p.spo2, p.site, false);
}

// Clinical Risk Evaluation Logic
function evaluateVitals(hr, bp, temp, spo2, site, updateLatestGraphPoint = true) {
  let status = "stable";
  let badgeText = "STABLE";
  let title = "No Acute Complications Detected";
  let summary = "Vitals are within acceptable post-operative parameters. Continue routine ward monitoring.";
  let steps = [
    "Record routine vitals every 4 hours.",
    "Assess pain score and administer prescribed analgesia.",
    "Encourage early ambulation and incentive spirometry."
  ];

  // 1. Check Hypovolemic Shock / Internal Bleeding
  if (bp < 90 && hr > 110) {
    status = "high";
    badgeText = "HIGH RISK";
    title = "Alert: Internal Bleeding / Hypovolemic Shock";
    summary = `Critical hypotension (BP ${bp} mmHg) paired with tachycardia (HR ${hr} bpm) suggests active post-op bleeding.`;
    steps = [
      "STAT: Page on-call surgical resident immediately.",
      "Place patient in supine position with legs elevated.",
      "Inspect surgical dressing and surgical drains for fresh blood output.",
      "Ensure two large-bore IV cannulas are patent and prepare isotonic IV fluid bolus.",
      "Check latest Hemoglobin/Cross-match status."
    ];
  }
  // 2. Check Suspected Sepsis
  else if (temp > 38.0 && hr > 100) {
    status = "high";
    badgeText = "HIGH RISK";
    title = "Alert: Suspected Post-Op Sepsis";
    summary = `Fever (${temp}°C) combined with elevated heart rate (${hr} bpm) meets early SIRS/Sepsis warning criteria.`;
    steps = [
      "Initiate Sepsis Bundle and notify surgical team immediately.",
      "Draw 2 sets of blood cultures before starting broad-spectrum IV antibiotics.",
      "Measure serum lactate and monitor hourly urine output.",
      "Repeat vitals every 15 minutes until stabilized."
    ];
  }
  // 3. Check Respiratory Distress
  else if (spo2 < 92) {
    status = "high";
    badgeText = "HIGH RISK";
    title = "Alert: Post-Op Respiratory Distress / Hypoxia";
    summary = `Oxygen saturation dropped to ${spo2}%. Risk of atelectasis, pneumonia, or pulmonary embolism.`;
    steps = [
      "Sit patient upright (High-Fowler's position) to ease breathing.",
      "Administer supplemental oxygen via nasal cannula/face mask to keep SpO₂ > 94%.",
      "Auscultate lung bases and check respiratory rate.",
      "Alert duty doctor for urgent chest evaluation / ABG."
    ];
  }
  // 4. Check Surgical Site Infection (SSI)
  else if (site === "Pus/Discharge") {
    status = "high";
    badgeText = "HIGH RISK";
    title = "Alert: Surgical Site Infection (SSI)";
    summary = "Purulent discharge observed at incision site. High likelihood of localized wound infection.";
    steps = [
      "Collect a sterile wound swab for culture and sensitivity.",
      "Inform surgeon for wound inspection and possible suture removal/drainage.",
      "Apply sterile dressing using strict aseptic technique.",
      "Monitor temperature every 2 hours for systemic spread."
    ];
  }
  // 5. Mild Warning / Monitor State
  else if (site === "Mild Redness" || temp > 37.6 || hr > 95 || spo2 < 95) {
    status = "monitor";
    badgeText = "MONITOR";
    title = "Early Warning: Borderline Vitals / Local Inflammation";
    summary = "Minor deviation from baseline detected. Increased observation frequency recommended.";
    steps = [
      "Re-check vitals in 30 minutes to observe trend.",
      "Outline redness border on skin with a surgical marker to track spread.",
      "Encourage deep breathing exercises and hydration."
    ];
  }

  // Update Current Patient Data & Graph
  const currentPatient = patients.find(p => p.id === currentPatientId);
  currentPatient.status = status;
  currentPatient.hr = hr;
  currentPatient.bp = bp;
  currentPatient.temp = temp;
  currentPatient.spo2 = spo2;
  currentPatient.site = site;

  if (updateLatestGraphPoint) {
    currentPatient.hrHistory[currentPatient.hrHistory.length - 1] = hr;
  }

  renderPatientList();
  updateHeartRateChart(currentPatient.hrHistory, status);

  // Update Right Alert Panel UI
  alertBox.className = `alert-box status-${status}`;
  alertBadge.className = `badge badge-${status}`;
  alertBadge.textContent = badgeText;
  alertTitle.textContent = title;
  alertSummary.textContent = summary;

  checklistEl.innerHTML = steps
    .map(step => `<li><input type="checkbox"> <span>${step}</span></li>`)
    .join("");
}

// Form Submit Event
vitalsForm.addEventListener("submit", function (e) {
  e.preventDefault();
  const hr = parseFloat(hrInput.value);
  const bp = parseFloat(bpInput.value);
  const temp = parseFloat(tempInput.value);
  const spo2 = parseFloat(spo2Input.value);
  const site = siteInput.value;

  evaluateVitals(hr, bp, temp, spo2, site, true);
});

// Simulate Emergency Button
simulateBtn.addEventListener("click", function () {
  const currentPatient = patients.find(p => p.id === currentPatientId);
  // Create a rising tachycardia spike over the last 6 hours
  currentPatient.hrHistory = [82, 88, 96, 105, 114, 126];

  hrInput.value = 126;
  bpInput.value = 84;
  tempInput.value = 37.4;
  spo2Input.value = 93;
  siteInput.value = "Normal";

  evaluateVitals(126, 84, 37.4, 93, "Normal", true);
});

// Initialize App on Load
selectPatient(1);