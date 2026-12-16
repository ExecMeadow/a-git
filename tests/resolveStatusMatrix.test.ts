import test from "node:test";
import assert from "node:assert/strict";

import resolveStatusMatrix from "../src/engine/resolveStatusMatrix.js";

type Status = [string, number, number, number];

// Test
test("Unit test for resolveStatusMatrix: map status matrix to the arrays 'staged', 'unstaged', and 'untracked'.", () => {
  const unchangedFile: Status = ["A.txt", 1, 1, 1];
  const untrackedFile: Status = ["B.txt", 0, 2, 0];
  const staged_new: Status = ["C.txt", 0, 2, 2];
  const staged_modified: Status = ["D.txt", 1, 2, 2];
  const staged_deleted: Status = ["E.txt", 1, 0, 0];
  const unstaged_modified: Status = ["F.txt", 1, 2, 1];
  const unstaged_deleted: Status = ["G.txt", 1, 0, 1];
  const staged_modified_unstaged_modified: Status = ["H.txt", 1, 2, 3];
  const staged_new_unstaged_deleted: Status = ["I.txt", 0, 0, 3];
  const staged_deleted_untracked: Status = ["J.txt", 1, 1, 0];

  // Resolve file.
  assert.deepEqual(resolveStatusMatrix([]), {
    staged: [],
    unstaged: [],
    untracked: [],
  });
  assert.deepEqual(resolveStatusMatrix([unchangedFile]), {
    staged: [],
    unstaged: [],
    untracked: [],
  });
  assert.deepEqual(resolveStatusMatrix([untrackedFile]), {
    staged: [],
    unstaged: [],
    untracked: ["B.txt"],
  });
  assert.deepEqual(resolveStatusMatrix([staged_new]), {
    staged: [{ path: "C.txt", kind: "new" }],
    unstaged: [],
    untracked: [],
  });
  assert.deepEqual(resolveStatusMatrix([staged_modified]), {
    staged: [{ path: "D.txt", kind: "modified" }],
    unstaged: [],
    untracked: [],
  });
  assert.deepEqual(resolveStatusMatrix([staged_deleted]), {
    staged: [{ path: "E.txt", kind: "deleted" }],
    unstaged: [],
    untracked: [],
  });
  assert.deepEqual(resolveStatusMatrix([unstaged_modified]), {
    staged: [],
    unstaged: [{ path: "F.txt", kind: "modified" }],
    untracked: [],
  });
  assert.deepEqual(resolveStatusMatrix([unstaged_deleted]), {
    staged: [],
    unstaged: [{ path: "G.txt", kind: "deleted" }],
    untracked: [],
  });
  assert.deepEqual(resolveStatusMatrix([staged_modified_unstaged_modified]), {
    staged: [{ path: "H.txt", kind: "modified" }],
    unstaged: [{ path: "H.txt", kind: "modified" }],
    untracked: [],
  });
  assert.deepEqual(resolveStatusMatrix([staged_new_unstaged_deleted]), {
    staged: [{ path: "I.txt", kind: "new" }],
    unstaged: [{ path: "I.txt", kind: "deleted" }],
    untracked: [],
  });
  assert.deepEqual(resolveStatusMatrix([staged_deleted_untracked]), {
    staged: [{ path: "J.txt", kind: "deleted" }],
    unstaged: [],
    untracked: ["J.txt"],
  });

  // Resolve multiple files.
  const statusMatrix = [
    unchangedFile,
    untrackedFile,
    staged_new,
    staged_modified,
    staged_deleted,
    unstaged_modified,
    unstaged_deleted,
  ];
  const staged = [
    { path: "C.txt", kind: "new" },
    { path: "D.txt", kind: "modified" },
    { path: "E.txt", kind: "deleted" },
  ];
  const unstaged = [
    { path: "F.txt", kind: "modified" },
    { path: "G.txt", kind: "deleted" },
  ];
  const untracked = ["B.txt"];
  assert.deepEqual(resolveStatusMatrix(statusMatrix), {
    staged,
    unstaged,
    untracked,
  });
});
