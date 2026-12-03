import { jest } from "@jest/globals";
import { update } from "../lib/update.js";
import { createConfig } from "../lib/common.js";
import { pullRequest } from "./common.js";

test("update will only run when the label matches", async () => {
  const pr = pullRequest();
  pr.mergeable_state = "behind";
  const config = createConfig({ UPDATE_LABELS: "none" });
  const octokit = { repos: { merge: jest.fn() } };
  expect(await update({ config, octokit }, pr)).toEqual(false);
  expect(octokit.repos.merge).not.toHaveBeenCalled();
});

test("a behind release branch is updated with a conventional merge subject", async () => {
  const pr = pullRequest();
  pr.mergeable_state = "behind";
  pr.head.ref = "release/v5.10.115";
  const config = createConfig({});
  const octokit = {
    repos: {
      merge: jest.fn().mockResolvedValue({ status: 201, data: { sha: "new" } })
    }
  };

  expect(await update({ config, octokit }, pr)).toEqual(true);
  expect(octokit.repos.merge).toHaveBeenCalledWith({
    owner: "username",
    repo: "repository",
    base: "release/v5.10.115",
    head: "master",
    commit_message: "chore: merge master into release/v5.10.115"
  });
  expect(pr.head.sha).toBe("new");
});

test("an up-to-date branch does not create a merge commit", async () => {
  const pr = pullRequest();
  const config = createConfig({});
  const octokit = { repos: { merge: jest.fn() } };

  expect(await update({ config, octokit }, pr)).toEqual(false);
  expect(octokit.repos.merge).not.toHaveBeenCalled();
});
