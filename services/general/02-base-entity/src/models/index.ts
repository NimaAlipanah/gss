import { Person } from './Person.js'
import { Organ } from './Organ.js'
import { OrganClass } from './OrganClass.js'
import { Role } from './Role.js'
import { Pack } from './Pack.js'
import { GeneralPack } from './GeneralPack.js'
import { PacksConfig } from './PacksConfig.js'
import { Unit } from './Unit.js'
import { UnitBranch } from './UnitBranch.js'
import { PersonOrganProfile } from './PersonOrganProfile.js'
import { PersonsContacts as PersonContact } from './PersonContact.js'
import { PersonFamily } from './PersonFamily.js'
import { PersonProfession } from './PersonProfession.js'
import { PersonDemographic } from './PersonDemographic.js'
import { PersonAddress } from './PersonAddress.js'

const models = {
  Person,
  Organ,
  OrganClass,
  Role,
  Pack,
  GeneralPack,
  PacksConfig,
  Unit,
  UnitBranch,
  PersonOrganProfile,
  PersonContact,
  PersonFamily,
  PersonAddress,
  PersonProfession,
  PersonDemographic,
}

Object.values(models).forEach((model) => {
  if (typeof (model as { associate?: (m: typeof models) => void }).associate === 'function') {
    (model as { associate: (m: typeof models) => void }).associate(models)
  }
})

Person.hasMany(PersonAddress, { foreignKey: 'pr_rand_id', sourceKey: 'rand_id', as: 'addresses' })
Person.hasMany(PersonContact, { foreignKey: 'pr_rand_id', sourceKey: 'rand_id', as: 'contacts' })
Person.hasMany(PersonFamily, { foreignKey: 'rand_id', sourceKey: 'rand_id', as: 'family' })
Person.hasOne(PersonProfession, { foreignKey: 'rand_id', sourceKey: 'rand_id', as: 'profession' })

Pack.belongsTo(Person, { foreignKey: 'pr_rand_id', targetKey: 'rand_id', as: 'Person' })
Unit.belongsTo(Person, { foreignKey: 'pr_rand_id', targetKey: 'rand_id', as: 'Person' })
UnitBranch.belongsTo(Unit, { foreignKey: 'nu_rand_id', targetKey: 'rand_id', as: 'Unit' })
UnitBranch.belongsTo(Person, { foreignKey: 'pr_rand_id', targetKey: 'rand_id', as: 'Person' })
PacksConfig.belongsTo(Pack, { foreignKey: 'rand_id', targetKey: 'rand_id', as: 'Pack' })

export default models
export {
  Person, Organ, OrganClass, Role, Pack, GeneralPack, PacksConfig, Unit, UnitBranch,
  PersonOrganProfile, PersonContact, PersonFamily, PersonAddress, PersonProfession, PersonDemographic
}
