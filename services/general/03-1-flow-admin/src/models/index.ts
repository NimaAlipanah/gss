import FlowSpec from './FlowSpec.model.js';
import FormSpec from './FormSpec.model.js';
import RuleSpec from './RuleSpec.model.js';
import TaskSpec from './TaskSpec.model.js';
import FlowInstance from './FlowInstance.model.js';
import TaskInstance from './TaskInstance.model.js';
import FlowInstanceHistory from './FlowInstanceHistory.model.js';
import Domain from './Domain.model.js';
import Workspace from './Workspace.model.js';

// Define associations
FlowInstance.hasMany(TaskInstance, {
  foreignKey: 'instanceId',
  as: 'taskInstances',
});

TaskInstance.belongsTo(FlowInstance, {
  foreignKey: 'instanceId',
  as: 'flowInstance',
});

FlowInstance.hasMany(FlowInstanceHistory, {
  foreignKey: 'instanceId',
  as: 'history',
});

FlowInstanceHistory.belongsTo(FlowInstance, {
  foreignKey: 'instanceId',
  as: 'flowInstance',
});

export {
  FlowSpec,
  FormSpec,
  RuleSpec,
  TaskSpec,
  FlowInstance,
  TaskInstance,
  FlowInstanceHistory,
  Domain,
  Workspace,
};

export type { FlowSpecAttributes, FlowSpecCreationAttributes, FlowSpecStatus } from './FlowSpec.model.js';
export type { FormSpecAttributes, FormSpecCreationAttributes, FormSpecStatus } from './FormSpec.model.js';
export type { RuleSpecAttributes, RuleSpecCreationAttributes, RuleSpecStatus } from './RuleSpec.model.js';
export type { TaskSpecAttributes, TaskSpecCreationAttributes, TaskSpecStatus } from './TaskSpec.model.js';
export type { FlowInstanceAttributes, FlowInstanceCreationAttributes, FlowInstanceStatus } from './FlowInstance.model.js';
export type { TaskInstanceAttributes, TaskInstanceCreationAttributes, TaskInstanceStatus } from './TaskInstance.model.js';
export type { FlowInstanceHistoryAttributes, FlowInstanceHistoryCreationAttributes } from './FlowInstanceHistory.model.js';
export type { DomainAttributes, DomainCreationAttributes } from './Domain.model.js';
export type { WorkspaceAttributes, WorkspaceCreationAttributes } from './Workspace.model.js';

export default {
  FlowSpec,
  FormSpec,
  RuleSpec,
  TaskSpec,
  FlowInstance,
  TaskInstance,
  FlowInstanceHistory,
  Domain,
  Workspace,
};
