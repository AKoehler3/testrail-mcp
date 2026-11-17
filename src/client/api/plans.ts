import { AxiosResponse } from "axios";
import { BaseTestRailClient } from "./baseClient.js";
import { TestRailPlan, TestRailPlanEntry } from "../../shared/schemas/plans.js";
import { TestRailRun } from "../../shared/schemas/runs.js";
import { handleApiError } from "./utils.js";
import {
	GetPlansInputType,
	GetPlanInputType,
	AddPlanInputType,
	AddPlanEntryInputType,
	AddRunToPlanEntryInputType,
	UpdatePlanInputType,
	UpdatePlanEntryInputType,
	UpdateRunInPlanEntryInputType,
	RerunPlanInputType,
	DeletePlanInputType,
} from "../../shared/schemas/plans.js";

function assertCaseSelection(data: {
	includeAll?: boolean;
	caseIds?: number[];
}): void {
	if (data.includeAll === false && data.caseIds === undefined) {
		throw new Error("includeAll=false requires explicit caseIds");
	}
	if (data.caseIds !== undefined && data.includeAll !== false) {
		throw new Error("caseIds requires explicit includeAll=false");
	}
}

export class PlansClient extends BaseTestRailClient {
	async deletePlan(
		planId: DeletePlanInputType["planId"],
	): Promise<void> {
		try {
			await this.client.post(`/api/v2/delete_plan/${planId}`, {});
		} catch (error) {
			throw handleApiError(error, `Failed to delete test plan ${planId}`);
		}
	}

	/**
	 * Gets all test plans for a project
	 * @param projectId The ID of the project
	 * @param filters Optional filter parameters
	 * @returns Promise with array of test plans
	 */
	async getPlans(
		projectId: GetPlansInputType["projectId"],
		filters?: Record<string, string | number | boolean | null | undefined>,
	): Promise<TestRailPlan[]> {
		try {
			const response: AxiosResponse<TestRailPlan[]> = await this.client.get(
				`/api/v2/get_plans/${projectId}`,
				{ params: filters },
			);
			return response.data;
		} catch (error) {
			throw handleApiError(
				error,
				`Failed to get test plans for project ${projectId}`,
			);
		}
	}

	/**
	 * Gets one test plan, including its entries and child runs.
	 * @param planId The TestRail plan ID
	 * @returns The complete test plan
	 */
	async getPlan(planId: GetPlanInputType["planId"]): Promise<TestRailPlan> {
		try {
			const response: AxiosResponse<TestRailPlan> = await this.client.get(
				`/api/v2/get_plan/${planId}`,
			);
			return response.data;
		} catch (error) {
			throw handleApiError(error, `Failed to get test plan ${planId}`);
		}
	}

	/**
	 * Creates a new test plan
	 * @param projectId The ID of the project
	 * @param data Test plan data
	 * @returns Promise with created test plan
	 */
	async addPlan(
		projectId: AddPlanInputType["projectId"],
		data: Omit<AddPlanInputType, "projectId">,
	): Promise<TestRailPlan> {
		try {
			const payload: Record<string, unknown> = {
				name: data.name,
			};

			if (data.description) payload.description = data.description;
			if (data.milestoneId) payload.milestone_id = data.milestoneId;
			if (data.entries) payload.entries = data.entries;

			const response: AxiosResponse<TestRailPlan> = await this.client.post(
				`/api/v2/add_plan/${projectId}`,
				payload,
			);
			return response.data;
		} catch (error) {
			throw handleApiError(
				error,
				`Failed to add test plan to project ${projectId}`,
			);
		}
	}

	/**
	 * Adds a test plan entry
	 * @param planId The ID of the test plan
	 * @param data Plan entry data
	 * @returns Promise with created plan entry
	 */
	async addPlanEntry(
		planId: AddPlanEntryInputType["planId"],
		data: Omit<AddPlanEntryInputType, "planId">,
	): Promise<TestRailPlanEntry> {
		try {
			const payload: Record<string, unknown> = {
				suite_id: data.suiteId,
			};

			if (data.name) payload.name = data.name;
			if (data.description) payload.description = data.description;
			if (data.assignedtoId) payload.assignedto_id = data.assignedtoId;
			if (data.includeAll !== undefined) payload.include_all = data.includeAll;
			if (data.caseIds) payload.case_ids = data.caseIds;
			if (data.configIds) payload.config_ids = data.configIds;
			if (data.refs) payload.refs = data.refs;
			if (data.runs) payload.runs = data.runs;

			const response: AxiosResponse<TestRailPlanEntry> = await this.client.post(
				`/api/v2/add_plan_entry/${planId}`,
				payload,
			);
			return response.data;
		} catch (error) {
			throw handleApiError(error, `Failed to add plan entry to plan ${planId}`);
		}
	}

	/**
	 * Adds a test run to a plan entry
	 * @param planId The ID of the test plan
	 * @param entryId The ID of the plan entry
	 * @param data Run data
	 * @returns Promise with created test run
	 */
	async addRunToPlanEntry(
		planId: AddRunToPlanEntryInputType["planId"],
		entryId: AddRunToPlanEntryInputType["entryId"],
		data: Omit<AddRunToPlanEntryInputType, "planId" | "entryId">,
	): Promise<TestRailRun> {
		try {
			const payload: Record<string, unknown> = {
				config_ids: data.configIds,
			};

			if (data.description) payload.description = data.description;
			if (data.assignedtoId) payload.assignedto_id = data.assignedtoId;
			if (data.includeAll !== undefined) payload.include_all = data.includeAll;
			if (data.caseIds) payload.case_ids = data.caseIds;
			if (data.refs) payload.refs = data.refs;

			const response: AxiosResponse<TestRailRun> = await this.client.post(
				`/api/v2/add_run_to_plan_entry/${planId}/${entryId}`,
				payload,
			);
			return response.data;
		} catch (error) {
			throw handleApiError(
				error,
				`Failed to add run to plan entry ${entryId} in plan ${planId}`,
			);
		}
	}

