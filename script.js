// ===== Настройки API =====
const QUOTABLE = "https://api.quotable.io";
const DUMMY = "https://dummyjson.com/quotes";

const CATEGORIES = {
  all:        { tags: "",                           keyword: "" },
  motivation: { tags: "motivational|inspirational", keyword: "dream" },
  love:       { tags: "love",                       keyword: "love" },
  life:       { tags: "life",                       keyword: "life" },
  success:    { tags: "success",                    keyword: "success" },
  philosophy: { tags: "philosophy|wisdom",          keyword: "truth" },
};

// Встроенные цитаты: используются, если оба API недоступны
const LOCAL_QUOTES = [
  { category: "motivation", content: "The only way to do great work is to love what you do.", author: "Steve Jobs" },
  { category: "motivation", content: "It always seems impossible until it is done.", author: "Nelson Mandela" },
  { category: "motivation", content: "Whether you think you can, or you think you can't, you're right.", author: "Henry Ford" },
  { category: "love", content: "Where there is love there is life.", author: "Mahatma Gandhi" },
  { category: "love", content: "To love and be loved is to feel the sun from both sides.", author: "David Viscott" },
  { category: "love", content: "Love is composed of a single soul inhabiting two bodies.", author: "Aristotle" },
  { category: "life", content: "Life is what happens when you're busy making other plans.", author: "John Lennon" },
  { category: "life", content: "In the middle of every difficulty lies opportunity.", author: "Albert Einstein" },
  { category: "life", content: "Life is really simple, but we insist on making it complicated.", author: "Confucius" },
  { category: "success", content: "Success is not final, failure is not fatal: it is the courage to continue that counts.", author: "Winston Churchill" },
  { category: "success", content: "Success usually comes to those who are too busy to be looking for it.", author: "Henry David Thoreau" },
  { category: "success", content: "The secret of getting ahead is getting started.", author: "Mark Twain" },
  { category: "philosophy", content: "The unexamined life is not worth living.", author: "Socrates" },
  { category: "philosophy", content: "I think, therefore I am.", author: "René Descartes" },
  { category: "philosophy", content: "He who has a why to live can bear almost any how.", author: "Friedrich Nietzsche" },
].map((q, i) => ({ ...q, id: "local" + i }));

// ===== Элементы =====
const quoteText = document.getElementById("quote-text");
const quoteAuthor = document.getElementById("quote-author");
const newBtn = document.getElementById("new-btn");
const favBtn = document.getElementById("fav-btn");
const copyBtn = document.getElementById("copy-btn");
const categoriesBox = document.getElementById("categories");
const dailyText = document.getElementById("daily-text");
const dailyAuthor = document.getElementById("daily-author");
const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("search-input");
const searchResults = document.getElementById("search-results");
const favoritesBox = document.getElementById("favorites");
const toast = document.getElementById("toast");

let currentQuote = null;
let currentCategory = "all";

// ===== Вспомогательные функции =====
function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2000);
}

const normalizeQuotable = (q) => ({ id: String(q._id), content: q.content, author: q.author });
const normalizeDummy = (q) => ({ id: "d" + q.id, content: q.quote, author: q.author });
const randomItem = (arr) => arr[Math.floor(Math.random() * arr.length)];

// fetch с таймаутом, чтобы запрос не "висел"
async function getJSON(url, timeout = 6000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// ===== Получение случайной цитаты =====
async function fetchRandomQuote(category) {
  const { tags, keyword } = CATEGORIES[category];

  // 1) Quotable
  try {
    const url = `${QUOTABLE}/quotes/random` + (tags ? `?tags=${encodeURIComponent(tags)}` : "");
    const data = await getJSON(url);
    return normalizeQuotable(data[0]);
  } catch (e) {
    console.warn("Quotable недоступен:", e.message);
  }

  // 2) DummyJSON
  try {
    if (keyword) {
      const data = await getJSON(`${DUMMY}/search?q=${encodeURIComponent(keyword)}&limit=50`);
      if (data.quotes.length) return normalizeDummy(randomItem(data.quotes));
    }
    return normalizeDummy(await getJSON(`${DUMMY}/random`));
  } catch (e) {
    console.warn("DummyJSON недоступен:", e.message);
  }

  // 3) Встроенный список
  const pool = category === "all" ? LOCAL_QUOTES : LOCAL_QUOTES.filter((q) => q.category === category);
  return randomItem(pool);
}

// ===== Отображение =====
function renderQuote(quote) {
  currentQuote = quote;
  quoteText.textContent = `“${quote.content}”`;
  quoteAuthor.textContent = quote.author;
  updateShareLinks();
  updateFavButton();
}

async function loadNewQuote() {
  newBtn.disabled = true;
  quoteText.textContent = "Загрузка...";
  quoteAuthor.textContent = "";
  renderQuote(await fetchRandomQuote(currentCategory));
  newBtn.disabled = false;
}

// ===== Категории =====
categoriesBox.addEventListener("click", (e) => {
  const chip = e.target.closest(".chip");
  if (!chip) return;
  document.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
  chip.classList.add("active");
  currentCategory = chip.dataset.category;
  loadNewQuote();
});

newBtn.addEventListener("click", loadNewQuote);

// ===== Избранное (LocalStorage) =====
function getFavorites() {
  try {
    return JSON.parse(localStorage.getItem("favorites")) || [];
  } catch {
    return [];
  }
}

function saveFavorites(list) {
  localStorage.setItem("favorites", JSON.stringify(list));
}

function isFavorite(quote) {
  return quote && getFavorites().some((f) => f.id === quote.id);
}

function updateFavButton() {
  favBtn.textContent = isFavorite(currentQuote) ? "♥ Убрать из избранного" : "♡ В избранное";
}

favBtn.addEventListener("click", () => {
  if (!currentQuote) return;
  let list = getFavorites();
  if (isFavorite(currentQuote)) {
    list = list.filter((f) => f.id !== currentQuote.id);
    showToast("Удалено из избранного");
  } else {
    list.push(currentQuote);
    showToast("Добавлено в избранное");
  }
  saveFavorites(list);
  updateFavButton();
  renderFavorites();
});

// Общая функция для строки списка (избранное и поиск)
function createListItem(q, buttonText, onClick) {
  const item = document.createElement("div");
  item.className = "list-item";

  const info = document.createElement("div");
  const p = document.createElement("p");
  p.textContent = `“${q.content}”`;
  const small = document.createElement("small");
  small.textContent = "— " + q.author;
  info.append(p, small);

  const btn = document.createElement("button");
  btn.className = "small-btn";
  btn.textContent = buttonText;
  btn.addEventListener("click", onClick);

  item.append(info, btn);
  return item;
}

function renderFavorites() {
  const list = getFavorites();
  favoritesBox.innerHTML = "";
  if (!list.length) {
    favoritesBox.innerHTML = '<p class="empty">Пока нет избранных цитат</p>';
    return;
  }
  list.forEach((q) => {
    favoritesBox.appendChild(
      createListItem(q, "Удалить", () => {
        saveFavorites(getFavorites().filter((f) => f.id !== q.id));
        renderFavorites();
        updateFavButton();
      })
    );
  });
}

// ===== Поиск =====
searchForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const query = searchInput.value.trim();
  if (!query) return;

  searchResults.innerHTML = '<p class="empty">Поиск...</p>';
  const results = await searchQuotes(query);
  renderSearchResults(results);
});

