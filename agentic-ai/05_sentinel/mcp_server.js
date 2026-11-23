import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { pathToFileURL } from "node:url";

const GITHUB_API = "https://api.github.com";
const ISSUE_LIMIT = 5;
const PAGE_SIZE = 30;
const MAX_PAGES = 3;
const REQUEST_TIMEOUT_MS = 15000;

const server = new Server(
  { name: "sentinel", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "fetch_github_issues",
        description: "Fetches the 5 most recent issues from a GitHub repository. Pull requests are excluded.",
        inputSchema: {
          type: "object",
          properties: {
            owner: { type: "string", description: "Repository owner, for example nodejs" },
            repo: { type: "string", description: "Repository name, for example node" }
          },
          required: ["owner", "repo"]
        }
      }
    ]
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  if (request.params.name !== "fetch_github_issues") {
    throw new Error("Unknown tool");
  }

  const owner = request.params.arguments?.owner;
  const repo = request.params.arguments?.repo;
  return fetchGithubIssues(owner, repo, process.env.GITHUB_TOKEN);
});

export async function fetchGithubIssues(owner, repo, token) {
  if (!owner || !repo) {
    return toolError("Error: owner and repo are required.");
  }
  if (!token) {
    return toolError("Error: GITHUB_TOKEN is not set.");
  }

  const issues = [];

  try {
    for (let page = 1; page <= MAX_PAGES && issues.length < ISSUE_LIMIT; page += 1) {
      const url = new URL(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues`,
        GITHUB_API
      );
      url.searchParams.set("state", "all");
      url.searchParams.set("sort", "created");
      url.searchParams.set("direction", "desc");
      url.searchParams.set("per_page", String(PAGE_SIZE));
      url.searchParams.set("page", String(page));

      const response = await fetch(url, {
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${token}`,
          "User-Agent": "Sentinel",
          "X-GitHub-Api-Version": "2022-11-28"
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      });

      if (!response.ok) {
        const detail = (await response.text()).slice(0, 200);
        return toolError(`Error: GitHub API returned ${response.status} for ${owner}/${repo}. ${detail}`);
      }

      const pageItems = await response.json();
      if (!Array.isArray(pageItems) || pageItems.length === 0) {
        break;
      }

      for (const item of pageItems) {
        if (item.pull_request) {
          continue;
        }
        issues.push({
          number: item.number,
          title: item.title,
          state: item.state,
          body: item.body,
          user: item.user?.login ?? null,
          created_at: item.created_at,
          html_url: item.html_url,
          labels: Array.isArray(item.labels) ? item.labels.map((label) => label.name) : []
        });
        if (issues.length === ISSUE_LIMIT) {
          break;
        }
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown failure";
    return toolError(`Error: failed to fetch GitHub issues (${message}).`);
  }

  return {
    content: [{ type: "text", text: JSON.stringify(issues, null, 2) }]
  };
}

function toolError(text) {
  return {
    content: [{ type: "text", text }],
    isError: true
  };
}

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Sentinel MCP server started and listening on stdio");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error("Fatal error:", error);
    process.exit(1);
  });
}
