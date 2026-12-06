import { useState } from "react";
import { Alert, Box, Paper, Tab, Tabs, Typography } from "@mui/material";
import { DynamicFormRenderer, type FormSpec } from "../adapters/DynamicFormRenderer";
import { PageHeader } from "../components/PageHeader";
import { RequireComponentAccess } from "../adapters/RequireComponentAccess";
import { access } from "../config/iamPageComponents";
import { apiPost } from "../hooks/useApi";
import { API } from "../config/apiEndpoints";
import {
  BG_SURFACE, BORDER_HAIRLINE, BRAND_PRIMARY, SHADOW_CARD, TEXT_PRIMARY,
} from "../theme/kmsColors";
import { roleLabelFa } from "../config/roleLabels";

const LAYERS = ["L1", "L2", "L3", "L4"] as const;

function formFor(layer: string): FormSpec {
  return {
    name: `تنظیمات فرایندی ${layer}`,
    spec: {
      settings: { dir: "rtl" },
      sections: [{
        id: "main",
        title: `پارامتر لایه ${layer}`,
        fields: [
          { id: "key", type: "text", label: "کلید", required: true },
          { id: "layer", type: "select", label: "لایه", required: true, options: LAYERS.map((l) => ({ label: l, value: l })) },
          { id: "value", type: "textarea", label: "مقدار JSON", required: true },
        ],
      }],
      decisions: ["SAVE", "LOCK", "ROLLBACK"],
    },
  };
}

export function SettingsPage() {
  const [layerIdx, setLayerIdx] = useState(0);
  const layer = LAYERS[layerIdx];

  return (
    <>
      <PageHeader title="تنظیمات" subtitle="پارامترهای فرایندی سازمانی (فقط مدیر سیستم)" />

      <Alert severity="warning" sx={{ mb: 2 }}>
        فقط نقش {roleLabelFa("system_admin")} مجاز به تغییر پارامترهای سازمانی است. قفل و بازگردانی نیاز به تأیید دارند.
      </Alert>

      <Tabs
        value={layerIdx}
        onChange={(_, v) => setLayerIdx(Number(v))}
        sx={{
          mb: 2,
          bgcolor: BG_SURFACE,
          borderRadius: 2,
          px: 1,
          border: `1px solid ${BORDER_HAIRLINE}`,
          boxShadow: SHADOW_CARD,
          "& .Mui-selected": { color: `${BRAND_PRIMARY} !important`, fontWeight: 700 },
          "& .MuiTabs-indicator": { bgcolor: BRAND_PRIMARY, height: 2 },
        }}
      >
        {LAYERS.map((l) => (
          <Tab key={l} label={l} sx={{ textTransform: "none", fontWeight: 600, minWidth: 72 }} />
        ))}
      </Tabs>

      <Paper
        elevation={0}
        sx={{
          p: 2.5,
          borderRadius: 2,
          bgcolor: BG_SURFACE,
          border: `1px solid ${BORDER_HAIRLINE}`,
          boxShadow: SHADOW_CARD,
        }}
      >
        <Typography fontWeight={700} mb={1.5} sx={{ color: TEXT_PRIMARY }}>
          ویرایش پارامتر — {layer}
        </Typography>
        <RequireComponentAccess componentAccess={access("settings", "edit-form")}>
          <Box sx={{ bgcolor: BG_SURFACE, borderRadius: 2, p: 2, border: `1px solid ${BORDER_HAIRLINE}` }}>
            <DynamicFormRenderer
              key={layer}
              spec={formFor(layer)}
              initialValues={{ layer }}
              componentAccess={access("settings", "edit-form")}
              onDecision={async (d, values) => {
                const key = String(values.key || "demo");
                if (d === "SAVE") {
                  await fetch(`${API.settings}/${key}`, {
                    method: "PUT",
                    credentials: "include",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ layer: values.layer || layer, value: values.value }),
                  });
                } else if (d === "LOCK") await apiPost(`${API.settings}/${key}/lock`, {});
                else await apiPost(`${API.settings}/${key}/rollback`, { history_index: 0 });
              }}
            />
          </Box>
        </RequireComponentAccess>
      </Paper>
    </>
  );
}
