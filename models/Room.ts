
import mongoose, {
  Schema,
  Document,
  Model,
  Types,
} from "mongoose";

import Unit from "./Unit";

export interface IRoom extends Document {
  unit: Types.ObjectId;
  label: string;
  description: string;
  furnished: boolean;
  pricePerMonth: number;
  currency: string;
  images: string[];
  amenities: string[];
  currentTenant: Types.ObjectId | null;
  status: "active" | "inactive";
  createdAt: Date;
  updatedAt: Date;
}

const roomSchema = new Schema<IRoom>(
  {
    unit: {
      type: Schema.Types.ObjectId,
      ref: "Unit",
      required: true,
    },

    label: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      required: true,
      trim: true,
    },

    furnished: {
      type: Boolean,
      default: true,
    },

    // Every rental is charged monthly.
    pricePerMonth: {
      type: Number,
      required: true,
      min: [0, "Monthly price cannot be negative"],
      validate: {
        validator: (value: number) =>
          Number.isFinite(value) && value > 0,
        message: "Monthly price must be greater than zero",
      },
    },

    currency: {
      type: String,
      default: "USD",
      enum: ["USD", "KES", "EUR", "GBP"],
    },

    images: {
      type: [String],
      default: [],
    },

    amenities: {
      type: [String],
      default: [],
    },

    // Internal occupancy reference.
    // Hidden from queries unless explicitly selected.
    currentTenant: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
      select: false,
    },

    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate room labels within the same Unit.
roomSchema.index(
  { unit: 1, label: 1 },
  { unique: true }
);

// Efficiently retrieve active Rooms within a Unit.
roomSchema.index({
  unit: 1,
  status: 1,
});

// Validate that a Room belongs to an existing short-term Unit.
roomSchema.pre("validate", async function () {
  if (!this.unit) return;

  const parentUnit = await Unit.findById(this.unit)
    .select("rentalType status");

  if (!parentUnit) {
    this.invalidate(
      "unit",
      "The selected Unit does not exist."
    );
    return;
  }

  if (parentUnit.rentalType !== "short_term") {
    this.invalidate(
      "unit",
      "Rooms can only belong to short-term Units."
    );
    return;
  }

  if (parentUnit.status !== "active") {
    this.invalidate(
      "unit",
      "Rooms cannot be created under inactive or archived Units."
    );
  }
});

const Room: Model<IRoom> =
  (mongoose.models.Room as Model<IRoom>) ||
  mongoose.model<IRoom>("Room", roomSchema);

export default Room;
