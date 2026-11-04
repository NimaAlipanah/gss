import type { FrontendSpec } from "@integrated-systems/shared-ui";

export const APP_SPEC: FrontendSpec = {
    "version": 1,
    "exportedAt": "2026-03-25T21:10:43.349Z",
    "frontend": {
        "slug": "iam",
        "name": "iam",
        "title": "سیستم مدیریت هویت و دسترسی",
        "description": null,
        "base_url": "/iam",
        "pages": [
            {
                "path_pattern": "/person-profile-pending",
                "name": "person-profile-pending",
                "title": "در انتظار تایید نقش",
                "description": null,
                "sort_order": 7,
                "disabled": false,
                "showInMenu": true,
                "routes": [
                    {
                        "path": "/",
                        "name": "default",
                        "title": null,
                        "function_type": "list",
                        "sort_order": 0,
                        "tabView": false,
                        "disabled": false,
                        "meta": {
                            "components": [
                                {
                                    "id": "c_mn2jcuf4_m1hb7hu",
                                    "kind": "table",
                                    "name": "requests-list",
                                    "label": "جدول لیست درخواست های تایید نقش",
                                    "sort_order": 0
                                },
                                {
                                    "id": "c_mn2jcuf4_1x9028a",
                                    "kind": "action_button",
                                    "name": "request-verify",
                                    "label": "تایید درخواست",
                                    "sort_order": 1
                                }
                            ]
                        }
                    }
                ]
            },
            {
                "path_pattern": "/profile-assign-audit",
                "name": "profile-assign-audit",
                "title": "لاگ اعطای نقش",
                "description": null,
                "sort_order": 8,
                "disabled": false,
                "showInMenu": true,
                "routes": [
                    {
                        "path": "/",
                        "name": "default",
                        "title": null,
                        "function_type": "list",
                        "sort_order": 0,
                        "tabView": false,
                        "disabled": false,
                        "meta": {
                            "components": [
                                {
                                    "id": "c_mn319aqq_h1ej0ip",
                                    "kind": "table",
                                    "name": "audit-list",
                                    "label": "جدول لیست لاگ اعطای نقش",
                                    "sort_order": 0
                                }
                            ]
                        }
                    }
                ]
            },
            {
                "path_pattern": "/role-build-settings",
                "name": "role-build-settings",
                "title": "تنظیمات ساخت نقش",
                "description": null,
                "sort_order": 0,
                "disabled": false,
                "showInMenu": true,
                "routes": [
                    {
                        "path": "/apps",
                        "name": "apps",
                        "title": "اپ ها",
                        "function_type": "list",
                        "sort_order": 0,
                        "tabView": true,
                        "disabled": false,
                        "meta": {
                            "components": [
                                {
                                    "id": "c_mn0okk5p_djq86ss",
                                    "kind": "form",
                                    "name": "add-form",
                                    "label": "افزودن اپ",
                                    "sort_order": 0
                                },
                                {
                                    "id": "c_mn0olm4t_y9sxtq5",
                                    "kind": "action_button",
                                    "name": "export-json",
                                    "label": "اکسپورت JSON",
                                    "sort_order": 1
                                },
                                {
                                    "id": "c_mn0om3fj_djfv2df",
                                    "kind": "action_button",
                                    "name": "import-json",
                                    "label": "ایمپورت JSON",
                                    "sort_order": 2
                                },
                                {
                                    "id": "c_mn0onsdf_xqh9xq1",
                                    "kind": "form",
                                    "name": "edit-form",
                                    "label": "ویرایش اپ",
                                    "sort_order": 3
                                },
                                {
                                    "id": "c_mn0oo8hz_sba8hw4",
                                    "kind": "action_button",
                                    "name": "delete-item",
                                    "label": "حذف اپ",
                                    "sort_order": 4
                                },
                                {
                                    "id": "c_mn16g282_is8ywhs",
                                    "kind": "table",
                                    "name": "apps-list",
                                    "label": "جدول لیست اپ ها",
                                    "sort_order": 5
                                }
                            ]
                        }
                    },
                    {
                        "path": "/packages",
                        "name": "packages",
                        "title": "پک ها",
                        "function_type": "list",
                        "sort_order": 1,
                        "tabView": true,
                        "disabled": false,
                        "meta": {
                            "components": [
                                {
                                    "id": "c_mn2a5wpy_hfs36wk",
                                    "kind": "form",
                                    "name": "add-form",
                                    "label": "افزودن پک",
                                    "sort_order": 0
                                },
                                {
                                    "id": "c_mn2a5wpy_wg5pmvl",
                                    "kind": "action_button",
                                    "name": "export-json",
                                    "label": "اکسپورت JSON",
                                    "sort_order": 1
                                },
                                {
                                    "id": "c_mn2a5wpy_zbjws0h",
                                    "kind": "action_button",
                                    "name": "import-json",
                                    "label": "ایمپورت JSON",
                                    "sort_order": 2
                                },
                                {
                                    "id": "c_mn2a5wpy_18xs3f8",
                                    "kind": "form",
                                    "name": "edit-form",
                                    "label": "ویرایش پک",
                                    "sort_order": 3
                                },
                                {
                                    "id": "c_mn2a5wpy_2sxgaqc",
                                    "kind": "action_button",
                                    "name": "delete-item",
                                    "label": "حذف پک",
                                    "sort_order": 4
                                },
                                {
                                    "id": "c_mn2a5wpy_6y0t742",
                                    "kind": "table",
                                    "name": "packs-list",
                                    "label": "جدول لیست پک ها",
                                    "sort_order": 5
                                }
                            ]
                        }
                    },
                    {
                        "path": "/role-names",
                        "name": "role-names",
                        "title": "نام نقش ها",
                        "function_type": "list",
                        "sort_order": 2,
                        "tabView": true,
                        "disabled": false,
                        "meta": {
                            "components": [
                                {
                                    "id": "c_mn2a7wy7_5x1f0of",
                                    "kind": "form",
                                    "name": "add-form",
                                    "label": "افزودن نام نقش",
                                    "sort_order": 0
                                },
                                {
                                    "id": "c_mn2a7wy7_59fkyhu",
                                    "kind": "action_button",
                                    "name": "export-json",
                                    "label": "اکسپورت JSON",
                                    "sort_order": 1
                                },
                                {
                                    "id": "c_mn2a7wy7_cgkj6gd",
                                    "kind": "action_button",
                                    "name": "import-json",
                                    "label": "ایمپورت JSON",
                                    "sort_order": 2
                                },
                                {
                                    "id": "c_mn2a7wy7_2371dpm",
                                    "kind": "form",
                                    "name": "edit-form",
                                    "label": "ویرایش نام نقش",
                                    "sort_order": 3
                                },
                                {
                                    "id": "c_mn2a7wy7_t9xnjbq",
                                    "kind": "action_button",
                                    "name": "delete-item",
                                    "label": "حذف نام نقش",
                                    "sort_order": 4
                                },
                                {
                                    "id": "c_mn2a7wy7_daumi4z",
                                    "kind": "table",
                                    "name": "role-names-list",
                                    "label": "جدول لیست نام نقش ها",
                                    "sort_order": 5
                                }
                            ]
                        }
                    },
                    {
                        "path": "/organ-paths",
                        "name": "organ-paths",
                        "title": "مسیرهای سازمانی",
                        "function_type": "list",
                        "sort_order": 3,
                        "tabView": true,
                        "disabled": false,
                        "meta": {
                            "components": [
                                {
                                    "id": "c_mn29dwmf_cc1ymz7",
                                    "kind": "form",
                                    "name": "add-form",
                                    "label": "افزودن مسیر سازمان",
                                    "sort_order": 0
                                },
                                {
                                    "id": "c_mn29dwmf_0xwbpz5",
                                    "kind": "action_button",
                                    "name": "export-json",
                                    "label": "اکسپورت JSON",
                                    "sort_order": 1
                                },
                                {
                                    "id": "c_mn29dwmf_82j0roo",
                                    "kind": "action_button",
                                    "name": "import-json",
                                    "label": "ایمپورت JSON",
                                    "sort_order": 2
                                },
                                {
                                    "id": "c_mn29dwmf_bo3aomy",
                                    "kind": "form",
                                    "name": "edit-form",
                                    "label": "ویرایش مسیر سازمان",
                                    "sort_order": 3
                                },
                                {
                                    "id": "c_mn29dwmf_06kzgaa",
                                    "kind": "action_button",
                                    "name": "delete-item",
                                    "label": "حذف مسیر سازمان",
                                    "sort_order": 4
                                },
                                {
                                    "id": "c_mn29dwmf_hwlnvcr",
                                    "kind": "table",
                                    "name": "organ-paths-list",
                                    "label": "جدول لیست مسیر سازمان",
                                    "sort_order": 5
                                }
                            ]
                        }
                    },
                    {
                        "path": "/tags",
                        "name": "tags",
                        "title": "تگ ها",
                        "function_type": "list",
                        "sort_order": 4,
                        "tabView": true,
                        "disabled": false,
                        "meta": {
                            "components": [
                                {
                                    "id": "c_mn2hvi04_4fw4ah4",
                                    "kind": "form",
                                    "name": "add-form",
                                    "label": "افزودن تگ",
                                    "sort_order": 0
                                },
                                {
                                    "id": "c_mn2hvi04_2vnaazs",
                                    "kind": "action_button",
                                    "name": "export-json",
                                    "label": "اکسپورت JSON",
                                    "sort_order": 1
                                },
                                {
                                    "id": "c_mn2hvi04_bapuu0r",
                                    "kind": "action_button",
                                    "name": "import-json",
                                    "label": "ایمپورت JSON",
                                    "sort_order": 2
                                },
                                {
                                    "id": "c_mn2hvi04_rzw6zen",
                                    "kind": "form",
                                    "name": "edit-form",
                                    "label": "ویرایش تگ",
                                    "sort_order": 3
                                },
                                {
                                    "id": "c_mn2hvi04_u3vpypb",
                                    "kind": "action_button",
                                    "name": "delete-item",
                                    "label": "حذف تگ",
                                    "sort_order": 4
                                },
                                {
                                    "id": "c_mn2hvi04_qexy4vh",
                                    "kind": "table",
                                    "name": "tags-list",
                                    "label": "جدول لیست تگ ها",
                                    "sort_order": 5
                                }
                            ]
                        }
                    },
                    {
                        "path": "/",
                        "name": "default",
                        "title": null,
                        "function_type": "list",
                        "sort_order": 0,
                        "tabView": false,
                        "disabled": false,
                        "meta": null
                    }
                ]
            },
            {
                "path_pattern": "/roles",
                "name": "roles",
                "title": "نقش‌ها",
                "description": null,
                "sort_order": 1,
                "disabled": false,
                "showInMenu": true,
                "routes": [
                    {
                        "path": "/",
                        "name": "default",
                        "title": null,
                        "function_type": "list",
                        "sort_order": 0,
                        "tabView": false,
                        "disabled": false,
                        "meta": {
                            "components": [
                                {
                                    "id": "c_mn2jcuf4_m1hb7hu",
                                    "kind": "table",
                                    "name": "roles-list",
                                    "label": "جدول لیست نقش ها",
                                    "sort_order": 0
                                },
                                {
                                    "id": "c_mn2jcuf4_7u6y98f",
                                    "kind": "action_button",
                                    "name": "export-json",
                                    "label": "اکسپورت JSON",
                                    "sort_order": 1
                                },
                                {
                                    "id": "c_mn2jcuf4_4q7x57oy",
                                    "kind": "action_button",
                                    "name": "import-json",
                                    "label": "ایمپورت JSON",
                                    "sort_order": 2
                                },
                                {
                                    "id": "c_mn2jcuf4_1x9028a",
                                    "kind": "form",
                                    "name": "add-form",
                                    "label": "افزودن نقش",
                                    "sort_order": 3
                                },
                                {
                                    "id": "c_mn2jcuf4_k1k8j02",
                                    "kind": "form",
                                    "name": "edit-form",
                                    "label": "ویرایش نقش",
                                    "sort_order": 4
                                },
                                {
                                    "id": "c_mn2jcuf4_q7x57oy",
                                    "kind": "action_button",
                                    "name": "delete-item",
                                    "label": "حذف نقش",
                                    "sort_order": 5
                                }
                            ]
                        }
                    }
                ]
            },
            {
                "path_pattern": "/rules",
                "name": "rules",
                "title": "قوانین دسترسی API",
                "description": null,
                "sort_order": 2,
                "disabled": false,
                "showInMenu": true,
                "routes": [
                    {
                        "path": "/",
                        "name": "default",
                        "title": null,
                        "function_type": "list",
                        "sort_order": 0,
                        "tabView": false,
                        "disabled": false,
                        "meta": {
                            "components": [
                                {
                                    "id": "c_mn319aqq_h1ej0ip",
                                    "kind": "table",
                                    "name": "rules-list",
                                    "label": "جدول لیست قوانین دسترسی API",
                                    "sort_order": 0
                                },
                                {
                                    "id": "c_mn319aqq_7u6y98f",
                                    "kind": "action_button",
                                    "name": "export-json",
                                    "label": "اکسپورت JSON",
                                    "sort_order": 1
                                },
                                {
                                    "id": "c_mn319aqq_4q7x57oy",
                                    "kind": "action_button",
                                    "name": "import-json",
                                    "label": "ایمپورت JSON",
                                    "sort_order": 2
                                },
                                {
                                    "id": "c_mn319aqq_1x9028a",
                                    "kind": "form",
                                    "name": "add-form",
                                    "label": "افزودن قانون",
                                    "sort_order": 3
                                },
                                {
                                    "id": "c_mn2jcuf4_k1k8j02",
                                    "kind": "form",
                                    "name": "edit-form",
                                    "label": "ویرایش قانون",
                                    "sort_order": 4
                                },
                                {
                                    "id": "c_mn319aqq_q7x57oy",
                                    "kind": "action_button",
                                    "name": "delete-item",
                                    "label": "حذف قانون",
                                    "sort_order": 5
                                }
                            ]
                        }
                    }
                ]
            },
            {
                "path_pattern": "/path-patterns",
                "name": "path-patterns",
                "title": "الگوهای API",
                "description": null,
                "sort_order": 3,
                "disabled": false,
                "showInMenu": true,
                "routes": [
                    {
                        "path": "/",
                        "name": "default",
                        "title": null,
                        "function_type": "list",
                        "sort_order": 0,
                        "tabView": false,
                        "disabled": false,
                        "meta": {
                            "components": [
                                {
                                    "id": "c_mn2jcuf4_m1hb7hu",
                                    "kind": "table",
                                    "name": "path-patterns-list",
                                    "label": "جدول لیست الگوهای API",
                                    "sort_order": 0
                                },
                                {
                                    "id": "c_mn2jcuf4_k1k8j02",
                                    "kind": "action_button",
                                    "name": "export-json",
                                    "label": "اکسپورت JSON",
                                    "sort_order": 1
                                },
                                {
                                    "id": "c_mn2jcuf4_q7x57oy",
                                    "kind": "action_button",
                                    "name": "import-json",
                                    "label": "ایمپورت JSON",
                                    "sort_order": 2
                                },
                                {
                                    "id": "c_mn2jcuf4_1x9028a",
                                    "kind": "form",
                                    "name": "add-form",
                                    "label": "افزودن الگو",
                                    "sort_order": 3
                                },
                                {
                                    "id": "c_mn2jcuf4_m1hb7hu",
                                    "kind": "form",
                                    "name": "edit-form",
                                    "label": "ویرایش الگو",
                                    "sort_order": 4
                                },
                                {
                                    "id": "c_mn2jcuf4_6k0y3e8",
                                    "kind": "action_button",
                                    "name": "delete-item",
                                    "label": "حذف الگو",
                                    "sort_order": 5
                                }
                            ]
                        }
                    }
                ]
            },
            {
                "path_pattern": "/gateway-apis",
                "name": "gateway-apis",
                "title": "لیست API ها",
                "description": null,
                "sort_order": 4,
                "disabled": false,
                "showInMenu": true,
                "routes": [
                    {
                        "path": "/",
                        "name": "default",
                        "title": null,
                        "function_type": "list",
                        "sort_order": 0,
                        "tabView": false,
                        "disabled": false,
                        "meta": {
                            "components": [
                                {
                                    "id": "c_mn2jcuf4_k1k8j02",
                                    "kind": "table",
                                    "name": "api-list",
                                    "label": "جدول لیست API ها",
                                    "sort_order": 0
                                },
                                {
                                    "id": "c_mn2jcuf4_q7x57oy",
                                    "kind": "form",
                                    "name": "edit-form",
                                    "label": "ویرایش API",
                                    "sort_order": 1
                                },
                                {
                                    "id": "c_mn2jcuf4_6k0y3e8",
                                    "kind": "action_button",
                                    "name": "delete-item",
                                    "label": "حذف API",
                                    "sort_order": 2
                                }
                            ]
                        }
                    }
                ]
            },
            {
                "path_pattern": "/users",
                "name": "users",
                "title": "کاربران",
                "description": null,
                "sort_order": 5,
                "disabled": false,
                "showInMenu": true,
                "routes": [
                    {
                        "path": "/",
                        "name": "default",
                        "title": null,
                        "function_type": "list",
                        "sort_order": 0,
                        "tabView": false,
                        "disabled": false,
                        "meta": {
                            "components": [
                                {
                                    "id": "c_mn2jcuf4_m1hb7hu",
                                    "kind": "table",
                                    "name": "users-list",
                                    "label": "جدول لیست کاربران",
                                    "sort_order": 0
                                },
                                {
                                    "id": "c_mn319aqq_7u6y98f",
                                    "kind": "action_button",
                                    "name": "reset-password",
                                    "label": "بازنشانی رمز عبور",
                                    "sort_order": 1
                                },
                                {
                                    "id": "c_mn319aqq_1x9028a",
                                    "kind": "form",
                                    "name": "add-form",
                                    "label": "افزودن کاربر",
                                    "sort_order": 2
                                },
                                {
                                    "id": "c_mn319aqq_k1k8j02",
                                    "kind": "form",
                                    "name": "edit-form",
                                    "label": "ویرایش کاربر",
                                    "sort_order": 3
                                },
                                {
                                    "id": "c_mn319aqq_q7x57oy",
                                    "kind": "action_button",
                                    "name": "delete-item",
                                    "label": "حذف کاربر",
                                    "sort_order": 4
                                }
                            ]
                        }
                    }
                ]
            },
            {
                "path_pattern": "/person-profile-assign",
                "name": "person-profile-assign",
                "title": "اعطای نقش",
                "description": null,
                "sort_order": 6,
                "disabled": false,
                "showInMenu": true,
                "routes": [
                    {
                        "path": "/direct",
                        "name": "direct",
                        "title": "اعطای مستقیم",
                        "function_type": "list",
                        "sort_order": 0,
                        "tabView": true,
                        "disabled": false,
                        "meta": {
                            "components": [
                                {
                                    "id": "c_mn2jcuf4_q7x57oy",
                                    "kind": "table",
                                    "name": "my-audit-list",
                                    "label": "جدول لیست اقدامات اخیر من",
                                    "sort_order": 0
                                },
                                {
                                    "id": "c_mn2jcuf4_1x9028a",
                                    "kind": "action_button",
                                    "name": "add-form",
                                    "label": "افزودن اعطای مستقیم",
                                    "sort_order": 1
                                }
                            ]
                        }
                    },
                    {
                        "path": "/profiles",
                        "name": "profiles",
                        "title": "پروفایل های شخص",
                        "function_type": "list",
                        "sort_order": 2,
                        "tabView": true,
                        "disabled": false,
                        "meta": {
                            "components": [
                                {
                                    "id": "c_mn2jcuf4_q7x57oy",
                                    "kind": "table",
                                    "name": "profiles-list",
                                    "label": "جدول لیست پروفایل ها",
                                    "sort_order": 0
                                },
                                {
                                    "id": "c_mn2jcuf4_1x9028a",
                                    "kind": "action_button",
                                    "name": "delete-item",
                                    "label": "حذف پروفایل",
                                    "sort_order": 1
                                }
                            ]
                        }
                    },
                    {
                        "path": "/requests",
                        "name": "requests",
                        "title": "درخواست وضعیت",
                        "function_type": "list",
                        "sort_order": 1,
                        "tabView": true,
                        "disabled": false,
                        "meta": {
                            "components": [
                                {
                                    "id": "c_mn2jcuf4_q7x57oy",
                                    "kind": "table",
                                    "name": "my-requests-list",
                                    "label": "جدول لیست درخواست های من",
                                    "sort_order": 0
                                },
                                {
                                    "id": "c_mn2jcuf4_k1k8j02",
                                    "kind": "action_button",
                                    "name": "add-form",
                                    "label": "افزودن درخواست",
                                    "sort_order": 1
                                }
                            ]
                        }
                    },
                    {
                        "path": "/",
                        "name": "default",
                        "title": null,
                        "function_type": "list",
                        "sort_order": 0,
                        "tabView": false,
                        "disabled": false,
                        "meta": null
                    }
                ]
            },
            {
                "path_pattern": "/frontend-spec",
                "name": "frontend-spec",
                "title": "لیست فرانت ها",
                "description": null,
                "sort_order": 9,
                "disabled": false,
                "showInMenu": true,
                "routes": [
                    {
                        "path": "/",
                        "name": "default",
                        "title": null,
                        "function_type": "list",
                        "sort_order": 0,
                        "tabView": false,
                        "disabled": false,
                        "meta": {
                            "components": [
                                {
                                    "id": "c_mn2jcuf4_m1hb7hu",
                                    "kind": "table",
                                    "name": "frontend-list",
                                    "label": "لیست فرانت ها",
                                    "sort_order": 0
                                },
                                {
                                    "id": "c_mn319aqq_h1ej0ip",
                                    "kind": "action_button",
                                    "name": "import-entity-core",
                                    "label": "دریافت از Entity-Core و ایمپورت",
                                    "sort_order": 1
                                },
                                {
                                    "id": "c_mn319aqq_spec_rt_imp",
                                    "kind": "action_button",
                                    "name": "import-spec-runtime",
                                    "label": "دریافت از spec-runtime و ایمپورت",
                                    "sort_order": 2
                                }
                            ]
                        }
                    },
                    {
                        "path": "/:slug",
                        "name": "sections-permissions",
                        "title": "بخش های یک اپ",
                        "function_type": "list",
                        "sort_order": 1,
                        "tabView": false,
                        "disabled": false,
                        "meta": {
                            "components": [
                                {
                                    "id": "c_mn31gq06_hwdhw76",
                                    "kind": "table",
                                    "name": "sections-table",
                                    "label": "لیست بخش ها",
                                    "sort_order": 0
                                }
                            ]
                        }
                    }
                ]
            }
        ]
    }
}