	async updatePlan(
		planId: UpdatePlanInputType["planId"],
		data: Omit<UpdatePlanInputType, "planId">,
	): Promise<TestRailPlan> {
		try {
			const payload: Record<string, unknown> = {};
			if (data.name !== undefined) payload.name = data.name;
			if (data.description !== undefined)
				payload.description = data.description;
			if (data.milestoneId !== undefined)
				payload.milestone_id = data.milestoneId;
			if (data.startOn !== undefined) payload.start_on = data.startOn;
			if (data.dueOn !== undefined) payload.due_on = data.dueOn;
			if (data.refs !== undefined) payload.refs = data.refs;
			const response: AxiosResponse<TestRailPlan> = await this.client.post(
				`/api/v2/update_plan/${planId}`,
				payload,
			);
			return response.data;
		} catch (error) {
			throw handleApiError(error, `Failed to update test plan ${planId}`);
		}
	}

	async updatePlanEntry(
		planId: UpdatePlanEntryInputType["planId"],
		entryId: UpdatePlanEntryInputType["entryId"],
		data: Omit<UpdatePlanEntryInputType, "planId" | "entryId">,
	): Promise<TestRailPlanEntry> {
		try {
			assertCaseSelection(data);
			const payload: Record<string, unknown> = { name: data.name };
			if (data.description !== undefined)
				payload.description = data.description;
			if (data.assignedtoId !== undefined)
				payload.assignedto_id = data.assignedtoId;
			if (data.startOn !== undefined) payload.start_on = data.startOn;
			if (data.dueOn !== undefined) payload.due_on = data.dueOn;
			if (data.includeAll !== undefined) payload.include_all = data.includeAll;
			if (data.caseIds !== undefined) payload.case_ids = data.caseIds;
			if (data.refs !== undefined) payload.refs = data.refs;
			const response: AxiosResponse<TestRailPlanEntry> = await this.client.post(
				`/api/v2/update_plan_entry/${planId}/${encodeURIComponent(entryId)}`,
				payload,
			);
			return response.data;
		} catch (error) {
			throw handleApiError(
				error,
				`Failed to update plan entry ${entryId} in plan ${planId}`,
			);
		}
	}

	async updateRunInPlanEntry(
		runId: UpdateRunInPlanEntryInputType["runId"],
		data: Omit<UpdateRunInPlanEntryInputType, "runId">,
	): Promise<TestRailRun> {
		try {
			assertCaseSelection(data);
			const payload: Record<string, unknown> = {};
			if (data.description !== undefined)
				payload.description = data.description;
			if (data.assignedtoId !== undefined)
				payload.assignedto_id = data.assignedtoId;
			if (data.startOn !== undefined) payload.start_on = data.startOn;
			if (data.dueOn !== undefined) payload.due_on = data.dueOn;
			if (data.includeAll !== undefined) payload.include_all = data.includeAll;
			if (data.caseIds !== undefined) payload.case_ids = data.caseIds;
			if (data.refs !== undefined) payload.refs = data.refs;
			const response: AxiosResponse<TestRailRun> = await this.client.post(
				`/api/v2/update_run_in_plan_entry/${runId}`,
				payload,
			);
			return response.data;
		} catch (error) {
			throw handleApiError(
				error,
				`Failed to update run ${runId} in its plan entry`,
			);
		}
	}

	async rerunPlan(
		planId: RerunPlanInputType["planId"],
		data: Omit<RerunPlanInputType, "planId"> = {},
	): Promise<TestRailPlan> {
		try {
			const payload: Record<string, unknown> = {};
			if (data.name !== undefined) payload.name = data.name;
			if (data.milestoneId !== undefined)
				payload.milestone_id = data.milestoneId;
			if (data.statusIds !== undefined) payload.status_ids = data.statusIds;
			if (data.copyAssignees !== undefined)
				payload.copy_assignees = data.copyAssignees;
			if (data.copyAiPriority !== undefined)
				payload.copy_ai_priority = data.copyAiPriority;
			const response: AxiosResponse<TestRailPlan> = await this.client.post(
				`/api/v2/rerun_plan/${planId}`,
				payload,
			);
			return response.data;
		} catch (error) {
			throw handleApiError(error, `Failed to rerun test plan ${planId}`);
		}
	}

	/**
	 * Closes an existing test plan and archives its tests & results
	 * @param planId The ID of the test plan
	 * @returns Promise with the closed test plan
	 */
	async closePlan(planId: GetPlanInputType["planId"]): Promise<TestRailPlan> {
		try {
			const response: AxiosResponse<TestRailPlan> = await this.client.post(
				`/api/v2/close_plan/${planId}`,
				{},
			);
			return response.data;
		} catch (error) {
			throw handleApiError(error, `Failed to close test plan ${planId}`);
		}
	}
}
