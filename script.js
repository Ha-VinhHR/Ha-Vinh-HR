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
  const name = empNameEl.value.trim();
  const post = postNameEl.value.trim();
  if (name) return `${name}_${post || "default"}`;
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
    stt: empIdEl.value.trim(),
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
  if (!empNameEl.value.trim()) {
    payrollBody.innerHTML = "";
    grandTotalEl.textContent = "-";
    return;
  }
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
// --- HIỂN THỊ & CỘNG CHI PHÍ GIAO HÀNG ---
 const curStt = getCurrentKey();
  const shipItems = shippingByStt[curStt] || [];
  shipItems.forEach((item) => {
    grandTotal += Number(item.total) || 0;
    const trShip = document.createElement("tr");
    trShip.className = "sub-row";
    trShip.innerHTML = `
      <td></td>
      <td></td>
      <td></td>
     <td>${item.note}</td>
      <td></td>
      <td></td>
      <td class="num">${item.qty}</td>
      <td class="num">${formatMoney(item.price)}</td>
      <td class="num">${formatMoney(item.total)}</td>
      <td class="no-print center">
        <button class="btn-del" onclick="deleteShipping('${curStt}', ${item.id})">Xóa</button>
      </td>
    `;
    payrollBody.appendChild(trShip);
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

function loadByApprovedSTT(isNameChange = false) {
  const sttVal = empIdEl.value.trim();
  const regs = JSON.parse(localStorage.getItem(REG_KEY_INDEX)) || [];

  // Lấy những ca ĐÃ DUYỆT khớp STT (nếu có nhập STT), nếu không thì lấy tất cả đã duyệt
  const matched = regs.filter(
    r => r.status === "approved" && (!sttVal || String(r.approvedOrder) === sttVal)
  );

  // Đổ danh sách tên duy nhất trực tiếp vào thẻ <select id="empName">
  const uniqueNames = [...new Set(matched.map(r => r.empName).filter(Boolean))];
  const prevName = empNameEl.value.trim();

  if (empNameEl.tagName === "SELECT") {
    empNameEl.innerHTML = uniqueNames.length
      ? uniqueNames.map(n => `<option value="${n}">${n}</option>`).join("")
      : `<option value="">-- Không tìm thấy nhân sự --</option>`;

    if (isNameChange && uniqueNames.includes(prevName)) {
      empNameEl.value = prevName;
    } else if (uniqueNames.length > 0) {
      empNameEl.value = uniqueNames[0];
    }
  }

  if (!sttVal || matched.length === 0) {
    if (workDateEl && workDateEl.tagName === "SELECT") {
      workDateEl.innerHTML = `<option value="">-- Không tìm thấy STT đã duyệt --</option>`;
    }
    return;
  }

  // Lấy đúng nhân sự đang chọn để nạp tất cả các ngày làm đã duyệt trong cùng Đợt POST
  const selectedName = empNameEl.value.trim();
  const personRegs = matched.filter(r => r.empName === selectedName);
  if (personRegs.length > 0) {
    postNameEl.value = personRegs[0].post || "";
  }

  const uniqueDates = [
    ...new Set(
      regs
        .filter(
          r =>
            r.status === "approved" &&
            r.empName === selectedName &&
            r.post === postNameEl.value.trim()
        )
        .map(r => r.date)
    )
  ].sort();

  if (workDateEl && workDateEl.tagName === "SELECT") {
    workDateEl.innerHTML = uniqueDates
      .map(d => `<option value="${d}">${formatDateVN(d)}</option>`)
      .join("");
  } else if (workDateEl && uniqueDates.length > 0) {
    workDateEl.value = uniqueDates[0];
  }

  render();
}
empIdEl.addEventListener("input", () => loadByApprovedSTT(false));
empIdEl.addEventListener("change", () => loadByApprovedSTT(false));
empNameEl.addEventListener("change", () => loadByApprovedSTT(true));

// Tự động đồng bộ dữ liệu mới nhất từ Google Sheets khi mở trang
async function initPage() {
  const data = await dbLoadAll();
  if (data && data.havinh_shifts_by_stt) {
    shiftsByStt = data.havinh_shifts_by_stt;
  }
  loadByApprovedSTT();
  render();
}
// ===== MODULE CHI PHÍ GIAO HÀNG (ĐẦY ĐỦ DẤU × & TỰ LƯU) =====
const SHIP_KEY = "havinh_shipping_by_stt";
const PRESET_KEY = "havinh_delivery_presets";

const defaultPresets = {
  "Chi phí giao hàng CHÀNH HƯƠNG TY HUẾ": 10000,
  "Chi phí chở hàng ra nhà xe BÀ SƯƠNG - THẢO MINH TÂM": 10000,
  "Giao hàng Winmart+": 35000,
  "Nhà Xe Phong Mã": 10000
};

let shippingByStt = JSON.parse(localStorage.getItem(SHIP_KEY)) || {};
let shipPresets = JSON.parse(localStorage.getItem(PRESET_KEY)) || defaultPresets;

const shipNoteEl = document.getElementById("shipNote");
const shipQtyEl = document.getElementById("shipQty");
const shipPriceEl = document.getElementById("shipPrice");
const shipTotalEl = document.getElementById("shipTotal");
const addShipBtn = document.getElementById("addShipBtn");
const shipComboWrap = document.getElementById("shipComboWrap");
const shipDropdownEl = document.getElementById("shipDropdown");
const clearShipNoteBtn = document.getElementById("clearShipNote");

function autoCalcShip() {
  if (!shipQtyEl || !shipPriceEl || !shipTotalEl) return;
  shipTotalEl.value = (Number(shipQtyEl.value) || 0) * (Number(shipPriceEl.value) || 0);
}

function toggleClearBtn() {
  if (!clearShipNoteBtn || !shipNoteEl) return;
  clearShipNoteBtn.style.display = shipNoteEl.value.trim() ? "block" : "none";
}

function renderCarrierOptions(filterText = "") {
  if (!shipDropdownEl) return;
  const kw = filterText.trim().toLowerCase();
  const entries = Object.entries(shipPresets).filter(([name]) =>
    name.toLowerCase().includes(kw)
  );
  if (entries.length === 0) {
    shipDropdownEl.innerHTML = `<div style="padding:10px; font-size:12.5px; color:#94a3b8; text-align:center;">Chưa có gợi ý — bấm "+ Thêm giao hàng" để lưu mới</div>`;
    return;
  }
  shipDropdownEl.innerHTML = entries.map(([name, price]) => {
    const safe = name.replace(/"/g, "&quot;");
    return `
      <div class="ship-dd-item" data-name="${safe}">
        <span class="ship-dd-name">${name}</span>
        <span style="font-size:12px; color:#64748b;">${Number(price).toLocaleString("vi-VN")}đ</span>
        <button type="button" class="ship-dd-del" data-del="${safe}" title="Xóa nhà xe này">×</button>
      </div>
    `;
  }).join("");
}

if (shipQtyEl) shipQtyEl.addEventListener("input", autoCalcShip);
if (shipPriceEl) shipPriceEl.addEventListener("input", autoCalcShip);

if (clearShipNoteBtn) {
  clearShipNoteBtn.addEventListener("click", () => {
    shipNoteEl.value = "";
    toggleClearBtn();
    renderCarrierOptions("");
    shipDropdownEl.classList.add("open");
    shipNoteEl.focus();
  });
}

if (shipNoteEl) {
  shipNoteEl.addEventListener("focus", () => {
    toggleClearBtn();
    renderCarrierOptions(shipNoteEl.value);
    shipDropdownEl.classList.add("open");
  });
  shipNoteEl.addEventListener("input", () => {
    toggleClearBtn();
    renderCarrierOptions(shipNoteEl.value);
    shipDropdownEl.classList.add("open");
  });
}

if (shipDropdownEl) {
  shipDropdownEl.addEventListener("click", (e) => {
    const delBtn = e.target.closest(".ship-dd-del");
    if (delBtn) {
      e.stopPropagation();
      delete shipPresets[delBtn.getAttribute("data-del")];
      localStorage.setItem(PRESET_KEY, JSON.stringify(shipPresets));
      renderCarrierOptions(shipNoteEl.value);
      return;
    }
    const row = e.target.closest(".ship-dd-item");
    if (row) {
      const name = row.getAttribute("data-name");
      shipNoteEl.value = name;
      toggleClearBtn();
      if (shipPresets[name] !== undefined && shipPriceEl) {
        shipPriceEl.value = shipPresets[name];
        autoCalcShip();
      }
      shipDropdownEl.classList.remove("open");
    }
  });
}

document.addEventListener("click", (e) => {
  if (shipComboWrap && !shipComboWrap.contains(e.target)) {
    shipDropdownEl.classList.remove("open");
  }
});

if (addShipBtn) {
  addShipBtn.addEventListener("click", () => {
   const stt = getCurrentKey();
    if (!empIdEl?.value.trim() && !empNameEl?.value.trim()) {
      return alert("Vui lòng nhập STT hoặc chọn Tên nhân sự trước!");
    }
    const note = (shipNoteEl?.value || "").trim() || "Chi phí giao hàng";
    const qty = Number(shipQtyEl?.value) || 1;
    const price = Number(shipPriceEl?.value) || 0;
    const total = Number(shipTotalEl?.value) || (qty * price);

    if (note && note !== "Chi phí giao hàng") {
      shipPresets[note] = price;
      localStorage.setItem(PRESET_KEY, JSON.stringify(shipPresets));
      renderCarrierOptions("");
    }

    if (!shippingByStt[stt]) shippingByStt[stt] = [];
    shippingByStt[stt].push({ id: Date.now(), note, qty, price, total });
    localStorage.setItem(SHIP_KEY, JSON.stringify(shippingByStt));

    shipNoteEl.value = "";
    shipQtyEl.value = 1;
    toggleClearBtn();
    autoCalcShip();
    if (shipDropdownEl) shipDropdownEl.classList.remove("open");

    render();
  });
}

window.deleteShipping = function(stt, id) {
  if (!shippingByStt[stt]) return;
  shippingByStt[stt] = shippingByStt[stt].filter(x => x.id !== id);
  localStorage.setItem(SHIP_KEY, JSON.stringify(shippingByStt));
  render();
};

renderCarrierOptions();
autoCalcShip();
initPage();

