
"use strict";

const MONTHS = [
  "January", "February", "March", "April",
  "May", "June", "July", "August",
  "September", "October", "November", "December"
];

const finances = MONTHS.map(month => ({
  month,
  income: 0,
  expense: 0
}));

const $ = id => document.getElementById(id);

const money = value =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
  }).format(value);

let budgetChart = null;

// Build monthly input rows
function buildRows() {
  $("budget-rows").innerHTML = finances.map((entry, index) => `
    <tr>
      <td>${entry.month}</td>
      <td>
        <label class="amount-field">
          <span>$</span>
          <input type="number" min="0" step="0.01"
            class="income-input"
            data-index="${index}"
            value="${entry.income}"
            aria-label="${entry.month} income">
        </label>
      </td>
      <td>
        <label class="amount-field">
          <span>$</span>
          <input type="number" min="0" step="0.01"
            class="expense-input"
            data-index="${index}"
            value="${entry.expense}"
            aria-label="${entry.month} expenses">
        </label>
      </td>
    </tr>
  `).join("");

  document.querySelectorAll(".income-input").forEach(input => {
    input.addEventListener("input", updateManualValue);
  });

  document.querySelectorAll(".expense-input").forEach(input => {
    input.addEventListener("input", updateManualValue);
  });
}

// Update manually entered amounts
function updateManualValue(event) {
  const index = Number(event.target.dataset.index);
  const value = Number(event.target.value);

  if (event.target.value === "" || !Number.isFinite(value) || value < 0) {
    event.target.setCustomValidity("Enter zero or a positive amount.");
    event.target.reportValidity();
    return;
  }

  event.target.setCustomValidity("");

  if (event.target.classList.contains("income-input")) {
    finances[index].income = value;
  } else {
    finances[index].expense = value;
  }

  updateDashboard();
}

// Calculate annual totals
function updateDashboard() {
  const totalIncome = finances.reduce(
    (sum, entry) => sum + entry.income, 0
  );

  const totalExpenses = finances.reduce(
    (sum, entry) => sum + entry.expense, 0
  );

  const netBalance = totalIncome - totalExpenses;

  $("total-income").textContent = money(totalIncome);
  $("total-expenses").textContent = money(totalExpenses);
  $("net-balance").textContent = money(netBalance);

  updateChart();
}

// CSV parser supporting quoted values
function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = "";
  let insideQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"' && insideQuotes && next === '"') {
      field += '"';
      i++;
    } else if (char === '"') {
      insideQuotes = !insideQuotes;
    } else if (char === "," && !insideQuotes) {
      row.push(field.trim());
      field = "";
    } else if ((char === "\n" || char === "\r") && !insideQuotes) {
      if (char === "\r" && next === "\n") i++;

      row.push(field.trim());

      if (row.some(value => value !== "")) {
        rows.push(row);
      }

      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (field !== "" || row.length) {
    row.push(field.trim());
    if (row.some(value => value !== "")) rows.push(row);
  }

  if (insideQuotes) {
    throw new Error("CSV contains an unclosed quotation mark.");
  }

  return rows;
}

// Convert CSV amount into a number
function parseAmount(value) {
  const cleaned = String(value ?? "")
    .replace(/[$,\s]/g, "")
    .replace(/^\((.*)\)$/, "-$1");

  if (cleaned === "") return 0;

  const number = Number(cleaned);

  if (!Number.isFinite(number) || number < 0) {
    throw new Error("Invalid or negative income/expense value: " + value);
  }

  return number;
}

// Import CSV financial data
async function importCSV(file) {
  const status = $("file-status");
  status.removeAttribute("data-state");

  try {
    if (!file || !file.name.toLowerCase().endsWith(".csv")) {
      throw new Error("Please select a CSV file.");
    }

    status.textContent = "Reading " + file.name + "...";

    const text = await file.text();
    const rows = parseCSV(text);

    if (rows.length < 2) {
      throw new Error("The CSV file has no financial records.");
    }

    const headers = rows[0].map(header =>
      header.trim().toLowerCase().replace(/^\uFEFF/, "")
    );

    const monthCol = headers.indexOf("month");
    const incomeCol = headers.indexOf("income");
    const expenseCol = headers.indexOf("expense");

    if (monthCol < 0 || incomeCol < 0 || expenseCol < 0) {
      throw new Error(
        "CSV must contain month, income and expense columns."
      );
    }

    const imported = new Map();

    for (const row of rows.slice(1)) {
      const month = row[monthCol]?.trim();
      if (!month) continue;

      const index = MONTHS.findIndex(
        item => item.toLowerCase() === month.toLowerCase()
      );

      if (index === -1) {
        throw new Error("Unknown month: " + month);
      }

      if (imported.has(index)) {
        throw new Error("Duplicate month: " + month);
      }

      if (
        row[incomeCol] === undefined ||
        row[expenseCol] === undefined
      ) {
        throw new Error("Missing income or expense for " + month);
      }

      imported.set(index, {
        income: parseAmount(row[incomeCol]),
        expense: parseAmount(row[expenseCol])
      });
    }

    if (imported.size !== 12) {
      throw new Error(
        "Expected 12 months. Found " + imported.size + "."
      );
    }

    // Update dashboard only after successful validation
    for (const [index, values] of imported) {
      finances[index].income = values.income;
      finances[index].expense = values.expense;
    }

    buildRows();
    updateDashboard();

    status.dataset.state = "success";
    status.textContent =
      "Successfully imported " + file.name + " (12 months).";

  } catch (error) {
    status.dataset.state = "error";
    status.textContent = "Import failed: " + error.message;
  }
}

