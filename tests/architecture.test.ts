import test from "node:test";
import assert from "node:assert/strict";

import { verify as engineVerify } from "../src/engine/validation.js";
import { verify as cliVerify } from "../src/cli/validation.js";
import { verify as uiVerify } from "../src/terminal-ui/validation.js";
import getUserInput from "../src/cli/getUserInput.js";
import terminalUIMap from "../src/terminal-ui/terminalUIMap.js";

import { program } from "../src/cli/commandTree.js";

test("Architecture of engine: reject unknown input fields.", () => {
  const inputSchema = { branchName: { isRequired: true, isValid: () => true } };
  const result = engineVerify.isValidUserInput(
    { branchName: "feat", unexpectedField: "123" },
    inputSchema,
  );
  assert.equal(result.error?.code, "INVALID_INPUT");
});

test("Architecture of CLI: reject duplicate command IDs across domains.", () => {
  const malformedLeaf = (id: string) => ({
    type: "command",
    id,
    description: "command description",
    usage: `${program} usage`,
  });
  const tree = {
    type: "root",
    description: "root description",
    branch: {
      type: "domain",
      description: "domain description",
      list: malformedLeaf("duplicate-command-id"),
    },
    tag: {
      type: "domain",
      description: "tags",
      list: malformedLeaf("duplicate-command-id"),
    },
  };
  assert.equal(cliVerify.isValidCommandTree(tree).error?.code, "INVALID_ID");
});

test("Architecture of CLI: reject malformed nested command nodes.", () => {
  const malformedLeaf = {
    type: "command",
    id: "branch-list",
  };
  const tree = {
    type: "root",
    description: "root description",
    branch: {
      type: "domain",
      description: "manage branches",
      list: {
        type: "command",
        description: "list branches",
        list: malformedLeaf,
      },
    },
  };
  assert.equal(
    cliVerify.isValidCommandTree(tree).error?.code,
    "INVALID_COMMAND",
  );
});

test("Architecture of CLI: reject invalid command inputs.", () => {
  // Extra arguments:
  const extraArgs_1 = getUserInput("branch-list", ["some", "extra", "args"]);
  const extraArgs_2 = getUserInput("branch-rename", ["old", "new", "extra"]);
  assert.equal(extraArgs_1.error?.code, "INVALID_INPUT");
  assert.equal(extraArgs_2.error?.code, "INVALID_INPUT");

  // Missing arguments:
  const missingArgs_1 = getUserInput("branch-create", []);
  const missingArgs_2 = getUserInput("branch-rename", ["old"]);
  assert.equal(missingArgs_1.error?.code, "INVALID_INPUT");
  assert.equal(missingArgs_2.error?.code, "INVALID_INPUT");

  // Invalid ref names:
  const invalidRef_1 = getUserInput("branch-create", ["HEAD"]);
  const invalidRef_2 = getUserInput("branch-create", ["bad..name"]);
  const invalidRef_3 = getUserInput("branch-create", ["-name"]);
  assert.equal(invalidRef_1.error?.code, "INVALID_INPUT");
  assert.equal(invalidRef_2.error?.code, "INVALID_INPUT");
  assert.equal(invalidRef_3.error?.code, "INVALID_INPUT");
});

test("Architecture of CLI: reject invalid schema order.", () => {
  const duplicateField = ["branchName", "branchName"];
  assert.equal(
    cliVerify.isValidSchemaOrder(duplicateField, "branch-create").error?.code,
    "INVALID_SCHEMA_ORDER",
  );

  const missingField = ["currentBranchName"];
  assert.equal(
    cliVerify.isValidSchemaOrder(missingField, "branch-rename").error?.code,
    "INVALID_SCHEMA_ORDER",
  );
});

test("Architecture of CLI: accept an empty string as valid user input.", () => {
  const emptyString = getUserInput("tag-create-annotated", [
    "version_1.0.0",
    "",
  ]);
  assert.equal(emptyString.error, undefined);
});

test("Architecture of CLI: map CLI positionals using the command input contract.", () => {
  const result = getUserInput("branch-create", ["feature/accessibility"]);
  assert.deepEqual(result, {
    userInput: { branchName: "feature/accessibility" },
  });
});

test("Architecture of terminal UI: accept every semantic terminal-output variant.", () => {
  const result = uiVerify.areValidTerminalOutputs([
    { type: "heading", value: "Branches" },
    { type: "label-value", label: "Usage", value: `${program} branch list` },
    { type: "list", style: "indented", values: ["main"] },
    { type: "text", value: "Done." },
  ]);
  assert.deepEqual(result, {});
});

test("Architecture of terminal UI: branch-list presentation is semantic and identifies the current branch.", () => {
  const output = terminalUIMap["branch-list"].present({
    branchList: ["main", "feature/accessibility"],
    currentBranch: "main",
  });
  assert.deepEqual(output, [
    { type: "heading", value: "Branches:" },
    { type: "text", style: "indented", value: "2 branches found." },
    {
      type: "list",
      style: "indented",
      values: ["main (current branch)", "feature/accessibility"],
    },
  ]);
});

test("Architecture of terminal UI: tag-show presentation is semantic and identifies tag metadata.", () => {
  const timestamp = 1796348011;
  const output = terminalUIMap["tag-show"].present({
    tag: {
      kind: "annotated",
      name: "release-1",
      target: {
        type: "commit",
        oid: "7a45cf6a98ad6efbf0820af2caca7df85a8124b4'",
      },
    },
    annotation: {
      message: "Some message is needed here.",
      tagger: { name: "Test User", email: "test@example.com" },
      timestamp,
    },
  });
  const timestampDate = new Date(timestamp * 1000);
  assert.deepEqual(output, [
    { type: "text", value: "Tag: 'release-1', type: 'annotated'." },
    { type: "text", value: "Target: 'commit', ID: '7a45cf6'." },
    { type: "text", value: "Tagger: 'Test User', email: 'test@example.com'." },
    { type: "text", value: "" },
    { type: "heading", value: "Message:" },
    { type: "text", style: "indented", value: "Some message is needed here." },
    { type: "text", value: "" },
    {
      type: "label-value",
      label: "Timestamp",
      value: `'${timestampDate.toLocaleString()}'.`,
    },
  ]);
});

test("Architecture of UI: status presentation identifies the status of HEAD, remote, and working directory changes.", () => {
  const output = terminalUIMap["status"].present({
    headStatus: { kind: "attached", branchName: "main", oid: "12de56q" },
    upToDateStatus: {
      kind: "upToDate",
      branchName: "main",
      remote: "origin/main",
    },
    workingTreeStatus: {
      untracked: ["file.txt"],
      staged: [{ path: "A.txt", kind: "modified" }],
      unstaged: [{ path: "B.txt", kind: "deleted" }],
    },
  });
  assert.deepEqual(output, [
    { type: "text", value: "You are on branch 'main'." },
    {
      type: "text",
      value: "Branch 'main' is up to date with 'origin/main'.",
    },
    { type: "text", value: "" },
    { type: "text", value: "1 staged file." },
    {
      type: "list",
      style: "indented",
      values: ["modified: A.txt"],
    },
    { type: "text", value: "" },
    { type: "text", value: "1 unstaged file." },
    {
      type: "list",
      style: "indented",
      values: ["deleted: B.txt"],
    },
    { type: "text", value: "" },
    { type: "text", value: "1 untracked file." },
    {
      type: "list",
      style: "indented",
      values: ["file.txt"],
    },
  ]);
});
