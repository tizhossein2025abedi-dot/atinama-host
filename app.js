/*
  آدرس Worker را پس از Deploy در Cloudflare اینجا قرار دهید.
  نمونه: https://atinama-upload.YOUR-SUBDOMAIN.workers.dev
*/
const API_BASE = "https://YOUR-WORKER.workers.dev";
const MAX_BYTES = 500 * 1024 * 1024;
const allowedTypes = ["video/mp4", "video/webm", "video/quicktime"];

const fileInput = document.getElementById("fileInput");
const dropzone = document.getElementById("dropzone");
const uploadBtn = document.getElementById("uploadBtn");
const fileInfo = document.getElementById("fileInfo");
const progressWrap = document.getElementById("progressWrap");
const progressBar = document.getElementById("progressBar");
const progressText = document.getElementById("progressText");
const progressPercent = document.getElementById("progressPercent");
const message = document.getElementById("message");
const result = document.getElementById("result");
let selectedFile = null;

function formatSize(bytes) {
  return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(0)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
function setMessage(text, error = false) {
  message.textContent = text;
  message.className = error ? "message error" : "message";
}
function chooseFile(file) {
  result.classList.add("hidden");
  setMessage("");
  if (!file) return;
  const looksLikeVideo = file.type.startsWith("video/") || /\.(mp4|webm|mov)$/i.test(file.name);
  if (!looksLikeVideo || (file.type && !allowedTypes.includes(file.type))) {
    setMessage("این فرمت پشتیبانی نمی‌شود. MP4، WebM یا MOV انتخاب کنید.", true); return;
  }
  if (file.size > MAX_BYTES) {
    setMessage("حجم فایل بیشتر از سقف ۵۰۰ مگابایت است.", true); return;
  }
  selectedFile = file;
  document.getElementById("fileName").textContent = file.name;
  document.getElementById("fileSize").textContent = formatSize(file.size);
  fileInfo.classList.remove("hidden");
  uploadBtn.disabled = false;
}
fileInput.addEventListener("change", e => chooseFile(e.target.files[0]));
document.getElementById("clearFile").addEventListener("click", () => {
  selectedFile = null; fileInput.value = ""; fileInfo.classList.add("hidden"); uploadBtn.disabled = true; result.classList.add("hidden"); setMessage("");
});
["dragenter", "dragover"].forEach(evt => dropzone.addEventListener(evt, e => {e.preventDefault(); dropzone.classList.add("drag");}));
["dragleave", "drop"].forEach(evt => dropzone.addEventListener(evt, e => {e.preventDefault(); dropzone.classList.remove("drag");}));
dropzone.addEventListener("drop", e => chooseFile(e.dataTransfer.files[0]));

uploadBtn.addEventListener("click", async () => {
  if (!selectedFile) return;
  if (API_BASE.includes("YOUR-WORKER")) { setMessage("ابتدا آدرس Worker را در فایل app.js تنظیم کنید.", true); return; }
  uploadBtn.disabled = true; result.classList.add("hidden"); progressWrap.classList.remove("hidden");
  progressBar.style.width = "0%"; progressPercent.textContent = "0%"; progressText.textContent = "در حال آماده‌سازی لینک امن...";
  try {
    const response = await fetch(`${API_BASE}/api/upload-url`, {
      method: "POST", headers: {"Content-Type": "application/json"},
      body: JSON.stringify({filename: selectedFile.name, contentType: selectedFile.type || "video/mp4", size: selectedFile.size})
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "ساخت لینک آپلود ناموفق بود.");
    progressText.textContent = "در حال آپلود مستقیم به فضای ابری...";
    await new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", data.uploadUrl);
      xhr.setRequestHeader("Content-Type", selectedFile.type || "video/mp4");
      xhr.upload.onprogress = e => {
        if (e.lengthComputable) {
          const pct = Math.round(e.loaded / e.total * 100);
          progressBar.style.width = `${pct}%`; progressPercent.textContent = `${pct}%`;
        }
      };
      xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("فضای ذخیره‌سازی آپلود را نپذیرفت. تنظیمات CORS باکت را بررسی کنید."));
      xhr.onerror = () => reject(new Error("ارتباط با فضای ذخیره‌سازی برقرار نشد."));
      xhr.send(selectedFile);
    });
    progressBar.style.width = "100%"; progressPercent.textContent = "100%"; progressText.textContent = "آپلود کامل شد";
    document.getElementById("videoLink").value = data.publicUrl;
    document.getElementById("openLink").href = data.publicUrl;
    result.classList.remove("hidden"); setMessage("ویدئو با موفقیت ذخیره شد.");
  } catch (err) {
    setMessage(err.message || "خطای ناشناخته در آپلود.", true);
  } finally { uploadBtn.disabled = false; }
});
document.getElementById("copyBtn").addEventListener("click", async () => {
  const value = document.getElementById("videoLink").value;
  try { await navigator.clipboard.writeText(value); document.getElementById("copyBtn").textContent = "کپی شد ✓"; }
  catch { document.getElementById("videoLink").select(); document.execCommand("copy"); }
});