async function searchQuotes(query) {
  const q = encodeURIComponent(query);

  // 1) Quotable: по тексту и по автору
  try {
    const [byText, byAuthor] = await Promise.all([
      getJSON(`${QUOTABLE}/search/quotes?query=${q}&limit=10`),
      getJSON(`${QUOTABLE}/search/quotes?query=${q}&fields=author&limit=10`),
    ]);
    const all = [...byAuthor.results, ...byText.results].map(normalizeQuotable);
    return all.filter((item, i) => all.findIndex((x) => x.id === item.id) === i);
  } catch (e) {
    console.warn("Поиск Quotable не удался:", e.message);
  }

  // 2) DummyJSON
  try {
    const data = await getJSON(`${DUMMY}/search?q=${q}&limit=10`);
    const found = data.quotes.map(normalizeDummy);
    if (found.length) return found;
  } catch (e) {
    console.warn("Поиск DummyJSON не удался:", e.message);
  }

  // 3) Встроенный список
  const lower = query.toLowerCase();
  return LOCAL_QUOTES.filter(
    (item) => item.author.toLowerCase().includes(lower) || item.content.toLowerCase().includes(lower)
  );
}

function renderSearchResults(results) {
  searchResults.innerHTML = "";
  if (!results.length) {
    searchResults.innerHTML = '<p class="empty">Ничего не найдено. Попробуйте искать на английском.</p>';
    return;
  }
  results.forEach((q) => {
    searchResults.appendChild(
      createListItem(q, "♡ В избранное", () => {
        const list = getFavorites();
        if (list.some((f) => f.id === q.id)) {
          showToast("Уже в избранном");
          return;
        }
        list.push(q);
        saveFavorites(list);
        renderFavorites();
        showToast("Добавлено в избранное");
      })
    );
  });
}

// ===== Поделиться =====
function shareText() {
  return `“${currentQuote.content}” — ${currentQuote.author}`;
}

function updateShareLinks() {
  const text = encodeURIComponent(shareText());
  document.getElementById("share-telegram").href =
    `https://t.me/share/url?url=${encodeURIComponent(location.href)}&text=${text}`;
  document.getElementById("share-whatsapp").href = `https://wa.me/?text=${text}`;
  document.getElementById("share-twitter").href = `https://twitter.com/intent/tweet?text=${text}`;
}

copyBtn.addEventListener("click", async () => {
  if (!currentQuote) return;
  try {
    await navigator.clipboard.writeText(shareText());
    showToast("Цитата скопирована");
  } catch {
    showToast("Не удалось скопировать");
  }
});

document.getElementById("share-native").addEventListener("click", async () => {
  if (!currentQuote) return;
  if (navigator.share) {
    try { await navigator.share({ text: shareText() }); } catch {}
  } else {
    showToast("Браузер не поддерживает это. Используйте «Копировать»");
  }
});

// ===== Цитата дня =====
async function loadDailyQuote() {
  const today = new Date().toISOString().slice(0, 10);
  try {
    const saved = JSON.parse(localStorage.getItem("dailyQuote"));
    if (saved && saved.date === today) {
      showDaily(saved.quote);
      return;
    }
  } catch {}

  const quote = await fetchRandomQuote("all");
  localStorage.setItem("dailyQuote", JSON.stringify({ date: today, quote }));
  showDaily(quote);
}

function showDaily(q) {
  dailyText.textContent = `“${q.content}”`;
  dailyAuthor.textContent = q.author;
}

// ===== Запуск =====
loadDailyQuote();
loadNewQuote();
renderFavorites();