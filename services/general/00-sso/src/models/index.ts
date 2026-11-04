import { User } from './User';
import { Role } from './Role';
import { UserRole } from './UserRole';
import { Session } from './Session';
import { ApiAccessRule } from './ApiAccessRule';
import { Persons } from './Person';
import { PersonsContacts } from './PersonContact';
import { PersonOrganProfiles } from './PersonOrganProfiles';
import { IrOrgans } from './IrOrgan';
import { FrontendAccessSection } from './FrontendAccessSection';
import { ImpersonationConfig } from './ImpersonationConfig';
import { ImpersonationLog } from './ImpersonationLog';

const models = {
  User,
  Role,
  UserRole,
  Session,
  ApiAccessRule,

  Persons, // alias for associations that reference Persons
  PersonsContacts, // alias for associations that reference PersonsContacts
  PersonOrganProfiles,
  IrOrgans,
  Organ: IrOrgans, // alias so models.Organ works in associations
  ImpersonationConfig,
  ImpersonationLog,
};

Object.values(models).forEach((model) => {
  if (typeof (model as any).associate === 'function') {
    (model as any).associate(models);
  }
});

export {
  User,
  Role,
  UserRole,
  Session,
  ApiAccessRule,
  Persons,
  PersonsContacts,
  PersonOrganProfiles,
  IrOrgans,
  FrontendAccessSection,
  ImpersonationConfig,
  ImpersonationLog,
};
export default models;
