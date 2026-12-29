// Link API Google Apps Script — sau này đổi Gmail chỉ cần thay đúng dòng này
const API_URL = "https://script.google.com/macros/s/AKfycbzIn26XD6vgJTovNqJTcwZDkCq-Ux9XXWIU47-9viOmDNkuPOMK5yrRu78F8KnnRdsk/exec";

// Tải toàn bộ 3 dữ liệu từ Google Shee ts về
async function dbLoadAll() {
  try {
    const res = await fetch(`${API_URL}?t=${Date.now()}`);
    if (!res.ok) throw new Error("Lỗi kết nối server");
    const data = await res.json();
    // Lưu tạm vào localStorage để dùng làm bộ nhớ đệm nhanh
   if (
      data.havinh_quotas &&
      !Array.isArray(data.havinh_quotas) &&
      typeof data.havinh_quotas === "object"
    ) {
      localStorage.setItem("havinh_quotas", JSON.stringify(data.havinh_quotas));
    }
    if (data.havinh_registrations) {
      localStorage.setItem("havinh_registrations", JSON.stringify(data.havinh_registrations));
    }
    if (data.havinh_shifts_by_stt) {
      localStorage.setItem("havinh_shifts_by_stt", JSON.stringify(data.havinh_shifts_by_stt));
    }
    return data;
  } catch (err) {
    console.error("Không thể tải dữ liệu từ Google Sheets:", err);
    alert("Không kết nối được với Google Sheets. Vui lòng kiểm tra mạng hoặc tải lại trang!");
    return null;
  }
}

// Lưu 1 key dữ liệu lên Google Sheets (và cập nhật localStorage)
async function dbSave(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
  try {
    await fetch(API_URL, {
      method: "POST",
      // Dùng text/plain để tránh lỗi CORS của Google Apps Script
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ key, value })
    });
  } catch (err) {
    console.error(`Lỗi lưu ${key} lên Google Sheets:`, err);
    alert("Có lỗi khi lưu dữ liệu lên hệ thống! Vui lòng thử lại.");
  }
}
// Nối thêm 1 lượt đăng ký ca mới (chống ghi đè khi nhiều người bấm cùng lúc)
async function dbAppendRegistration(newReg) {
  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "appendReg",
        key: "havinh_registrations",
        item: newReg
      })
    });
    return await res.json();
  } catch (err) {
    console.error("Lỗi nối thêm đăng ký ca:", err);
    return { ok: false };
  }
}