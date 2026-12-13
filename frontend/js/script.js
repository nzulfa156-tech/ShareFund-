const API = "http://localhost:3000/api";

let currentUser = JSON.parse(localStorage.getItem("sharefundUser")) || null;
let selectedGroup = null;
let incomeExpenseChart = null;
let balanceTrendChart = null;

// FORMAT RUPIAH
function formatRupiah(amount) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(Number(amount) || 0);
}

// MEMUAT CHART.JS
function loadChartLibrary() {
  if (window.Chart) return Promise.resolve();
  if (window.chartJsPromise) return window.chartJsPromise;

  window.chartJsPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/chart.js";
    script.onload = resolve;
    script.onerror = () => {
      window.chartJsPromise = null;
      reject(new Error("Chart.js gagal dimuat."));
    };
    document.head.appendChild(script);
  });

  return window.chartJsPromise;
}

// GRAFIK KEUANGAN
async function renderTransactionCharts(transactions) {
  const section = document.getElementById("transactionCharts");
  if (!section) return;

  if (incomeExpenseChart) {
    incomeExpenseChart.destroy();
    incomeExpenseChart = null;
  }

  if (balanceTrendChart) {
    balanceTrendChart.destroy();
    balanceTrendChart = null;
  }

  const totalIncome = transactions
    .filter(t => t.transaction_type === "income")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const totalExpense = transactions
    .filter(t => t.transaction_type === "expense")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  section.innerHTML = `
    <div class="chart-heading">
      <div>
        <span class="chart-eyebrow">FINANCIAL OVERVIEW</span>
        <h3>Statistik Keuangan</h3>
        <p>Ringkasan aktivitas keuangan grup kamu.</p>
      </div>
    </div>

    <div class="chart-summary-grid">
      <div class="chart-summary income-box">
        <div class="chart-summary-top">
          <span>Total Pemasukan</span>
          <span class="chart-icon">↗</span>
        </div>
        <h3>${formatRupiah(totalIncome)}</h3>
        <small>Akumulasi seluruh pemasukan</small>
      </div>

      <div class="chart-summary expense-box">
        <div class="chart-summary-top">
          <span>Total Pengeluaran</span>
          <span class="chart-icon">↘</span>
        </div>
        <h3>${formatRupiah(totalExpense)}</h3>
        <small>Akumulasi seluruh pengeluaran</small>
      </div>
    </div>

    <div class="chart-grid">
      <div class="chart-card">
        <div class="chart-card-heading">
          <div>
            <h4>Arus Kas Bulanan</h4>
            <p>Perbandingan uang masuk dan keluar</p>
          </div>
          <span class="chart-label">Bulanan</span>
        </div>
        <div class="chart-canvas">
          <canvas id="incomeExpenseCanvas"></canvas>
        </div>
      </div>

      <div class="chart-card">
        <div class="chart-card-heading">
          <div>
            <h4>Pertumbuhan Tabungan</h4>
            <p>Perkembangan saldo dari waktu ke waktu</p>
          </div>
          <span class="chart-label">Saldo</span>
        </div>
        <div class="chart-canvas">
          <canvas id="balanceTrendCanvas"></canvas>
        </div>
      </div>
    </div>
  `;

  if (transactions.length === 0) {
    section.querySelector(".chart-grid").innerHTML = `
      <div class="chart-empty">
        Belum ada transaksi. Grafik akan muncul setelah kamu mencatat transaksi.
      </div>
    `;
    return;
  }

  try {
    await loadChartLibrary();
  } catch (error) {
    console.error(error);
    section.querySelector(".chart-grid").innerHTML = `
      <div class="chart-empty">
        Grafik belum dapat dimuat. Periksa koneksi internet kamu.
        Riwayat transaksi tetap bisa digunakan.
      </div>
    `;
    return;
  }

  const sorted = [...transactions].sort(
    (a, b) => new Date(a.transaction_date) - new Date(b.transaction_date)
  );

  const monthly = {};

  sorted.forEach(t => {
    const date = new Date(t.transaction_date);
    if (isNaN(date.getTime())) return;

    const key = `${date.getFullYear()}-${String(
      date.getMonth() + 1
    ).padStart(2, "0")}`;

    if (!monthly[key]) {
      monthly[key] = { income: 0, expense: 0 };
    }

    if (t.transaction_type === "income") {
      monthly[key].income += Number(t.amount);
    } else if (t.transaction_type === "expense") {
      monthly[key].expense += Number(t.amount);
    }
  });

  const months = Object.keys(monthly).sort();

  const labels = months.map(key => {
    const [year, month] = key.split("-");
    return new Date(Number(year), Number(month) - 1)
      .toLocaleDateString("id-ID", {
        month: "short",
        year: "numeric"
      });
  });

  const incomeData = months.map(key => monthly[key].income);
  const expenseData = months.map(key => monthly[key].expense);

  let runningBalance = 0;
  const balanceData = months.map(key => {
    runningBalance += monthly[key].income - monthly[key].expense;
    return runningBalance;
  });

  // GRAFIK ARUS KAS
  incomeExpenseChart = new Chart(
    document.getElementById("incomeExpenseCanvas"),
    {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: "Pemasukan",
            data: incomeData,
            backgroundColor: "#789b82",
            borderRadius: 7,
            borderSkipped: false,
            barPercentage: 0.58
          },
          {
            label: "Pengeluaran",
            data: expenseData,
            backgroundColor: "#d99a8e",
            borderRadius: 7,
            borderSkipped: false,
            barPercentage: 0.58
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          intersect: false,
          mode: "index"
        },
        plugins: {
          legend: {
            position: "bottom",
            labels: {
              usePointStyle: true,
              pointStyle: "circle",
              padding: 20,
              color: "#68766c",
              font: { size: 11 }
            }
          },
          tooltip: {
            callbacks: {
              label: context =>
                context.dataset.label + ": " + formatRupiah(context.raw)
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: "#89958c" }
          },
          y: {
            beginAtZero: true,
            grid: { color: "#edf1ed" },
            ticks: {
              color: "#89958c",
              callback: value => {
                if (value >= 1000000) return "Rp" + (value / 1000000) + " jt";
                if (value >= 1000) return "Rp" + (value / 1000) + " rb";
                return "Rp" + value;
              }
            }
          }
        }
      }
    }
  );

  // GRAFIK PERTUMBUHAN SALDO
  balanceTrendChart = new Chart(
    document.getElementById("balanceTrendCanvas"),
    {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label: "Saldo Tabungan",
            data: balanceData,
            borderColor: "#648c70",
            backgroundColor: "rgba(120, 155, 130, 0.16)",
            fill: true,
            tension: 0.4,
            borderWidth: 3,
            pointRadius: 4,
            pointHoverRadius: 7,
            pointBackgroundColor: "#648c70",
            pointBorderColor: "#ffffff",
            pointBorderWidth: 2
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: "bottom",
            labels: {
              usePointStyle: true,
              pointStyle: "circle",
              padding: 20,
              color: "#68766c",
              font: { size: 11 }
            }
          },
          tooltip: {
            callbacks: {
              label: context =>
                "Saldo: " + formatRupiah(context.raw)
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: "#89958c" }
          },
          y: {
            grid: { color: "#edf1ed" },
            ticks: {
              color: "#89958c",
              callback: value => {
                if (value >= 1000000) return "Rp" + (value / 1000000) + " jt";
                if (value >= 1000) return "Rp" + (value / 1000) + " rb";
                return "Rp" + value;
              }
            }
          }
        }
      }
    }
  );
}

