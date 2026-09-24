import type { Project } from "../schema";
import { textAnalyzer } from "./p1-text-analyzer";
import { fileOrganizer } from "./p2-file-organizer";
import { jsonProcessor } from "./p3-json-processor";
import { apiClient } from "./p4-api-client";
import { automationUtility } from "./p5-automation";
import { aiOutputAnalyzer } from "./p6-ai-output-analyzer";
import { aiEvalUtility } from "./p7-ai-eval";

export const projects: Project[] = [textAnalyzer, fileOrganizer, jsonProcessor, apiClient, automationUtility, aiOutputAnalyzer, aiEvalUtility];
