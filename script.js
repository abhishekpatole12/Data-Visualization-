"use strict";

const months = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];
const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD"
});

const rows = document.getElementById("budget-rows");
const incomeTotal = document.getElementById("total-income");
const expenseTotal = document.getElementById("total-expenses");
const balanceTotal = document.getElementById("net-balance");
const chartCanvas = document.getElementById("budget-chart");
const chartError = document.getElementById("chart-error");
const usernameForm = document.getElementById("username-form");
const usernameInput = document.getElementById("username");
const usernameStatus = document.getElementById("username-status");
const expenseFiles = document.getElementById("expense-files");
const fileStatus = document.getElementById("file-status");
let budgetChart;

function createRows() {
  rows.innerHTML = months.map((month, index) => `
    <tr>
      <td>${month}</td>
      <td>
        <label class="amount-field">
          <span aria-hidden="true">$</span>
          <input type="number" min="0" step="0.01" inputmode="decimal" value="0" data-month="${index}" data-kind="income" aria-label="${month} income in US dollars">
        </label>
      </td>
      <td>
        <label class="amount-field">
          <span aria-hidden="true">$</span>
          <input type="number" min="0" step="0.01" inputmode="decimal" value="0" data-month="${index}" data-kind="expenses" aria-label="${month} expenses in US dollars">
        </label>
      </td>
    </tr>
  `).join("");
}

function getAmounts(kind) {
  return months.map((_, index) => {
    const input = rows.querySelector(`input[data-month="${index}"][data-kind="${kind}"]`);
    const amount = Number(input.value);
    return Number.isFinite(amount) && amount >= 0 ? amount : 0;
  });
}

function updateTotals(income, expenses) {
  const totalIncome = income.reduce((sum, amount) => sum + amount, 0);
  const totalExpenses = expenses.reduce((sum, amount) => sum + amount, 0);
  const netBalance = totalIncome - totalExpenses;

  incomeTotal.textContent = money.format(totalIncome);
  expenseTotal.textContent = money.format(totalExpenses);
  balanceTotal.textContent = money.format(netBalance);
  balanceTotal.style.color = netBalance < 0 ? "#c76d3b" : "#17231e";
}

function updateChart(income, expenses) {
  if (!window.Chart) {
    chartCanvas.hidden = true;
    chartError.hidden = false;
    return;
  }

  if (!budgetChart) {
    budgetChart = new Chart(chartCanvas, {
      type: "bar",
      data: {
        labels: months,
        datasets: [
          {
            label: "Income",
            data: income,
            backgroundColor: "#3d9b6b",
            borderRadius: 5,
            maxBarThickness: 28
          },
          {
            label: "Expenses",
            data: expenses,
            backgroundColor: "#eda274",
            borderRadius: 5,
            maxBarThickness: 28
          }
        ]
      },
      options: {
        maintainAspectRatio: false,
        responsive: true,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: {
            position: "top",
            align: "end",
            labels: { usePointStyle: true, pointStyle: "circle", boxWidth: 8, boxHeight: 8 }
          },
          tooltip: {
            callbacks: {
              label(context) {
                return `${context.dataset.label}: ${money.format(context.parsed.y)}`;
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: "#748078", maxRotation: 0, autoSkip: true }
          },
          y: {
            beginAtZero: true,
            grid: { color: "#edf1ee" },
            ticks: {
              color: "#748078",
              callback(value) {
                return money.format(value);
              }
            }
          }
        }
      }
    });
    return;
  }

  budgetChart.data.datasets[0].data = income;
  budgetChart.data.datasets[1].data = expenses;
  budgetChart.update();
}

function refreshBudget() {
  const income = getAmounts("income");
  const expenses = getAmounts("expenses");
  updateTotals(income, expenses);
  updateChart(income, expenses);
}

function activateTab(tab) {
  const isData = tab.id === "data-tab";
  document.getElementById("data-tab").setAttribute("aria-selected", String(isData));
  document.getElementById("data-tab").tabIndex = isData ? 0 : -1;
  document.getElementById("chart-tab").setAttribute("aria-selected", String(!isData));
  document.getElementById("chart-tab").tabIndex = isData ? -1 : 0;
  document.getElementById("data-panel").hidden = !isData;
  document.getElementById("chart-panel").hidden = isData;
}

createRows();
refreshBudget();

rows.addEventListener("input", refreshBudget);
document.querySelectorAll('[role="tab"]').forEach((tab) => {
  tab.addEventListener("click", () => activateTab(tab));
  tab.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const nextTab = tab.id === "data-tab"
        ? document.getElementById("chart-tab")
        : document.getElementById("data-tab");
      activateTab(nextTab);
      nextTab.focus();
    }
  });
});

usernameForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!usernameInput.checkValidity()) {
    usernameInput.reportValidity();
    return;
  }
  usernameStatus.textContent = "Username meets the requirements.";
});

usernameInput.addEventListener("input", () => {
  usernameStatus.textContent = "";
});

document.getElementById("upload-expense-files").addEventListener("click", () => {
  expenseFiles.click();
});

expenseFiles.addEventListener("change", () => {
  const allowedExtensions = /\.(csv|pdf|xls|xlsx)$/i;
  const selectedFiles = Array.from(expenseFiles.files);
  const invalidFile = selectedFiles.find((file) => !allowedExtensions.test(file.name));

  if (invalidFile) {
    fileStatus.textContent = "Choose CSV, PDF, or Excel files only.";
    expenseFiles.value = "";
    return;
  }

  fileStatus.textContent = selectedFiles.length
    ? `${selectedFiles.length} file${selectedFiles.length === 1 ? "" : "s"} selected: ${selectedFiles.map((file) => file.name).join(", ")}`
    : "";
});

document.getElementById("download-chart").addEventListener("click", () => {
  if (!budgetChart) {
    chartError.hidden = false;
    return;
  }

  const downloadLink = document.createElement("a");
  downloadLink.href = budgetChart.toBase64Image("image/png", 1);
  downloadLink.download = "bucks2bar-chart.png";
  downloadLink.click();
});
