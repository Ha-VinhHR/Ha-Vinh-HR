const ADMIN_PASS = "havinh2026"; // Đổi mật khẩu bạn muốn tại đây

if (sessionStorage.getItem("havinh_admin_ok") !== "1") {
  const input = prompt("Nhập mật khẩu Admin để truy cập:");
  if (input === ADMIN_PASS) {
    sessionStorage.setItem("havinh_admin_ok", "1");
  } else {
    alert("Sai mật khẩu! Hệ thống sẽ chuyển về trang Đăng ký ca.");
    window.location.href = "dang-ky-ca.html";
  }
}
const RATE_BASE = 25000;
const RATE_MEAL = 30000;
const RATE_NIGHT_OVER8 = 5000;
const RATE_NIGHT_UNDER8 = 3000;

// Dữ liệu mẫu khớp với ảnh sao kê bạn gửi
const DEMO_SHIFTS = [
  { date: "2026-12-20", start: "13:28", end: "20:00", meal: false, nightOver8: true, nightUnder8: false },
  { date: "2026-12-21", start: "13:05", end: "22:30", meal: true, nightOver8: false, nightUnder8: false },
  { date: "2026-12-22", start: "08:15", end: "21:05", meal: true, nightOver8: true, nightUnder8: false },
  { date: "2026-12-23", start: "08:15", end: "11:55", meal: false, nightOver8: false, nightUnder8: false }
];

let shiftsByStt = JSON.parse(localStorage.getItem("havinh_shifts_by_stt")) || {};

const empIdEl = document.getElementById("empId");
const empNameEl = document.getElementById("empName");
const postNameEl = document.getElementById("postName");
const payrollBody = document.getElementById("payrollBody");
const grandTotalEl = document.getElementById("grandTotal");

function getCurrentKey() {
  return empIdEl.value.trim() || "default";
}

function getCurrentShifts() {
  const key = getCurrentKey();
  if (!shiftsByStt[key]) shiftsByStt[key] = [];
  return shiftsByStt[key];
}

// Lưu đồng bộ cả localStorage lẫn Google Sheets
function saveShifts() {
  // 1. Lưu tạm vào máy ngay lập tức để F5 không mất
  localStorage.setItem("havinh_shifts_by_stt", JSON.stringify(shiftsByStt));

  // 2. Gửi ngầm lên Google Sheets (không bắt giao diện phải đứng chờ)
  dbSave("havinh_shifts_by_stt", shiftsByStt).catch(err => {
    console.error("Lỗi đồng bộ Google Sheets:", err);
  });
}

function savePayrollSummary(grandTotal) {
  const empName = empNameEl.value.trim();
  if (!empName) return;

  const KEY = "havinh_payroll_summary";
  let list = JSON.parse(localStorage.getItem(KEY)) || [];
  const idx = list.findIndex(
    x => x.empName.trim().toLowerCase() === empName.toLowerCase()
  );

  const item = {
    empName,
    totalSalary: grandTotal > 0 ? formatMoney(grandTotal) : "0",
    updatedAt: new Date().toLocaleDateString("vi-VN")
  };

  if (idx >= 0) list[idx] = item;
  else list.unshift(item);

  localStorage.setItem(KEY, JSON.stringify(list));

  // Đồng bộ ngầm lên Google Sheets
  if (typeof dbSave === "function") {
    dbSave(KEY, list).catch(err => console.error("Lỗi lưu tóm tắt lương:", err));
  }
}
function toMinutes(timeStr) {
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + m;
}

function formatMoney(num) {
  if (!num) return "-";
  return Math.round(num).toLocaleString("en-US");
}

function formatDateVN(dateStr) {
  const [y, m, d] = dateStr.split("-");
  return `${d}.${m}.${y}`;
}

function roundToThousand(num) {
  return Math.round(num / 1000) * 1000;
}

