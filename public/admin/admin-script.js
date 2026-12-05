// RISE COFFEE — панель управления сайтом

const $ = (selector) => document.querySelector(selector);

// ===== СОСТОЯНИЕ ПРИЛОЖЕНИЯ =====
let contentData = null;
let hasUnsavedChanges = false;
let currentTab = "menu";
let selectedCategoryIndex = 0;
let openItemId = null;

// ===== УТИЛИТЫ =====
function escapeHtml(str) {
  const text = String(str == null ? "" : str);
  const map = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };
  return text.replace(/[&<>"']/g, (char) => map[char]);
}

const CAMERA_ICON =
  '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>';

function showToast(message) {
  const toastEl = $("#toast");
  toastEl.textContent = message;
  toastEl.classList.add("on");
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => toastEl.classList.remove("on"), 2500);
}

function markDirty() {
  hasUnsavedChanges = true;
  updateSaveBar();
}

function updateSaveBar() {
  $("#savebar").classList.toggle("on", hasUnsavedChanges);
}

// ===== ОБРАБОТКА ИЗОБРАЖЕНИЙ =====
async function convertToJpeg(file, maxSize) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const objectUrl = URL.createObjectURL(file);

    image.onload = () => {
      try {
        const scale = Math.min(
          1,
          maxSize / Math.max(image.naturalWidth, image.naturalHeight),
        );
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));

        const context = canvas.getContext("2d");
        if (!context) throw new Error("Не удалось обработать фото");

        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);

        canvas.toBlob(
          (blob) => {
            if (blob) resolve(blob);
            else reject(new Error("Не удалось обработать фото"));
          },
          "image/jpeg",
          0.85,
        );
      } catch (error) {
        reject(error);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Не удалось открыть выбранное фото"));
    };

    image.src = objectUrl;
  });
}

async function getErrorMessage(response) {
  try {
    const body = await response.json();
    if (body.error) return body.error;
  } catch {}
  return `HTTP ${response.status}`;
}

// ===== ПЕРЕКЛЮЧЕНИЕ ВКЛАДОК =====
function switchTab(tabName) {
  currentTab = tabName;
  document.querySelectorAll('[data-a="tab"]').forEach((btn) => {
    btn.setAttribute(
      "aria-selected",
      String(btn.getAttribute("data-v") === tabName),
    );
  });
  render();
}

// ===== ЗАГРУЗКА ДАННЫХ С СЕРВЕРА =====
async function loadContent() {
  try {
    const response = await fetch("/admin/api/content");
    if (!response.ok) throw new Error(await getErrorMessage(response));

    contentData = await response.json();

    if (!Array.isArray(contentData.categories)) {
      contentData.categories = [];
    }
    if (!contentData.brand) {
      contentData.brand = {};
    }
    if (!contentData.hours) {
      contentData.hours = { open: 8, close: 22 };
    }

    render();
  } catch (error) {
    console.error("Ошибка загрузки:", error);
    $("#app").innerHTML =
      `<p class="empty"><b>Ошибка</b>Не удалось загрузить данные: ${escapeHtml(error.message)}. Обновите страницу.</p>`;
  }
}

