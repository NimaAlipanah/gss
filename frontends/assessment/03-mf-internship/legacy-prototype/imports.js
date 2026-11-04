import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  Switch,
  Route,
  useLocation,
  useParams,
  useRouteMatch,
  BrowserRouter,
  Link,
  useHistory,
} from "react-router-dom";
import { useTranslation } from "parham/lib/packs/translate";

import {
  ConfigProvider,
  useConfig,
} from "parham/lib/components/common/ConfigProvider";
import { createStore } from "parham/lib/packs/data-store";
import { showPopup } from "develop/components/Popup";

document.body.className = "rtl-lang fa-font";

import {
  pathJoin,
  // dirname,
  basename,
  scanDir,
  getFilesListItemCodeContent,
  // getAllPaths,
  // openFileFromPath,
  readEntryContent,
  getProjectFolderHandle,
  // openProjectFiles,
  saveFilesListStatesToStorage,
  // getDirHandle,
  loadCss,
  loadScript,
  getDevUsersTitle,
  clientStore,
  config,
  MIcon,
} from "raya-bootcamp/second-editor/Foundation";


window.ClientAppConfig.APP_RAYA_SERVICE_ID = 'internship.medu.ir';



loadScript(
  "editorii_tailwind_cdn",
  "https://edus.ir/edus-assets/libs/tailwindcss/3.4.16/index.js",
  () => {
    function lm() {
      window.tailwind.config = {
        darkMode: "class",
        theme: {
          extend: config.theme.Navy,
        },
      };
    }
    window.tailwind
      ? lm()
      : setTimeout(() => {
          lm();
        }, 300);
  },
);

loadCss(
  "https://edus.ir/assets/fonts/GoogleMaterial/Material-Symbols-Outlined.css",
);