// LOGIN
function showLogin() {
  const modal = document.getElementById("authModal");
  modal.style.display = "flex";

  document.getElementById("modalTitle").textContent = "Masuk ke ShareFund";
  document.getElementById("modalDescription").textContent =
    "Silakan masuk ke akun kamu.";
  document.getElementById("nameGroup").style.display = "none";
  document.getElementById("name").required = false;
  document.getElementById("submitBtn").textContent = "Masuk";

  document.getElementById("switchText").innerHTML =
    'Belum punya akun? <a href="#" onclick="showRegister(); return false;">Daftar sekarang</a>';
}

// REGISTER
function showRegister() {
  const modal = document.getElementById("authModal");
  modal.style.display = "flex";

  document.getElementById("modalTitle").textContent = "Buat Akun ShareFund";
  document.getElementById("modalDescription").textContent =
    "Daftar untuk mulai menabung bersama.";
  document.getElementById("nameGroup").style.display = "block";
  document.getElementById("name").required = true;
  document.getElementById("submitBtn").textContent = "Daftar";

  document.getElementById("switchText").innerHTML =
    'Sudah punya akun? <a href="#" onclick="showLogin(); return false;">Masuk sekarang</a>';
}

function closeModal() {
  document.getElementById("authModal").style.display = "none";
}

