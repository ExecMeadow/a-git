import test from "node:test";
import assert from "node:assert/strict";

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { fileURLToPath } from "node:url";
import { execFileSync, spawnSync } from "node:child_process";

function isGitInstalled() {
  try {
    execFileSync("git", ["--version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}
const skip = !isGitInstalled()
  ? "Native Git is unavailable. Make sure to install git."
  : false;
const git = (cwd: string, ...args: string[]) => {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
};
function gitStash(repo: string, message?: string) {
  if (message) {
    git(repo, "stash", "-m", message);
  } else {
    git(repo, "stash");
  }
}
function gitStashCreate(repo: string) {
  const oid = git(repo, "stash", "create");
  return oid;
}
function gitStashStore(repo: string, oid: string, message?: string) {
  if (message) {
    git(repo, "stash", "store", "-m", message, oid);
  } else {
    git(repo, "stash", "store", oid);
  }
}
function getTagMessage(repo: string, ref: string) {
  const tag = git(repo, "cat-file", "-p", ref).split("\n");
  const message = tag[tag.length - 1];
  return message;
}
function initializeRepository(cwd: string, repo: string) {
  git(cwd, "init", "-b", "main", repo);
}
function configureUser(repo: string) {
  git(repo, "config", "user.name", "Test User");
  git(repo, "config", "user.email", "test@example.com");
}
function initializeBareRepository(cwd: string, repo: string) {
  git(cwd, "init", "--bare", repo);
}
function createEmptyCommit(repo: string, message?: string) {
  git(
    repo,
    "commit",
    "--allow-empty",
    "-m",
    message ? message : "Empty commit",
  );
}
function pushCommits(repo: string) {
  git(repo, "push", "-u", "remoteAlias", "main");
}
function populateRepo(repo: string) {
  git(repo, "switch", "-c", "main", "--track", "remoteAlias/main");
}
function fetchCommits(repo: string) {
  git(repo, "fetch", "remoteAlias");
}
function detachHead(repo: string) {
  git(repo, "switch", "--detach", "HEAD");
}
function switchToMain(repo: string) {
  git(repo, "switch", "main");
}
function writeToFile(repo: string, fileName: string, content: string) {
  return fs.writeFileSync(path.resolve(repo, fileName), content, "utf8");
}
function stageFile(repo: string, fileName: string) {
  git(repo, "add", fileName);
}
function commit(repo: string) {
  git(repo, "commit", "-m", "Commit Message");
}
function addRemote(repo: string, remote: string) {
  git(repo, "remote", "add", "remoteAlias", remote);
}
function vgit(repo: string, ...args: string[]) {
  const cli = fileURLToPath(new URL("../dist/cli.js", import.meta.url));
  return execFileSync(process.execPath, [cli, ...args], {
    cwd: repo,
    encoding: "utf8",
  });
}
function spawnVgit(repo: string, ...args: string[]) {
  const cli = fileURLToPath(new URL("../dist/cli.js", import.meta.url));
  return spawnSync(process.execPath, [cli, ...args], {
    cwd: repo,
    encoding: "utf8",
  });
}

/* Test branch commands. */
test(
  "Integration of branch: list, create, switch, delete, and rename branches.",
  { skip },
  () => {
    const tempRepo = fs.mkdtempSync(path.join(os.tmpdir(), "vgit-test-"));
    try {
      initializeRepository(tempRepo, tempRepo);
      configureUser(tempRepo);
      // List branches.
      const initialList = vgit(tempRepo, "branch", "list");
      assert.strictEqual(initialList, "Branches:\n 0 branches found.\n");

      createEmptyCommit(tempRepo);
      const list = vgit(tempRepo, "branch", "list");
      assert.strictEqual(
        list,
        "Branches:\n 1 branch found.\n main (current branch)\n",
      );
      // Create branch.
      const resultOfCreate = vgit(tempRepo, "branch", "create", "test-branch");
      assert.strictEqual(resultOfCreate, "Created branch 'test-branch'.\n");
      const listAfterCreate = vgit(tempRepo, "branch", "list");
      assert.strictEqual(
        listAfterCreate,
        "Branches:\n 2 branches found.\n main (current branch)\n test-branch\n",
      );
      // Switch to branch.
      const resultOfSwitch = vgit(tempRepo, "branch", "switch", "test-branch");
      assert.strictEqual(resultOfSwitch, "Switched to branch 'test-branch'.\n");
      const listAfterSwitch = vgit(tempRepo, "branch", "list");
      assert.strictEqual(
        listAfterSwitch,
        "Branches:\n 2 branches found.\n main\n test-branch (current branch)\n",
      );
      vgit(tempRepo, "branch", "switch", "main");
      // Delete branch.
      const resultOfDelete = vgit(tempRepo, "branch", "delete", "test-branch");
      assert.match(
        resultOfDelete,
        /^Deleted branch 'test-branch' \(was [0-9a-f]{7}\).\n$/,
      );
      const listAfterDelete = vgit(tempRepo, "branch", "list");
      assert.strictEqual(
        listAfterDelete,
        "Branches:\n 1 branch found.\n main (current branch)\n",
      );
      // Rename branch.
      const resultOfRename = vgit(
        tempRepo,
        "branch",
        "rename",
        "main",
        "feat-branch",
      );
      const listAfterRename = vgit(tempRepo, "branch", "list");
      assert.strictEqual(
        resultOfRename,
        "Renamed branch 'main' to 'feat-branch'.\n",
      );
      assert.strictEqual(
        listAfterRename,
        "Branches:\n 1 branch found.\n feat-branch (current branch)\n",
      );
    } finally {
      fs.rmSync(tempRepo, { recursive: true, force: true });
    }
  },
);

/* Test edge cases of branch commands */
test("Integration of branch: edge cases.", { skip }, () => {
  const tempRepo = fs.mkdtempSync(path.join(os.tmpdir(), "vgit-test-"));
  try {
    initializeRepository(tempRepo, tempRepo);
    configureUser(tempRepo);
    createEmptyCommit(tempRepo);

    function assertError({
      status,
      stdout,
    }: {
      status: number | null;
      stdout: string;
    }) {
      assert.equal(status, 1);
      assert.equal(stdout, "");
    }

    // Delete a branch that does not exist:
    const resultOfDelete_DNE = spawnVgit(
      tempRepo,
      "branch",
      "delete",
      "feat/does-not-exist",
    );
    assert.match(
      resultOfDelete_DNE.stderr,
      /Branch 'feat\/does-not-exist' does not exist.\n$/,
    );
    assertError(resultOfDelete_DNE);

    // Delete the currently checked out branch.
    const resultOfDelete = spawnVgit(tempRepo, "branch", "delete", "main");
    assert.match(
      resultOfDelete.stderr,
      /Cannot delete a checked out branch. You are currently on branch: 'main'.\n$/,
    );
    assertError(resultOfDelete);

    // Delete unmerged branch:
    spawnVgit(tempRepo, "branch", "create", "feat");
    spawnVgit(tempRepo, "branch", "switch", "feat");
    writeToFile(tempRepo, "fileA.txt", "Fix: A.");
    stageFile(tempRepo, "fileA.txt");
    commit(tempRepo);
    spawnVgit(tempRepo, "branch", "switch", "main");
    const resultOfDelete_unmerged = spawnVgit(
      tempRepo,
      "branch",
      "delete",
      "feat",
    );
    assert.match(
      resultOfDelete_unmerged.stderr,
      /Cannot delete an unmerged branch. Branch 'feat' is not fully merged.\n$/,
    );
    assertError(resultOfDelete_unmerged);

    // Rename a branch to an already existing name.
    vgit(tempRepo, "branch", "create", "test-branch");
    const resultOfRename = spawnVgit(
      tempRepo,
      "branch",
      "rename",
      "main",
      "test-branch",
    );
    assert.match(
      resultOfRename.stderr,
      /Branch name 'test-branch' is already in use.\n$/,
    );
    assertError(resultOfRename);
  } finally {
    fs.rmSync(tempRepo, { recursive: true, force: true });
  }
});

/* Test tag commands. */
test("Integration of tag: list, create, and show tags.", { skip }, () => {
  const tempRepo = fs.mkdtempSync(path.join(os.tmpdir(), "vgit-test-"));
  try {
    initializeRepository(tempRepo, tempRepo);
    configureUser(tempRepo);
    // List tags.
    const emptyList = vgit(tempRepo, "tag", "list");
    assert.strictEqual(emptyList, "Tags:\n 0 tags found.\n");
    createEmptyCommit(tempRepo);

    // Create lightweight tag.
    const resultOfCreate_lightweight = vgit(
      tempRepo,
      "tag",
      "create",
      "lightweight",
      "test-tag-lightweight",
    );
    assert.strictEqual(
      resultOfCreate_lightweight,
      "Created lightweight tag 'test-tag-lightweight'.\n",
    );
    const listAfterCreate = vgit(tempRepo, "tag", "list");
    assert.strictEqual(
      listAfterCreate,
      "Tags:\n 1 tag found.\n test-tag-lightweight\n",
    );
    // Create annotated tag.
    const resultOfCreate_annotated = vgit(
      tempRepo,
      "tag",
      "create",
      "annotated",
      "test-tag-annotated",
      "Test message.",
    );
    assert.strictEqual(
      resultOfCreate_annotated,
      "Created annotated tag 'test-tag-annotated'.\n",
    );
    const listAfterCreateA = vgit(tempRepo, "tag", "list");
    assert.strictEqual(
      listAfterCreateA,
      "Tags:\n 2 tags found.\n test-tag-annotated\n test-tag-lightweight\n",
    );
    const message = getTagMessage(tempRepo, "refs/tags/test-tag-annotated");
    assert.strictEqual(message, "Test message.");

    // Show lightweight tag.
    const resultOfShow_lightweight = vgit(
      tempRepo,
      "tag",
      "show",
      "test-tag-lightweight",
    );
    assert.match(
      resultOfShow_lightweight,
      /^Tag: 'test-tag-lightweight', type: 'lightweight'.\nTarget: 'commit', ID: '[0-9a-f]{7}'.\n$/,
    );

    // Delete lightweight tag.
    const resultOfDelete = vgit(
      tempRepo,
      "tag",
      "delete",
      "test-tag-lightweight",
    );
    assert.match(
      resultOfDelete,
      /^Deleted tag 'test-tag-lightweight' \(was [0-9a-f]{7}\).\n$/,
    );
    const listAfterDelete = vgit(tempRepo, "tag", "list");
    assert.strictEqual(
      listAfterDelete,
      "Tags:\n 1 tag found.\n test-tag-annotated\n",
    );

    // Show annotated tag.
    vgit(
      tempRepo,
      "tag",
      "create",
      "annotated",
      "test-tag-annotated-multi-line",
      "Test message.\nSecond line.",
    );
    const resultOfShow_annotated = vgit(
      tempRepo,
      "tag",
      "show",
      "test-tag-annotated-multi-line",
    );
    assert.match(
      resultOfShow_annotated,
      /^Tag: 'test-tag-annotated-multi-line', type: 'annotated'.\nTarget: 'commit', ID: '[0-9a-f]{7}'.\nTagger: 'Test User', email: 'test@example.com'.\n\nMessage:\n Test message.\n Second line.\n\nTimestamp: '.*'.\n/,
    );
  } finally {
    fs.rmSync(tempRepo, { recursive: true, force: true });
  }
});

/* Test edge cases of tag commands */
test("Integration of tag: edge cases.", { skip }, () => {
  const tempRepo = fs.mkdtempSync(path.join(os.tmpdir(), "vgit-test-"));
  try {
    initializeRepository(tempRepo, tempRepo);
    configureUser(tempRepo);
    createEmptyCommit(tempRepo);

    function assertError({
      status,
      stdout,
    }: {
      status: number | null;
      stdout: string;
    }) {
      assert.equal(status, 1);
      assert.equal(stdout, "");
    }

    // Delete a tag that does not exist:
    const resultOfDelete_DNE = spawnVgit(tempRepo, "tag", "delete", "tag_DNE");
    assert.match(resultOfDelete_DNE.stderr, /Tag 'tag_DNE' does not exist.\n$/);
    assertError(resultOfDelete_DNE);

    // Show a tag that does not exist:
    const resultOfShow_DNE = spawnVgit(tempRepo, "tag", "show", "tag_DNE");
    assert.match(resultOfShow_DNE.stderr, /Tag 'tag_DNE' does not exist.\n$/);
    assertError(resultOfShow_DNE);

    // Create a tag whose name already exists:
    spawnVgit(tempRepo, "tag", "create", "lightweight", "tagA");
    const resultOfCreate = spawnVgit(
      tempRepo,
      "tag",
      "create",
      "lightweight",
      "tagA",
    );
    assert.match(
      resultOfCreate.stderr,
      /Tag name 'tagA' is already in use.\n$/,
    );
    assertError(resultOfCreate);
  } finally {
    fs.rmSync(tempRepo, { recursive: true, force: true });
  }
});

/* Test stash commands. */
test("Integration of stash: list stashes.", { skip }, () => {
  const tempRepo = fs.mkdtempSync(path.join(os.tmpdir(), "vgit-test-"));
  try {
    initializeRepository(tempRepo, tempRepo);
    configureUser(tempRepo);
    createEmptyCommit(tempRepo);

    // List empty stash.
    const emptyList = vgit(tempRepo, "stash", "list");
    assert.strictEqual(emptyList, "Stashes:\n 0 stashes found.\n");
    let expectedOutput: string = "";

    // Stash without a message.
    writeToFile(tempRepo, "fileA.txt", "Fix: A.");
    stageFile(tempRepo, "fileA.txt");
    gitStash(tempRepo);
    expectedOutput =
      " Stash index 3 from branch: 'main'. Message: [0-9a-f]{7} Empty commit";

    // Stash with a message.
    writeToFile(tempRepo, "fileB.txt", "Refactor: B.");
    stageFile(tempRepo, "fileB.txt");
    gitStash(tempRepo, "Authenticate user input.");
    expectedOutput =
      " Stash index 2 from branch: 'main'. Message: Authenticate user input.\n" +
      expectedOutput;

    // Stash create.
    writeToFile(tempRepo, "fileC.txt", "Chore: C.");
    stageFile(tempRepo, "fileC.txt");
    const oid_C = gitStashCreate(tempRepo);
    // Store without message
    gitStashStore(tempRepo, oid_C);
    expectedOutput =
      ' Stash index 1. Message: Created via "git stash store".\n' +
      expectedOutput;

    // Stash create.
    writeToFile(tempRepo, "fileD.txt", "Feature: D.");
    stageFile(tempRepo, "fileD.txt");
    const oid_D = gitStashCreate(tempRepo);
    // Store with message:
    gitStashStore(tempRepo, oid_D, "Implement new command: a b c.");
    expectedOutput =
      " Stash index 0. Message: Implement new command: a b c.\n" +
      expectedOutput;

    // List diverse stash.
    const diverseList = vgit(tempRepo, "stash", "list");
    assert.match(
      diverseList,
      new RegExp("Stashes:\n 4 stashes found.\n" + expectedOutput),
    );
  } finally {
    fs.rmSync(tempRepo, { recursive: true, force: true });
  }
});

/* Test status command without remote. */
test(
  "Integration of status: run status when there are no remotes.",
  { skip },
  () => {
    const tempRepo = fs.mkdtempSync(path.join(os.tmpdir(), "vgit-test-"));
    try {
      initializeRepository(tempRepo, tempRepo);
      configureUser(tempRepo);
      const repoStatus = vgit(tempRepo, "status");
      assert.strictEqual(
        repoStatus,
        "Make a commit to create your first branch: 'main'.\n\nNo changes to commit.\n",
      );

      createEmptyCommit(tempRepo);
      const statusAfterCommit = vgit(tempRepo, "status");
      assert.strictEqual(
        statusAfterCommit,
        "You are on branch 'main'.\n\nNo changes to commit.\n",
      );

      detachHead(tempRepo);
      const statusAfterDetachingHead = vgit(tempRepo, "status");
      assert.match(
        statusAfterDetachingHead,
        /^You are detached on commit [0-9a-f]{7}.\n\nNo changes to commit.\n$/,
      );

      switchToMain(tempRepo);
      writeToFile(tempRepo, "fileA.txt", "A: ");
      writeToFile(tempRepo, "fileB.txt", "B: ");
      stageFile(tempRepo, "fileA.txt");
      stageFile(tempRepo, "fileB.txt");
      commit(tempRepo);

      writeToFile(tempRepo, "fileA.txt", "staged");
      stageFile(tempRepo, "fileA.txt");
      writeToFile(tempRepo, "fileB.txt", "not staged");
      writeToFile(tempRepo, "fileC.txt", "C: not tracked");
      const statusAfterChanges = vgit(tempRepo, "status");
      assert.strictEqual(
        statusAfterChanges,
        "You are on branch 'main'.\n\n1 staged file.\n modified: fileA.txt\n\n1 unstaged file.\n modified: fileB.txt\n\n1 untracked file.\n fileC.txt\n",
      );
    } finally {
      fs.rmSync(tempRepo, { recursive: true, force: true });
    }
  },
);

/* Test status command with remote. */
test(
  "Integration of status: run status when there is a remote.",
  { skip },
  () => {
    const tempDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "vgit-test-"));
    const remote = path.join(tempDirectory, "temp-remote");
    const local_1 = path.join(tempDirectory, "temp-local-1");
    const local_2 = path.join(tempDirectory, "temp-local-2");

    try {
      initializeBareRepository(tempDirectory, remote);

      initializeRepository(tempDirectory, local_1);
      configureUser(local_1);
      addRemote(local_1, remote);
      createEmptyCommit(local_1);
      pushCommits(local_1);

      const upToDate = vgit(local_1, "status");
      assert.strictEqual(
        upToDate,
        "You are on branch 'main'.\nBranch 'main' is up to date with 'remoteAlias/main'.\n\nNo changes to commit.\n",
      );

      createEmptyCommit(local_1);

      const ahead = vgit(local_1, "status");
      assert.strictEqual(
        ahead,
        "You are on branch 'main'.\nBranch 'main' is ahead of 'remoteAlias/main'.\n\nNo changes to commit.\n",
      );

      initializeRepository(tempDirectory, local_2);
      configureUser(local_2);
      addRemote(local_2, remote);
      fetchCommits(local_2);
      populateRepo(local_2);

      pushCommits(local_1);
      fetchCommits(local_2);

      const behind = vgit(local_2, "status");
      assert.strictEqual(
        behind,
        "You are on branch 'main'.\nBranch 'main' is behind 'remoteAlias/main'.\n\nNo changes to commit.\n",
      );

      createEmptyCommit(local_2, "Diverging");

      const diverged = vgit(local_2, "status");
      assert.strictEqual(
        diverged,
        "You are on branch 'main'.\nBranch 'main' diverged from 'remoteAlias/main'.\n\nNo changes to commit.\n",
      );
    } finally {
      fs.rmSync(tempDirectory, { recursive: true, force: true });
    }
  },
);

/* CLI integration */
test("Integration of CLI: discover nested group nodes and print full command path.", () => {
  const tempRepo = fs.mkdtempSync(path.join(os.tmpdir(), "vgit-test-"));
  try {
    initializeRepository(tempRepo, tempRepo);
    const result = vgit(tempRepo, "tag", "create");
    assert.match(result, / tag create lightweight/);
    const help = vgit(tempRepo, "tag", "create", "help");
    assert.match(help, / tag create lightweight/);
  } finally {
    fs.rmSync(tempRepo, { recursive: true, force: true });
  }
});

/* Test CLI edge cases */
test("Integration of CLI: edge cases.", () => {
  const tempRepo = fs.mkdtempSync(path.join(os.tmpdir(), "vgit-test-"));
  try {
    initializeRepository(tempRepo, tempRepo);

    function assertError({
      status,
      stdout,
    }: {
      status: number | null;
      stdout: string;
    }) {
      assert.equal(status, 1);
      assert.equal(stdout, "");
    }

    // Run with missing inputs:
    const missingInputs = spawnVgit(tempRepo, "tag", "create", "annotated");
    assert.match(
      missingInputs.stderr,
      /^Error: invalid user input. Missing input value for field: 'tagName'.\nUsage: a-git tag create annotated <tag-name-required> <tag-message-required>\n$/,
    );
    assertError(missingInputs);

    // Run with extra inputs:
    const extraInputs = spawnVgit(tempRepo, "branch", "list", "extra");
    assert.match(
      extraInputs.stderr,
      /^Error: invalid number of arguments. Input cannot exceed 0 arguments.\nUsage: a-git branch list\n$/,
    );
    assertError(extraInputs);
  } finally {
    fs.rmSync(tempRepo, { recursive: true, force: true });
  }
});
