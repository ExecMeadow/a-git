import format from "./format.js";
import {
  LogLevel,
  TerminalOutput,
  GitCommandID,
  InputOutputContracts as IO,
} from "../types.js";
import { getTerminalUI } from "./terminalUIMap.js";

import { program } from "../cli/commandTree.js";

export default function renderCommandResponse<ID extends GitCommandID>(
  id: ID,
  commandOutput: IO[ID]["output"],
) {
  const { error: outputError, ui: outputs } = getTerminalUI(id, commandOutput);
  if (outputError) {
    return { error: outputError };
  }
  renderOutputs(outputs);
  return {};
}

export function renderAvailableDomains(domainList: string[]) {
  const output: TerminalOutput[] = [];
  output.push({ type: "heading", value: "Available Domains:" });
  output.push({
    type: "text",
    style: "indented",
    value: `${domainList.length} domain${domainList.length === 1 ? "" : "s"} found.`,
  });
  const domainOutput: TerminalOutput = {
    type: "list",
    style: "indented",
    values: domainList,
  };
  renderOutputs([...output, domainOutput]);
}

export function renderAvailableCommands(commandList: string[]) {
  const output: TerminalOutput[] = [];
  output.push({ type: "heading", value: "Available Commands:" });
  output.push({
    type: "text",
    style: "indented",
    value: `${commandList.length} command${commandList.length === 1 ? "" : "s"} found.`,
  });
  const commandsOutput: TerminalOutput = {
    type: "list",
    style: "indented",
    values: commandList,
  };
  renderOutputs([...output, commandsOutput]);
}

export function renderCommandUsage(usage: string, level?: LogLevel) {
  const commandUsage: TerminalOutput[] = [
    {
      type: "label-value",
      label: "Usage",
      value: usage,
    },
  ];
  renderOutputs(commandUsage, level);
}

export function renderNewLine() {
  renderOutputs([{ type: "text", value: "" }]);
}

export function renderDomain(domain: string) {
  renderOutputs([
    { type: "label-value", label: "Domain", value: `'${domain}'` },
  ]);
}

export function renderGroup(group: string) {
  renderOutputs([{ type: "label-value", label: "Group", value: `'${group}'` }]);
}

export function renderDescription(description: string) {
  renderOutputs([
    { type: "label-value", label: "Description", value: `${description}.` },
  ]);
}

export function renderProgramUsage() {
  renderOutputs([
    {
      type: "label-value",
      label: "Usage",
      value: `'${program} <command>' or '${program} <domain>'.`,
    },
    { type: "text", value: "" },
    { type: "text", value: "Append help to any command or domain for help." },
  ]);
}

// Render Tool.
export function renderOutputs(
  outputs: TerminalOutput[],
  level: LogLevel = "log",
) {
  for (const element of outputs) {
    if (element.type === "text" && element.style === "indented") {
      print.indentedText(element.value, level);
    } else if (element.type === "heading" || element.type === "text") {
      print.text(element.value, level);
    } else if (element.type === "list") {
      switch (element.style) {
        case "numbered": {
          print.numberedList(element.values, level);
          break;
        }
        case "indented": {
          print.indentedList(element.values, level);
          break;
        }
      }
    } else if (element.type === "label-value") {
      print.labelValue(element.label, element.value, level);
    }
  }
}

// Render Tool.
const print = {
  text(message: string, level: LogLevel) {
    console[level](message);
  },
  indentedText(message: string, level: LogLevel) {
    const lines = message.split("\n");
    console[level](format.indentedList(lines, 1));
  },
  numberedList(items: string[], level: LogLevel) {
    console[level](format.numberedList(items, 1));
  },
  indentedList(items: string[], level: LogLevel) {
    console[level](format.indentedList(items, 1));
  },
  labelValue(label: string, value: string, level: LogLevel) {
    console[level](label + ": " + value);
  },
  table() {},
};