function calcNightOverlap(startMin, endMin) {
  const nightStart = 17 * 60; // 17:00
  const nightEnd = 21 * 60;   // 21:00
  const overlapStart = Math.max(startMin, nightStart);
  const overlapEnd = Math.min(endMin, nightEnd);
  if (overlapEnd <= overlapStart) return { hours: 0, from: "", to: "" };
  const pad = n => String(n).padStart(2, "0");
  const fmt = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}:00`;
  return {
    hours: (overlapEnd - overlapStart) / 60,
    from: fmt(overlapStart),
    to: fmt(overlapEnd)
  };
}

function render() {
  const shifts = getCurrentShifts();
  payrollBody.innerHTML = "";
  let grandTotal = 0;
  const totalRows = shifts.length * 4;

  shifts.forEach((s, index) => {
    const startMin = toMinutes(s.start);
    const endMin = toMinutes(s.end);
    const hours = Math.max(0, (endMin - startMin) / 60);
    const basePay = roundToThousand(hours * RATE_BASE);
    const night = calcNightOverlap(startMin, endMin);

    const mealPay = s.meal ? RATE_MEAL : 0;
    const nightOver8Pay = s.nightOver8 ? roundToThousand(night.hours * RATE_NIGHT_OVER8) : 0;
    const nightUnder8Pay = s.nightUnder8 ? roundToThousand(night.hours * RATE_NIGHT_UNDER8) : 0;

    grandTotal += basePay + mealPay + nightOver8Pay + nightUnder8Pay;

    const isLate = false;

    // Dòng 1: Lương cơ bản
    const tr1 = document.createElement("tr");
    tr1.className = "date-row";
    if (index === 0) {
      tr1.innerHTML += `
        <td class="merge-cell center" rowspan="${totalRows}">${empIdEl.value}</td>
        <td class="merge-cell" rowspan="${totalRows}">${empNameEl.value}</td>
        <td class="merge-cell" rowspan="${totalRows}">${postNameEl.value}</td>
      `;
    }
    tr1.innerHTML += `
      <td>${formatDateVN(s.date)}</td>
      <td class="center ${isLate ? "late" : ""}">${s.start}:00</td>
      <td class="center">${s.end}:00</td>
      <td class="num">${hours.toFixed(2)}</td>
      <td class="num">${formatMoney(RATE_BASE)}</td>
      <td class="num">${formatMoney(basePay)}</td>
      <td class="no-print center" rowspan="4">
        <button class="btn-del" onclick="deleteShift(${index})">Xóa</button>
      </td>
    `;
    payrollBody.appendChild(tr1);

    // Dòng 2: Phụ cấp cơm >= 8 tiếng
    const tr2 = document.createElement("tr");
    tr2.className = "sub-row";
    tr2.innerHTML = `
      <td>Chi phí hỗ trợ chuyên cần trên 8 tiếng</td>
      <td></td><td></td>
      <td class="num">${s.meal ? "1.00" : "-"}</td>
      <td class="num">${formatMoney(RATE_MEAL)}</td>
      <td class="num">${formatMoney(mealPay)}</td>
    `;
    payrollBody.appendChild(tr2);

    // Dòng 3: Ca tối sau 17h (trên 8 tiếng)
    const tr3 = document.createElement("tr");
    tr3.className = "sub-row";
    tr3.innerHTML = `
      <td>Chi phí hỗ trợ ca tối sau 17h (làm trên 8 tiếng)</td>
      <td class="center">${s.nightOver8 ? night.from : ""}</td>
      <td class="center">${s.nightOver8 ? night.to : ""}</td>
      <td class="num">${s.nightOver8 && night.hours > 0 ? night.hours.toFixed(2) : "-"}</td>
      <td class="num">${formatMoney(RATE_NIGHT_OVER8)}</td>
      <td class="num">${formatMoney(nightOver8Pay)}</td>
    `;
    payrollBody.appendChild(tr3);

    // Dòng 4: Ca tối sau 17h (dưới 8 tiếng)
    const tr4 = document.createElement("tr");
    tr4.className = "sub-row";
    tr4.innerHTML = `
      <td>Chi phí hỗ trợ ca tối sau 17h (làm dưới 8 tiếng)</td>
      <td class="center">${s.nightUnder8 ? night.from : ""}</td>
      <td class="center">${s.nightUnder8 ? night.to : ""}</td>
      <td class="num">${s.nightUnder8 && night.hours > 0 ? night.hours.toFixed(2) : "-"}</td>
      <td class="num">${formatMoney(RATE_NIGHT_UNDER8)}</td>
      <td class="num">${formatMoney(nightUnder8Pay)}</td>
    `;
    payrollBody.appendChild(tr4);
  });

  grandTotalEl.textContent = formatMoney(grandTotal);
  savePayrollSummary(grandTotal);
}

document.getElementById("shiftForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const date = document.getElementById("workDate").value;
  const start = document.getElementById("startTime").value;
  const end = document.getElementById("endTime").value;

  const startMin = toMinutes(start);
  const endMin = toMinutes(end);
  const hours = (endMin - startMin) / 60;
  const isFullShift = startMin >= 8 * 60 && startMin <= 9 * 60 && endMin >= 21 * 60;
  const shifts = getCurrentShifts();
  shifts.push({
    date,
    start,
    end,
    meal: hours >= 8,
    nightOver8: isFullShift || (hours >= 8 && endMin > 17 * 60),
    nightUnder8: hours < 8 && endMin > 17 * 60
  });
  await saveShifts();
  render();
});

window.deleteShift = async function(idx) {
  const shifts = getCurrentShifts();
  shifts.splice(idx, 1);
  await saveShifts();
  render();
};

window.resetDemo = async function() {
  shiftsByStt[getCurrentKey()] = [...DEMO_SHIFTS];
  await saveShifts();
  render();
};

window.clearAll = async function() {
  if (confirm(`Xóa toàn bộ ngày làm của STT ${getCurrentKey()}?`)) {
    shiftsByStt[getCurrentKey()] = [];
    await saveShifts();
    render();
  }
};

[empIdEl, empNameEl, postNameEl].forEach(el => el.addEventListener("input", render));

// --- TỰ ĐỘNG ĐIỀN TÊN, ĐỢT POST & NGÀY LÀM THEO STT ĐÃ DUYỆT ---
const REG_KEY_INDEX = "havinh_registrations";
const workDateEl = document.getElementById("workDate");

function loadByApprovedSTT() {
  const sttVal = empIdEl.value.trim();
  const regs = JSON.parse(localStorage.getItem(REG_KEY_INDEX)) || [];

  // Chỉ lấy những ca ĐÃ ĐƯỢC DUYỆT và khớp số thứ tự (approvedOrder)
  const matched = regs.filter(
    r => r.status === "approved" && String(r.approvedOrder) === sttVal
  );

  if (!sttVal || matched.length === 0) {
    if (workDateEl && workDateEl.tagName === "SELECT") {
      workDateEl.innerHTML = `<option value="">-- Không tìm thấy STT đã duyệt --</option>`;
    }
    return;
  }

  // 1. Tự điền Tên nhân sự & Đợt POST
  const person = matched[0];
  empNameEl.value = person.empName || "";
  postNameEl.value = person.post || "";

  // 2. Lấy tất cả ngày làm đã duyệt của người này trong cùng Đợt POST
  const samePostDates = regs
    .filter(
      r =>
        r.status === "approved" &&
        r.empName === person.empName &&
        r.post === person.post
    )
    .map(r => r.date);

  const uniqueDates = [...new Set(samePostDates)].sort();

  if (workDateEl && workDateEl.tagName === "SELECT") {
    workDateEl.innerHTML = uniqueDates
      .map(d => `<option value="${d}">${formatDateVN(d)}</option>`)
      .join("");
  } else if (workDateEl && uniqueDates.length > 0) {
    workDateEl.value = uniqueDates[0];
  }

  render(); // Cập nhật lại Tên & Đợt POST trên bảng sao kê ngay
}

empIdEl.addEventListener("input", loadByApprovedSTT);
empIdEl.addEventListener("change", loadByApprovedSTT);

// Tự động đồng bộ dữ liệu mới nhất từ Google Sheets khi mở trang
async function initPage() {
  const data = await dbLoadAll();
  if (data && data.havinh_shifts_by_stt) {
    shiftsByStt = data.havinh_shifts_by_stt;
  }
  loadByApprovedSTT();
  render();
}

initPage();