// FORM LOGIN DAN REGISTER
document.getElementById("authForm").addEventListener("submit", async function(event) {
  event.preventDefault();

  const name = document.getElementById("name").value.trim();
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const isRegister =
    document.getElementById("nameGroup").style.display !== "none";

  const data = isRegister
    ? { full_name: name, email, password }
    : { email, password };

  const endpoint = isRegister ? "register" : "login";
  const submitBtn = document.getElementById("submitBtn");

  submitBtn.disabled = true;

  try {
    const response = await fetch(`${API}/auth/${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });

    const result = await response.json();

    if (!response.ok) {
      alert(result.message || "Terjadi kesalahan.");
      return;
    }

    alert(result.message);

    if (!isRegister) {
      currentUser = result.user;
      localStorage.setItem("sharefundUser", JSON.stringify(currentUser));
      closeModal();
      document.getElementById("authForm").reset();
      showDashboard();
    } else {
      document.getElementById("authForm").reset();
      showLogin();
    }
  } catch (error) {
    alert("Tidak dapat terhubung ke server ShareFund.");
    console.error(error);
  } finally {
    submitBtn.disabled = false;
  }
});

// TUTUP MODAL
document.getElementById("authModal").addEventListener("click", function(event) {
  if (event.target === this) closeModal();
});

// DASHBOARD
async function showDashboard() {
  if (!currentUser) return;

  document.getElementById("dashboard").style.display = "block";
  document.getElementById("userName").textContent = currentUser.full_name;

  document.querySelector(".hero").style.display = "none";
  document.querySelector(".features").style.display = "none";
  document.querySelector(".about").style.display = "none";

  await loadGroups();
}

// DAFTAR GRUP
async function loadGroups() {
  try {
    const response = await fetch(`${API}/groups/${currentUser.user_id}`);
    const result = await response.json();

    if (!response.ok) {
      alert(result.message || "Gagal mengambil daftar grup.");
      return;
    }

    const groupList = document.getElementById("groupList");
    groupList.innerHTML = "";

    if (!result.groups || result.groups.length === 0) {
      groupList.innerHTML = "<p>Belum ada grup tabungan.</p>";
      return;
    }

    result.groups.forEach(group => {
      const item = document.createElement("div");
      item.className = "group-item";

      const name = document.createElement("h3");
      name.textContent = group.group_name;

      const purpose = document.createElement("p");
      purpose.textContent = group.purpose || "Tidak ada keterangan";

      const balance = document.createElement("p");
      balance.textContent = "Saldo: " + formatRupiah(group.current_balance);

      const editBtn = document.createElement("button");
      editBtn.textContent = "Edit";
      editBtn.type = "button";
      editBtn.style.cssText =
        "background:#25834c;color:white;padding:10px 18px;border:0;border-radius:8px;cursor:pointer;margin-top:12px;margin-right:10px";

      editBtn.addEventListener("click", event => {
        event.stopPropagation();
        editGroup(group);
      });

      const deleteBtn = document.createElement("button");
      deleteBtn.textContent = "Hapus";
      deleteBtn.type = "button";
      deleteBtn.style.cssText =
        "background:#d9534f;color:white;padding:10px 18px;border:0;border-radius:8px;cursor:pointer;margin-top:12px";

      deleteBtn.addEventListener("click", event => {
        event.stopPropagation();
        deleteGroup(group.group_id);
      });

      item.append(name, purpose, balance, editBtn, deleteBtn);
      item.addEventListener("click", () => openGroup(group));
      groupList.appendChild(item);
    });
  } catch (error) {
    console.error(error);
    alert("Gagal mengambil daftar grup.");
  }
}

// EDIT GRUP
async function editGroup(group) {
  const newName = prompt("Masukkan nama grup baru:", group.group_name);
  if (newName === null) return;

  if (!newName.trim()) {
    alert("Nama grup tidak boleh kosong.");
    return;
  }

  const newPurpose = prompt("Masukkan keterangan grup:", group.purpose || "");
  if (newPurpose === null) return;

  const newTarget = prompt("Masukkan target tabungan baru:", group.target_amount);
  if (newTarget === null) return;

  if (newTarget.trim() === "" || !Number.isFinite(Number(newTarget)) || Number(newTarget) < 0) {
    alert("Target tabungan harus berupa angka nol atau lebih.");
    return;
  }

  try {
    const response = await fetch(`${API}/groups/${group.group_id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        group_name: newName.trim(),
        purpose: newPurpose,
        target_amount: Number(newTarget)
      })
    });

    const result = await response.json();

    if (!response.ok) {
      alert(result.message);
      return;
    }

    alert(result.message);
    await loadGroups();

    if (selectedGroup && selectedGroup.group_id === group.group_id) {
      selectedGroup = result.group;
      await openGroup(result.group);
    }
  } catch (error) {
    console.error(error);
    alert("Gagal mengedit grup.");
  }
}

