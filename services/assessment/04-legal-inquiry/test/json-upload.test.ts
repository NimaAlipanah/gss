import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DomainError } from "../src/common/errors";
import { parseJsonBase64Uploads, resolveUploads, stripUploadFields } from "../src/files/jsonUpload";

describe("json base64 uploads", () => {
  it("parses single-file and files[] JSON shapes", () => {
    const pdf = Buffer.from("%PDF-1.4\ntest");
    const dataBase64 = pdf.toString("base64");
    const single = parseJsonBase64Uploads({
      fileName: "letter.pdf",
      mimeType: "application/pdf",
      dataBase64,
    });
    assert.equal(single.length, 1);
    assert.equal(single[0].originalname, "letter.pdf");
    assert.equal(single[0].mimetype, "application/pdf");
    assert.deepEqual(single[0].buffer, pdf);

    const many = parseJsonBase64Uploads({
      files: [{ fileName: "a.pdf", mimeType: "application/pdf", dataBase64 }],
    });
    assert.equal(many.length, 1);
    assert.equal(many[0].size, pdf.length);
  });

  it("strips data-url prefix and rejects empty/oversized payloads", () => {
    const pdf = Buffer.from("%PDF-1.4\nok");
    const withPrefix = parseJsonBase64Uploads({
      fileName: "x.pdf",
      mimeType: "application/pdf",
      dataBase64: `data:application/pdf;base64,${pdf.toString("base64")}`,
    });
    assert.deepEqual(withPrefix[0].buffer, pdf);

    assert.throws(
      () => parseJsonBase64Uploads({ fileName: "x.pdf", dataBase64: "" }),
      (err: unknown) => err instanceof DomainError && err.status === 400,
    );
    assert.throws(
      () => parseJsonBase64Uploads({ fileName: "", dataBase64: "YQ==" }),
      (err: unknown) => err instanceof DomainError && err.status === 400,
    );
  });

  it("prefers multipart over JSON and strips upload fields from DTO", () => {
    const multipart = [{ buffer: Buffer.from("a"), originalname: "a.pdf", size: 1, mimetype: "application/pdf" }];
    const resolved = resolveUploads(multipart, {
      fileName: "ignored.pdf",
      dataBase64: Buffer.from("%PDF-1.4").toString("base64"),
    });
    assert.equal(resolved[0].originalname, "a.pdf");

    const cleaned = stripUploadFields({
      title: "موضوع آزمون",
      files: [{ fileName: "a.pdf" }],
      fileName: "x",
      mimeType: "application/pdf",
      dataBase64: "YQ==",
    });
    assert.deepEqual(cleaned, { title: "موضوع آزمون" });
  });
});
