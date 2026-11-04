import { Router } from 'express'
import { verifyToken, type AuthRequest } from '../middleware/auth.js'
import { enforceRestrictedPersonMutations } from '../middleware/personAccess.js'
import { personController } from '../controllers/index.js'

export const personsRouter = Router()

personsRouter.use(verifyToken)
personsRouter.use(enforceRestrictedPersonMutations)

// API مخصوص ویزارد پیش‌ثبت‌نام: تجمیع دانش‌آموز + پدر/مادر با natcode
// باید قبل از /:id ثبت شود
personsRouter.get('/prereg-student-family', (req, res) =>
  personController.getPreRegStudentFamily(req, res),
)

personsRouter.get('/totalschool-students/lookup', (req, res) =>
  personController.getTotalschoolStudentLookup(req, res),
)

personsRouter.post('/sync-from-inquiry', (req, res) =>
  personController.syncFromInquiry(req, res),
)

personsRouter.post('/sync-address-from-inquiry', (req, res) =>
  personController.syncAddressFromInquiry(req, res),
)

// شمارش persons_homo در بازهٔ تاریخ تولد (برای سرویس‌های دیگر مثل پیش‌ثبت‌نام)
personsRouter.get('/stats/homo-birth-date-range', (req, res) =>
  personController.countPersonsHomoByBirthDateRange(req, res),
)

// زیرمسیرها قبل از /:id
personsRouter.get('/:personId/student-enrollment', (req, res) =>
  personController.getStudentEnrollment(req, res),
)
personsRouter.get('/:personId/full', (req, res) => personController.getFull(req, res))
personsRouter.get('/:personId/contacts', (req, res) => personController.getContacts(req, res))
personsRouter.post('/:personId/contacts', (req, res) => personController.addContact(req, res))
personsRouter.patch('/:personId/contacts/:contactId', (req, res) => personController.updateContact(req, res))
personsRouter.delete('/:personId/contacts/:contactId', (req, res) => personController.deleteContact(req, res))
personsRouter.get('/:personId/addresses', (req, res) => personController.getAddresses(req, res))
personsRouter.get('/:personId/addresses/:addressId', (req, res) => personController.getAddressById(req, res))
personsRouter.post('/:personId/addresses', (req, res) => personController.addAddress(req, res))
personsRouter.patch('/:personId/addresses/:addressId', (req, res) => personController.updateAddress(req, res))
personsRouter.delete('/:personId/addresses/:addressId', (req, res) => personController.deleteAddress(req, res))
personsRouter.get('/:personId/demographics', (req, res) => personController.getDemographics(req, res))
personsRouter.put('/:personId/demographics', (req, res) => personController.putDemographics(req, res))
personsRouter.get('/:personId/family', (req, res) => personController.getFamily(req, res))
personsRouter.get('/:personId/children', (req, res) => personController.getChildren(req, res))
personsRouter.post('/:personId/family', (req, res) => personController.addFamily(req, res))
personsRouter.patch('/:personId/family/:rowId', (req, res) => personController.updateFamily(req, res))
personsRouter.delete('/:personId/family/:rowId', (req, res) => personController.deleteFamily(req, res))
personsRouter.get('/:personId/profession', (req, res) => personController.getProfession(req, res))
personsRouter.put('/:personId/profession', (req, res) => personController.putProfession(req, res))

// لیست و ایجاد و یک شخص — me / by-natcode / display-names و / باید قبل از GET /:id بمانند
personsRouter.get('/', (req: AuthRequest, res) => personController.list(req, res))
personsRouter.get('/display-names', (req, res) => personController.getDisplayNames(req, res))
personsRouter.get('/me', (req: AuthRequest, res) => personController.getMe(req, res))
personsRouter.get('/by-natcode', (req: AuthRequest, res) => personController.getByNatcode(req, res))
personsRouter.post('/', (req: AuthRequest, res) => personController.create(req, res))
personsRouter.get('/:id', (req, res) => personController.getById(req, res))
personsRouter.patch('/:id', (req, res) => personController.update(req, res))
personsRouter.delete('/:id', (req, res) => personController.remove(req, res))
