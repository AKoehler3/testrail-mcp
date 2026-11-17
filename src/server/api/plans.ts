import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { TestRailClient } from "../../client/api/index.js";
import { createSuccessResponse, createErrorResponse } from "./utils.js";
import {
	getPlansSchema,
	getPlanSchema,
	addPlanSchema,
	addPlanEntrySchema,
	addRunToPlanEntrySchema,
	updatePlanSchema,
	updatePlanEntrySchema,
	updateRunInPlanEntrySchema,
	rerunPlanSchema,
	deletePlanSchema,
} from "../../shared/schemas/plans.js";

/**
 * Function to register test plan-related API tools
 * @param server McpServer instance
 * @param testRailClient TestRail client instance
 */
export function registerPlanTools(
	server: McpServer,
	testRailClient: TestRailClient,
): void {
	server.tool(
		"deletePlan",
		"Permanently deletes a test plan and ALL its child runs, tests and results. Cannot be undone. Requires explicit authorization for the exact plan; verify scope before calling. Does not delete test cases.",
		deletePlanSchema.shape,
		async (args) => {
			try {
				const { planId } = deletePlanSchema.parse(args);
				await testRailClient.plans.deletePlan(planId);
				return {
					content: [
						{
							type: "text",
							text: JSON.stringify(
								createSuccessResponse(`Test plan ${planId} deleted successfully`),
							),
						},
					],
				};
			} catch (error) {
				return {
					content: [
						{
							type: "text",
							text: JSON.stringify(
								createErrorResponse(
									`Error deleting test plan ${args.planId}`,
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

	// Get all test plans for a project
	server.tool(
		"getPlans",
		"Retrieves all test plans for a specified TestRail project / 指定されたTestRailプロジェクトの全テストプランを取得します",
		getPlansSchema,
		async ({ projectId }) => {
			try {
				const plans = await testRailClient.plans.getPlans(projectId);
				const successResponse = createSuccessResponse(
					"Test plans retrieved successfully",
					{
						plans,
					},
				);
				return {
					content: [{ type: "text", text: JSON.stringify(successResponse) }],
				};
			} catch (error) {
				const errorResponse = createErrorResponse(
					`Error fetching test plans for project ${projectId}`,
					error,
				);
				return {
					content: [{ type: "text", text: JSON.stringify(errorResponse) }],
					isError: true,
				};
			}
		},
	);

	// Get one test plan, including its entries and child runs
	server.tool(
		"getPlan",
		"Retrieves a TestRail test plan with all entries and child runs",
		getPlanSchema,
		async ({ planId }) => {
			try {
				const plan = await testRailClient.plans.getPlan(planId);
				const successResponse = createSuccessResponse(
					"Test plan retrieved successfully",
					{ plan },
				);
				return {
					content: [{ type: "text", text: JSON.stringify(successResponse) }],
				};
			} catch (error) {
				const errorResponse = createErrorResponse(
					`Error fetching test plan ${planId}`,
					error,
				);
				return {
					content: [{ type: "text", text: JSON.stringify(errorResponse) }],
					isError: true,
				};
			}
		},
	);

	// Add a new test plan
	server.tool(
		"addPlan",
		"Creates a new test plan in a TestRail project / TestRailプロジェクトに新しいテストプランを作成します",
		{
			projectId: addPlanSchema.shape.projectId,
			name: addPlanSchema.shape.name,
			description: addPlanSchema.shape.description,
			milestoneId: addPlanSchema.shape.milestoneId,
			entries: addPlanSchema.shape.entries,
		},
		async (args) => {
			try {
				const { projectId, ...data } = args;
				const plan = await testRailClient.plans.addPlan(projectId, data);
				const successResponse = createSuccessResponse(
					"Test plan created successfully",
					{
						plan,
					},
				);
				return {
					content: [{ type: "text", text: JSON.stringify(successResponse) }],
				};
			} catch (error) {
				const errorResponse = createErrorResponse(
					`Error creating test plan in project ${args.projectId}`,
					error,
				);
				return {
					content: [{ type: "text", text: JSON.stringify(errorResponse) }],
					isError: true,
				};
			}
		},
	);

	// Add a plan entry
	server.tool(
		"addPlanEntry",
		"Adds a new test plan entry to an existing test plan / 既存のテストプランに新しいテストプランエントリーを追加します",
		{
			planId: addPlanEntrySchema.shape.planId,
			suiteId: addPlanEntrySchema.shape.suiteId,
			name: addPlanEntrySchema.shape.name,
			description: addPlanEntrySchema.shape.description,
			assignedtoId: addPlanEntrySchema.shape.assignedtoId,
			includeAll: addPlanEntrySchema.shape.includeAll,
			caseIds: addPlanEntrySchema.shape.caseIds,
			configIds: addPlanEntrySchema.shape.configIds,
			refs: addPlanEntrySchema.shape.refs,
			runs: addPlanEntrySchema.shape.runs,
		},
		async (args) => {
			try {
				const { planId, ...data } = args;
				const entry = await testRailClient.plans.addPlanEntry(planId, data);
				const successResponse = createSuccessResponse(
					"Plan entry added successfully",
					{
						entry,
					},
				);
				return {
					content: [{ type: "text", text: JSON.stringify(successResponse) }],
				};
			} catch (error) {
				const errorResponse = createErrorResponse(
					`Error adding plan entry to plan ${args.planId}`,
					error,
				);
				return {
					content: [{ type: "text", text: JSON.stringify(errorResponse) }],
					isError: true,
				};
			}
		},
	);

	// Add a run to plan entry
	server.tool(
		"addRunToPlanEntry",
		"Adds a new test run to an existing plan entry / 既存のプランエントリーに新しいテストランを追加します",
		{
			planId: addRunToPlanEntrySchema.shape.planId,
			entryId: addRunToPlanEntrySchema.shape.entryId,
			configIds: addRunToPlanEntrySchema.shape.configIds,
			description: addRunToPlanEntrySchema.shape.description,
			assignedtoId: addRunToPlanEntrySchema.shape.assignedtoId,
			includeAll: addRunToPlanEntrySchema.shape.includeAll,
			caseIds: addRunToPlanEntrySchema.shape.caseIds,
			refs: addRunToPlanEntrySchema.shape.refs,
		},
		async (args) => {
			try {
				const { planId, entryId, ...data } = args;
				const run = await testRailClient.plans.addRunToPlanEntry(
					planId,
					entryId,
					data,
				);
				const successResponse = createSuccessResponse(
					"Test run added to plan entry successfully",
					{
						run,
					},
				);
				return {
					content: [{ type: "text", text: JSON.stringify(successResponse) }],
				};
			} catch (error) {
				const errorResponse = createErrorResponse(
					`Error adding run to plan entry ${args.entryId} in plan ${args.planId}`,
					error,
				);
				return {
					content: [{ type: "text", text: JSON.stringify(errorResponse) }],
					isError: true,
				};
			}
		},
	);

	server.tool(
		"updatePlan",
		"Updates plan metadata only. Cannot change entries or case selection.",
		updatePlanSchema.shape,
		async (args) => {
			try {
				const { planId, ...data } = updatePlanSchema.parse(args);
				const plan = await testRailClient.plans.updatePlan(planId, data);
				return {
					content: [
						{
							type: "text",
							text: JSON.stringify(
								createSuccessResponse("Test plan updated successfully", {
									plan,
								}),
							),
						},
					],
				};
			} catch (error) {
				return {
					content: [
						{
							type: "text",
							text: JSON.stringify(
								createErrorResponse(
									`Error updating test plan ${args.planId}`,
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

	server.tool(
		"updatePlanEntry",
		"Updates a plan entry using planId and entryId (not runId). Set includeAll=false and caseIds for explicit selection. Does not support configIds or runs.",
		updatePlanEntrySchema.shape,
		async (args) => {
			try {
				const { planId, entryId, ...data } = updatePlanEntrySchema.parse(args);
				const entry = await testRailClient.plans.updatePlanEntry(
					planId,
					entryId,
					data,
				);
				return {
					content: [
						{
							type: "text",
							text: JSON.stringify(
								createSuccessResponse("Plan entry updated successfully", {
									entry,
								}),
							),
						},
					],
				};
			} catch (error) {
				return {
					content: [
						{
							type: "text",
							text: JSON.stringify(
								createErrorResponse(
									`Error updating plan entry ${args.entryId} in plan ${args.planId}`,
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

	server.tool(
		"updateRunInPlanEntry",
		"Updates an individual configuration-based plan child run using runId. Requires TestRail 6.4+. Use updatePlanEntry for entry names.",
		updateRunInPlanEntrySchema.shape,
		async (args) => {
			try {
				const { runId, ...data } = updateRunInPlanEntrySchema.parse(args);
				const run = await testRailClient.plans.updateRunInPlanEntry(
					runId,
					data,
				);
				return {
					content: [
						{
							type: "text",
							text: JSON.stringify(
								createSuccessResponse("Plan entry run updated successfully", {
									run,
								}),
							),
						},
					],
				};
			} catch (error) {
				return {
					content: [
						{
							type: "text",
							text: JSON.stringify(
								createErrorResponse(
									`Error updating plan entry run ${args.runId}`,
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

	server.tool(
		"rerunPlan",
		"Creates a NEW plan from an existing plan in the same project; does not execute tests or repair an existing plan. Omit statusIds to include all source tests. Inactive configurations are preserved; verify new child names and scopes.",
		rerunPlanSchema.shape,
		async (args) => {
			try {
				const { planId, ...data } = rerunPlanSchema.parse(args);
				const plan = await testRailClient.plans.rerunPlan(planId, data);
				return {
					content: [
						{
							type: "text",
							text: JSON.stringify(
								createSuccessResponse("New rerun plan created successfully", {
									plan,
								}),
							),
						},
					],
				};
			} catch (error) {
				return {
					content: [
						{
							type: "text",
							text: JSON.stringify(
								createErrorResponse(
									`Error rerunning test plan ${args.planId}`,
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

	// Close an existing test plan
	server.tool(
		"closePlan",
		"Closes an existing test plan and archives its tests & results / 既存のテストプランをクローズし、テストと結果をアーカイブします",
		getPlanSchema,
		async ({ planId }) => {
			try {
				const plan = await testRailClient.plans.closePlan(planId);
				const successResponse = createSuccessResponse(
					"Test plan closed successfully",
					{ plan },
				);
				return {
					content: [{ type: "text", text: JSON.stringify(successResponse) }],
				};
			} catch (error) {
				const errorResponse = createErrorResponse(
					`Error closing test plan ${planId}`,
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
