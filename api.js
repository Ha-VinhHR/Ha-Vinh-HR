// Link API Google Apps Script — sau này đổi Gmail chỉ cần thay đúng dòng này
const API_URL = "https://script.googleusercontent.com/a/macros/caothang.edu.vn/echo?user_content_key=AYwcFupgwEjKa3r0Pj7PVxPp3TY1_oB_BDQqCV1iaTfJKmMADNt_djtvixGKPMNiGMl3ojBneguZ0mUa2nxjgjiudl9TzvBAU8ytQaFz8UIJ8yIyV6mAozdmPHoGxO6uFI2uVpnaF3myqEQfkIL2LQidtwJ0HDSi7Zl8HSyi9b0DXh8cVgBkafZV5pjMM8DZ7mLr2aoQ6jzWhIqFrM8ZTlDid5pwcmhyr_CllQoAexB8rsFOYHhOJJTHKYhW3DrOF_BvJVjJ3fI0LqhxRckFHR2ytasUzeQ7bG_AEINhxvr8fx_AdsiIfDg&lib=Mm8UgVs-ubcsk8P6dv4qyBAMih3cO6_0i";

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