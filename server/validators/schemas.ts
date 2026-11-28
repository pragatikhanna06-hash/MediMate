import { body, param } from 'express-validator';

export const registerValidator = [
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Full name must be 2 to 100 characters.'),
  body('email').trim().isEmail().normalizeEmail().withMessage('Please enter a valid email address.'),
  body('phone').trim().isLength({ min: 7, max: 20 }).withMessage('Please enter a valid phone number.'),
  body('password')
    .isLength({ min: 8, max: 128 })
    .withMessage('Password must be at least 8 characters long.')
    .matches(/[A-Z]/)
    .withMessage('Password must include at least one uppercase letter.')
    .matches(/[0-9]/)
    .withMessage('Password must include at least one number.'),
  body('role')
    .optional()
    .isIn(['patient', 'caregiver'])
    .withMessage('Registration role must be either Patient or Caregiver.'),
];

export const loginValidator = [
  body('email').trim().isEmail().normalizeEmail().withMessage('Please enter a valid email address.'),
  body('password').isString().notEmpty().withMessage('Password is required.'),
];

export const familyMemberValidator = [
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2 to 100 characters.'),
  body('age').isInt({ min: 0, max: 130 }).withMessage('Age must be between 0 and 130.'),
  body('relationship').trim().isLength({ min: 2, max: 50 }).withMessage('Relationship is required.'),
  body('gender').optional().isString().isLength({ max: 30 }),
  body('phone').optional().isString().isLength({ max: 25 }),
  body('notes').optional().isString().isLength({ max: 500 }),
];

export const medicineValidator = [
  body('familyMemberId').isString().matches(/^[a-f\d]{24}$/i).withMessage('Valid family member is required.'),
  body('medicineName').trim().isLength({ min: 2, max: 120 }).withMessage('Medicine name is required.'),
  body('dosage').trim().isLength({ min: 1, max: 60 }).withMessage('Dosage is required.'),
  body('quantityPerDose').optional().isFloat({ min: 0.25, max: 50 }).withMessage('Quantity per dose must be positive.'),
  body('medicineType')
    .isIn(['Tablet', 'Capsule', 'Syrup', 'Injection', 'Drops', 'Other'])
    .withMessage('Invalid medicine type.'),
  body('frequency').trim().notEmpty().withMessage('Frequency is required.'),
  body('doseTimes')
    .isArray({ min: 1 })
    .withMessage('At least one scheduled dose time is required.'),
  body('doseTimes.*').matches(/^([01]\d|2[0-3]):([0-5]\d)$/).withMessage('Dose time must be HH:mm format.'),
  body('startDate').isISO8601().withMessage('Valid start date is required.'),
  body('endDate').optional({ nullable: true, checkFalsy: true }).isISO8601().withMessage('Invalid end date.'),
  body('totalStock').isFloat({ min: 0 }).withMessage('Initial stock must be 0 or greater.'),
  body('remainingStock').optional().isFloat({ min: 0 }).withMessage('Remaining stock must be 0 or greater.'),
  body('lowStockThreshold').optional().isFloat({ min: 0 }).withMessage('Low stock threshold must be 0 or greater.'),
];

