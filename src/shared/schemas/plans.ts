import { z } from "zod";
import { TestRailRunSchema } from "./runs.js";

// Schema for retrieving all test plans for a project
export const getPlansSchema = {
	projectId: z.number().describe("TestRail Project ID"),
};

// Schema for retrieving one test plan with its entries and child runs
export const getPlanSchema = {
	planId: z.number().describe("TestRail Plan ID"),
};

export const deletePlanSchema = z
	.object({
		planId: z.number().int().positive().safe().describe("TestRail Plan ID"),
	})
	.strict();

export type DeletePlanInputType = z.infer<typeof deletePlanSchema>;

// Schema for adding a new test plan
export const addPlanSchema = z.object({
	projectId: z.number().describe("TestRail Project ID"),
	name: z.string().describe("Test plan name"),
	description: z.string().optional().describe("Test plan description"),
	milestoneId: z.number().optional().describe("Milestone ID"),
	entries: z
		.array(
			z.object({
				suite_id: z.number(),
				name: z.string().optional(),
				description: z.string().optional(),
				assignedto_id: z.number().optional(),
				include_all: z.boolean().optional(),
				case_ids: z.array(z.number()).optional(),
				config_ids: z.array(z.number()).optional(),
				runs: z.array(z.record(z.unknown())).optional(),
			}),
		)
		.optional()
		.describe("Test runs to include in the plan"),
});

// Schema for adding a plan entry
export const addPlanEntrySchema = z.object({
	planId: z.number().describe("TestRail Plan ID"),
	suiteId: z.number().describe("Test suite ID"),
	name: z.string().optional().describe("Plan entry name"),
	description: z.string().optional().describe("Plan entry description"),
	assignedtoId: z.number().optional().describe("User ID to assign to"),
	includeAll: z.boolean().optional().describe("Include all test cases"),
	caseIds: z
		.array(z.number())
		.optional()
		.describe("Specific case IDs to include"),
	configIds: z.array(z.number()).optional().describe("Configuration IDs"),
	refs: z.string().optional().describe("References"),
	runs: z
		.array(z.record(z.unknown()))
		.optional()
		.describe("Test run configurations"),
});

// Schema for adding a run to plan entry
export const addRunToPlanEntrySchema = z.object({
	planId: z.number().describe("TestRail Plan ID"),
	entryId: z.string().describe("Plan Entry ID"),
	configIds: z.array(z.number()).describe("Configuration IDs for the test run"),
	description: z.string().optional().describe("Test run description"),
	assignedtoId: z.number().optional().describe("User ID to assign to"),
	includeAll: z.boolean().optional().describe("Include all test cases"),
	caseIds: z
		.array(z.number())
		.optional()
		.describe("Specific case IDs to include"),
	refs: z.string().optional().describe("References"),
});

export const updatePlanSchema = z
	.object({
		planId: z.number().int().positive().describe("TestRail Plan ID"),
		name: z.string().min(1).optional().describe("New test plan name"),
		description: z
			.string()
			.optional()
			.describe("Test plan description; empty string clears it"),
		milestoneId: z
			.number()
			.int()
			.positive()
			.optional()
			.describe("Milestone ID"),
		startOn: z
			.number()
			.int()
			.nonnegative()
			.optional()
			.describe("Start date as UNIX timestamp"),
		dueOn: z
			.number()
			.int()
			.nonnegative()
			.optional()
			.describe("Due date as UNIX timestamp"),
		refs: z.string().optional().describe("External references"),
	})
	.strict();

export const updatePlanEntrySchema = z
	.object({
		planId: z.number().int().positive().describe("TestRail Plan ID"),
		entryId: z.string().min(1).describe("Plan entry ID, not the child run ID"),
		name: z.string().min(1).describe("Test plan entry/run name"),
		description: z
			.string()
			.optional()
			.describe("Entry description; empty string clears it"),
		assignedtoId: z
			.number()
			.int()
			.positive()
			.optional()
			.describe("Assigned user ID"),
		startOn: z
			.number()
			.int()
			.nonnegative()
			.optional()
			.describe("Start date as UNIX timestamp"),
		dueOn: z
			.number()
			.int()
			.nonnegative()
			.optional()
			.describe("Due date as UNIX timestamp"),
		includeAll: z
			.boolean()
			.optional()
			.describe("Explicit case selection mode; false requires caseIds"),
		caseIds: z
			.array(z.number().int().positive())
			.optional()
			.describe("Selected case IDs when includeAll is false"),
		refs: z.string().optional().describe("External references"),
	})
	.strict();

