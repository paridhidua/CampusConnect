import { Router } from "express";
import {
  createEvent,
  deleteEvent,
  getEvent,
  listEvents,
  updateEvent,
} from "../controllers/eventController.js";
import {
  getEventParticipants as listEventParticipants,
  registerForEvent,
} from "../controllers/registrationController.js";
import {
  authenticateToken,
  authorizeRoles,
} from "../middleware/authMiddleware.js";
import {
  validateCreateEvent,
  validateEventId,
  validateEventListQuery,
  validateUpdateEvent,
} from "../validators/eventValidators.js";

const router = Router();
const requireOrganizer = [authenticateToken, authorizeRoles("organizer")];

router.get("/", validateEventListQuery, listEvents);
router.post(
  "/:id/register",
  authenticateToken,
  authorizeRoles("volunteer"),
  validateEventId,
  registerForEvent,
);
router.get(
  "/:id/registrations",
  ...requireOrganizer,
  validateEventId,
  listEventParticipants,
);
router.get("/:id", validateEventId, getEvent);
router.post("/", ...requireOrganizer, validateCreateEvent, createEvent);
router.put(
  "/:id",
  ...requireOrganizer,
  validateEventId,
  validateUpdateEvent,
  updateEvent,
);
router.delete("/:id", ...requireOrganizer, validateEventId, deleteEvent);

export default router;