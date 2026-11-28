import { Router } from 'express';
import * as authCtrl from '../controllers/authController.ts';
import * as familyCtrl from '../controllers/familyController.ts';
import * as medCtrl from '../controllers/medicineController.ts';
import * as schedCtrl from '../controllers/scheduleController.ts';
import * as analyticsCtrl from '../controllers/analyticsController.ts';
import * as caregiverCtrl from '../controllers/caregiverController.ts';
import * as notifCtrl from '../controllers/notificationController.ts';
import * as adminCtrl from '../controllers/adminController.ts';
import { authenticate, verifyCookieOrigin } from '../middleware/auth.ts';
import { authorizeRoles, ensurePatientWriteAccess } from '../middleware/rbac.ts';
import { authRateLimiter, handleValidation } from '../middleware/common.ts';
import {
  adminRoleUpdateValidator,
  adminUserUpdateValidator,
  caregiverStatusValidator,
  changePasswordValidator,
  doseActionValidator,
  doseCorrectionValidator,
  familyMemberValidator,
  inviteCaregiverValidator,
  loginValidator,
  medicineUpdateValidator,
  medicineValidator,
  objectIdParam,
  registerValidator,
  restockValidator,
  updateProfileValidator,
  userStatusValidator,
} from '../validators/schemas.ts';

const router = Router();

// Auth routes
const authRouter = Router();
authRouter.post('/register', authRateLimiter, registerValidator, handleValidation, authCtrl.register);
authRouter.post('/login', authRateLimiter, loginValidator, handleValidation, authCtrl.login);
authRouter.post('/refresh', verifyCookieOrigin, authCtrl.refresh);
authRouter.post('/logout', verifyCookieOrigin, authCtrl.logout);
authRouter.get('/me', authenticate, authCtrl.getMe);
authRouter.put('/profile', authenticate, updateProfileValidator, handleValidation, authCtrl.updateProfile);
authRouter.put('/password', authenticate, changePasswordValidator, handleValidation, authCtrl.changePassword);
authRouter.post('/forgot-password', authRateLimiter, authCtrl.forgotPassword);
authRouter.post('/reset-password', authRateLimiter, authCtrl.resetPassword);
authRouter.get('/admin-status', authCtrl.getAdminBootstrapStatus);
authRouter.post('/claim-admin', authRateLimiter, authCtrl.claimInitialAdmin);
router.use('/auth', authRouter);

// Family routes
const familyRouter = Router();
familyRouter.use(authenticate);
familyRouter.get('/', authorizeRoles('patient', 'caregiver'), familyCtrl.listFamilyMembers);
familyRouter.post('/', ensurePatientWriteAccess, familyMemberValidator, handleValidation, familyCtrl.createFamilyMember);
familyRouter.get('/:id', authorizeRoles('patient', 'caregiver'), objectIdParam, handleValidation, familyCtrl.getFamilyMember);
familyRouter.put('/:id', ensurePatientWriteAccess, objectIdParam, familyMemberValidator, handleValidation, familyCtrl.updateFamilyMember);
familyRouter.delete('/:id', ensurePatientWriteAccess, objectIdParam, handleValidation, familyCtrl.deleteFamilyMember);
router.use('/family', familyRouter);

// Medicine routes
const medicineRouter = Router();
medicineRouter.use(authenticate);
medicineRouter.get('/', authorizeRoles('patient', 'caregiver'), medCtrl.listMedicines);
medicineRouter.get('/refill-alerts', authorizeRoles('patient', 'caregiver'), medCtrl.getRefillAlerts);
medicineRouter.get('/history', authorizeRoles('patient', 'caregiver'), medCtrl.getMedicineHistory);
medicineRouter.post('/', ensurePatientWriteAccess, medicineValidator, handleValidation, medCtrl.createMedicine);
medicineRouter.get('/:id', authorizeRoles('patient', 'caregiver'), objectIdParam, handleValidation, medCtrl.getMedicine);
medicineRouter.put('/:id', ensurePatientWriteAccess, objectIdParam, medicineUpdateValidator, handleValidation, medCtrl.updateMedicine);
medicineRouter.delete('/:id', ensurePatientWriteAccess, objectIdParam, handleValidation, medCtrl.deleteMedicine);
medicineRouter.patch('/:id/restock', ensurePatientWriteAccess, restockValidator, handleValidation, medCtrl.restockMedicine);
router.use('/medicines', medicineRouter);

