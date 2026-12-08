// Renders /skills/index.json into #skill-cards. The page's language picks the text.
(function () {
  var lang = document.documentElement.lang || "en";
  var root = document.getElementById("skill-cards");
  var status = document.getElementById("skills-status");
  var words = {
    en: { missing: "The skills list could not be read.", updated: "Updated" },
    "zh-CN": { missing: "读不到技能清单。", updated: "更新" },
    ja: { missing: "スキル一覧を読めませんでした。", updated: "更新" }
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
  fetch("/skills/index.json").then(function (response) {
    if (!response.ok) throw new Error("skills");
    return response.json();
  }).then(function (data) {
    var skills = Array.isArray(data.skills) ? data.skills : [];
    if (typeof data.updated === "string" && data.updated) {
      status.hidden = false;
      status.textContent = lang === "en" ? w.updated + " " + data.updated : data.updated + " " + w.updated;
    }
    skills.forEach(function (skill) {
      var title = text(skill && skill.title);
      if (!title) return;
      var card = document.createElement("article");
      card.className = "card";
      var heading = document.createElement("h2");
      heading.textContent = title;
      var summary = document.createElement("p");
      summary.textContent = text(skill.summary);
      var body = document.createElement("pre");
      body.textContent = text(skill.prompt);
      card.appendChild(heading);
      card.appendChild(summary);
      card.appendChild(body);
      root.appendChild(card);
    });
  }).catch(fail);
})();