export const medicineUpdateValidator = [
  body('familyMemberId').optional().isString().matches(/^[a-f\d]{24}$/i).withMessage('Valid family member is required.'),
  body('medicineName').optional().trim().isLength({ min: 2, max: 120 }).withMessage('Medicine name must be 2 to 120 characters.'),
  body('genericName').optional().isString().isLength({ max: 120 }),
  body('dosage').optional().trim().isLength({ min: 1, max: 60 }).withMessage('Dosage is required.'),
  body('quantityPerDose').optional().isFloat({ min: 0.25, max: 50 }).withMessage('Quantity per dose must be positive.'),
  body('medicineType')
    .optional()
    .isIn(['Tablet', 'Capsule', 'Syrup', 'Injection', 'Drops', 'Other'])
    .withMessage('Invalid medicine type.'),
  body('instructions').optional().isString().isLength({ max: 300 }),
  body('frequency').optional().trim().isLength({ min: 1, max: 60 }).withMessage('Frequency cannot be empty.'),
  body('doseTimes')
    .optional()
    .isArray({ min: 1 })
    .withMessage('At least one scheduled dose time is required.'),
  body('doseTimes.*').optional().matches(/^([01]\d|2[0-3]):([0-5]\d)$/).withMessage('Dose time must be HH:mm format.'),
  body('startDate').optional().isISO8601().withMessage('Valid start date is required.'),
  body('endDate').optional({ nullable: true, checkFalsy: true }).isISO8601().withMessage('Invalid end date.'),
  body('totalStock').optional().isFloat({ min: 0 }).withMessage('Total stock must be 0 or greater.'),
  body('remainingStock').optional().isFloat({ min: 0 }).withMessage('Remaining stock must be 0 or greater.'),
  body('lowStockThreshold').optional().isFloat({ min: 0 }).withMessage('Low stock threshold must be 0 or greater.'),
  body('notes').optional().isString().isLength({ max: 500 }),
  body('isActive').optional().isBoolean().withMessage('Active status must be a boolean.'),
];

export const updateProfileValidator = [
  body('name').optional().trim().isLength({ min: 2, max: 100 }).withMessage('Full name must be 2 to 100 characters.'),
  body('phone').optional().trim().isLength({ min: 7, max: 20 }).withMessage('Please enter a valid phone number.'),
  body('profileImage').optional().isString().isLength({ max: 200000 }),
  body('preferences').optional().isObject().withMessage('Preferences must be an object.'),
];

export const changePasswordValidator = [
  body('currentPassword').isString().notEmpty().withMessage('Current password is required.'),
  body('newPassword')
    .isLength({ min: 8, max: 128 })
    .withMessage('New password must be at least 8 characters long.')
    .matches(/[A-Z]/)
    .withMessage('New password must include at least one uppercase letter.')
    .matches(/[0-9]/)
    .withMessage('New password must include at least one number.'),
];

export const userStatusValidator = [
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean.'),
];

export const adminUserUpdateValidator = [
  body('name').optional().trim().isLength({ min: 2, max: 100 }).withMessage('Full name must be 2 to 100 characters.'),
  body('phone').optional().trim().isLength({ min: 7, max: 20 }).withMessage('Please enter a valid phone number.'),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean.'),
];

export const adminRoleUpdateValidator = [
  body('role').isIn(['patient', 'caregiver', 'admin']).withMessage('Role must be patient, caregiver, or admin.'),
];

export const restockValidator = [
  param('id').matches(/^[a-f\d]{24}$/i).withMessage('Invalid medicine ID.'),
  body('quantityAdded').isFloat({ min: 1, max: 10000 }).withMessage('Restock quantity must be at least 1.'),
  body('notes').optional().isString().isLength({ max: 250 }),
];

export const doseActionValidator = [
  body('scheduledDate').optional().matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Invalid scheduled date.'),
  body('scheduledTime').matches(/^([01]\d|2[0-3]):([0-5]\d)$/).withMessage('Valid scheduled time (HH:mm) is required.'),
];

export const doseCorrectionValidator = [
  body('status').isIn(['taken', 'skipped', 'missed']).withMessage('Status must be taken, skipped, or missed.'),
  body('correctionNote').optional().isString().isLength({ max: 250 }).withMessage('Correction note max 250 characters.'),
];

export const inviteCaregiverValidator = [
  body('caregiverEmail').trim().isEmail().normalizeEmail().withMessage('Valid caregiver email is required.'),
  body('relationshipLabel').optional().trim().isLength({ min: 2, max: 60 }),
];

export const caregiverStatusValidator = [
  body('status').isIn(['active', 'paused']).withMessage('Status must be active or paused.'),
];

export const objectIdParam = [
  param('id').matches(/^[a-f\d]{24}$/i).withMessage('Invalid resource identifier.'),
];
