import { Box, Checkbox, FormControlLabel, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { Button } from "@integrated-systems/shared-ui";
import { useState } from "react";
import { decisionLabel } from "../shared-ui/decisionLabels";

export type FormField = {
  id: string;
  type: string;
  label: string;
  required?: boolean;
  readOnly?: boolean;
  options?: { label: string; value: string }[];
};

/** KMS FormSpec (sections nested under spec) — mapped to local fields + shared-ui Button. */
export type FormSpec = {
  key?: string;
  name?: string;
  spec: {
    settings?: { dir?: string };
    sections: { id: string; title: string; fields: FormField[] }[];
    decisions?: string[];
    /** Optional per-decision componentName override (routePath inherited from componentAccess). */
    actionsAccess?: Record<string, string>;
  };
};

type Props = {
  spec: FormSpec;
  initialValues?: Record<string, unknown>;
  onDecision?: (decision: string, values: Record<string, unknown>) => void;
  componentAccess?: { routePath: string; componentName: string };
};

function buttonVariant(decision: string): "primary" | "secondary" | "danger" {
  if (decision.includes("REJECT") || decision.includes("DELETE") || decision === "ARCHIVE") return "danger";
  if (decision.includes("SAVE") || decision === "BACK" || decision === "RETURN" || decision === "DEACTIVATE") {
    return "secondary";
  }
  return "primary";
}

/**
 * Thin adapter: keeps KMS FormSpec + onDecision UX; actions use shared-ui Button.
 * shortcut: not full package FormSpec/DynamicFormWithSubmit — upgrade when KMS specs are package-shaped.
 */
export function DynamicFormRenderer({ spec, initialValues, onDecision, componentAccess }: Props) {
  const [values, setValues] = useState<Record<string, unknown>>(initialValues || {});
  return (
    <Box dir={spec.spec.settings?.dir || "rtl"}>
      <Typography variant="h6" mb={2}>{spec.name}</Typography>
      {spec.spec.sections.map((sec) => (
        <Box key={sec.id} mb={3}>
          <Typography fontWeight={700} mb={1}>{sec.title}</Typography>
          <Stack spacing={2}>
            {sec.fields.map((f) => {
              if (f.type === "checkbox") {
                return (
                  <FormControlLabel
                    key={f.id}
                    control={
                      <Checkbox
                        checked={!!values[f.id]}
                        disabled={f.readOnly}
                        onChange={(e) => setValues((v) => ({ ...v, [f.id]: e.target.checked }))}
                      />
                    }
                    label={f.label}
                  />
                );
              }
              if (f.type === "select") {
                return (
                  <TextField
                    key={f.id}
                    select
                    fullWidth
                    label={f.label}
                    required={f.required}
                    disabled={f.readOnly}
                    value={String(values[f.id] ?? "")}
                    onChange={(e) => setValues((v) => ({ ...v, [f.id]: e.target.value }))}
                  >
                    {(f.options || [{ label: "—", value: "" }, { label: "گزینه ۱", value: "1" }]).map((o) => (
                      <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>
                    ))}
                  </TextField>
                );
              }
              return (
                <TextField
                  key={f.id}
                  fullWidth
                  multiline={f.type === "textarea"}
                  minRows={f.type === "textarea" ? 3 : undefined}
                  type={f.type === "number" ? "number" : f.type === "date" ? "date" : "text"}
                  label={f.label}
                  required={f.required}
                  disabled={f.readOnly}
                  value={String(values[f.id] ?? "")}
                  onChange={(e) => setValues((v) => ({ ...v, [f.id]: e.target.value }))}
                  InputLabelProps={f.type === "date" ? { shrink: true } : undefined}
                />
              );
            })}
          </Stack>
        </Box>
      ))}
      <Stack direction="row" flexWrap="wrap" useFlexGap sx={{ gap: 1.5 }}>
        {(spec.spec.decisions || ["SUBMIT"]).map((d) => (
          <Button
            key={d}
            variant={buttonVariant(d)}
            componentAccess={
              componentAccess && spec.spec.actionsAccess?.[d]
                ? { ...componentAccess, componentName: spec.spec.actionsAccess[d] }
                : componentAccess
            }
            onClick={() => onDecision?.(d, values)}
          >
            {decisionLabel(d)}
          </Button>
        ))}
      </Stack>
    </Box>
  );
}
