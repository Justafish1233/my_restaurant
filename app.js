const storageKey = "cuteRestaurantCollector:v1";
const priceRanges = ["100-300", "400-600", "600-1000", "1000↑"];

const starterData = {
  categories: [
    { id: "cat-cafe", name: "咖啡廳", icon: "☕" },
    { id: "cat-hotpot", name: "火鍋", icon: "🍲" },
    { id: "cat-ramen", name: "日式拉麵", icon: "🍜" },
    { id: "cat-dessert", name: "甜點", icon: "🍰" }
  ],
  locations: [
    { id: "loc-zhongshan", name: "中山區" },
    { id: "loc-xinzhuang", name: "新莊區" },
    { id: "loc-da-an", name: "大安區" }
  ],
  restaurants: [
    {
      id: "rest-sample-1",
      name: "粉紅泡泡鬆餅屋",
      categoryId: "cat-dessert",
      locationId: "loc-zhongshan",
      priceRange: "400-600",
      websiteUrl: "https://maps.google.com",
      createdAt: new Date().toISOString()
    },
    {
      id: "rest-sample-2",
      name: "小熊湯咖哩",
      categoryId: "cat-cafe",
      locationId: "loc-da-an",
      priceRange: "600-1000",
      websiteUrl: "",
      createdAt: new Date().toISOString()
    }
  ]
};

let state = loadState();
let currentView = "category";
let selectedCategoryId = state.categories[0]?.id ?? "";
let selectedLocationId = state.locations[0]?.id ?? "";
let pendingDeleteId = "";

const el = {
  groups: document.querySelector("#restaurantGroups"),
  search: document.querySelector("#searchInput"),
  openForm: document.querySelector("#openFormBtn"),
  dialog: document.querySelector("#restaurantDialog"),
  form: document.querySelector("#restaurantForm"),
  formTitle: document.querySelector("#formTitle"),
  closeForm: document.querySelector("#closeFormBtn"),
  resetForm: document.querySelector("#resetFormBtn"),
  restaurantId: document.querySelector("#restaurantId"),
  restaurantName: document.querySelector("#restaurantName"),
  categoryToggle: document.querySelector("#categoryToggle"),
  categoryMenu: document.querySelector("#categoryMenu"),
  locationToggle: document.querySelector("#locationToggle"),
  locationMenu: document.querySelector("#locationMenu"),
  priceOptions: document.querySelector("#priceOptions"),
  websiteUrl: document.querySelector("#websiteUrl"),
  inlineDialog: document.querySelector("#inlineDialog"),
  inlineForm: document.querySelector("#inlineForm"),
  inlineTitle: document.querySelector("#inlineTitle"),
  inlineType: document.querySelector("#inlineType"),
  inlineName: document.querySelector("#inlineName"),
  inlineIcon: document.querySelector("#inlineIcon"),
  emojiField: document.querySelector("#emojiField"),
  inlineNameLabel: document.querySelector("#inlineNameLabel"),
  cancelInline: document.querySelector("#cancelInlineBtn"),
  deleteDialog: document.querySelector("#deleteDialog"),
  deleteText: document.querySelector("#deleteText"),
  cancelDelete: document.querySelector("#cancelDeleteBtn"),
  confirmDelete: document.querySelector("#confirmDeleteBtn"),
  template: document.querySelector("#restaurantCardTemplate")
};

function loadState() {
  const saved = localStorage.getItem(storageKey);
  if (!saved) return structuredClone(starterData);

  try {
    const parsed = JSON.parse(saved);
    return {
      categories: parsed.categories?.length ? parsed.categories : starterData.categories,
      locations: parsed.locations?.length ? parsed.locations : starterData.locations,
      restaurants: Array.isArray(parsed.restaurants) ? parsed.restaurants : []
    };
  } catch {
    return structuredClone(starterData);
  }
}

function saveState() {
  localStorage.setItem(storageKey, JSON.stringify(state));
}

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function byId(collection, id) {
  return collection.find((item) => item.id === id);
}

function ensureSelections() {
  if (!byId(state.categories, selectedCategoryId)) selectedCategoryId = state.categories[0]?.id ?? "";
  if (!byId(state.locations, selectedLocationId)) selectedLocationId = state.locations[0]?.id ?? "";
}

function renderPriceOptions(active = priceRanges[0]) {
  el.priceOptions.innerHTML = priceRanges.map((price) => `
    <label class="price-option">
      <input type="radio" name="priceRange" value="${price}" ${price === active ? "checked" : ""}>
      <span>💰 ${price}</span>
    </label>
  `).join("");
}

function renderCombos() {
  ensureSelections();
  const category = byId(state.categories, selectedCategoryId);
  const location = byId(state.locations, selectedLocationId);
  el.categoryToggle.textContent = category ? `${category.icon} ${category.name}` : "選擇類型";
  el.locationToggle.textContent = location ? `📍 ${location.name}` : "選擇地點";

  el.categoryMenu.innerHTML = state.categories.map((item) => `
    <button class="combo-option" type="button" data-kind="category" data-id="${item.id}" role="option">${item.icon} ${item.name}</button>
  `).join("") + `<button class="inline-add-btn" type="button" data-add="category">+ Add New Category</button>`;

  el.locationMenu.innerHTML = state.locations.map((item) => `
    <button class="combo-option" type="button" data-kind="location" data-id="${item.id}" role="option">📍 ${item.name}</button>
  `).join("") + `<button class="inline-add-btn" type="button" data-add="location">+ Add New Location</button>`;
}

