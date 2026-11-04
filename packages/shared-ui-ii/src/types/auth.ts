export type OrgLevel = 'school' | 'district' | 'province' | 'hq'

export interface Role {
  id: string
  name: string
  level: OrgLevel
}

export interface Organization {
  id: string
  code: string
  name: string
  parentId: string | null
  level: OrgLevel
}

export interface User {
  id: string
  codeMelli: string
  fullName: string
  role: Role
  organization: Organization
  managedSchools?: Organization[]
}

export interface AuthResponse {
  user: User
  token: string
}

export interface LoginCredentials {
  codeMelli: string
  password: string
}

export interface JwtPayload {
  userId: string
  codeMelli: string
  roleId: string
  organizationId: string
  iat: number
  exp: number
}