export const updateRunInPlanEntrySchema = z
	.object({
		runId: z
			.number()
			.int()
			.positive()
			.describe(
				"Configuration-based plan child run ID; requires TestRail 6.4+",
			),
		description: z
			.string()
			.optional()
			.describe("Run description; empty string clears it"),
		assignedtoId: z
			.number()
			.int()
			.positive()
			.optional()
			.describe("Assigned user ID"),
		startOn: z
			.number()
			.int()
			.nonnegative()
			.optional()
			.describe("Start date as UNIX timestamp"),
		dueOn: z
			.number()
			.int()
			.nonnegative()
			.optional()
			.describe("Due date as UNIX timestamp"),
		includeAll: z
			.boolean()
			.optional()
			.describe("Explicit case selection mode; false requires caseIds"),
		caseIds: z
			.array(z.number().int().positive())
			.optional()
			.describe("Selected case IDs when includeAll is false"),
		refs: z.string().optional().describe("External references"),
	})
	.strict();

export const rerunPlanSchema = z
	.object({
		planId: z
			.number()
			.int()
			.positive()
			.describe(
				"Existing source plan ID; creates a new plan in the same project",
			),
		name: z
			.string()
			.min(1)
			.optional()
			.describe("New plan name; omitted keeps the original name"),
		milestoneId: z
			.number()
			.int()
			.positive()
			.optional()
			.describe("New plan milestone ID"),
		statusIds: z
			.array(z.number().int().positive())
			.min(1)
			.optional()
			.describe("Source test statuses to include; OMIT to include all tests"),
		copyAssignees: z
			.boolean()
			.optional()
			.describe("Copy source run assignees; server default false"),
		copyAiPriority: z
			.boolean()
			.optional()
			.describe("Copy AI priority; TestRail Cloud only, server default true"),
	})
	.strict();

// Create Zod objects from each schema
export const GetPlansInput = z.object(getPlansSchema);
export const GetPlanInput = z.object(getPlanSchema);
export const AddPlanInput = addPlanSchema;
export const AddPlanEntryInput = addPlanEntrySchema;
export const AddRunToPlanEntryInput = addRunToPlanEntrySchema;

// Extract input types
export type GetPlansInputType = z.infer<typeof GetPlansInput>;
export type GetPlanInputType = z.infer<typeof GetPlanInput>;
export type AddPlanInputType = z.infer<typeof AddPlanInput>;
export type AddPlanEntryInputType = z.infer<typeof AddPlanEntryInput>;
export type AddRunToPlanEntryInputType = z.infer<typeof AddRunToPlanEntryInput>;
export type UpdatePlanInputType = z.infer<typeof updatePlanSchema>;
export type UpdatePlanEntryInputType = z.infer<typeof updatePlanEntrySchema>;
export type UpdateRunInPlanEntryInputType = z.infer<
	typeof updateRunInPlanEntrySchema
>;
export type RerunPlanInputType = z.infer<typeof rerunPlanSchema>;

/**
 * TestRail API Response for Plan Entry
 */
export const TestRailPlanEntrySchema = z.object({
	id: z.string(),
	suite_id: z.number(),
	name: z.string(),
	description: z.string().nullable().optional(),
	include_all: z.boolean(),
	runs: z.array(TestRailRunSchema),
	refs: z.string().optional(),
});
export type TestRailPlanEntry = z.infer<typeof TestRailPlanEntrySchema>;

/**
 * TestRail API Response for Plan
 */
export const TestRailPlanSchema = z.object({
	id: z.number(),
	name: z.string(),
	description: z.string().optional(),
	milestone_id: z.number().nullable().optional(),
	assignedto_id: z.number().nullable().optional(),
	project_id: z.number(),
	created_on: z.number(),
	created_by: z.number(),
	completed_on: z.number().nullable().optional(),
	is_completed: z.boolean(),
	passed_count: z.number(),
	blocked_count: z.number(),
	untested_count: z.number(),
	retest_count: z.number(),
	failed_count: z.number(),
	entries: z.array(TestRailPlanEntrySchema),
	url: z.string(),
});
export type TestRailPlan = z.infer<typeof TestRailPlanSchema>;