// Chart functionality
function initializeChart() {
  if (typeof Chart === "undefined") {
    $("chart-error").hidden = false;
    return;
  }

  const context = $("budget-chart").getContext("2d");

  budgetChart = new Chart(context, {
    type: "bar",

    data: {
      labels: MONTHS,
      datasets: [
        {
          label: "Income",
          data: finances.map(item => item.income),
          backgroundColor: "#16794c",
          borderRadius: 5
        },
        {
          label: "Expenses",
          data: finances.map(item => item.expense),
          backgroundColor: "#e38b56",
          borderRadius: 5
        }
      ]
    },

    options: {
      responsive: true,
      maintainAspectRatio: false,

      interaction: {
        mode: "index",
        intersect: false
      },

      plugins: {
        legend: {
          position: "top"
        },
        tooltip: {
          callbacks: {
            label: context =>
              context.dataset.label + ": " +
              money(context.raw)
          }
        }
      },

      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            callback: value =>
              "$" + Number(value).toLocaleString("en-US")
          }
        }
      }
    }
  });
}

function updateChart() {
  if (!budgetChart) return;

  budgetChart.data.datasets[0].data =
    finances.map(item => item.income);

  budgetChart.data.datasets[1].data =
    finances.map(item => item.expense);

  budgetChart.update();
}

// Tabs
function initializeTabs() {
  const tabs = [
    { button: $("data-tab"), panel: $("data-panel") },
    { button: $("chart-tab"), panel: $("chart-panel") }
  ];

  tabs.forEach(tab => {
    const selectTab = () => {
      tabs.forEach(item => {
        const selected = item === tab;

        item.button.setAttribute(
          "aria-selected", String(selected)
        );

        item.button.tabIndex = selected ? 0 : -1;
        item.panel.hidden = !selected;
      });

      if (budgetChart) {
        budgetChart.resize();
      }
    };

    tab.button.addEventListener("click", selectTab);
    tab.button.addEventListener("keydown", event => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;

      event.preventDefault();
      const currentIndex = tabs.indexOf(tab);
      const nextIndex = event.key === "ArrowRight"
        ? (currentIndex + 1) % tabs.length
        : (currentIndex - 1 + tabs.length) % tabs.length;

      tabs[nextIndex].button.focus();
      tabs[nextIndex].button.click();
    });
  });
}

// Username validation
$("username-form").addEventListener("submit", event => {
  event.preventDefault();

  const username = $("username").value;

  const valid =
    username.length >= 5 &&
    /[A-Z]/.test(username) &&
    /[0-9]/.test(username) &&
    /[^A-Za-z0-9\s]/.test(username);

  $("username-status").textContent = valid
    ? "Username accepted successfully!"
    : "Please enter a valid username.";
  $("username-status").classList.toggle("error", !valid);
});

// Upload button
$("upload-expense-files").addEventListener("click", () => {
  $("expense-files").click();
});

$("expense-files").addEventListener("change", async event => {
  const files = Array.from(event.target.files);

  if (!files.length) return;

  if (files.length !== 1) {
    $("file-status").textContent =
      "Please select one CSV file at a time.";
    event.target.value = "";
    return;
  }

  await importCSV(files[0]);
  event.target.value = "";
});

// Download chart
$("download-chart").addEventListener("click", () => {
  if (!budgetChart) return;

  const link = document.createElement("a");
  link.download = "Bucks2Bar-financial-chart.png";
  link.href = budgetChart.toBase64Image();
  link.click();
});

// Start application
buildRows();
initializeChart();
initializeTabs();
updateDashboard();
