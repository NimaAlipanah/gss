import { ApiAccessRule } from './ApiAccessRule';
import { Role } from './Role';
import { GatewayApi } from './GatewayApi';
import { GatewayPathPattern } from './GatewayPathPattern';
import { User } from './User';
import { UserRole } from './UserRole';
import { IamApp } from './IamApp';
import { IamPackage } from './IamPackage';
import { IamRoleName } from './IamRoleName';
import { IamOrganPath } from './IamOrganPath';
import { IamTag } from './IamTag';
import { PersonProfileRequest } from './PersonProfileRequest';
import { ProfileAssignAudit } from './ProfileAssignAudit';
import { FrontendAccessSection } from './FrontendAccessSection';

User.belongsToMany(Role, { through: UserRole, foreignKey: 'user_id', otherKey: 'role_id' });
Role.belongsToMany(User, { through: UserRole, foreignKey: 'role_id', otherKey: 'user_id' });

export { ApiAccessRule, Role, GatewayApi, GatewayPathPattern, User, UserRole, IamApp, IamPackage, IamRoleName, IamOrganPath, IamTag, PersonProfileRequest, ProfileAssignAudit, FrontendAccessSection };
