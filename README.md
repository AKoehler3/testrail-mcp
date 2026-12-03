# TestRail MCP Server

This Model Context Protocol (MCP) server provides tools for interacting with TestRail directly from Claude AI and other MCP-supported clients like Cursor. It allows you to manage test cases, projects, suites, runs, and more without leaving your conversation with the AI.

## Available Tools

The TestRail MCP server provides the following tools:

| Category | Tools |
|----------|-------|
| **Projects** | `getProjects`, `getProject` |
| **Suites** | `getSuites`, `getSuite`, `addSuite`, `updateSuite` |
| **Cases** | `getCase`, `getCases`, `addCase`, `updateCase`, `deleteCase`, `getCaseTypes`, `getCaseFields`, `copyToSection`, `moveToSection`, `getCaseHistory`, `updateCases`, `addBdd`, `getBdd` |
| **Sections** | `getSection`, `getSections`, `addSection`, `moveSection`, `updateSection`, `deleteSection` |
| **Runs** | `getRuns`, `getRun`, `addRun`, `updateRun`, `deleteRun` |
| **Tests** | `getTests`, `getTest` |
| **Results** | `getResults`, `getResultsForCase`, `getResultsForRun`, `addResultForCase`, `addResultsForCases` |
| **Plans** | `getPlans`, `getPlan`, `addPlan`, `addPlanEntry`, `addRunToPlanEntry`, `updatePlan`, `updatePlanEntry`, `updateRunInPlanEntry`, `rerunPlan`, `closePlan`, `deletePlan` |
| **Milestones** | `getMilestones`, `deleteMilestone` |
| **Shared Steps** | `getSharedSteps` |

### Run Discovery
`getCaseFieldsForProject` returns only the exact requested field system names and retains global plus selected-project configurations. Use it for destination schema checks; `getCaseFields` remains the unfiltered catalog call.


`getRuns` accepts camelCase MCP inputs and translates them to TestRail API query names, including `milestoneId`, `suiteId`, `createdAfter`, `createdBefore`, and `createdBy`. It also accepts:

- `isCompleted: false` for open runs or `true` for completed runs. Omission preserves TestRail's completed-only default. Query both explicitly when both populations are required.
- `includePlanRuns: true` to include plan-owned runs where supported by the TestRail API; `false` or omission retains standalone runs. Known plan children can also be inspected through `getPlan`.
- `limit` from 1 to 250 and a nonnegative integer `offset`.

The tool returns one page, preserving the API's records and pagination inside the existing `runs` response field. Follow the returned continuation through supported limit/offset inputs. Legacy arrays can omit pagination and do not alone prove discovery completeness. The tool rejects out-of-scope records, duplicate IDs, and inconsistent page metadata instead of silently filtering or truncating them into an absence result. It does not automatically traverse the catalog or prove that every API population is supported.

Source changes must be built and the MCP server must load that build before the new schema is available. Existing `npx` sessions continue using their installed/cached package until a separately managed update or local-build launch. Restarting a cached old package alone does not deploy uncommitted local source changes.

### Plan Updates and Reruns

These tools use camelCase MCP inputs and translate them to the documented TestRail API fields:

| Tool | Purpose and identifiers |
| --- | --- |
| `updatePlan` | Update plan metadata with `planId`; accepts optional `name`, `description`, `milestoneId`, `startOn`, `dueOn`, and `refs`. Does not update entries or case selections. |
| `updatePlanEntry` | Update an entry with `planId`, the opaque `entryId` (not the run ID), and `name`. Accepts optional `description`, `assignedtoId`, `startOn`, `dueOn`, `includeAll`, `caseIds`, and `refs`. Does not accept `configIds` or `runs`. |
| `updateRunInPlanEntry` | Update a configuration-based child run with `runId`; requires TestRail 6.4+. Accepts optional `description`, `assignedtoId`, `startOn`, `dueOn`, `includeAll`, `caseIds`, and `refs`. Use `updatePlanEntry` for names. |
| `rerunPlan` | Create a new plan from `planId` in the same project. Accepts optional `name`, `milestoneId`, `statusIds`, `copyAssignees`, and `copyAiPriority` (Cloud only). Does not execute tests, reopen the source plan, or repair another plan. |

For custom selection updates, supply both `includeAll: false` and an explicit ordered `caseIds` array. The client preserves `false`, empty arrays, and empty descriptions/references rather than dropping them. It rejects custom selection with missing/contradictory parameters before sending a request. Explicit empty case selections are passed through to TestRail; its project/server rules may still reject them. No mutation is retried automatically by these methods.

