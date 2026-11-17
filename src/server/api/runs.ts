import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { TestRailClient } from "../../client/api/index.js";
import { createSuccessResponse, createErrorResponse } from "./utils.js";
import {
	getRunsSchema,
	getRunSchema,
	addRunSchema,
	updateRunSchema,
	deleteRunSchema,
} from "../../shared/schemas/runs.js";

/**
 * Function to register test run-related API tools
 * @param server McpServer instance
 * @param testRailClient TestRail client instance
 */
export function registerRunTools(
	server: McpServer,
	testRailClient: TestRailClient,
): void {
	server.tool(
		"deleteRun",
		"Permanently deletes a standalone run and all its tests and results; cannot be undone. soft=true previews affected tests WITHOUT deleting. Requires explicit authorization for deletion and verified scope. For plan-owned runs, use the Plans API; deletePlan deletes the entire plan and all children, not just one run. Does not delete test cases.",
		deleteRunSchema.shape,
		async (args) => {
			try {
				const { runId, soft } = deleteRunSchema.parse(args);
				const preview = await testRailClient.runs.deleteRun(runId, soft);
				const response = soft
					? createSuccessResponse(
							`Test run ${runId} deletion preview; nothing deleted`,
							{ preview },
						)
					: createSuccessResponse(`Test run ${runId} deleted successfully`);
				return {
					content: [{ type: "text", text: JSON.stringify(response) }],
				};
			} catch (error) {
				return {
					content: [
						{
							type: "text",
							text: JSON.stringify(
								createErrorResponse(
									`Error deleting test run ${args.runId}`,
									error,
								),
							),
						},
					],
					isError: true,
				};
			}
		},
	);

	// Get all test runs for a project
	server.tool(
		"getRuns",
		"Retrieves one page of runs for a TestRail project. Use isCompleted=false for open runs or true for completed runs; omission preserves the completed-only default. includePlanRuns controls plan-child inclusion. Preserve returned pagination and follow runs._links.next; a legacy array alone does not establish completeness. / 指定されたTestRailプロジェクトの全テスト実行を取得します",
		getRunsSchema,
		async ({
			projectId,
			createdAfter,
			createdBefore,
			createdBy,
			milestoneId,
			suiteId,
			isCompleted,
			includePlanRuns,
			limit,
			offset,
		}) => {
			try {
				const params: Record<
					string,
					string | number | boolean | null | undefined
				> = {
					created_after: createdAfter,
					created_before: createdBefore,
					created_by: createdBy?.length ? createdBy.join(",") : undefined,
					milestone_id: milestoneId,
					suite_id: suiteId,
					is_completed:
						isCompleted === undefined ? undefined : Number(isCompleted),
					include_plan_runs:
						includePlanRuns === undefined ? undefined : Number(includePlanRuns),
					limit,
					offset,
				};

				const runs = await testRailClient.runs.getRuns(projectId, params);
				const records = Array.isArray(runs) ? runs : runs.runs;
				if (
					!Array.isArray(records) ||
					records.some(
						(run) =>
							!run ||
							!Number.isInteger(run.id) ||
							run.id <= 0 ||
							run.project_id !== projectId ||
							(suiteId !== undefined && run.suite_id !== suiteId) ||
							(milestoneId !== undefined && run.milestone_id !== milestoneId) ||
							(isCompleted !== undefined && run.is_completed !== isCompleted) ||
							(includePlanRuns !== true && run.plan_id !== null),
					)
				) {
					throw new Error(
						"Run response does not match the requested project, suite, milestone or population",
					);
				}
				if (new Set(records.map((run) => run.id)).size !== records.length) {
					throw new Error("Run response contains duplicate run IDs");
				}
				if (Array.isArray(runs) && records.length > (limit ?? 250)) {
					throw new Error("Run response exceeds the requested page size");
				}
				if (
					!Array.isArray(runs) &&
					(runs.offset !== (offset ?? 0) ||
						!Number.isInteger(runs.limit) ||
						runs.limit < 1 ||
						runs.limit > 250 ||
						(limit !== undefined && runs.limit !== limit) ||
						records.length > runs.limit ||
						runs.size !== records.length ||
						!runs._links ||
						(runs._links.next !== null &&
							typeof runs._links.next !== "string") ||
						(runs._links.prev !== null && typeof runs._links.prev !== "string"))
				) {
					throw new Error(
						"Run response pagination is incomplete or does not match the requested page",
					);
				}
				const successResponse = createSuccessResponse(
					"Test runs retrieved successfully",
					{
						runs,
					},
				);
				return {
					content: [{ type: "text", text: JSON.stringify(successResponse) }],
				};
			} catch (error) {
				const errorResponse = createErrorResponse(
					`Error fetching test runs for project ${projectId}`,
					error,
				);
				return {
					content: [{ type: "text", text: JSON.stringify(errorResponse) }],
					isError: true,
				};
			}
		},
	);

	// Get a specific test run
	server.tool(
		"getRun",
		"Retrieves details of a specific test run by ID / 特定のテスト実行の詳細をIDで取得します",
		getRunSchema,
		async ({ runId }) => {
			try {
				const run = await testRailClient.runs.getRun(runId);
				const successResponse = createSuccessResponse(
					"Test run retrieved successfully",
					{
						run,
					},
				);
				return {
					content: [{ type: "text", text: JSON.stringify(successResponse) }],
				};
			} catch (error) {
				const errorResponse = createErrorResponse(
					`Error fetching test run ${runId}`,
					error,
				);
				return {
					content: [{ type: "text", text: JSON.stringify(errorResponse) }],
					isError: true,
				};
			}
		},
	);

	// Create a new test run
	server.tool(
		"addRun",
		"Creates a new test run in a TestRail project / TestRailプロジェクトに新しいテスト実行を作成します",
		addRunSchema,
		async ({
			projectId,
			suiteId,
			name,
			description,
			milestoneId,
			assignedtoId,
			includeAll,
			caseIds,
			configIds,
			refs,
		}) => {
			try {
				const data = {
					name,
					suite_id: suiteId,
					description,
					milestone_id: milestoneId,
					assignedto_id: assignedtoId,
					include_all: includeAll,
					case_ids: caseIds,
					config_ids: configIds,
					refs,
				};

				const run = await testRailClient.runs.addRun(projectId, data);
				const successResponse = createSuccessResponse(
					"Test run created successfully",
					{
						run,
					},
				);
				return {
					content: [{ type: "text", text: JSON.stringify(successResponse) }],
				};
			} catch (error) {
				const errorResponse = createErrorResponse(
					`Error creating test run for project ${projectId}`,
					error,
				);
				return {
					content: [{ type: "text", text: JSON.stringify(errorResponse) }],
					isError: true,
				};
			}
		},
	);

	// Update an existing test run
	server.tool(
		"updateRun",
		"Updates an existing test run / 既存のテスト実行を更新します",
		updateRunSchema,
		async ({
			runId,
			name,
			description,
			milestoneId,
			assignedtoId,
			includeAll,
			caseIds,
			refs,
		}) => {
			try {
				const data = {
					name,
					description,
					milestone_id: milestoneId,
					assignedto_id: assignedtoId,
					include_all: includeAll,
					case_ids: caseIds,
					refs,
				};

				const run = await testRailClient.runs.updateRun(runId, data);
				const successResponse = createSuccessResponse(
					"Test run updated successfully",
					{
						run,
					},
				);
				return {
					content: [{ type: "text", text: JSON.stringify(successResponse) }],
				};
			} catch (error) {
				const errorResponse = createErrorResponse(
					`Error updating test run ${runId}`,
					error,
				);
				return {
					content: [{ type: "text", text: JSON.stringify(errorResponse) }],
					isError: true,
				};
			}
		},
	);

	// Close an existing test run
	server.tool(
		"closeRun",
		"Closes an existing test run and archives its tests & results / 既存のテスト実行をクローズし、テストと結果をアーカイブします",
		getRunSchema,
		async ({ runId }) => {
			try {
				const run = await testRailClient.runs.closeRun(runId);
				const successResponse = createSuccessResponse(
					"Test run closed successfully",
					{
						run,
					},
				);
				return {
					content: [{ type: "text", text: JSON.stringify(successResponse) }],
				};
			} catch (error) {
				const errorResponse = createErrorResponse(
					`Error closing test run ${runId}`,
					error,
				);
				return {
					content: [{ type: "text", text: JSON.stringify(errorResponse) }],
					isError: true,
				};
			}
		},
	);
}
