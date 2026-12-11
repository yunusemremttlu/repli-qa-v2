import test from "node:test";
import assert from "node:assert/strict";
import { FALLBACK_ID, route } from "../src/router.mjs";

test("TDD-1: empty or whitespace input falls back without calling LLM", async () => {
  let llmCalled = false;
  const spySelector = async () => {
    llmCalled = true;
    return { clip_id: "OFFSIDE_01", reason: "should not run" };
  };

  for (const emptyQuery of ["", "   ", "\n\t", "a"]) {
    const decision = await route(emptyQuery, { llmSelector: spySelector });
    assert.equal(llmCalled, false, "LLM selector must not be called for empty/too-short input");
    assert.equal(decision.clip_id, FALLBACK_ID);
    assert.equal(decision.fallback, true);
    assert.equal(decision.layer, "fallback");
  }
});
