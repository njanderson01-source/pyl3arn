import { firstProgram, variablesTypes, strings } from "./01-foundations";
import { numbersBooleans, inputOutput } from "./02-foundations";
import { conditionals, forLoops, whileLoops } from "./03-control-flow";
import { listsTuplesSets, indexingSlicing, dicts } from "./04-collections";
import { functionsBasics, parametersReturns, scope, modules } from "./05-functions";
import { exceptions, filesPaths, csvLesson, jsonLesson } from "./06-data";
import { apisHttp, automation } from "./07-world";
import { promptTemplates, parsingAiOutput, evaluatingAi, retries } from "./08-ai";
// v2 additions (SPEC-v2-changes.md line 5)
import { statementsExpressions, dataValidation } from "./09-v2-foundations-data";
import { commandLine, dataTransformation, aiDatasets } from "./10-v2-world-ai";
export const lessons = [
  firstProgram, statementsExpressions, variablesTypes, strings, numbersBooleans, inputOutput,
  conditionals, forLoops, whileLoops,
  listsTuplesSets, indexingSlicing, dicts,
  functionsBasics, parametersReturns, scope, modules,
  exceptions, filesPaths, csvLesson, jsonLesson, dataValidation,
  apisHttp, automation, commandLine, dataTransformation,
  promptTemplates, parsingAiOutput, evaluatingAi, retries, aiDatasets,
];
