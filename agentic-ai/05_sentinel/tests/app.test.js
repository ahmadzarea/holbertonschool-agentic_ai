import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "@jest/globals";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");

function loadDashboard() {
  const dom = new JSDOM(html, { runScripts: "outside-only" });
  dom.window.eval(app);
  return dom;
}

describe("Sentinel dashboard", () => {
  it("should_render_issue_metrics_and_cards_when_dashboard_loads", () => {
    // Arrange

    // Act
    const dom = loadDashboard();

    // Assert
    expect(dom.window.document.querySelector("#open-count").textContent).toBe("5");
    expect(dom.window.document.querySelector("#router-count").textContent).toBe("2");
    expect(dom.window.document.querySelectorAll(".issue-card")).toHaveLength(5);
    dom.window.close();
  });

  it("should_show_only_model_issues_when_models_filter_is_selected", () => {
    // Arrange
    const dom = loadDashboard();
    const modelsFilter = dom.window.document.querySelector('[data-filter="models"]');

    // Act
    modelsFilter.click();

    // Assert
    const issueReferences = [...dom.window.document.querySelectorAll(".issue-ref")].map(
      (reference) => reference.textContent
    );
    expect(issueReferences).toEqual(["#349730", "#349727"]);
    expect(modelsFilter.getAttribute("aria-pressed")).toBe("true");
    dom.window.close();
  });

  it("should_show_matching_issue_when_search_query_is_entered", () => {
    // Arrange
    const dom = loadDashboard();
    const search = dom.window.document.querySelector("#issue-search");
    search.value = "Albatross";

    // Act
    search.dispatchEvent(new dom.window.Event("input"));

    // Assert
    expect(dom.window.document.querySelectorAll(".issue-card")).toHaveLength(1);
    expect(dom.window.document.querySelector(".issue-title").textContent).toContain("Albatross");
    expect(dom.window.document.querySelector("#empty-state").hidden).toBe(true);
    dom.window.close();
  });

  it("should_show_empty_state_when_search_has_no_matches", () => {
    // Arrange
    const dom = loadDashboard();
    const search = dom.window.document.querySelector("#issue-search");
    search.value = "no matching issue";

    // Act
    search.dispatchEvent(new dom.window.Event("input"));

    // Assert
    expect(dom.window.document.querySelectorAll(".issue-card")).toHaveLength(0);
    expect(dom.window.document.querySelector("#empty-state").hidden).toBe(false);
    dom.window.close();
  });
});