function normalizedRestaurantText(restaurant) {
  const category = byId(state.categories, restaurant.categoryId);
  const location = byId(state.locations, restaurant.locationId);
  return `${restaurant.name} ${category?.name ?? ""} ${category?.icon ?? ""} ${location?.name ?? ""}`.toLowerCase();
}

function filteredRestaurants() {
  const query = el.search.value.trim().toLowerCase();
  return state.restaurants
    .filter((restaurant) => !query || normalizedRestaurantText(restaurant).includes(query))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function renderGroups() {
  const restaurants = filteredRestaurants();
  const groupSource = currentView === "category" ? state.categories : state.locations;
  const fallbackTitle = currentView === "category" ? "未分類" : "未設定地點";
  const fallbackIcon = currentView === "category" ? "🍱" : "📍";

  if (!restaurants.length) {
    el.groups.innerHTML = `
      <div class="empty-state">
        <h2>還沒有符合的餐廳</h2>
        <p>新增一間想吃的店，讓清單變得香香的。</p>
      </div>
    `;
    return;
  }

  const sections = groupSource
    .map((group) => {
      const key = currentView === "category" ? "categoryId" : "locationId";
      return { group, restaurants: restaurants.filter((restaurant) => restaurant[key] === group.id) };
    })
    .filter((section) => section.restaurants.length);

  const missing = restaurants.filter((restaurant) => {
    const id = currentView === "category" ? restaurant.categoryId : restaurant.locationId;
    return !groupSource.some((group) => group.id === id);
  });

  el.groups.innerHTML = [
    ...sections.map(({ group, restaurants: items }) => renderSection(group, items)),
    missing.length ? renderSection({ name: fallbackTitle, icon: fallbackIcon }, missing) : ""
  ].join("");
}

function renderSection(group, restaurants) {
  const icon = currentView === "category" ? group.icon : "📍";
  return `
    <section class="group-section">
      <div class="group-title">
        <h2>${icon ?? "🍱"} ${group.name}</h2>
        <span class="count-pill">${restaurants.length} 間</span>
      </div>
      <div class="card-grid">
        ${restaurants.map(renderCard).join("")}
      </div>
    </section>
  `;
}

function renderCard(restaurant) {
  const category = byId(state.categories, restaurant.categoryId) ?? { name: "未分類", icon: "🍱" };
  const location = byId(state.locations, restaurant.locationId) ?? { name: "未設定" };
  const safeUrl = restaurant.websiteUrl?.trim();

  return `
    <article class="restaurant-card">
      <div class="card-top">
        <h3>${escapeHtml(restaurant.name)}</h3>
        <div class="card-tools">
          <button class="mini-btn edit-btn" type="button" data-edit="${restaurant.id}" aria-label="Edit restaurant">✎</button>
          <button class="mini-btn delete-btn" type="button" data-delete="${restaurant.id}" aria-label="Delete restaurant">🗑</button>
        </div>
      </div>
      <div class="badges">
        <span class="badge">${category.icon} ${escapeHtml(category.name)}</span>
        <span class="badge location">📍 ${escapeHtml(location.name)}</span>
        <span class="badge price">💰 ${restaurant.priceRange}</span>
      </div>
      <a class="visit-btn ${safeUrl ? "" : "disabled"}" href="${safeUrl ? escapeAttribute(safeUrl) : "#"}" target="_blank" rel="noreferrer">
        ${safeUrl ? "Visit Website" : "No Link Yet"}
      </a>
    </article>
  `;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (match) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#039;"
  }[match]));
}

