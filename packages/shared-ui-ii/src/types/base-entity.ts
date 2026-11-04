export interface Person {
  id: string
  codeMelli: string
  firstName: string
  lastName: string
  fatherName?: string
  birthDate?: string
  mobile?: string
  email?: string
  gender?: 'male' | 'female'
  createdAt: string
  updatedAt: string
}

export interface Organ {
  id: string
  code: string
  name: string
  parentId: string | null
  level: 'school' | 'district' | 'province' | 'hq'
  address?: string
  phone?: string
  postalCode?: string
  createdAt: string
  updatedAt: string
}

export interface Profile {
  id: string
  personId: string
  organId: string
  roleId: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}