// HAPUS GRUP
async function deleteGroup(groupId) {
  const confirmation = confirm(
    "Yakin ingin menghapus grup ini? Semua transaksi dan data anggota grup juga akan terhapus."
  );

  if (!confirmation) return;

  try {
    const response = await fetch(`${API}/groups/${groupId}`, {
      method: "DELETE"
    });

    const result = await response.json();

    if (!response.ok) {
      alert(result.message);
      return;
    }

    alert(result.message);

    if (selectedGroup && selectedGroup.group_id === groupId) {
      selectedGroup = null;
      document.getElementById("groupDetail").style.display = "none";
    }

    await loadGroups();
  } catch (error) {
    console.error(error);
    alert("Gagal menghapus grup.");
  }
}

// BUAT GRUP
document.getElementById("groupForm").addEventListener("submit", async function(event) {
  event.preventDefault();

  if (!currentUser) {
    alert("Silakan login terlebih dahulu.");
    return;
  }

  const data = {
    group_name: document.getElementById("groupName").value.trim(),
    purpose: document.getElementById("groupPurpose").value.trim(),
    target_amount: Number(document.getElementById("targetAmount").value),
    creator_id: currentUser.user_id
  };

  try {
    const response = await fetch(`${API}/groups`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });

    const result = await response.json();

    if (!response.ok) {
      alert(result.message);
      return;
    }

    alert(result.message);
    this.reset();
    await loadGroups();
  } catch (error) {
    console.error(error);
    alert("Gagal membuat grup.");
  }
});

// BUKA DETAIL GRUP
async function openGroup(group) {
  selectedGroup = group;

  document.getElementById("groupDetail").style.display = "block";
  document.getElementById("selectedGroupName").textContent = group.group_name;

  await loadGroupBalance();
  await loadTransactions();

  document.getElementById("groupDetail").scrollIntoView({
    behavior: "smooth"
  });
}

// SALDO GRUP
async function loadGroupBalance() {
  const response = await fetch(`${API}/groups/${currentUser.user_id}`);
  const result = await response.json();

  if (!response.ok) {
    alert(result.message || "Gagal mengambil saldo grup.");
    return;
  }

  const group = result.groups.find(
    item => item.group_id === selectedGroup.group_id
  );

  if (!group) return;

  selectedGroup = group;

  const balance = Number(group.current_balance);
  const target = Number(group.target_amount);

  const percentage = target > 0
    ? Math.min((balance / target) * 100, 100)
    : 0;

  document.getElementById("groupTarget").textContent = formatRupiah(target);
  document.getElementById("groupBalance").textContent = formatRupiah(balance);
  document.getElementById("groupProgress").style.width = percentage + "%";
  document.getElementById("progressText").textContent =
    percentage.toFixed(1) + "% dari target";
}

