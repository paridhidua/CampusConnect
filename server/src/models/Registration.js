import mongoose from "mongoose";

const registrationSchema = new mongoose.Schema(
  {
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true,
    },
    volunteer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    status: {
      type: String,
      enum: ["registered", "waitlisted", "cancelled"],
      default: "registered",
      required: true,
    },
  },
  { timestamps: true },
);

registrationSchema.index({ event: 1, volunteer: 1 }, { unique: true });
registrationSchema.index({ volunteer: 1, status: 1 });
registrationSchema.index({ event: 1, status: 1 });

const Registration =
  mongoose.models.Registration ??
  mongoose.model("Registration", registrationSchema);

export default Registration;