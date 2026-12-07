(() => {
  const categories = [
    {
      id: "releases", label: "Sorties majeures",
      query: '("lance" OR "sortie" OR "nouvelle version" OR "available now" OR "released" OR "unveils") (Microsoft OR Apple OR Google OR OpenAI OR Nvidia OR Meta OR Samsung OR Amazon OR Mistral OR Anthropic) (Windows OR iPhone OR Android OR IA OR AI OR GPU OR logiciel OR cloud) -opinion -tribune -interview -discours when:7d',
      tag: "Sortie majeure"
    },
    {
      id: "cyber", label: "Failles critiques",
      query: '("zero-day" OR "zero day" OR "actively exploited" OR "exploited in the wild" OR "faille critique" OR "vulnérabilité critique" OR "cyberattaque majeure" OR "massive cyberattack" OR "ransomware attack") (Microsoft OR Apple OR Google OR Cisco OR Fortinet OR Ivanti OR VMware OR Adobe OR Windows OR Android OR CERT-FR OR CISA) -opinion -tribune -discours when:7d',
      tag: "Faille / cyber critique"
    },
    {
      id: "major", label: "Grandes actus",
      query: '("panne mondiale" OR "global outage" OR acquisition OR rachète OR "cyberattaque majeure" OR "massive data breach" OR "amende record" OR "antitrust" OR "launches new" OR "announces major") (Microsoft OR Apple OR Google OR Amazon OR Meta OR OpenAI OR Nvidia OR France OR Europe OR Cloudflare OR AWS) -opinion -tribune -éditorial -interview -discours when:7d',
      tag: "Grande actualité"
    }
  ];
  const trustedPublishers = [
    "afp", "associated press", "bbc", "bfm", "bloomberg", "cisa", "cnbc", "cert-fr",
    "europe 1", "france 24", "franceinfo", "le figaro", "le monde", "les echos", "rtl", "reuters", "tf1",
    "the guardian", "the verge", "wired", "01net", "numerama", "zdnet", "ars technica",
    "techcrunch", "cnet", "bleepingcomputer", "securityweek", "microsoft", "apple",
    "google", "cisco", "adobe", "nvidia", "amazon", "cloudflare", "mozilla"
  ];
  const excludedTitlePattern = /\b(tribune|opinion|éditorial|editorial|chronique|interview|podcast|discours|speech|remarks|keynote|op-ed|test|tested|essai|review|comparatif|guide d'achat)\b/i;
  const minorVulnerabilityPattern = /\b(CVE-\d{4}-\d+|linux|kernel|librairie|library|plugin|extension)\b/i;
  const releasePattern = /\b(lance|lancé|lancement|dévoile|déploie|released|release|launches|launch|unveils|rolls out|now available|introduces|nouvelle version|version \d+(?:\.\d+)*)\b/i;
  const criticalPattern = /\b(zero[- ]day|actively exploited|exploited in the wild|exploitation active|exploitée|exploité|faille critique|vulnérabilité critique|critical vulnerability|critical flaw|cyberattaque majeure|massive cyberattack|ransomware|rançongiciel|ransomware attack|zero[- ]click)\b/i;
  const releaseEntityPattern = /\b(apple|iphone|ipad|ios|macos|microsoft|windows|surface|copilot|google|pixel|android|gemini|openai|chatgpt|nvidia|geforce|meta|samsung|amazon|aws|mistral|anthropic|claude|xbox|playstation|chrome|firefox|cloudflare)\b/i;
  const releaseNoisePattern = /\b(planifie|université|university|j'ai testé|j’ai testé|test complet|comparatif|guide d'achat|promo|promotions|bons plans|jeux vidéo)\b/i;
  const majorPattern = /\b(panne mondiale|global outage|worldwide outage|panne majeure|services down|service outage|major outage|acquisition|rachète|racheté|amende record|record fine|antitrust|cyberattaque majeure|cyberattaque massive|massive cyberattack|massive data breach|fuite massive|millions d'utilisateurs|millions de clients|annonce majeure|major announcement|data breach exposes|breach exposes|des millions de comptes|exposed millions|millions affected)\b/i;
  const state = { articles: [], active: "all" };
  const feed = document.getElementById("feed");

  function cleanText(value) {
    const node = document.createElement("div");
    node.innerHTML = value || "";
    return (node.textContent || node.innerText || "").replace(/\s+/g, " ").trim();
  }

  function getPublisher(item) {
    const match = (item.content_html || "").match(/<font\b[^>]*>([\s\S]*?)<\/font>/i);
    if (match) return cleanText(match[1]);
    const titleMatch = cleanText(item.title).match(/\s+[—–-]\s+([^—–-]+)$/);
    return titleMatch ? titleMatch[1].trim() : "Média partenaire";
  }

  function score(article) {
    const title = article.title;
    if (article.category.id === "releases") return releasePattern.test(title) ? 10 : 0;
    if (article.category.id === "cyber") return criticalPattern.test(title) ? 10 : 0;
    return majorPattern.test(title) ? 10 : 0;
  }

  function isTrustedPublisher(source) {
    const normalized = source.toLocaleLowerCase("fr");
    return trustedPublishers.some(publisher => normalized.includes(publisher));
  }

  function isRelevant(article) {
    const title = article.title;
    if (!title || excludedTitlePattern.test(title) || !isTrustedPublisher(article.source)) return false;
    if (article.category.id === "releases") {
      return releasePattern.test(title) && releaseEntityPattern.test(title) && !releaseNoisePattern.test(title);
    }
    if (article.category.id === "cyber") {
      if (!criticalPattern.test(title)) return false;
      return !minorVulnerabilityPattern.test(title) || /\b(actively exploited|exploited in the wild|zero.day|critical|critique|exploitation active)\b/i.test(title);
    }
    return majorPattern.test(title);
  }

  function timeAgo(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Date inconnue";
    const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));
    if (minutes < 60) return `Il y a ${Math.max(1, minutes)} min`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `Il y a ${hours} h`;
    const days = Math.floor(hours / 24);
    return days === 1 ? "Hier" : `Il y a ${days} jours`;
  }

  function articleTemplate(article) {
    const category = article.category;
    const item = document.createElement("article");
    item.className = "article";
    const top = document.createElement("div");
    top.className = "article-top";
    const source = document.createElement("div");
    source.className = "article-source";
    const avatar = document.createElement("span");
    avatar.className = "source-avatar";
    avatar.textContent = (article.source || "?").trim().charAt(0).toUpperCase();
    const sourceName = document.createElement("span");
    sourceName.textContent = article.source || "Google Actualités";
    source.append(avatar, sourceName);
    const date = document.createElement("span");
    date.className = "article-date";
    date.textContent = timeAgo(article.date);
    top.append(source, date);

    const heading = document.createElement("h2");
    const link = document.createElement("a");
    link.href = article.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = article.title;
    heading.append(link);

    const summary = document.createElement("p");
    summary.className = "article-summary";
    summary.textContent = article.summary || "Ouvre l'article pour consulter les détails auprès du média.";

    const bottom = document.createElement("div");
    bottom.className = "article-bottom";
    const tag = document.createElement("span");
    tag.className = `tag ${category.id}`;
    tag.textContent = category.tag;
    const articleLink = document.createElement("a");
    articleLink.className = "article-link";
    articleLink.href = article.url;
    articleLink.target = "_blank";
    articleLink.rel = "noopener noreferrer";
    articleLink.textContent = "Lire l'article ↗";
    bottom.append(tag, articleLink);
    item.append(top, heading, summary, bottom);
    return item;
  }

  function render() {
    const term = document.getElementById("search").value.trim().toLocaleLowerCase("fr");
    const sort = document.getElementById("sort").value;
    let visible = state.articles.filter(article => {
      const matchesCategory = state.active === "all" || article.category.id === state.active;
      const matchesSearch = !term || `${article.title} ${article.summary} ${article.source}`.toLocaleLowerCase("fr").includes(term);
      return matchesCategory && matchesSearch;
    });
    visible.sort((a, b) => sort === "relevant" ? b.score - a.score || new Date(b.date) - new Date(a.date) : new Date(b.date) - new Date(a.date));
    feed.replaceChildren();
    if (!visible.length) {
      const empty = document.createElement("div");
      empty.className = "state";
      empty.innerHTML = "<strong>Aucun article pour ces critères</strong>Essaie un autre mot-clé ou une autre catégorie.";
      feed.append(empty);
      return;
    }
    visible.forEach(article => feed.append(articleTemplate(article)));
  }

  function updateSummary() {
    document.getElementById("article-count").textContent = state.articles.length;
    const media = new Set(state.articles.map(article => article.source).filter(Boolean));
    document.getElementById("media-count").textContent = media.size;
    document.getElementById("count-all").textContent = state.articles.length;
    categories.forEach(category => {
      const count = state.articles.filter(article => article.category.id === category.id).length;
      document.getElementById(`count-${category.id}`).textContent = count;
    });
    const counts = new Map();
    state.articles.forEach(article => counts.set(article.source, (counts.get(article.source) || 0) + 1));
    const sortedSources = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
    const list = document.getElementById("sources");
    list.replaceChildren();
    if (!sortedSources.length) {
      const row = document.createElement("div");
      row.className = "source-row";
      row.textContent = "Aucun média disponible";
      list.append(row);
      return;
    }
    sortedSources.forEach(([name, count]) => {
      const row = document.createElement("div");
      row.className = "source-row";
      const label = document.createElement("span");
      label.textContent = name;
      const amount = document.createElement("span");
      amount.textContent = count;
      row.append(label, amount);
      list.append(row);
    });
  }

  function showError() {
    feed.replaceChildren();
    const panel = document.createElement("div");
    panel.className = "state";
    panel.innerHTML = "<strong>Impossible de charger le fil pour le moment</strong>Vérifie ta connexion puis actualise. Le flux est fourni par Google Actualités.";
    const button = document.createElement("button");
    button.textContent = "Réessayer";
    button.addEventListener("click", loadNews);
    panel.append(button);
    feed.append(panel);
    document.getElementById("sources").innerHTML = '<div class="source-row"><span>Sources en attente</span></div>';
  }

  async function loadNews() {
    feed.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
    document.getElementById("updated").textContent = "Actualisation en cours";
    document.getElementById("update-time").textContent = "en cours…";
    const results = await Promise.allSettled(categories.map(async category => {
      const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(category.query)}&hl=fr&gl=FR&ceid=FR:fr`;
      const apiUrl = `https://feed2json.org/convert?url=${encodeURIComponent(rssUrl)}`;
      const response = await fetch(apiUrl);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      return (data.items || []).map(item => {
        const source = getPublisher(item);
        let title = cleanText(item.title);
        const titleLower = title.toLocaleLowerCase("fr");
        for (const separator of [" - ", " – ", " — "]) {
          const suffix = `${separator}${source}`;
          if (titleLower.endsWith(suffix.toLocaleLowerCase("fr"))) {
            title = title.slice(0, -suffix.length).trim();
            break;
          }
        }
        const summary = cleanText(item.summary);
        if (!title) return null;
        const article = {
          title, summary: summary.startsWith(title) ? "" : summary,
          date: item.date_published || item.pubDate, url: item.url || item.link, source
        };
        article.category = category;
        article.score = score(article);
        const publishedAt = new Date(article.date);
        if (!Number.isNaN(publishedAt.getTime()) && Date.now() - publishedAt.getTime() > 7 * 24 * 60 * 60 * 1000) return null;
        return isRelevant(article) ? article : null;
      }).filter(Boolean);
    }));
    const successful = results.filter(result => result.status === "fulfilled");
    const articles = successful.flatMap(result => result.value
      .sort((a, b) => b.score - a.score || new Date(b.date) - new Date(a.date))
      .slice(0, 8));
    if (!successful.length) {
      showError();
      document.getElementById("updated").textContent = "Sources momentanément indisponibles";
      document.getElementById("update-time").textContent = "indisponible";
      return;
    }
    const unique = new Map();
    articles.forEach(article => {
      const key = article.url || article.title;
      if (!unique.has(key) || article.score > unique.get(key).score) unique.set(key, article);
    });
    state.articles = [...unique.values()];
    updateSummary();
    render();
    const now = new Date();
    document.getElementById("updated").textContent = `Mis à jour à ${now.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`;
    document.getElementById("update-time").textContent = now.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
    if (successful.length < categories.length) {
      document.getElementById("updated").textContent += ` · ${categories.length - successful.length} flux indisponible(s)`;
    }
  }

  document.getElementById("category-nav").addEventListener("click", event => {
    const button = event.target.closest("[data-category]");
    if (!button) return;
    state.active = button.dataset.category;
    document.querySelectorAll(".nav-item").forEach(item => item.classList.toggle("active", item === button));
    render();
  });
  document.getElementById("search").addEventListener("input", render);
  document.getElementById("sort").addEventListener("change", render);
  document.getElementById("refresh").addEventListener("click", loadNews);
  loadNews();
})();