// TAMBAH TRANSAKSI
document.getElementById("transactionForm").addEventListener("submit", async function(event) {
  event.preventDefault();

  if (!selectedGroup) {
    alert("Pilih grup terlebih dahulu.");
    return;
  }

  const data = {
    group_id: selectedGroup.group_id,
    user_id: currentUser.user_id,
    transaction_type: document.getElementById("transactionType").value,
    amount: Number(document.getElementById("transactionAmount").value),
    description: document.getElementById("transactionDescription").value.trim()
  };

  try {
    const response = await fetch(`${API}/transactions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });

    const result = await response.json();

    if (!response.ok) {
      alert(result.message);
      return;
    }

    alert(result.message);
    this.reset();

    await loadGroupBalance();
    await loadGroups();
    await loadTransactions();
  } catch (error) {
    console.error(error);
    alert("Gagal menyimpan transaksi.");
  }
});

// RIWAYAT, RINGKASAN, DAN GRAFIK
async function loadTransactions() {
  try {
    const response = await fetch(
      `${API}/transactions/${selectedGroup.group_id}`
    );

    const result = await response.json();

    if (!response.ok) {
      alert(result.message || "Gagal mengambil transaksi.");
      return;
    }

    const list = document.getElementById("transactionList");
    list.innerHTML = "";

    const transactions = result.transactions || [];

    let summary = document.getElementById("transactionSummary");

    if (!summary) {
      summary = document.createElement("div");
      summary.id = "transactionSummary";
      list.parentNode.insertBefore(summary, list);
    }

    let chartSection = document.getElementById("transactionCharts");

    if (!chartSection) {
      chartSection = document.createElement("div");
      chartSection.id = "transactionCharts";
      summary.insertAdjacentElement("afterend", chartSection);
    }

    const totalIncome = transactions
      .filter(t => t.transaction_type === "income")
      .reduce((sum, t) => sum + Number(t.amount), 0);

    const totalExpense = transactions
      .filter(t => t.transaction_type === "expense")
      .reduce((sum, t) => sum + Number(t.amount), 0);

    summary.innerHTML = `
      <div class="summary-card income-summary">
        <p>Total Pemasukan</p>
        <h3>${formatRupiah(totalIncome)}</h3>
      </div>
      <div class="summary-card expense-summary">
        <p>Total Pengeluaran</p>
        <h3>${formatRupiah(totalExpense)}</h3>
      </div>
    `;

    // Grafik tidak boleh menghalangi tampilan riwayat transaksi
    await renderTransactionCharts(transactions);

    if (transactions.length === 0) {
      list.innerHTML = "<p>Belum ada transaksi.</p>";
      return;
    }

    transactions.forEach(transaction => {
      const item = document.createElement("div");
      item.className = "transaction-item";

      const info = document.createElement("div");

      const title = document.createElement("strong");
      title.textContent = transaction.transaction_type === "income"
        ? "Pemasukan"
        : "Pengeluaran";

      const description = document.createElement("p");
      description.textContent = transaction.description || "-";

      info.append(title, description);

      const amount = document.createElement("span");
      amount.className = transaction.transaction_type === "income"
        ? "transaction-income"
        : "transaction-expense";

      amount.textContent =
        (transaction.transaction_type === "income" ? "+ " : "- ") +
        formatRupiah(transaction.amount);

      const editBtn = document.createElement("button");
      editBtn.textContent = "Edit";
      editBtn.type = "button";
      editBtn.style.cssText =
        "background:#25834c;color:white;padding:9px 12px;border-radius:8px";

      editBtn.addEventListener("click", () => editTransaction(transaction));

      const deleteBtn = document.createElement("button");
      deleteBtn.textContent = "Hapus";
      deleteBtn.type = "button";
      deleteBtn.style.cssText =
        "background:#d9534f;color:white;padding:9px 12px;border-radius:8px";

      deleteBtn.addEventListener("click", () => {
        deleteTransaction(transaction.transaction_id);
      });

      item.append(info, amount, editBtn, deleteBtn);
      list.appendChild(item);
    });
  } catch (error) {
    console.error(error);
    alert("Gagal mengambil riwayat transaksi.");
  }
}

// HAPUS TRANSAKSI
async function deleteTransaction(transactionId) {
  const confirmation = confirm("Yakin ingin menghapus transaksi ini?");
  if (!confirmation) return;

  try {
    const response = await fetch(`${API}/transactions/${transactionId}`, {
      method: "DELETE"
    });

    const result = await response.json();

    if (!response.ok) {
      alert(result.message);
      return;
    }

    alert(result.message);
    await loadGroupBalance();
    await loadGroups();
    await loadTransactions();
  } catch (error) {
    console.error(error);
    alert("Gagal menghapus transaksi.");
  }
}

// EDIT TRANSAKSI
async function editTransaction(transaction) {
  const newType = prompt(
    "Jenis transaksi (income = pemasukan / expense = pengeluaran):",
    transaction.transaction_type
  );

  if (newType === null) return;

  const normalizedType = newType.trim().toLowerCase();

  if (!["income", "expense"].includes(normalizedType)) {
    alert("Jenis transaksi harus income atau expense.");
    return;
  }

  const newAmount = prompt("Masukkan nominal transaksi:", transaction.amount);
  if (newAmount === null) return;

  if (newAmount.trim() === "" || !Number.isFinite(Number(newAmount)) || Number(newAmount) <= 0) {
    alert("Nominal harus berupa angka lebih dari nol.");
    return;
  }

  const newDescription = prompt(
    "Masukkan keterangan transaksi:",
    transaction.description || ""
  );

  if (newDescription === null) return;

  try {
    const response = await fetch(
      `${API}/transactions/${transaction.transaction_id}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transaction_type: normalizedType,
          amount: Number(newAmount),
          description: newDescription
        })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      alert(result.message);
      return;
    }

    alert(result.message);
    await loadGroupBalance();
    await loadGroups();
    await loadTransactions();
  } catch (error) {
    console.error(error);
    alert("Gagal mengedit transaksi.");
  }
}

