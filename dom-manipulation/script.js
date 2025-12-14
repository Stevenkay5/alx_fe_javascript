
const SERVER_URL = "https://jsonplaceholder.typicode.com/posts";
const SYNC_INTERVAL = 30000; // 30 seconds
const LAST_SYNC_KEY = "LastSyncTime";

// ---------- STORAGE KEYS ----------
const LOCAL_STORAGE_KEY = "dynamicQuotes";
const SESSION_STORAGE_KEY = "lastViewedQuote";
const CATEGORY_FILTER_KEY = "selectedCategory";


// ---------- LOAD QUOTES ----------
let quotes = JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY)) || [
  { text: "The best way to predict the future is to create it.", category: "Motivation" },
  { text: "Code is like humor. When you have to explain it, it’s bad.", category: "Programming" },
  { text: "Success is not final; failure is not fatal.", category: "Inspiration" }
];

// ---------- DOM ELEMENTS ----------
const quoteDisplay = document.getElementById("quoteDisplay");
const newQuoteBtn = document.getElementById("newQuote");

// ---------- SAVE QUOTES ----------
function saveQuotes() {
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(quotes));
}

async function fetchServerQuotes() {
  try {
    const response = await fetch(SERVER_URL);
    const data = await response.json();

    // Convert server data into quote format
    return data.slice(0, 10).map(post => ({
      id: post.id,
      text: post.title,
      category: `User-${post.userId}`,
      updatedAt: Date.now(),
      source: "server"
    }));
  } catch (error) {
    console.error("Failed to fetch server quotes:", error);
    return [];
  }
}

async function syncQuotes() {
  const serverQuotes = await fetchServerQuotes();
  if (serverQuotes.length === 0) return;

  const localQuotesMap = new Map(
    quotes.map(q => [q.id || `${q.text}-${q.category}`, q])
  );

  let conflicts = 0;
  let newQuotes = 0;

  serverQuotes.forEach(serverQuote => {
    const key = serverQuote.id;

    if (localQuotesMap.has(key)) {
      // Conflict → server takes precedence
      localQuotesMap.set(key, serverQuote);
      conflicts++;
    } else {
      localQuotesMap.set(key, serverQuote);
      newQuotes++;
    }
  });

  quotes = Array.from(localQuotesMap.values());
  saveQuotes();
  populateCategories();
  filterQuotes();

  localStorage.setItem(LAST_SYNC_KEY, new Date().toISOString());

  showSyncStatus(newQuotes, conflicts);
}

function showSyncStatus(newQuotes, conflicts) {
  const status = document.getElementById("syncStatus");

  status.style.display = "block";
  status.style.padding = "10px";
  status.style.marginTop = "10px";
  status.style.border = "1px solid #4caf50";
  status.style.backgroundColor = "#e8f5e9";

  if (conflicts > 0) {
    status.textContent =
      `Sync complete: ${newQuotes} new quote(s) added, ${conflicts} conflict(s) resolved using server data.`;
  } else {
    status.textContent =
      `Sync complete: ${newQuotes} new quote(s) added. No conflicts detected.`;
  }

  setTimeout(() => {
    status.style.display = "none";
  }, 5000);
}

// ---------- SHOW RANDOM QUOTE ----------
function showRandomQuote() {
  if (quotes.length === 0) {
    quoteDisplay.textContent = "No quotes available.";
    return;
  }

  const randomIndex = Math.floor(Math.random() * quotes.length);
  const quote = quotes[randomIndex];

  quoteDisplay.innerHTML = `
    <p>"${quote.text}"</p>
    <small><strong>Category:</strong> ${quote.category}</small>
  `;

  // Save last viewed quote in session storage
  sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(quote));
}

// ---------- ADD NEW QUOTE ----------

function addQuote() {
  if (!text || !category) {
    alert("Please enter both quote text and category.");
    return;
  } 

  const textInput = document.getElementById("newQuoteText");
  const categoryInput = document.getElementById("newQuoteCategory");

  const text = textInput.value.trim();
  const category = categoryInput.value.trim();

  quotes.push({ text, category });
  saveQuotes();
  populateCategories();
  filterQuotes();

  document.getElementById("newQuoteText").value = "";
  document.getElementById("newQuoteCategory").value = "";

  showRandomQuote();
}

// ---------- RESTORE LAST VIEWED QUOTE ----------
function loadLastViewedQuote() {
  const lastQuote = sessionStorage.getItem(SESSION_STORAGE_KEY);
  if (lastQuote) {
    const quote = JSON.parse(lastQuote);
    quoteDisplay.innerHTML = `
      <p>"${quote.text}"</p>
      <small><strong>Category:</strong> ${quote.category}</small>
    `;
  }
}

