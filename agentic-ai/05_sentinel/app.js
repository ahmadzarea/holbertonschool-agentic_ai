const issues = [
  {
    number: 349733,
    title: "Copilot harness ignores the Local harness auto-compaction threshold setting",
    state: "open",
    category: "Agent experience",
    group: "harness",
    labels: [],
    summary:
      "The existing conversation-history threshold setting does not affect Copilot-harness sessions. The report asks for a Copilot-harness control without changing the model's context budget.",
    url: "https://github.com/microsoft/vscode/issues/349733"
  },
  {
    number: 349730,
    title: "Model routers",
    state: "open",
    category: "Feature",
    group: "models",
    labels: ["agent-host"],
    summary:
      "A preview feature routes chats to configured models and can provide route-specific guidance. The issue also tracks planned authoring, sharing, and reliability improvements.",
    url: "https://github.com/microsoft/vscode/issues/349730"
  },
  {
    number: 349728,
    title: "Sync issues after recent VS Code update",
    state: "open",
    category: "Bug report",
    group: "stability",
    labels: [],
    summary:
      "The reporter noticed sync issues after a recent update and mentions repeatedly freeing disk space, but provides little detail about what is failing.",
    url: "https://github.com/microsoft/vscode/issues/349728"
  },
  {
    number: 349727,
    title: "Test: Model routers (routing and route guidance)",
    state: "open",
    category: "Test plan",
    group: "models",
    labels: ["testplan-item"],
    summary:
      "The test plan covers enabling routers, creating one, model-picker details, route selection and switching, and whether route guidance is followed.",
    url: "https://github.com/microsoft/vscode/issues/349727"
  },
  {
    number: 349724,
    title: "Albatross (Preview) – Model Not Supported Error",
    state: "open",
    category: "Model compatibility",
    group: "stability",
    labels: [],
    summary:
      "A prompt using the Albatross preview model returns HTTP 400 with a model_not_supported error. The report asks whether the model is available for the account.",
    url: "https://github.com/microsoft/vscode/issues/349724"
  }
];

const issueList = document.getElementById("issues");
const searchInput = document.getElementById("issue-search");
const emptyState = document.getElementById("empty-state");
const resultCount = document.getElementById("result-count");
const filterButtons = [...document.querySelectorAll(".filter-button")];
let activeFilter = "all";

document.getElementById("open-count").textContent = String(
  issues.filter((issue) => issue.state === "open").length
);
document.getElementById("router-count").textContent = String(
  issues.filter((issue) => issue.group === "models").length
);
document.getElementById("labeled-count").textContent = String(
  issues.filter((issue) => issue.labels.length > 0).length
);
document.getElementById("all-count").textContent = String(issues.length);
document.getElementById("newest-issue").textContent = `#${issues[0].number}`;

function createIssueCard(issue) {
  const article = document.createElement("article");
  article.className = "issue-card";

  const topLine = document.createElement("div");
  topLine.className = "issue-topline";

  const issueRef = document.createElement("a");
  issueRef.className = "issue-ref";
  issueRef.href = issue.url;
  issueRef.target = "_blank";
  issueRef.rel = "noreferrer";
  issueRef.textContent = `#${issue.number}`;

  const state = document.createElement("span");
  state.className = "issue-state";
  const stateDot = document.createElement("span");
  stateDot.className = "state-dot";
  stateDot.setAttribute("aria-hidden", "true");
  state.append(stateDot, document.createTextNode(issue.state));

  const category = document.createElement("span");
  category.className = "issue-category";
  category.textContent = issue.category;
  topLine.append(issueRef, state, category);

  const title = document.createElement("h3");
  title.className = "issue-title";
  const titleLink = issueRef.cloneNode(false);
  titleLink.className = "issue-title-link";
  titleLink.textContent = issue.title;
  title.appendChild(titleLink);

  const summary = document.createElement("p");
  summary.className = "issue-summary";
  summary.textContent = issue.summary;

  const bottomLine = document.createElement("div");
  bottomLine.className = "issue-bottomline";
  const labels = document.createElement("div");
  labels.className = "issue-labels";

  if (issue.labels.length === 0) {
    const noLabel = document.createElement("span");
    noLabel.className = "label-empty";
    noLabel.textContent = "No labels";
    labels.appendChild(noLabel);
  } else {
    for (const labelName of issue.labels) {
      const label = document.createElement("span");
      label.className = "issue-label";
      label.textContent = labelName;
      labels.appendChild(label);
    }
  }

  const openLink = document.createElement("a");
  openLink.className = "open-issue";
  openLink.href = issue.url;
  openLink.target = "_blank";
  openLink.rel = "noreferrer";
  openLink.setAttribute("aria-label", `Open issue ${issue.number} on GitHub`);
  openLink.textContent = "↗";
  bottomLine.append(labels, openLink);

  article.append(topLine, title, summary, bottomLine);
  return article;
}

function renderIssues() {
  const query = searchInput.value.trim().toLowerCase();
  const visibleIssues = issues.filter((issue) => {
    const matchesFilter = activeFilter === "all" || issue.group === activeFilter;
    const searchableText = [
      issue.title,
      issue.summary,
      issue.category,
      issue.number,
      ...issue.labels
    ]
      .join(" ")
      .toLowerCase();
    return matchesFilter && searchableText.includes(query);
  });

  issueList.replaceChildren(...visibleIssues.map(createIssueCard));
  resultCount.textContent = `(${visibleIssues.length})`;
  emptyState.hidden = visibleIssues.length !== 0;
}

for (const button of filterButtons) {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    for (const item of filterButtons) {
      const isActive = item === button;
      item.classList.toggle("is-active", isActive);
      item.setAttribute("aria-pressed", String(isActive));
    }
    renderIssues();
  });
}

searchInput.addEventListener("input", renderIssues);
document.addEventListener("keydown", (event) => {
  if (event.key === "/" && document.activeElement !== searchInput) {
    event.preventDefault();
    searchInput.focus();
  }
  if (event.key === "Escape" && document.activeElement === searchInput) {
    searchInput.value = "";
    searchInput.blur();
    renderIssues();
  }
});

renderIssues();