// LOGOUT
function logout() {
  localStorage.removeItem("sharefundUser");

  currentUser = null;
  selectedGroup = null;

  document.getElementById("dashboard").style.display = "none";

  document.querySelector(".hero").style.display = "flex";
  document.querySelector(".features").style.display = "block";
  document.querySelector(".about").style.display = "block";

  document.getElementById("groupDetail").style.display = "none";

  if (incomeExpenseChart) incomeExpenseChart.destroy();
  if (balanceTrendChart) balanceTrendChart.destroy();

  incomeExpenseChart = null;
  balanceTrendChart = null;

  alert("Kamu berhasil keluar dari ShareFund.");
}

// OTOMATIS TAMPILKAN DASHBOARD
if (currentUser) {
  showDashboard();
}



/* =========================================
   SHAREFUND - DARK MODE & ACHIEVEMENTS
========================================= */

// 1. DARK MODE
function setupDarkMode() {
  const navbar = document.querySelector(".navbar");
  if (!navbar) return;

  let themeButton = document.getElementById("themeToggle");

  if (!themeButton) {
    themeButton = document.createElement("button");
    themeButton.id = "themeToggle";
    themeButton.className = "theme-toggle";
    themeButton.type = "button";
    themeButton.title = "Ganti tema";
    navbar.appendChild(themeButton);
  }

  function applyTheme() {
    const isDark = localStorage.getItem("sharefundTheme") === "dark";

    document.body.classList.toggle("dark-mode", isDark);
    themeButton.textContent = isDark ? "☀️" : "🌙";
    themeButton.title = isDark ? "Gunakan mode terang" : "Gunakan mode gelap";
  }

  themeButton.addEventListener("click", () => {
    const isDark = document.body.classList.toggle("dark-mode");

    localStorage.setItem("sharefundTheme", isDark ? "dark" : "light");
    applyTheme();
  });

  applyTheme();
}