function populateCategories() {
  const categoryFilter = document.getElementById("categoryFilter");

  // Get unique categories
  const categories = [...new Set(quotes.map(q => q.category))];

  // Reset dropdown (keep "All Categories")
  categoryFilter.innerHTML = `<option value="all">All Categories</option>`;

  categories.forEach(category => {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category;
    categoryFilter.appendChild(option);
  });

  // Restore last selected filter
  const savedCategory = localStorage.getItem(CATEGORY_FILTER_KEY);
  if (savedCategory) {
    categoryFilter.value = savedCategory;
  }
}

function filterQuotes() {
  const categoryFilter = document.getElementById("categoryFilter");
  const selectedCategory = categoryFilter.value;

  // Save selected filter
  localStorage.setItem(CATEGORY_FILTER_KEY, selectedCategory);

  let filteredQuotes = quotes;

  if (selectedCategory !== "all") {
    filteredQuotes = quotes.filter(
      quote => quote.category === selectedCategory
    );
  }

  displayQuotes(filteredQuotes);
}

function displayQuotes(quotesToDisplay) {
  if (quotesToDisplay.length === 0) {
    quoteDisplay.innerHTML = "<p>No quotes found for this category.</p>";
    return;
  }

  quoteDisplay.innerHTML = "";

  quotesToDisplay.forEach(quote => {
    const quoteElement = document.createElement("div");
    quoteElement.innerHTML = `
      <p>"${quote.text}"</p>
      <small><strong>Category:</strong> ${quote.category}</small>
      <hr>
    `;
    quoteDisplay.appendChild(quoteElement);
  });
}

function exportQuotes() {
  const jsonData = JSON.stringify(quotes, null, 2);
  const blob = new Blob([jsonData], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = "quotes.json";
  a.click();

  URL.revokeObjectURL(url);
}

function importFromJsonFile(event) {
  const fileReader = new FileReader();

  fileReader.onload = function (e) {
    try {
      const importedQuotes = JSON.parse(e.target.result);

      if (!Array.isArray(importedQuotes)) {
        throw new Error("Invalid JSON format");
      }

      // Validate structure
      importedQuotes.forEach(q => {
        if (!q.text || !q.category) {
          throw new Error("Invalid quote object");
        }
      });

      quotes.push(...importedQuotes);
      saveQuotes();
      alert("Quotes imported successfully!");

    } catch (error) {
      alert("Failed to import quotes: " + error.message);
    }
  };

  fileReader.readAsText(event.target.files[0]);
}

async function fetchQuotesFromServer() {
  try {
    const response = await fetch(SERVER_URL);
    const data = await response.json();

    return data.slice(0, 10).map(post => ({
      id: post.id,
      text: post.title,
      category: `User-${post.userId}`,
      source: "server"
    }));
  } catch (error) {
    console.error("Server fetch failed:", error);
    return [];
  }
}

async function syncQuotes() {
  const serverQuotes = await fetchQuotesFromServer();
  if (serverQuotes.length === 0) return;

  const localMap = new Map(quotes.map(q => [q.id, q]));
  let conflictsResolved = 0;

  serverQuotes.forEach(serverQuote => {
    if (localMap.has(serverQuote.id)) {
      // Conflict: server wins
      localMap.set(serverQuote.id, serverQuote);
      conflictsResolved++;
    } else {
      localMap.set(serverQuote.id, serverQuote);
    }
  });

  quotes = Array.from(localMap.values());
  saveQuotes();
  populateCategories();
  filterQuotes();

  showSyncNotification(conflictsResolved);
}

function showSyncNotification(conflicts) {
  const notification = document.getElementById("syncNotification");

  notification.style.display = "block";
  notification.style.padding = "10px";
  notification.style.marginTop = "10px";
  notification.style.border = "1px solid green";

  notification.textContent =
    conflicts > 0
      ? `Sync complete. ${conflicts} conflict(s) resolved using server data.`
      : "Sync complete. No conflicts found.";

  setTimeout(() => {
    notification.style.display = "none";
  }, 5000);
}

// ---------- EVENT LISTENER ----------
ShowNewQuoteBtn.addEventListener("click", showRandomQuote);

// Load session data on startup
loadLastViewedQuote();
populateCategories();
filterQuotes();

setInterval(syncWithServer, SYNC_INTERVAL);
setInterval(syncQuotes, SYNC_INTERVAL);

