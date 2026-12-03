import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { TestRailClient } from "../../client/api/index.js";
import { createSuccessResponse, createErrorResponse } from "./utils.js";
import {
	getSectionSchema,
	getSectionsSchema,
	addSectionSchema,
	moveSectionSchema,
	updateSectionSchema,
	deleteSectionSchema,
	upsertSectionCoverageBlockSchema,
} from "../../shared/schemas/sections.js";

const COVERAGE_MARKER_RE =
	/\[\[BBW-QA:TEST-COVERAGE:(START ticket="([^"]+)"|END)\]\]/gu;

function normalizeSectionText(raw: string | null | undefined): string {
	if (raw == null) return "";
	let value = raw.replace(/\r\n/gu, "\n");
	if (/^(?:<p>[\s\S]*?<\/p>\n*)+$/u.test(value.trim())) {
		const paragraphs = [...value.matchAll(/<p>([\s\S]*?)<\/p>/gu)].map((m) =>
			m[1].replace(/<br\s*\/?>/giu, "\n"),
		);
		value = paragraphs.join("\n\n");
	}
	return value
		.replace(/&quot;/gu, '"')
		.replace(/&#39;/gu, "'")
		.replace(/&amp;/gu, "&");
}

function formatPlainTextAsHtml(text: string): string {
	const paragraphs = text
		.replace(/\r\n/gu, "\n")
		.trim()
		.split(/\n{2,}/u)
		.map((p) => p.trim())
		.filter(Boolean);
	return paragraphs
		.map((p) => `<p>${p.replace(/\n/gu, "<br>")}</p>`)
		.join("\n");
}

/**
 * Function to register section-related API tools
 * @param server McpServer instance
 * @param testRailClient TestRail client instance
 */
export function registerSectionTools(
	server: McpServer,
	testRailClient: TestRailClient,
): void {
	// Get a specific section
	server.tool(
		"getSection",
		"Retrieves details of a specific section by ID / 特定のセクションの詳細をIDで取得します",
		getSectionSchema,
		async ({ sectionId }) => {
			try {
				const section = await testRailClient.sections.getSection(sectionId);
				const successResponse = createSuccessResponse(
					"Section retrieved successfully",
					{
						section,
					},
				);
				return {
					content: [{ type: "text", text: JSON.stringify(successResponse) }],
				};
			} catch (error) {
				const errorResponse = createErrorResponse(
					`Error fetching section ${sectionId}`,
					error,
				);
				return {
					content: [{ type: "text", text: JSON.stringify(errorResponse) }],
					isError: true,
				};
			}
		},
	);

	// Get sections for a project or suite with pagination
	server.tool(
		"getSections",
		"Retrieves sections for a specified project and suite. Supports pagination via limit and offset parameters (default: limit=250, offset=0). Use _links.next to determine if more pages are available. / 指定されたプロジェクトとスイートのセクションを取得します。limitとoffsetパラメータでページネーションをサポートします。",
		getSectionsSchema,
		async ({ projectId, suiteId, limit, offset }) => {
			try {
				const params: { limit?: number; offset?: number } = {};
				if (limit !== undefined) params.limit = limit;
				if (offset !== undefined) params.offset = offset;

				const result = await testRailClient.sections.getSections(
					projectId,
					suiteId,
					params,
				);
				const successResponse = createSuccessResponse(
					"Sections retrieved successfully",
					{
						sections: result.sections,
						offset: result.offset,
						limit: result.limit,
						size: result.size,
						_links: result._links,
					},
				);
				return {
					content: [{ type: "text", text: JSON.stringify(successResponse) }],
				};
			} catch (error) {
				const errorResponse = createErrorResponse(
					`Error fetching sections for project ${projectId}`,
					error,
				);
				return {
					content: [{ type: "text", text: JSON.stringify(errorResponse) }],
					isError: true,
				};
			}
		},
	);

	// Create a new section
	server.tool(
		"addSection",
		"Creates a new section in a TestRail project / TestRailプロジェクトに新しいセクションを作成します",
		addSectionSchema,
		async ({ projectId, name, description, suiteId, parentId }) => {
			try {
				const data = {
					name,
					description,
					suite_id: suiteId,
					parent_id: parentId,
				};

				const section = await testRailClient.sections.addSection(
					projectId,
					data,
				);
				const successResponse = createSuccessResponse(
					"Section created successfully",
					{
						section,
					},
				);
				return {
					content: [{ type: "text", text: JSON.stringify(successResponse) }],
				};
			} catch (error) {
				const errorResponse = createErrorResponse(
					"Error creating section",
					error,
				);
				return {
					content: [{ type: "text", text: JSON.stringify(errorResponse) }],
					isError: true,
				};
			}
		},
	);

	// Move a section
	server.tool(
		"moveSection",
		"Moves a section to a new position in the test hierarchy / テスト階層内の新しい位置にセクションを移動します",
		moveSectionSchema,
		async ({ sectionId, parentId, afterId }) => {
			try {
				const moveData: {
					parent_id?: number | null;
					after_id?: number | null;
				} = {};

				if (parentId !== undefined) moveData.parent_id = parentId;
				if (afterId !== undefined) moveData.after_id = afterId;

				const section = await testRailClient.sections.moveSection(
					sectionId,
					moveData,
				);
				const successResponse = createSuccessResponse(
					"Section moved successfully",
					{
						section,
					},
				);
				return {
					content: [{ type: "text", text: JSON.stringify(successResponse) }],
				};
			} catch (error) {
				const errorResponse = createErrorResponse(
					`Error moving section ${sectionId}`,
					error,
				);
				return {
					content: [{ type: "text", text: JSON.stringify(errorResponse) }],
					isError: true,
				};
			}
		},
	);

	// Update a section
	server.tool(
		"updateSection",
		"Updates an existing section / 既存のセクションを更新します",
		updateSectionSchema,
		async ({ sectionId, name, description }) => {
			try {
				const updateData: { name?: string; description?: string } = {};
				if (name) updateData.name = name;
				if (description !== undefined) updateData.description = description;

				const section = await testRailClient.sections.updateSection(
					sectionId,
					updateData,
				);
				const successResponse = createSuccessResponse(
					"Section updated successfully",
					{
						section,
					},
				);
				return {
					content: [{ type: "text", text: JSON.stringify(successResponse) }],
				};
			} catch (error) {
				const errorResponse = createErrorResponse(
					`Error updating section ${sectionId}`,
					error,
				);
				return {
					content: [{ type: "text", text: JSON.stringify(errorResponse) }],
					isError: true,
				};
			}
		},
	);

	// Delete a section
	server.tool(
		"deleteSection",
		"Deletes a section / セクションを削除します",
		deleteSectionSchema,
		async ({ sectionId, soft }) => {
			try {
				await testRailClient.sections.deleteSection(sectionId, soft);
				const successResponse = createSuccessResponse(
					`Section ${sectionId} deleted successfully`,
				);
				return {
					content: [{ type: "text", text: JSON.stringify(successResponse) }],
				};
			} catch (error) {
				const errorResponse = createErrorResponse(
					`Error deleting section ${sectionId}`,
					error,
				);
				return {
					content: [{ type: "text", text: JSON.stringify(errorResponse) }],
					isError: true,
				};
			}
		},
	);

	// Upsert managed BBW-QA coverage block with clean <p>/<br> formatting and 1-call readback
	server.tool(
		"upsertSectionCoverageBlock",
		'Reads a TestRail section description, preserves any manual text outside the [[BBW-QA:TEST-COVERAGE:START ticket="<KEY>"]]...[[BBW-QA:TEST-COVERAGE:END]] block, formats paragraphs cleanly with <p> and <br> for TestRail HTML rendering, updates the section if changed, and performs direct getSection readback — all in one call. REQUIRED: sectionId, ticketKey, block.',
		upsertSectionCoverageBlockSchema,
		async ({ sectionId, ticketKey, block, formatHtml = true }) => {
			try {
				const currentSection =
					await testRailClient.sections.getSection(sectionId);
				const currentPlain = normalizeSectionText(currentSection.description);
				if (/<[^>]*>/u.test(currentPlain)) {
					const errorResponse = createErrorResponse(
						`Section ${sectionId} contains unsupported rich HTML; skipping managed coverage block update to preserve manual content`,
						new Error("UNSUPPORTED_RICH_HTML"),
					);
					return {
						content: [{ type: "text", text: JSON.stringify(errorResponse) }],
						isError: true,
					};
				}

				const normalizedBlock = block.replace(/\r\n/gu, "\n").trim();
				const markers = [...currentPlain.matchAll(COVERAGE_MARKER_RE)];
				let nextPlain: string;
				if (markers.length === 0) {
					nextPlain = currentPlain.trim()
						? `${currentPlain.trim()}\n\n${normalizedBlock}`
						: normalizedBlock;
				} else if (
					markers.length === 2 &&
					markers[0][1] === `START ticket="${ticketKey}"` &&
					markers[1][1] === "END" &&
					(markers[0].index ?? 0) < (markers[1].index ?? 0)
				) {
					const startIdx = markers[0].index ?? 0;
					const endIdx = (markers[1].index ?? 0) + markers[1][0].length;
					const before = currentPlain.slice(0, startIdx).trimEnd();
					const after = currentPlain.slice(endIdx).trimStart();
					nextPlain = [before, normalizedBlock, after]
						.filter(Boolean)
						.join("\n\n");
				} else {
					const errorResponse = createErrorResponse(
						`Section ${sectionId} has malformed or conflicting managed coverage markers for ${ticketKey}`,
						new Error("CONFLICTING_COVERAGE_MARKERS"),
					);
					return {
						content: [{ type: "text", text: JSON.stringify(errorResponse) }],
						isError: true,
					};
				}

				const nextDescription = formatHtml
					? formatPlainTextAsHtml(nextPlain)
					: nextPlain;
				if (
					(currentSection.description ?? "").trim() === nextDescription.trim()
				) {
					const successResponse = createSuccessResponse(
						"Section coverage block already up to date",
						{
							sectionId,
							ticketKey,
							updated: false,
							unchanged: true,
							readbackVerified: true,
						},
					);
					return {
						content: [{ type: "text", text: JSON.stringify(successResponse) }],
					};
				}

				await testRailClient.sections.updateSection(sectionId, {
					description: nextDescription,
				});
				const verifiedSection =
					await testRailClient.sections.getSection(sectionId);
				const verifiedPlain = normalizeSectionText(verifiedSection.description);
				const readbackVerified =
					verifiedPlain.includes(
						`[[BBW-QA:TEST-COVERAGE:START ticket="${ticketKey}"]]`,
					) && verifiedPlain.includes("[[BBW-QA:TEST-COVERAGE:END]]");

				const successResponse = createSuccessResponse(
					"Section coverage block updated and verified",
					{
						sectionId,
						ticketKey,
						updated: true,
						unchanged: false,
						readbackVerified,
					},
				);
				return {
					content: [{ type: "text", text: JSON.stringify(successResponse) }],
				};
			} catch (error) {
				const errorResponse = createErrorResponse(
					`Error upserting coverage block on section ${sectionId}`,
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