// 2. PROGRESS TABUNGAN
function updateSavingsProgress() {
  const groupDetail = document.getElementById("groupDetail");
  const balanceElement = document.getElementById("groupBalance");
  const targetElement = document.getElementById("groupTarget");
  const progressElement = document.getElementById("groupProgress");
  const progressText = document.getElementById("progressText");

  if (
    !groupDetail ||
    !balanceElement ||
    !targetElement ||
    !progressElement
  ) return;

  let balance = Number(
    balanceElement.textContent.replace(/[^\d]/g, "")
  );

  let target = Number(
    targetElement.textContent.replace(/[^\d]/g, "")
  );

  if (!Number.isFinite(balance)) balance = 0;
  if (!Number.isFinite(target)) target = 0;

  const percentage = target > 0
    ? Math.min((balance / target) * 100, 100)
    : 0;

  let progressCard = document.getElementById("savingsProgressCard");

  if (!progressCard) {
    progressCard = document.createElement("div");
    progressCard.id = "savingsProgressCard";
    progressCard.className = "savings-progress-card";

    const progressContainer = progressElement.parentElement;

    if (progressContainer) {
      progressContainer.insertAdjacentElement("afterend", progressCard);
    }
  }

  progressCard.innerHTML = `
    <p class="progress-title">PROGRESS TABUNGAN</p>
    <div class="progress-percentage">${percentage.toFixed(1)}%</div>
    <div class="progress">
      <div style="width: ${percentage}%"></div>
    </div>
    <p class="progress-caption">
      ${
        target <= 0
          ? "Belum ada target tabungan yang ditentukan."
          : percentage >= 100
            ? "Selamat! Target tabungan sudah tercapai."
            : `Kurang ${formatRupiah(Math.max(target - balance, 0))} lagi untuk mencapai target.`
      }
    </p>
  `;

  if (progressText) {
    progressText.textContent = target > 0
      ? `${percentage.toFixed(1)}% dari target tabungan`
      : "Tentukan target untuk melihat progres tabungan.";
  }
}


// 3. ACHIEVEMENT / BADGE
function updateAchievements() {
  const groupDetail = document.getElementById("groupDetail");
  const transactionList = document.getElementById("transactionList");

  if (!groupDetail || !transactionList) return;

  const transactionItems = transactionList.querySelectorAll(".transaction-item");

  let incomeCount = 0;

  transactionItems.forEach((item) => {
    if (item.querySelector(".transaction-income")) {
      incomeCount++;
    }
  });

  const balanceElement = document.getElementById("groupBalance");
  const targetElement = document.getElementById("groupTarget");

  const balance = balanceElement
    ? Number(balanceElement.textContent.replace(/[^\d]/g, "")) || 0
    : 0;

  const target = targetElement
    ? Number(targetElement.textContent.replace(/[^\d]/g, "")) || 0
    : 0;

  const targetReached = target > 0 && balance >= target;

  let achievementSection = document.getElementById("achievementSection");

  if (!achievementSection) {
    achievementSection = document.createElement("div");
    achievementSection.id = "achievementSection";
    achievementSection.className = "achievement-section";

    const progressCard = document.getElementById("savingsProgressCard");

    if (progressCard) {
      progressCard.insertAdjacentElement("afterend", achievementSection);
    } else {
      transactionList.insertAdjacentElement("beforebegin", achievementSection);
    }
  }

  const achievements = [
    {
      icon: "🌱",
      title: "Langkah Pertama",
      description: "Berhasil mencatat pemasukan pertama.",
      unlocked: incomeCount >= 1
    },
    {
      icon: "💰",
      title: "Rajin Menabung",
      description: "Sudah mencatat 5 pemasukan.",
      unlocked: incomeCount >= 5
    },
    {
      icon: "🏆",
      title: "Target Tercapai",
      description: "Berhasil mencapai target tabungan.",
      unlocked: targetReached
    }
  ];

  const unlockedCount = achievements.filter(item => item.unlocked).length;

  achievementSection.innerHTML = `
    <div class="achievement-heading">
      <span>PENCAPAIAN TABUNGAN</span>
      <h3>Achievement Kamu 🏅</h3>
      <p>${unlockedCount} dari ${achievements.length} badge berhasil dibuka.</p>
    </div>

    <div class="achievement-list">
      ${achievements.map(item => `
        <div class="achievement-item ${item.unlocked ? "" : "locked"}">
          <div class="achievement-icon">${item.icon}</div>
          <div>
            <h4>${item.title}</h4>
            <p>${item.description}</p>
          </div>
        </div>
      `).join("")}
    </div>
  `;
}


