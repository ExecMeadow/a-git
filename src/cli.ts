#!/usr/bin/env node

import { parseArgs } from "node:util";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { version } = require("../package.json") as { version: string };

import { Error } from "./types.js";
import respondToHelp from "./cli/respondToHelp.js";
import getUserInput from "./cli/getUserInput.js";
import getNodeAndParams from "./cli/getNodeAndParams.js";
import execute from "./engine/execute.js";
import renderCommandResponse, {
  renderCommandUsage,
} from "./terminal-ui/render.js";
import fs from "node:fs";

import { verify as engineVerify } from "./engine/validation.js";
import { verify as cliVerify } from "./cli/validation.js";
import { verify as uiVerify } from "./terminal-ui/validation.js";
import inputSchemas from "./engine/inputSchemas.js";
import commandTree from "./cli/commandTree.js";
import inputSchemaOrders from "./cli/inputSchemaOrders.js";
import terminalUIMap from "./terminal-ui/terminalUIMap.js";

function handleError(error: Error, message = "") {
  console.error(`Error: ${message}` + error.message);
  process.exit(1);
}
function handleInputError(error: Error, usage: string) {
  console.error(`Error: ` + error.message);
  renderCommandUsage(usage, "error");
  process.exit(1);
}

// Validate engine input schemas.
const { error: schemaError } = engineVerify.areValidInputSchemas(inputSchemas);
if (schemaError) {
  handleError(schemaError, "invalid input schema. ");
}
// Validate command tree.
const { error: treeError } = cliVerify.isValidCommandTree(commandTree);
if (treeError) {
  handleError(treeError, "invalid command tree. ");
}
// Validate CLI input schema orders.
const { error: orderError } = cliVerify.areValidSchemaOrders(inputSchemaOrders);
if (orderError) {
  handleError(orderError, "invalid schema orders. ");
}
// Validate terminal UI map.
const { error: uiError } = uiVerify.isValidTerminalUIMap(terminalUIMap);
if (uiError) {
  handleError(uiError, "invalid terminal UI map. ");
}

// Parse CLI arguments.
const { positionals, values: flagValues } = parseArgs({
  args: process.argv.slice(2),
  options: {
    version: { type: "boolean", short: "v", default: false },
    help: { type: "boolean", short: "h", default: false },
  },
  allowPositionals: true,
});

const args = process.argv.slice(2);
const hasOnlyOneArg = args.length === 1;

// respond to --version
if (flagValues.version) {
  if (!hasOnlyOneArg) {
    const cliError = {
      code: "CLI_ERROR",
      message: "--version must be used by itself.",
    };
    handleError(cliError);
  }
  console.log(`@execmeadow/vgit ${version}`);
  process.exit(0);
}

// respond to --help and help
if (
  flagValues.help ||
  positionals.length === 0 ||
  positionals[0] === "help" ||
  positionals[positionals.length - 1] === "help"
) {
  const trimmedPositionals =
    positionals[0] === "help"
      ? positionals.slice(1)
      : positionals[positionals.length - 1] === "help"
        ? positionals.slice(0, positionals.length - 1)
        : positionals;
  const { error: helpError } = respondToHelp(trimmedPositionals);
  if (helpError) {
    handleError(helpError);
  }
  process.exit(0);
}

// CORE LOGIC
const context = { dir: process.cwd(), fs };
const { error: positionalsError, node, params } = getNodeAndParams(positionals);
if (positionalsError) {
  handleError(positionalsError);
} else {
  switch (node.type) {
    case "domain":
    case "group": {
      // Handle incomplete command.
      const { error: helpError } = respondToHelp(positionals);
      if (helpError) {
        handleError(helpError);
      } else {
        process.exit(0);
      }
      break;
    }
    case "command": {
      const { error: inputError, userInput } = getUserInput<typeof node.id>(
        node.id,
        params,
      );
      if (inputError) {
        handleInputError(inputError, node.usage);
        break;
      }
      // Execute command.
      const { error: executionError, data } = await execute(
        node.id,
        userInput,
        context,
      );
      if (executionError) {
        handleError(executionError);
        break;
      }
      // Render command response.
      const { error: renderError } = renderCommandResponse(node.id, data);
      if (renderError) {
        handleError(renderError);
      }
      process.exit(0);
    }
  }
}
// Handle unexpected errors.
console.error("Unexpected error.");
process.exit(1);