// Schedule routes
const scheduleRouter = Router();
scheduleRouter.use(authenticate);
scheduleRouter.get('/today', authorizeRoles('patient', 'caregiver'), schedCtrl.getTodaySchedule);
scheduleRouter.get('/', authorizeRoles('patient', 'caregiver'), schedCtrl.getScheduleByRange);
scheduleRouter.post('/:id/taken', ensurePatientWriteAccess, objectIdParam, doseActionValidator, handleValidation, schedCtrl.markDoseTaken);
scheduleRouter.post('/:id/skip', ensurePatientWriteAccess, objectIdParam, doseActionValidator, handleValidation, schedCtrl.markDoseSkipped);
scheduleRouter.post('/:id/missed', ensurePatientWriteAccess, objectIdParam, doseActionValidator, handleValidation, schedCtrl.markDoseMissed);
scheduleRouter.patch('/logs/:id', ensurePatientWriteAccess, objectIdParam, doseCorrectionValidator, handleValidation, schedCtrl.correctDoseLog);
scheduleRouter.delete('/:id', ensurePatientWriteAccess, objectIdParam, handleValidation, schedCtrl.cancelMedicineSchedule);
router.use('/schedule', scheduleRouter);

// Analytics routes
const analyticsRouter = Router();
analyticsRouter.use(authenticate, authorizeRoles('patient', 'caregiver'));
analyticsRouter.get('/overview', analyticsCtrl.getOverview);
analyticsRouter.get('/weekly', analyticsCtrl.getWeeklyAnalytics);
analyticsRouter.get('/member/:id', objectIdParam, handleValidation, analyticsCtrl.getMemberAnalytics);
router.use('/analytics', analyticsRouter);

// Caregiver routes
const caregiverRouter = Router();
caregiverRouter.use(authenticate, authorizeRoles('patient', 'caregiver'));
caregiverRouter.get('/', caregiverCtrl.listCaregiverWorkspace);
caregiverRouter.post('/invite', authorizeRoles('patient'), inviteCaregiverValidator, handleValidation, caregiverCtrl.inviteCaregiver);
caregiverRouter.post('/accept', authorizeRoles('caregiver'), caregiverCtrl.respondToInvitation);
caregiverRouter.patch('/:id/status', authorizeRoles('patient'), objectIdParam, caregiverStatusValidator, handleValidation, caregiverCtrl.updateCaregiverStatus);
caregiverRouter.post('/:id/resend', authorizeRoles('patient'), objectIdParam, handleValidation, caregiverCtrl.resendCaregiverInvitation);
caregiverRouter.delete('/:id', authorizeRoles('patient'), objectIdParam, handleValidation, caregiverCtrl.revokeCaregiverAccess);
router.use('/caregivers', caregiverRouter);

// Notification routes
const notifRouter = Router();
notifRouter.use(authenticate);
notifRouter.get('/', notifCtrl.listNotifications);
notifRouter.patch('/read-all', notifCtrl.markAllNotificationsRead);
notifRouter.patch('/:id/read', objectIdParam, handleValidation, notifCtrl.markNotificationRead);
notifRouter.patch('/:id/unread', objectIdParam, handleValidation, notifCtrl.markNotificationUnread);
notifRouter.delete('/:id', objectIdParam, handleValidation, notifCtrl.deleteNotification);
notifRouter.delete('/', notifCtrl.clearAllNotifications);
router.use('/notifications', notifRouter);

// Admin routes
const adminRouter = Router();
adminRouter.use(authenticate, authorizeRoles('admin'));
adminRouter.get('/dashboard', adminCtrl.getAdminDashboard);
adminRouter.get('/users', adminCtrl.listUsers);
adminRouter.get('/users/:id', objectIdParam, handleValidation, adminCtrl.getUserDetails);
adminRouter.put('/users/:id', objectIdParam, adminUserUpdateValidator, handleValidation, adminCtrl.updateUserDetails);
adminRouter.patch('/users/:id/role', objectIdParam, adminRoleUpdateValidator, handleValidation, adminCtrl.updateUserRole);
adminRouter.patch('/users/:id/status', objectIdParam, userStatusValidator, handleValidation, adminCtrl.updateUserStatus);
adminRouter.get('/activity', adminCtrl.getSystemActivity);
router.use('/admin', adminRouter);

export default router;
