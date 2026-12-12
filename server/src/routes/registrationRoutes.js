import { Router } from "express";
import {
  cancelRegistration,
  getMyRegistrations,
  updateRegistrationStatus,
} from "../controllers/registrationController.js";
import {
  authenticateToken,
  authorizeRoles,
} from "../middleware/authMiddleware.js";
import {
  validateRegistrationId,
  validateRegistrationStatus,
} from "../validators/registrationValidators.js";

const router = Router();

router.get(
  "/me",
  authenticateToken,
  authorizeRoles("volunteer"),
  getMyRegistrations,
);
router.patch(
  "/:registrationId/status",
  authenticateToken,
  authorizeRoles("organizer"),
  validateRegistrationId,
  validateRegistrationStatus,
  updateRegistrationStatus,
);
router.delete(
  "/:registrationId",
  authenticateToken,
  authorizeRoles("volunteer"),
  validateRegistrationId,
  cancelRegistration,
);

export default router;