// ===== РЕНДЕРИНГ ИНТЕРФЕЙСА =====
function render() {
  if (!contentData) return;

  const appContainer = $("#app");

  
  // Вкладка "Часы и контакты"
  if (currentTab === 'info') {
    if (!contentData.contacts) {
      contentData.contacts = {};
    }

    const formatTimeForInput = (val, fallback) => {
      if (val == null || val === '') return fallback;
      const str = String(val).trim();
      if (/^\d{1,2}:\d{2}$/.test(str)) {
        const [h, m] = str.split(':');
        return `${h.padStart(2, '0')}:${m}`;
      }
      const num = parseInt(str, 10);
      if (!isNaN(num)) return `${String(num).padStart(2, '0')}:00`;
      return fallback;
    };

    const openTimeValue = formatTimeForInput(contentData.hours?.open, '08:00');
    const closeTimeValue = formatTimeForInput(contentData.hours?.close, '22:00');

    appContainer.innerHTML = `
      <div class="card">
        <h2>Часы и контакты</h2>
        <label class="fl">Название бренда<input type="text" id="i_brand" value="${escapeHtml(contentData.brand?.name || '')}"></label>
        <label class="fl">Слоган<input type="text" id="i_tag" value="${escapeHtml(contentData.brand?.tagline || '')}"></label>
        <label class="fl">Адрес<input type="text" id="i_address" value="${escapeHtml(contentData.brand?.address || '')}"></label>
        <label class="fl">Телефон (для звонка)<input type="tel" id="i_phone" placeholder="+7 (999) 000-00-00" value="${escapeHtml(contentData.contacts?.phone || '')}"></label>
        <label class="fl">Номер WhatsApp (только цифры, с 7)<input type="tel" id="i_whatsapp" placeholder="79990000000" value="${escapeHtml(contentData.contacts?.whatsapp || '')}"></label>
        <div class="two">
          <label class="fl">Открытие<input type="time" id="i_open" value="${openTimeValue}"></label>
          <label class="fl">Закрытие<input type="time" id="i_close" value="${closeTimeValue}"></label>
        </div>
      </div>`;

    $('#i_brand').oninput = (e) => { contentData.brand.name = e.target.value; markDirty(); };
    $('#i_tag').oninput = (e) => { contentData.brand.tagline = e.target.value; markDirty(); };
    $('#i_address').oninput = (e) => { contentData.brand.address = e.target.value; markDirty(); };
    $('#i_phone').oninput = (e) => { contentData.contacts.phone = e.target.value; markDirty(); };
    $('#i_whatsapp').oninput = (e) => { contentData.contacts.whatsapp = e.target.value.replace(/\D/g, ''); markDirty(); };
    $('#i_open').oninput = (e) => { contentData.hours.open = e.target.value || '08:00'; markDirty(); };
    $('#i_close').oninput = (e) => { contentData.hours.close = e.target.value || '22:00'; markDirty(); };
    return;
  }

  // Вкладка "Меню"
  if (selectedCategoryIndex >= contentData.categories.length) {
    selectedCategoryIndex = Math.max(0, contentData.categories.length - 1);
  }

  const hasCategories = contentData.categories.length > 0;

  if (!hasCategories) {
    appContainer.innerHTML = `
      <p class="empty">
        <b>Меню пусто</b>
        Добавьте первый раздел, чтобы начать работу.
      </p>
      <div class="chips">
        <button class="chip add" data-a="add-cat">+ Раздел</button>
      </div>`;
    return;
  }

  const currentCategory = contentData.categories[selectedCategoryIndex];
  const items = currentCategory.items || [];

  // Список существующих подразделов категории для автоподсказки
  const existingSubcats = Array.from(
    new Set(items.map((it) => (it.subcategory || "").trim()).filter(Boolean)),
  );
  const subcatDatalistId = `subcats-${selectedCategoryIndex}`;
  const subcatDatalistHtml = `
    <datalist id="${subcatDatalistId}">
      ${existingSubcats.map((s) => `<option value="${escapeHtml(s)}"></option>`).join("")}
    </datalist>
  `;

  // Кнопки категорий
  const categoryChipsHtml = contentData.categories
    .map((cat, index) => {
      const isActive = index === selectedCategoryIndex;
      return `<button class="chip" data-a="cat" data-i="${index}" aria-pressed="${isActive}">${escapeHtml(cat.title)}</button>`;
    })
    .join("");
  // Карточки товаров
  const itemsHtml = items
    .map((item, index) => {
      const itemId = `${selectedCategoryIndex}:${index}`;
      const isOpen = openItemId === itemId;
      const imageUrl = item.image || "";

      const statusNotes = [
        item.subcategory || "",
        item.price || "",
        item.isNew ? "NEW" : "",
        item.isHit ? "ХИТ" : "",
        item.isStopped ? "Нет в наличии" : "",
      ]
        .filter(Boolean)
        .join(" • ");

      return `
        <div class="it ${isOpen ? "open" : ""}" data-item-container="${itemId}">
          <button class="ih" data-toggle-item="${itemId}">
            <span class="th" style="${imageUrl ? `background-image:url('${escapeHtml(imageUrl)}')` : ""}">
              ${imageUrl ? "" : CAMERA_ICON}
            </span>
            <span class="im">
              <b>${escapeHtml(item.name || "Без названия")}</b>
              <small>${escapeHtml(statusNotes)}</small>
            </span>
            <svg class="chev" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
          </button>
          ${
            isOpen
              ? `
            <div class="ib">
              <label class="fl">Название<input type="text" data-edit="name" data-item-idx="${index}" value="${escapeHtml(item.name || "")}"></label>
              <label class="fl">Описание<input type="text" data-edit="desc" data-item-idx="${index}" value="${escapeHtml(item.desc || "")}"></label>
              <label class="fl">Цена<input type="text" data-edit="price" data-item-idx="${index}" value="${escapeHtml(item.price || "")}"></label>
              <label class="fl">Подраздел (необязательно)<input type="text" list="${subcatDatalistId}" placeholder="Например: Чёрный кофе, Матча..." data-edit="subcategory" data-item-idx="${index}" value="${escapeHtml(item.subcategory || "")}"></label>
              <label class="toggle-new">
                <input type="checkbox" data-toggle-new="${index}" ${item.isNew ? "checked" : ""}>
                <span>Отметить как <b>NEW</b> (новинка)</span>
              </label>
              <label class="toggle-hit">
  <input type="checkbox" data-toggle-hit="${index}" ${item.isHit ? "checked" : ""}>
  <span>Отметить как <b>ХИТ</b> (хит продаж)</span>
</label>
              <label class="toggle-stop">
                <input type="checkbox" data-toggle-stop="${index}" ${item.isStopped ? "checked" : ""}>
                <span>Отметить как <b>Нет в наличии</b></span>
              </label>
              <label class="fl">
                Фотография
                <label class="drop ${imageUrl ? "has" : ""}" style="${imageUrl ? `background-image:url('${escapeHtml(imageUrl)}')` : ""}">
                  ${imageUrl ? "Заменить фото" : `${CAMERA_ICON} Загрузить фото`}
                  <input type="file" class="photo-input" accept="image/*" data-upload-cat="${selectedCategoryIndex}" data-upload-item="${index}">
                </label>
              </label>
              <div class="row">
                ${imageUrl ? `<button class="btn ghost" data-a="clear-image" data-i="${index}">Удалить фото</button>` : ""}
                <span class="grow"></span>
                <button class="btn danger" data-a="del-item" data-i="${index}">Удалить позицию</button>
              </div>
            </div>`
              : ""
          }
        </div>`;
    })
    .join("");

  appContainer.innerHTML = [
    '<div class="chips">',
    categoryChipsHtml,
    '<button class="chip add" data-a="add-cat">+ Раздел</button>',
    "</div>",
    '<div class="card">',
    `<h2>${escapeHtml(currentCategory.title)}</h2>`,
    `<p class="lead">${items.length} поз.</p>`,
    `<label class="fl">Подзаголовок<input type="text" id="i_subtitle" value="${escapeHtml(currentCategory.subtitle || "")}"></label>`,
    '<div class="row">',
    '<button class="btn ghost" data-a="ren-cat">Переименовать</button>',
    '<span class="grow"></span>',
    '<button class="btn danger" data-a="del-cat">Удалить раздел</button>',
    "</div>",
    "</div>",
    subcatDatalistHtml,
    itemsHtml,
    '<button class="btn wide" data-a="add-item">+ Добавить позицию</button>',
  ].join("\n");

  // Привязка событий для редактирования подзаголовка
  const subtitleInput = $("#i_subtitle");
  if (subtitleInput) {
    subtitleInput.oninput = (e) => {
      currentCategory.subtitle = e.target.value;
      markDirty();
    };
  }

  // Привязка событий для редактирования полей товаров
  document.querySelectorAll("[data-edit]").forEach((input) => {
    input.addEventListener("input", (e) => {
      const field = e.target.getAttribute("data-edit");
      const itemIdx = parseInt(e.target.getAttribute("data-item-idx"), 10);

      contentData.categories[selectedCategoryIndex].items[itemIdx][field] =
        e.target.value;
      markDirty();

      // Обновление превью в заголовке
      const itemId = `${selectedCategoryIndex}:${itemIdx}`;
      const container = document.querySelector(
        `[data-item-container="${itemId}"]`,
      );
      if (!container) return;

      if (field === "name") {
        const nameEl = container.querySelector("b");
        if (nameEl) nameEl.textContent = e.target.value || "Без названия";
      }
      if (field === "price" || field === "subcategory") {
        const currentItem =
          contentData.categories[selectedCategoryIndex].items[itemIdx];
        const statusEl = container.querySelector("small");
        if (statusEl) {
          statusEl.textContent = [
            currentItem.subcategory || "",
            currentItem.price || "",
            currentItem.isNew ? "NEW" : "",
            currentItem.isHit ? "ХИТ" : "",
            currentItem.isStopped ? "Нет в наличии" : "",
          ]
            .filter(Boolean)
            .join(" • ");
        }
      }
    });
  });
}
// ===== ОБРАБОТКА ПЕРЕКЛЮЧАТЕЛЯ СТОП-ЛИСТА И ЗАГРУЗКИ ФОТОГРАФИЙ =====
document.addEventListener("change", async (e) => {
  const stopToggle = e.target.closest("[data-toggle-stop]");
  if (stopToggle) {
    const itemIndex = parseInt(stopToggle.getAttribute("data-toggle-stop"), 10);
    contentData.categories[selectedCategoryIndex].items[itemIndex].isStopped =
      stopToggle.checked;
    markDirty();
    render();
    return;
  }

  const newToggle = e.target.closest("[data-toggle-new]");
  if (newToggle) {
    const itemIndex = parseInt(newToggle.getAttribute("data-toggle-new"), 10);
    const item = contentData.categories[selectedCategoryIndex].items[itemIndex];
    item.isNew = newToggle.checked;
    if (item.isNew) item.isHit = false;
    markDirty();
    render();
    return;
  }

  const hitToggle = e.target.closest("[data-toggle-hit]");
  if (hitToggle) {
    const itemIndex = parseInt(hitToggle.getAttribute("data-toggle-hit"), 10);
    const item = contentData.categories[selectedCategoryIndex].items[itemIndex];
    item.isHit = hitToggle.checked;
    if (item.isHit) item.isNew = false;
    markDirty();
    render();
    return;
  }

  const input = e.target.closest('input[type="file"]');
  if (!input || !input.files || !input.files[0]) return;

  const categoryIndex = parseInt(input.getAttribute("data-upload-cat"), 10);
  const itemIndex = parseInt(input.getAttribute("data-upload-item"), 10);
  const file = input.files[0];

  showToast("Обработка и загрузка фото...");

  try {
    const jpegBlob = await convertToJpeg(file, 900);
    const formData = new FormData();
    formData.append("image", jpegBlob, "photo.jpg");

    const response = await fetch("/admin/api/upload", {
      method: "POST",
      body: formData,
    });

    if (!response.ok) throw new Error(await getErrorMessage(response));

    const data = await response.json();
    contentData.categories[categoryIndex].items[itemIndex].image = data.url;
    markDirty();
    render();
    showToast("Фото загружено! Не забудьте нажать «Сохранить»");
  } catch (error) {
    console.error(error);
    showToast("Ошибка загрузки: " + error.message);
  }
});