Omit `statusIds` when rerunning every source test; supplying a status list filters the new plan. Empty status lists are rejected rather than given an assumed meaning. Omitted copy flags retain the server defaults. Inactive configurations are preserved by TestRail, and new child-run names, case scope/order/count, configuration applicability, and milestone association must be verified after creation. Rerunning a whole plan is not a single-entry mutation.

Building adds the tools to local `dist`; clients must restart/reconnect to that build and refresh `tools/list` before using them. A cached published package does not acquire local changes. Tool availability does not grant permission to mutate a project or supersede workflow authorization/result-preservation rules. HTTP 403 still requires checking the actual endpoint and account permissions.

Reference: [TestRail Plans API](https://support.testrail.com/hc/en-us/articles/7077711537684-Plans).

### Permanent Deletion

| Tool | Input | TestRail endpoint |
| --- | --- | --- |
| `deletePlan` | `planId` | `POST delete_plan/{plan_id}` |
| `deleteRun` | `runId`, optional `soft` | `POST delete_run/{run_id}`; `soft: true` sends `?soft=1` |
| `deleteMilestone` | `milestoneId` | `POST delete_milestone/{milestone_id}` |

IDs must be positive safe integers. Deletion cannot be undone. Deleting a plan also permanently deletes all of its child runs, tests and results. `deleteRun` is for standalone runs and deletes their tests and results; deleting an individual plan-owned run requires the separate Plans API, which this tool does not expose. Neither plan nor run deletion deletes the underlying test cases.

`deleteRun({runId, soft: true})` returns the API's affected-test data under `preview` without deleting anything. Omitted or false `soft` performs deletion. Plans and milestones have no preview parameter in these tools. Milestone deletion is not a substitute for explicitly cleaning up associated plans and runs.

These are generic destructive tools, not sandbox-only reset operations. The caller must obtain explicit current-request authorization, verify exact target/project ownership and dependencies, protect shared fixtures/results, and confirm the outcome with supported reads. Tool descriptions and input validation are not an authorization sandbox. No automatic discovery, cascade orchestration, state reset, retry, or deletion-on-startup is added. API errors (including permission denial, missing targets and rate limits) remain errors; a failed/uncertain request must not be blindly retried.

Rebuild and restart/reconnect the MCP server to refresh `tools/list`. Adding these tools does not enable a sprint reset workflow or establish live deletion permissions.

References: [Plans](https://support.testrail.com/hc/en-us/articles/7077711537684-Plans), [Runs](https://support.testrail.com/hc/en-us/articles/7077874763156-Runs), [Milestones](https://support.testrail.com/hc/en-us/articles/7077723976084-Milestones).

## Requirements

- Node.js 20.18.1 or newer
- Git
- A TestRail account with API access

## Use with VS Code

Add the following to `.vscode/mcp.json`. `npx` downloads this repository, builds the package, and runs the MCP server locally. Each user supplies their own TestRail credentials.

```json
{
  "servers": {
    "testrail": {
      "type": "stdio",
      "command": "npx",
      "args": [
        "-y",
        "--package=git+https://github.com/akoehlerbbw/testrail-mcp.git#main",
        "mcp-testrail"
      ],
      "env": {
        "TESTRAIL_URL": "https://your-instance.testrail.io",
        "TESTRAIL_USERNAME": "${input:testrail_username}",
        "TESTRAIL_API_KEY": "${input:testrail_api_key}"
      }
    }
  },
  "inputs": [
    {
      "id": "testrail_username",
      "type": "promptString",
      "description": "TestRail email address"
    },
    {
      "id": "testrail_api_key",
      "type": "promptString",
      "description": "TestRail API key",
      "password": true
    }
  ]
}
```

Start the server from the MCP view in VS Code. The first start can take longer while `npx` downloads dependencies and builds the package.

The `#main` reference follows the latest repository version. For repeatable installations, replace it with a release tag or commit SHA.

For the BBW QA workspace, `BBW_QA_GENERATION_ROOT` optionally enables the read-only
`checkGenerationPayloads` and `checkGenerationGolden` tools. Set it only to an
absolute path to a trusted QA checkout: the connector imports that checkout's
generation validators. Omit it for other workspaces. Rebuild and restart the
connector after updating the integration.

## Other MCP clients

Clients that use the `mcpServers` configuration format can use the same command and environment variables:

```json
{
  "mcpServers": {
    "testrail": {
      "command": "npx",
      "args": [
        "-y",
        "--package=git+https://github.com/akoehlerbbw/testrail-mcp.git#main",
        "mcp-testrail"
      ],
      "env": {
        "TESTRAIL_URL": "https://your-instance.testrail.io",
        "TESTRAIL_USERNAME": "your-email@example.com",
        "TESTRAIL_API_KEY": "your-api-key"
      }
    }
  }
}
```

Do not commit a configuration containing real credentials. Prefer your MCP client's secure input or secret-storage support.

## Troubleshooting

- **`spawn npx ENOENT` / `spawn node ENOENT` (commonly on macOS)**: your MCP host (Cursor, Claude Code, Claude Desktop, …) cannot find `npx` or `node` at process-spawn time. The chat UI usually surfaces this as a generic "MCP server doesn't work" with no useful detail; the per-server log is the diagnostic source of truth.

  **Why it happens on macOS:** GUI apps launched from the Dock, Spotlight, or Finder inherit launchd's minimal `PATH` (`/usr/bin:/bin:/usr/sbin:/sbin`). If you installed Node via a version manager (`nvm`, `asdf`, `mise`, `fnm`, `Volta`) or Apple Silicon Homebrew (`/opt/homebrew/bin/`), `npx` lives outside that PATH — only your shell startup file (`~/.zshrc` / `~/.bashrc`) adds it. Your terminal works because the shell ran the startup file; the GUI-app process never did.

  **Diagnose** by checking the per-server log for `spawn npx ENOENT`:

  - **Cursor:** `~/Library/Application Support/Cursor/logs/<session>/window<N>/exthost/anysphere.cursor-mcp/MCP <server>.log`
  - **Claude Code / Claude Desktop:** `~/Library/Logs/Claude/`

  **Fix** by replacing `"npx"` in your MCP config with its absolute path. Run `which npx` in your normal terminal:

  ```text
  /Users/you/.nvm/versions/node/v24.15.0/bin/npx   # nvm
  /opt/homebrew/bin/npx                            # Apple Silicon Homebrew
  /usr/local/bin/npx                               # Intel Homebrew / system Node
  ```

  Then update your MCP config:

  ```json
  {
    "mcpServers": {
      "testrail": {
        "command": "/Users/you/.nvm/versions/node/v24.15.0/bin/npx",
        "args": [
          "-y",
          "--package=git+https://github.com/akoehlerbbw/testrail-mcp.git#main",
          "mcp-testrail"
        ],
        "env": {
          "TESTRAIL_URL": "https://your-instance.testrail.io",
          "TESTRAIL_USERNAME": "your-email@example.com",
          "TESTRAIL_API_KEY": "YOUR_API_KEY"
        }
      }
    }
  }
  ```

  Restart your MCP client after the change. The same fix applies to every `npx`-launched MCP server — if `mcp-testrail` is failing for this reason, your other `npx`-launched servers are likely failing too.

- **Authentication issues**: Check your TestRail API credentials.
- **Your conversation is too long**: Use `limit` and `offset` parameters for test cases and sections to paginate results.
- **HTTP 400 errors when creating/updating test cases**: TestRail projects have different templates, custom fields, and required fields. This MCP server passes your parameters directly to the TestRail API — it does not validate or transform them. If you encounter 400 errors, define your project's rules in `CLAUDE.md` or `AGENTS.md` so the LLM sends the correct parameters. For example:

  ```markdown
  # TestRail Rules for This Project
  - Project ID: 1
  - Always use template 2 (Separated Steps) when creating test cases
    - Use `customStepsSeparated` (array of step objects)
    - Do NOT send `customSteps` or `customExpected` with template 2
  - Required custom fields: custom_automation_type (default: 0)
  - Call `getCaseFields` at the start of a session to check available fields
  ```

## Contributing

Contributions are welcome. Open an issue before submitting a pull request, keep changes focused, and include tests for behavioral changes. Pull requests must pass the test and build workflow and require maintainer review before merge.

Security vulnerabilities should be reported privately according to [SECURITY.md](SECURITY.md), not through a public issue.

## Acknowledgements

- [TestRail API](https://docs.testrail.techmatrix.jp/testrail/docs/702/api/)
- [Model Context Protocol SDK](https://github.com/modelcontextprotocol/typescript-sdk)