function escapeAttribute(value) {
  return escapeHtml(value).replace(/`/g, "&#096;");
}

function openRestaurantForm(restaurant) {
  closeCombos();
  const isEdit = Boolean(restaurant);
  el.formTitle.textContent = isEdit ? "編輯餐廳" : "新增餐廳";
  el.restaurantId.value = restaurant?.id ?? "";
  el.restaurantName.value = restaurant?.name ?? "";
  selectedCategoryId = restaurant?.categoryId ?? selectedCategoryId;
  selectedLocationId = restaurant?.locationId ?? selectedLocationId;
  el.websiteUrl.value = restaurant?.websiteUrl ?? "";
  renderCombos();
  renderPriceOptions(restaurant?.priceRange ?? priceRanges[0]);
  el.dialog.showModal();
  el.restaurantName.focus();
}

function resetRestaurantForm() {
  el.restaurantId.value = "";
  el.restaurantName.value = "";
  el.websiteUrl.value = "";
  selectedCategoryId = state.categories[0]?.id ?? "";
  selectedLocationId = state.locations[0]?.id ?? "";
  renderCombos();
  renderPriceOptions(priceRanges[0]);
}

function closeCombos() {
  document.querySelectorAll(".combo.open").forEach((combo) => combo.classList.remove("open"));
  document.querySelectorAll(".combo-toggle").forEach((button) => button.setAttribute("aria-expanded", "false"));
}

function openInlineDialog(type) {
  closeCombos();
  el.inlineType.value = type;
  el.inlineName.value = "";
  el.inlineIcon.value = type === "category" ? "🍽️" : "";
  el.emojiField.hidden = type !== "category";
  el.inlineTitle.textContent = type === "category" ? "新增可愛類型" : "新增地點";
  el.inlineNameLabel.textContent = type === "category" ? "類型名稱" : "地點名稱";
  el.inlineDialog.showModal();
  el.inlineName.focus();
}

function addInlineItem(type, name, icon) {
  const cleanName = name.trim();
  if (!cleanName) return;

  if (type === "category") {
    const item = { id: makeId("cat"), name: cleanName, icon: icon.trim() || "🍽️" };
    state.categories.push(item);
    selectedCategoryId = item.id;
  } else {
    const item = { id: makeId("loc"), name: cleanName };
    state.locations.push(item);
    selectedLocationId = item.id;
  }

  saveState();
  renderCombos();
  renderGroups();
}

function upsertRestaurant(event) {
  event.preventDefault();
  const formData = new FormData(el.form);
  const id = el.restaurantId.value;
  const restaurant = {
    id: id || makeId("rest"),
    name: el.restaurantName.value.trim(),
    categoryId: selectedCategoryId,
    locationId: selectedLocationId,
    priceRange: formData.get("priceRange") || priceRanges[0],
    websiteUrl: el.websiteUrl.value.trim(),
    createdAt: id ? byId(state.restaurants, id)?.createdAt ?? new Date().toISOString() : new Date().toISOString()
  };

  if (!restaurant.name || !restaurant.categoryId || !restaurant.locationId) return;

  if (id) {
    state.restaurants = state.restaurants.map((item) => item.id === id ? restaurant : item);
  } else {
    state.restaurants.push(restaurant);
  }

  saveState();
  el.dialog.close();
  resetRestaurantForm();
  renderGroups();
}

function askDelete(id) {
  const restaurant = byId(state.restaurants, id);
  if (!restaurant) return;
  pendingDeleteId = id;
  el.deleteText.textContent = `「${restaurant.name}」會從收藏清單裡移除。`;
  el.deleteDialog.showModal();
}

function deleteRestaurant() {
  state.restaurants = state.restaurants.filter((restaurant) => restaurant.id !== pendingDeleteId);
  pendingDeleteId = "";
  saveState();
  el.deleteDialog.close();
  renderGroups();
}

function bindEvents() {
  el.openForm.addEventListener("click", () => openRestaurantForm());
  el.closeForm.addEventListener("click", () => el.dialog.close());
  el.resetForm.addEventListener("click", resetRestaurantForm);
  el.form.addEventListener("submit", upsertRestaurant);
  el.search.addEventListener("input", renderGroups);

  document.querySelectorAll(".segment-btn").forEach((button) => {
    button.addEventListener("click", () => {
      currentView = button.dataset.view;
      document.querySelectorAll(".segment-btn").forEach((item) => item.classList.toggle("active", item === button));
      renderGroups();
    });
  });

  [el.categoryToggle, el.locationToggle].forEach((button) => {
    button.addEventListener("click", () => {
      const combo = button.closest(".combo");
      const isOpen = combo.classList.contains("open");
      closeCombos();
      combo.classList.toggle("open", !isOpen);
      button.setAttribute("aria-expanded", String(!isOpen));
    });
  });

  document.addEventListener("click", (event) => {
    if (!event.target.closest(".combo")) closeCombos();

    const option = event.target.closest(".combo-option");
    if (option) {
      if (option.dataset.kind === "category") selectedCategoryId = option.dataset.id;
      if (option.dataset.kind === "location") selectedLocationId = option.dataset.id;
      renderCombos();
      closeCombos();
    }

    const inlineAdd = event.target.closest("[data-add]");
    if (inlineAdd) openInlineDialog(inlineAdd.dataset.add);

    const editButton = event.target.closest("[data-edit]");
    if (editButton) openRestaurantForm(byId(state.restaurants, editButton.dataset.edit));

    const deleteButton = event.target.closest("[data-delete]");
    if (deleteButton) askDelete(deleteButton.dataset.delete);
  });

  el.inlineForm.addEventListener("submit", (event) => {
    event.preventDefault();
    addInlineItem(el.inlineType.value, el.inlineName.value, el.inlineIcon.value);
    el.inlineDialog.close();
  });

  el.cancelInline.addEventListener("click", () => el.inlineDialog.close());
  el.cancelDelete.addEventListener("click", () => el.deleteDialog.close());
  el.confirmDelete.addEventListener("click", deleteRestaurant);
}

renderPriceOptions();
renderCombos();
renderGroups();
bindEvents();
