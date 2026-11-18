import assert from "node:assert/strict";
import test from "node:test";
import { completedWordCount } from "./completedWordCount";

test("incomplete last word is not counted", () => {
  assert.equal(completedWordCount("حقوق"), 0);
  assert.equal(completedWordCount("حقوق "), 1);
  assert.equal(completedWordCount("حقوق کارمند"), 1);
  assert.equal(completedWordCount("حقوق کارمند "), 2);
});

test("persian punctuation ends a word", () => {
  assert.equal(completedWordCount("حقوق،"), 1);
  assert.equal(completedWordCount("آیا؟"), 1);
});
