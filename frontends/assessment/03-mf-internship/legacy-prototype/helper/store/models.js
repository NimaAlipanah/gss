/**
 * Model definitions for the store
 * Each model represents a data slice with its type and default value
 */
const storeModels = [
  {
    name: 'test', type: 'list', store: 'remote', remoteGateway: {
      fetch: {id: 'ds/medu-internship/test'},
      create: '',
      update: '',
      delete: ''
    }, data: { userId: null, role: null, provincePath: null, regionPath: null }
  },
  {
    name: "currentUser",
    type: "detail",
    store: "local",
    _data: null
  },
  {
    name: "userRole",
    type: "detail",
    store: "remote",
    remoteGateway: {
      fetch: { id: "ds/medu-internship/auth/user-role" }
    },
    _data: null
  },
  {
    name: "toasts",
    type: "list",
    store: "local",
    _data: []
  },
  {
    name: "actionFeedback",
    type: "detail",
    store: "local",
    _data: null
  },
  {
    name: "activeRoute",
    type: "detail",
    store: "local",
    _data: ''
  },
  {
    name: "users",
    type: "list",
    store: "remote",
    remoteGateway: {
      fetch: { id: "ds/medu-internship/auth/users" }
    },
    _data: SEED_USERS
  },
  {
    name: "locations",
    type: "list",
    store: "remote",
    remoteGateway: {
      fetch: { id: "ds/medu-internship/location-registrations/load" },
      create: { id: "fr/medu-internship/location-registrations/save" },
      update: { id: "fr/medu-internship/location-registrations/save" },
      decide: { id: "fr/medu-internship/location-registrations/decide" },
      assign: { id: "fr/medu-internship/location-registrations/assign" },
      "post-approval-revise": { id: "fr/medu-internship/location-registrations/revise" },
      "post-completion-actions": { id: "fr/medu-internship/location-registrations/post-completion-actions" },
    },
    _data: []
  },
  {
    name: "classes",
    type: "list",
    store: "remote",
    remoteGateway: {
      fetch: { id: "ds/medu-internship/operational-classes/load" },
      create: { id: "fr/medu-internship/operational-classes/save" },
      update: { id: "fr/medu-internship/operational-classes/save" },
      delete: { id: "fr/medu-internship/operational-classes/delete" },
    },
    _data: SEED_CLASSES
  },
  {
    name: "courses",
    type: "list",
    store: "local",
    _data: SEED_COURSES
  },
  {
    name: "reports",
    type: "list",
    store: "local",
    _data: SEED_REPORTS
  },
  {
    name: "scores",
    type: "list",
    store: "local",
    _data: SEED_SCORES
  },
  {
    name: "centers",
    type: "list",
    store: "local",
    _data: SEED_CENTERS
  },
  {
    name: "certificates",
    type: "list",
    store: "local",
    _data: SEED_CERTIFICATES
  },
  {
    name: "surveys",
    type: "list",
    store: "local",
    _data: []
  },
  {
    name: "approvalRequests",
    type: "list",
    store: "remote",
    remoteGateway: {
      fetch: { id: "ds/medu-internship/timing-permissions/approvals" }
    },
    _data: []
  },
  {
    name: "approvalHistory",
    type: "list",
    store: "local",
    _data: []
  },
  {
    name: "timingPermissions",
    type: "list",
    store: "remote",
    remoteGateway: {
      fetch: { id: "ds/medu-internship/timing-permissions/load" },
      "fetch-one": { id: "fr/medu-internship/timing-permissions/fetch-one" },
      create: { id: "fr/medu-internship/timing-permissions/create" },
      update: { id: "fr/medu-internship/timing-permissions/update" },
      cancel: { id: "fr/medu-internship/timing-permissions/cancel" },
      delete: { id: "fr/medu-internship/timing-permissions/delete" },
      "approve-item": { id: "fr/medu-internship/timing-permissions/approve-item" },
      "reject-item": { id: "fr/medu-internship/timing-permissions/reject-item" },
      "return-item": { id: "fr/medu-internship/timing-permissions/return-item" },
      "request-item-revision": {
        id: "fr/medu-internship/timing-permissions/request-item-revision",
      },
      "revoke-item": { id: "fr/medu-internship/timing-permissions/revoke-item" },
    },
    _data: []
  },
  {
    name: "notifications",
    type: "list",
    store: "local",
    _data: []
  },
  {
    name: "uiState",
    type: "detail",
    store: "local",
    _data: {
      statCards: {
        visitCounts: {},
        visitLocks: {},
        prevValues: {},
        highlights: {}
      }
    }
  }
];
