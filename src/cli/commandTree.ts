import { CLICommandTree } from "../types.js";

/*const config = {
  list: {},
  set: {},
  get: {},
} satisfies CLITreeNode;*/

export const program = "a-git";
const commandTree: CLICommandTree = {
  type: "root",
  description: "Root of git command tree",
  /*repository: {
    initialize: { leaf },
    clone: { leaf },
  }*/
  branch: {
    type: "domain",
    description: "manage branches",
    list: {
      type: "command",
      id: "branch-list",
      description: "list git branches",
      usage: `${program} branch list`,
    },
    create: {
      type: "command",
      id: "branch-create",
      description: "create a branch",
      usage: `${program} branch create <branch-name-required>`,
    },
    delete: {
      type: "command",
      id: "branch-delete",
      description: "delete a branch",
      usage: `${program} branch delete <branch-name-required>`,
    },
    switch: {
      type: "command",
      id: "branch-switch",
      description: "switch to a branch",
      usage: `${program} branch switch <branch-name-required>`,
    },
    rename: {
      type: "command",
      id: "branch-rename",
      description: "rename a branch",
      usage: `${program} branch rename <current-branch-name-required> <new-branch-name-required>`,
    },
    //track: { leaf },
    //config,
    //push: { leaf },
  },
  /*remote: {
    //list: {},
    //create: {},
    //delete: {},
    //fetch: {},
    //config,
  },*/
  /* system: { config },
   * global: { config },
   * local: { config },*/
  /*commit: {
    //create: {},
    //ammend: {},
    //signoff: {},
    //show: {},
  },*/
  tag: {
    type: "domain",
    description: "manage tags",
    list: {
      type: "command",
      id: "tag-list",
      description: "list git tags",
      usage: `${program} tag list`,
    },
    create: {
      type: "group",
      description: "create a tag",
      lightweight: {
        type: "command",
        id: "tag-create-lightweight",
        description: "create a lightweight tag",
        usage: `${program} tag create lightweight <tag-name-required>`,
      },
      annotated: {
        type: "command",
        id: "tag-create-annotated",
        description: "create an annotated tag",
        usage: `${program} tag create annotated <tag-name-required> <tag-message-required>`,
      },
    },
    delete: {
      type: "command",
      id: "tag-delete",
      description: "delete a tag",
      usage: `${program} tag delete <tag-name-required>`,
    },
    show: {
      type: "command",
      id: "tag-show",
      description: "show tag metadata",
      usage: `${program} tag show <tag-name-required>`,
    },
    //push: { leaf },
  },
  stash: {
    type: "domain",
    description: "manage stashes",
    list: {
      type: "command",
      id: "stash-list",
      description: "list stashes",
      usage: `${program} stash list`,
    },
    //create: {},
    //delete: {},
    //apply: {},
  },
  status: {
    type: "command",
    id: "status",
    description:
      "display head status, up to date status, and working tree status",
    usage: `${program} status`,
  },
  //stage: {},
  //unstage: {}
};
export default commandTree;
