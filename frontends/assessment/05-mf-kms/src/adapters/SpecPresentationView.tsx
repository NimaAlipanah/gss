import {
  SpecPresentationView as PackageSpecPresentationView,
  type PresentationSpec,
} from "@integrated-systems/shared-ui";

/** Adapts KMS `{ title, data }` to package PresentationSpec. */
export function SpecPresentationView({ title, data }: { title: string; data: unknown }) {
  const body = typeof data === "string" ? data : JSON.stringify(data, null, 2);
  const spec: PresentationSpec = {
    key: "kms-inline",
    name: title,
    settings: { dir: "rtl" },
    slides: [
      {
        id: "main",
        type: "card",
        components: [
          { id: "title", type: "typography", content: title },
          { id: "body", type: "typography", content: body },
        ],
      },
    ],
  };
  return <PackageSpecPresentationView spec={spec} />;
}