// ===== ОБРАБОТКА КЛИКОВ =====
document.addEventListener("click", async (e) => {
  const target = e.target.closest("[data-a], [data-toggle-item]");
  if (!target) return;

  const action = target.getAttribute("data-a");

  // Переключение вкладок
  if (action === "tab") {
    switchTab(target.getAttribute("data-v"));
    return;
  }

  // Переключение категории
  if (action === "cat") {
    selectedCategoryIndex = parseInt(target.getAttribute("data-i"), 10);
    openItemId = null;
    render();
    return;
  }

  // Разворачивание карточки товара
  if (target.hasAttribute("data-toggle-item")) {
    const itemId = target.getAttribute("data-toggle-item");
    openItemId = openItemId === itemId ? null : itemId;
    render();
    return;
  }

  // Удаление фото
  if (action === "clear-image") {
    const itemIndex = parseInt(target.getAttribute("data-i"), 10);
    contentData.categories[selectedCategoryIndex].items[itemIndex].image = "";
    markDirty();
    render();
    return;
  }

  // Добавление категории
  if (action === "add-cat") {
    const categoryName = prompt("Название нового раздела:");
    if (categoryName && categoryName.trim()) {
      const newId = "cat-" + Date.now().toString(36);
      contentData.categories.push({
        id: newId,
        title: categoryName.trim(),
        subtitle: "",
        items: [],
      });
      selectedCategoryIndex = contentData.categories.length - 1;
      openItemId = null;
      markDirty();
      render();
    }
    return;
  }

  // Переименование категории
  if (action === "ren-cat") {
    const currentTitle = contentData.categories[selectedCategoryIndex].title;
    const newName = prompt("Новое название раздела:", currentTitle);
    if (newName && newName.trim()) {
      contentData.categories[selectedCategoryIndex].title = newName.trim();
      markDirty();
      render();
    }
    return;
  }

  // Удаление категории
  if (action === "del-cat") {
    const categoryTitle = contentData.categories[selectedCategoryIndex].title;
    if (confirm(`Удалить раздел "${categoryTitle}" и все его товары?`)) {
      contentData.categories.splice(selectedCategoryIndex, 1);
      selectedCategoryIndex = 0;
      openItemId = null;
      markDirty();
      render();
    }
    return;
  }

  // Добавление товара
  if (action === "add-item") {
    if (!contentData.categories[selectedCategoryIndex].items) {
      contentData.categories[selectedCategoryIndex].items = [];
    }
    contentData.categories[selectedCategoryIndex].items.push({
      name: "Новая позиция",
      desc: "",
      price: "0 р.",
      subcategory: "",
      image: "",
    });
    openItemId = `${selectedCategoryIndex}:${contentData.categories[selectedCategoryIndex].items.length - 1}`;
    markDirty();
    render();
    return;
  }

  // Удаление товара
  if (action === "del-item") {
    const itemIndex = parseInt(target.getAttribute("data-i"), 10);
    if (confirm("Удалить эту позицию?")) {
      contentData.categories[selectedCategoryIndex].items.splice(itemIndex, 1);
      openItemId = null;
      markDirty();
      render();
    }
    return;
  }

  // Сохранение изменений
  if (action === "save") {
    const saveButton = $("#saveBtn");
    saveButton.disabled = true;
    saveButton.textContent = "Сохранение...";

    try {
      const response = await fetch("/admin/api/content", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(contentData),
      });

      if (!response.ok) throw new Error(await getErrorMessage(response));

      hasUnsavedChanges = false;
      updateSaveBar();
      showToast("Изменения успешно сохранены!");
    } catch (error) {
      showToast("Ошибка сохранения: " + error.message);
    } finally {
      saveButton.disabled = false;
      saveButton.textContent = "Сохранить";
    }
  }
});

// ===== ИНИЦИАЛИЗАЦИЯ =====
loadContent();
