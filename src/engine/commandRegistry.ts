import {
  InputOutputContracts as IO,
  GitCommand,
  GitCommandID,
  EnvironmentContext as EnvContext,
  Error,
} from "../types.js";

import git from "isomorphic-git";
import resolveStatusMatrix from "./resolveStatusMatrix.js";

/*
function isGitWhitespace(code: number) {
  return (
    code === 0x09 || // tab
    code === 0x0b || // vertical tab
    code === 0x0c || // form feed
    code === 0x0d || // carriage return
    code === 0x20
  ); // space
}
function removeTrailingWhitespace(line: string) {
  let end = line.length;

  while (end > 0 && isGitWhitespace(line.charCodeAt(end - 1))) {
    end--;
  }
  return line.slice(0, end);
}
function stripTagMessage(message: string, commentChar = "#") {
  const cleaned = message
    .split("\n")
    .filter((line) => !line.startsWith(commentChar))
    .map(removeTrailingWhitespace)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/^\n+|\n+$/g, "");
  // replace 1: collapse excessive blank lines
  // replace 2: remove surrounding blank lines

  return cleaned ? `${cleaned}\n` : "";
}
*/

const assert = {
  async initCommitExists(context: EnvContext): Promise<{ error?: Error }> {
    const { fs, dir } = context;
    try {
      const branchList = await git.listBranches({ fs, dir });
      if (branchList.length === 0) {
        return {
          error: {
            code: "FAILED_EXECUTION",
            message: "No commit object found.",
          },
        };
      }
    } catch (err: unknown) {
      return { error: { code: "FAILED_EXECUTION", message: `${err}` } };
    }
    return {};
  },
  async branchExists(
    context: EnvContext,
    branchName: string,
  ): Promise<{ error?: Error }> {
    const { fs, dir } = context;
    const branchList = await git.listBranches({ fs, dir });
    if (!branchList.includes(branchName)) {
      return {
        error: {
          code: "FAILED_EXECUTION",
          message: `Branch '${branchName}' does not exist.`,
        },
      };
    }
    return {};
  },
  async branchDNE(
    context: EnvContext,
    branchName: string,
  ): Promise<{ error?: Error }> {
    const { fs, dir } = context;
    const branchList = await git.listBranches({ fs, dir });
    if (branchList.includes(branchName)) {
      return {
        error: {
          code: "FAILED_EXECUTION",
          message: `Branch name '${branchName}' is already in use.`,
        },
      };
    }
    return {};
  },
  async tagExists(
    context: EnvContext,
    tagName: string,
  ): Promise<{ error?: Error }> {
    const { fs, dir } = context;
    const tagList = await git.listTags({ fs, dir });
    if (!tagList.includes(tagName)) {
      return {
        error: {
          code: "FAILED_EXECUTION",
          message: `Tag '${tagName}' does not exist.`,
        },
      };
    }
    return {};
  },
  async tagDNE(
    context: EnvContext,
    tagName: string,
  ): Promise<{ error?: Error }> {
    const { fs, dir } = context;
    const tagList = await git.listTags({ fs, dir });
    if (tagList.includes(tagName)) {
      return {
        error: {
          code: "FAILED_EXECUTION",
          message: `Tag name '${tagName}' is already in use.`,
        },
      };
    }
    return {};
  },
  async branchIsMerged(
    context: EnvContext,
    branchName: string,
  ): Promise<{ error?: Error }> {
    const { fs, dir } = context;
    const remote = await git.getConfig({
      fs,
      dir,
      path: `branch.${branchName}.remote`,
    });
    const remoteBranch = await git.getConfig({
      fs,
      dir,
      path: `branch.${branchName}.merge`,
    });

    let target = "HEAD";
    const validRemoteAndBranch = remote && remoteBranch;
    if (validRemoteAndBranch) {
      const isLocalRemote = remote === ".";
      const remoteBranchName = remoteBranch.replace(/^refs\/heads\//, "");
      target = isLocalRemote
        ? remoteBranch
        : `refs/remotes/${remote}/${remoteBranchName}`;
    }

    const ancestor_oid = await git.resolveRef({
      fs,
      dir,
      ref: `refs/heads/${branchName}`,
    });
    const target_oid = await git.resolveRef({ fs, dir, ref: target });
    const isMerged =
      ancestor_oid === target_oid ||
      (await git.isDescendent({
        fs,
        dir,
        oid: target_oid,
        ancestor: ancestor_oid,
        depth: -1,
      }));

    if (!isMerged) {
      return {
        error: {
          code: "FAILED_EXECUTION",
          message: `Branch '${branchName}' is not fully merged.`,
        },
      };
    }
    return {};
  },
  async isNotCurrentBranch(
    context: EnvContext,
    branchName: string,
  ): Promise<{ error?: Error }> {
    const { fs, dir } = context;
    const currentBranch = await git.currentBranch({
      fs,
      dir,
      test: true,
      fullname: false,
    });

    if (currentBranch === branchName) {
      return {
        error: {
          code: "FAILED_EXECUTION",
          message: `You are currently on branch: '${currentBranch}'.`,
        },
      };
    }
    return {};
  },
};

const gitCommandRegistry: { [ID in GitCommandID]: GitCommand<ID> } = {
  /* Branch */
  "branch-list": async (commandInput, context) => {
    const { fs, dir } = context;
    try {
      const branchList = await git.listBranches({ fs, dir });
      const currentBranch = await git.currentBranch({ fs, dir, test: true });
      return {
        data: {
          branchList,
          currentBranch: currentBranch ?? undefined,
        },
      };
    } catch (err: unknown) {
      return { error: { code: "FAILED_EXECUTION", message: `${err}` } };
    }
  },
  "branch-create": async (commandInput, context) => {
    const { fs, dir } = context;
    const { branchName: givenBranchName } = commandInput;
    try {
      const { error: initError } = await assert.initCommitExists(context);
      if (initError) {
        return {
          error: {
            code: "FAILED_EXECUTION",
            message: `Failed to create branch '${givenBranchName}'. ${initError.message}`,
          },
        };
      }
      await git.branch({ fs, dir, ref: givenBranchName });
      return { data: { createdBranchName: givenBranchName } };
    } catch (err: unknown) {
      return { error: { code: "FAILED_EXECUTION", message: `${err}` } };
    }
  },
  "branch-delete": async (
    commandInput: IO["branch-delete"]["input"],
    context: EnvContext,
  ) => {
    const { fs, dir } = context;
    const { branchName: givenBranchName } = commandInput;
    try {
      // Check that branch exists:
      const { error: DNE_error } = await assert.branchExists(
        context,
        givenBranchName,
      );
      if (DNE_error) {
        return { error: DNE_error };
      }
      // Check that we are not deleting the current branch:
      const { error: isCurrent_error } = await assert.isNotCurrentBranch(
        context,
        givenBranchName,
      );
      if (isCurrent_error) {
        return {
          error: {
            code: "FAILED_EXECUTION",
            message: `Cannot delete a checked out branch. ${isCurrent_error.message}`,
          },
        };
      }
      // Check that we are not deleting a branch with unmerged commits:
      const { error: mergeError } = await assert.branchIsMerged(
        context,
        givenBranchName,
      );
      if (mergeError) {
        return {
          error: {
            code: "FAILED_EXECUTION",
            message: `Cannot delete an unmerged branch. ${mergeError.message}`,
          },
        };
      }
      // Delete branch:
      const oid = await git.resolveRef({
        fs,
        dir,
        ref: `refs/heads/${givenBranchName}`,
      });
      await git.deleteBranch({ fs, dir, ref: givenBranchName });
      return {
        data: { deletedBranchName: givenBranchName, oid },
      };
    } catch (err: unknown) {
      return { error: { code: "FAILED_EXECUTION", message: `${err}` } };
    }
  },
  "branch-switch": async (
    commandInput: IO["branch-switch"]["input"],
    context: EnvContext,
  ) => {
    const { fs, dir } = context;
    const { branchName: givenBranchName } = commandInput;
    try {
      // Check that branch exists:
      const { error: DNE_error } = await assert.branchExists(
        context,
        givenBranchName,
      );
      if (DNE_error) {
        return { error: DNE_error };
      }
      // Switch to branch:
      await git.checkout({ fs, dir, ref: givenBranchName });
      return {
        data: { switchedToBranchName: givenBranchName },
      };
    } catch (err: unknown) {
      return { error: { code: "FAILED_EXECUTION", message: `${err}` } };
    }
  },
  "branch-rename": async (
    commandInput: IO["branch-rename"]["input"],
    context: EnvContext,
  ) => {
    const { fs, dir } = context;
    const { currentBranchName, newBranchName } = commandInput;
    try {
      // Check that the current branch exists:
      const { error: DNE_error } = await assert.branchExists(
        context,
        currentBranchName,
      );
      if (DNE_error) {
        return { error: DNE_error };
      }
      // Check that the new branch name does not already exist:
      const { error: AE_error } = await assert.branchDNE(
        context,
        newBranchName,
      );
      if (AE_error) {
        return { error: AE_error };
      }
      // Rename branch:
      await git.renameBranch({
        fs,
        dir,
        ref: newBranchName,
        oldref: currentBranchName,
      });
      return {
        data: { originalBranchName: currentBranchName, newBranchName },
      };
    } catch (err: unknown) {
      return { error: { code: "FAILED_EXECUTION", message: `${err}` } };
    }
  },
  /* Tag */
  "tag-list": async (commandInput, context) => {
    const { fs, dir } = context;
    try {
      // Fetch tag list.
      const tagList = await git.listTags({ fs, dir });
      // Return data.
      return {
        data: {
          tagList,
        },
      };
      // Catch error.
    } catch (err: unknown) {
      return { error: { code: "FAILED_EXECUTION", message: `${err}` } };
    }
  },
  "tag-create-lightweight": async (commandInput, context) => {
    const { fs, dir } = context;
    const { tagName: givenTagName } = commandInput;
    try {
      // Check that a commit object exists:
      const { error: initError } = await assert.initCommitExists(context);
      if (initError) {
        return {
          error: {
            code: "FAILED_EXECUTION",
            message: `Failed to create tag '${givenTagName}'. ${initError.message}`,
          },
        };
      }
      // Check that tag name does not already exist:
      const { error: existsError } = await assert.tagDNE(context, givenTagName);
      if (existsError) {
        return { error: existsError };
      }
      // Create lightweight tag:
      await git.tag({ fs, dir, ref: givenTagName });
      return { data: { createdTagName: givenTagName } };
    } catch (err: unknown) {
      return { error: { code: "FAILED_EXECUTION", message: `${err}` } };
    }
  },
  "tag-create-annotated": async (commandInput, context) => {
    const { fs, dir } = context;
    const { tagName: givenTagName, tagMessage: givenTagMessage } = commandInput;
    try {
      const { error: initError } = await assert.initCommitExists(context);
      if (initError) {
        return {
          error: {
            code: "FAILED_EXECUTION",
            message: `Failed to create tag '${givenTagName}'. ${initError.message}`,
          },
        };
      }
      // Check that tag name does not already exist:
      const { error: exists_error } = await assert.tagDNE(
        context,
        givenTagName,
      );
      if (exists_error) {
        return { error: exists_error };
      }
      // Create annotated tag:
      await git.annotatedTag({
        fs,
        dir,
        ref: givenTagName,
        message: givenTagMessage,
      });
      return {
        data: {
          createdTagName: givenTagName,
          createdTagMessage: givenTagMessage,
        },
      };
    } catch (err: unknown) {
      return { error: { code: "FAILED_EXECUTION", message: `${err}` } };
    }
  },
  "tag-delete": async (commandInput, context) => {
    const { fs, dir } = context;
    const { tagName: givenTagName } = commandInput;
    try {
      // Check that tag exists:
      const { error: DNE_error } = await assert.tagExists(
        context,
        givenTagName,
      );
      if (DNE_error) {
        return { error: DNE_error };
      }
      // Delete tag:
      const oid = await git.resolveRef({
        fs,
        dir,
        ref: `refs/tags/${givenTagName}`,
      });
      await git.deleteTag({ fs, dir, ref: givenTagName });
      return {
        data: { deletedTagName: givenTagName, oid },
      };
    } catch (err: unknown) {
      return { error: { code: "FAILED_EXECUTION", message: `${err}` } };
    }
  },
  "tag-show": async (commandInput, context) => {
    const { fs, dir } = context;
    const { tagName: givenTagName } = commandInput;
    try {
      // Check that tag exists:
      const { error: DNE_error } = await assert.tagExists(
        context,
        givenTagName,
      );
      if (DNE_error) {
        return { error: DNE_error };
      }
      // Show tag:
      const tag_oid = await git.resolveRef({
        fs,
        dir,
        ref: `refs/tags/${givenTagName}`,
      });
      const tag_metadata = await git.readObject({
        fs,
        dir,
        oid: tag_oid,
        format: "parsed",
      });
      if (tag_metadata.type === "tag" && tag_metadata.format === "parsed") {
        // Annotated tag.
        const { type, object: oid, message, tagger } = tag_metadata.object;
        const { name, email, timestamp } = tagger;
        return {
          data: {
            tag: {
              kind: "annotated",
              name: givenTagName,
              target: { type, oid },
            },
            annotation: {
              message,
              timestamp,
              tagger: { name, email },
            },
          },
        };
      } else {
        const { type, oid } = tag_metadata;
        // Lightweight tag.
        return {
          data: {
            tag: {
              kind: "lightweight",
              name: givenTagName,
              target: { type, oid },
            },
          },
        };
      }
    } catch (err: unknown) {
      return { error: { code: "FAILED_EXECUTION", message: `${err}` } };
    }
  },
  /* Stash */
  "stash-list": async (commandInput, context) => {
    const { fs, dir } = context;
    try {
      // Isomorphic-git: JSDocs bug. Use 'as unknown as string[]' until bug is fixed.
      const stashList = (await git.stash({
        fs,
        dir,
        op: "list",
      })) as unknown as string[];
      const parsedList: IO["stash-list"]["output"]["stashList"] = [];
      for (const stash of stashList) {
        const matches = stash.match(
          /^stash@\{(\d+)\}: (?:WIP on|On) (.+?): (.*)$/,
        );
        const fallbackMatches = stash.match(/^stash@\{(\d+)}: (.*)$/);
        if (matches) {
          const index = Number(matches[1]);
          const branch = matches[2]
            ? { kind: "attached" as const, name: matches[2] }
            : { kind: "detached" as const };
          const message = matches[3];
          parsedList.push({ index, branch, message });
        } else if (fallbackMatches) {
          const index = Number(fallbackMatches[1]);
          const message = fallbackMatches[2];
          parsedList.push({ index, message });
        } else {
          return {
            error: {
              code: "FAILED_EXECUTION",
              message: "Unexpected format: " + stash,
            },
          };
        }
      }
      return { data: { stashList: parsedList } };
    } catch (err: unknown) {
      return { error: { code: "FAILED_GIT_COMMAND", message: `${err}` } };
    }
  },
  /* Status */
  status: async (commandInput, context) => {
    const { fs, dir } = context;
    // Fetch head status.
    async function getHeadStatus() {
      // git-current-branch: Name of branch or undefined when head is detached.
      const branchList = await git.listBranches({ fs, dir });
      const branchName = await git.currentBranch({
        fs,
        dir,
        test: true,
        fullname: false,
      });
      if (branchList.length > 0) {
        const oid = await git.resolveRef({ fs, dir, ref: "HEAD" });
        return branchName
          ? { kind: "attached" as const, branchName, oid }
          : { kind: "detached" as const, oid };
      } else {
        const branchName = await git.currentBranch({
          fs,
          dir,
          fullname: false,
        });
        return { kind: "unborn" as const, branchName: branchName ?? "" };
      }
    }
    // Fetch and compare local versus remote.
    async function getUpToDateStatus() {
      const localRef = await git.currentBranch({
        fs,
        dir,
        test: true,
        fullname: true,
      });
      if (localRef) {
        const branchName = localRef.slice("refs/heads/".length);
        const remoteAlias = await git.getConfig({
          fs,
          dir,
          path: `branch.${branchName}.remote`,
        });
        const remoteBranchRef = await git.getConfig({
          fs,
          dir,
          path: `branch.${branchName}.merge`,
        });
        if (remoteAlias && remoteBranchRef) {
          const remoteBranch = remoteBranchRef.slice("refs/heads/".length);
          const remoteRef = `refs/remotes/${remoteAlias}/${remoteBranch}`;
          const localOID = await git.resolveRef({ fs, dir, ref: localRef });
          const remoteOID = await git.resolveRef({ fs, dir, ref: remoteRef });
          function isUpToDate(localOID: string, remoteOID: string) {
            return localOID === remoteOID;
          }
          async function isAhead(localOID: string, remoteOID: string) {
            return await git.isDescendent({
              fs,
              dir,
              oid: localOID,
              ancestor: remoteOID,
            });
          }
          async function isBehind(localOID: string, remoteOID: string) {
            return await git.isDescendent({
              fs,
              dir,
              oid: remoteOID,
              ancestor: localOID,
            });
          }
          const remote = `${remoteAlias}/${remoteBranch}`;
          return isUpToDate(localOID, remoteOID)
            ? {
                kind: "upToDate" as const,
                branchName,
                remote,
              }
            : (await isAhead(localOID, remoteOID))
              ? { kind: "ahead" as const, branchName, remote }
              : (await isBehind(localOID, remoteOID))
                ? { kind: "behind" as const, branchName, remote }
                : { kind: "diverged" as const, branchName, remote };
        } else {
          // no remote
          return { kind: "none" as const, branchName };
        }
      }
      // something went wrong
      return { kind: "none" as const, branchName: "" };
    }
    // Fetch working tree status.
    async function getWorkingTreeStatus() {
      const statusMatrix = await git.statusMatrix({ fs, dir });
      const workingTreeStatus = resolveStatusMatrix(statusMatrix);
      return workingTreeStatus;
    }
    try {
      const headStatus = await getHeadStatus();
      const upToDateStatus = await getUpToDateStatus();
      const workingTreeStatus = await getWorkingTreeStatus();
      return {
        data: { headStatus, upToDateStatus, workingTreeStatus },
      };
    } catch (err: unknown) {
      return { error: { code: "FAILED_GIT_COMMAND", message: `${err}` } };
    }
  },
};
export default gitCommandRegistry;
