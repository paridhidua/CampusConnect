import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import mongoose from "mongoose";

const scrypt = promisify(scryptCallback);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    password: {
      type: String,
      required: true,
      minlength: 8,
      select: false,
    },
    role: {
      type: String,
      required: true,
      enum: ["organizer", "volunteer"],
    },
  },
  { timestamps: true },
);

userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;

  const salt = randomBytes(16).toString("hex");
  const passwordHash = await scrypt(this.password, salt, 64);
  this.password = `scrypt:${salt}:${passwordHash.toString("hex")}`;
});

userSchema.methods.verifyPassword = async function (candidatePassword) {
  if (typeof candidatePassword !== "string") return false;

  const hashParts = /^scrypt:([a-f0-9]{32}):([a-f0-9]{128})$/i.exec(
    this.password ?? "",
  );
  if (!hashParts) return false;

  const [, salt, storedHashHex] = hashParts;
  const storedHash = Buffer.from(storedHashHex, "hex");
  const candidateHash = await scrypt(candidatePassword, salt, storedHash.length);

  return timingSafeEqual(storedHash, candidateHash);
};

function removePassword(_document, result) {
  delete result.password;
  return result;
}

userSchema.set("toJSON", { transform: removePassword });
userSchema.set("toObject", { transform: removePassword });

const User = mongoose.models.User ?? mongoose.model("User", userSchema);

export default User;