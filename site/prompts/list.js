// Renders /prompts/index.json into #prompt-cards. The page's language picks the text.
// The JSON keeps its "skills" field (the data format is unchanged); only words changed.
(function () {
  var lang = document.documentElement.lang || "en";
  var root = document.getElementById("prompt-cards");
  var status = document.getElementById("prompts-status");
  var words = {
    en: { missing: "The prompt library could not be read.", updated: "Updated" },
    "zh-CN": { missing: "读不到指令清单。", updated: "更新" },
    ja: { missing: "プロンプト一覧を読めませんでした。", updated: "更新" }
  };
  var w = words[lang] || words.en;
  function text(map) {
    if (!map || typeof map !== "object") return "";
    if (typeof map[lang] === "string" && map[lang].trim()) return map[lang];
    if (typeof map.en === "string" && map.en.trim()) return map.en;
    for (var key in map) {
      if (typeof map[key] === "string" && map[key].trim()) return map[key];
    }
    return "";
  }
  function fail() {
    status.hidden = false;
    status.textContent = w.missing;
  }
  fetch("/prompts/index.json").then(function (response) {
    if (!response.ok) throw new Error("prompts");
    return response.json();
  }).then(function (data) {
    var prompts = Array.isArray(data.skills) ? data.skills : [];
    if (typeof data.updated === "string" && data.updated) {
      status.hidden = false;
      status.textContent = lang === "en" ? w.updated + " " + data.updated : data.updated + " " + w.updated;
    }
    prompts.forEach(function (prompt) {
      var title = text(prompt && prompt.title);
      if (!title) return;
      var card = document.createElement("article");
      card.className = "card";
      var heading = document.createElement("h2");
      heading.textContent = title;
      var summary = document.createElement("p");
      summary.textContent = text(prompt.summary);
      var body = document.createElement("pre");
      body.textContent = text(prompt.prompt);
      card.appendChild(heading);
      card.appendChild(summary);
      card.appendChild(body);
      root.appendChild(card);
    });
  }).catch(fail);
})();