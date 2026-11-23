import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { fetchGithubIssues } from "../mcp_server.js";

afterEach(() => {
  jest.restoreAllMocks();
});

describe("fetchGithubIssues", () => {
  it("should_return_an_error_without_fetching_when_token_is_missing", async () => {
    // Arrange
    const fetchMock = jest.spyOn(globalThis, "fetch");

    // Act
    const result = await fetchGithubIssues("microsoft", "vscode");

    // Assert
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("GITHUB_TOKEN is not set");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("should_return_recent_issues_without_pull_requests_when_github_returns_mixed_items", async () => {
    // Arrange
    const githubItems = [
      { number: 99, pull_request: { url: "https://api.github.com/pulls/99" } },
      {
        number: 98,
        title: "Issue title",
        state: "open",
        body: "Issue body",
        user: { login: "reporter" },
        created_at: "2026-11-23T00:00:00Z",
        html_url: "https://github.com/acme/project/issues/98",
        labels: [{ name: "bug" }]
      }
    ];
    const fetchMock = jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce({
        ok: true,
        json: async () => githubItems
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => []
      });

    // Act
    const result = await fetchGithubIssues("acme", "project", "test-token");

    // Assert
    const issues = JSON.parse(result.content[0].text);
    expect(result.isError).toBeUndefined();
    expect(issues).toEqual([
      {
        number: 98,
        title: "Issue title",
        state: "open",
        body: "Issue body",
        user: "reporter",
        created_at: "2026-11-23T00:00:00Z",
        html_url: "https://github.com/acme/project/issues/98",
        labels: ["bug"]
      }
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer test-token");
  });

  it("should_return_an_error_when_github_api_responds_with_a_failure", async () => {
    // Arrange
    jest.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: false,
      status: 403,
      text: async () => "rate limit exceeded"
    });

    // Act
    const result = await fetchGithubIssues("acme", "project", "test-token");

    // Assert
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("GitHub API returned 403");
    expect(result.content[0].text).toContain("rate limit exceeded");
  });

  it("should_return_an_error_when_github_request_fails", async () => {
    // Arrange
    jest.spyOn(globalThis, "fetch").mockRejectedValue(new Error("network unavailable"));

    // Act
    const result = await fetchGithubIssues("acme", "project", "test-token");

    // Assert
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("failed to fetch GitHub issues");
    expect(result.content[0].text).toContain("network unavailable");
  });
});