// 4. JALANKAN FITUR SAAT HALAMAN DIBUKA
document.addEventListener("DOMContentLoaded", () => {
  setupDarkMode();

  updateSavingsProgress();
  updateAchievements();

  const transactionList = document.getElementById("transactionList");

  if (transactionList) {
    const observer = new MutationObserver(() => {
      updateSavingsProgress();
      updateAchievements();
    });

    observer.observe(transactionList, {
      childList: true,
      subtree: true
    });
  }
});

// Jalankan juga karena script berada di bagian bawah HTML
if (document.readyState !== "loading") {
  setupDarkMode();
  updateSavingsProgress();
  updateAchievements();
}


/* =========================================
   SHAREFUND - SEARCH & FILTER TRANSAKSI
========================================= */

function setupTransactionFilters() {
  const transactionList = document.getElementById("transactionList");

  if (!transactionList || document.getElementById("transactionTools")) return;

  const tools = document.createElement("div");
  tools.id = "transactionTools";
  tools.className = "transaction-tools";

  tools.innerHTML = `
    <input
      type="text"
      id="transactionSearch"
      class="transaction-search"
      placeholder="Cari transaksi..."
    >

    <select id="transactionFilter" class="transaction-filter">
      <option value="all">Semua Transaksi</option>
      <option value="income">Pemasukan</option>
      <option value="expense">Pengeluaran</option>
    </select>
  `;

  transactionList.insertAdjacentElement("beforebegin", tools);

  const searchInput = document.getElementById("transactionSearch");
  const filterSelect = document.getElementById("transactionFilter");

  const applyFilters = () => {
    const keyword = searchInput.value.toLowerCase().trim();
    const selectedType = filterSelect.value;

    const items = transactionList.querySelectorAll(".transaction-item");
    let visibleCount = 0;

    items.forEach((item) => {
      const text = item.textContent.toLowerCase();

      const isIncome = !!item.querySelector(".transaction-income");
      const isExpense = !!item.querySelector(".transaction-expense");

      const matchesSearch = text.includes(keyword);

      const matchesType =
        selectedType === "all" ||
        (selectedType === "income" && isIncome) ||
        (selectedType === "expense" && isExpense);

      const isVisible = matchesSearch && matchesType;

      item.style.display = isVisible ? "" : "none";

      if (isVisible) visibleCount++;
    });

    let emptyMessage = document.getElementById("transactionFilterEmpty");

    if (!emptyMessage) {
      emptyMessage = document.createElement("p");
      emptyMessage.id = "transactionFilterEmpty";
      emptyMessage.className = "transaction-empty-filter";
      emptyMessage.textContent = "Transaksi tidak ditemukan.";
      transactionList.appendChild(emptyMessage);
    }

    emptyMessage.style.display =
      items.length > 0 && visibleCount === 0 ? "block" : "none";
  };

  searchInput.addEventListener("input", applyFilters);
  filterSelect.addEventListener("change", applyFilters);

  const observer = new MutationObserver(() => {
    applyFilters();
  });

  observer.observe(transactionList, {
    childList: true,
    subtree: true
  });

  applyFilters();
}

document.addEventListener("DOMContentLoaded", setupTransactionFilters);

if (document.readyState !== "loading") {
  setupTransactionFilters();
}
