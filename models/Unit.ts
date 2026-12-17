
import mongoose, {
  Schema,
  Document,
  Model,
  Types,
} from "mongoose";

export type RentalType =
  | "long_term"
  | "mid_term"
  | "short_term";

export type UnitStatus =
  | "active"
  | "inactive"
  | "archived";

export interface IUnit extends Document {
  Space_id?: string;
  Space_name?: string;
  Minimum_Stay_Days: number;
  description: string;
  rentalType: RentalType;
  bedrooms: number;
  pricePerMonth?: number;
  currency: string;
  images: string[];
  amenities: string[];
  owner: Types.ObjectId;
  status: UnitStatus;
  createdAt: Date;
  updatedAt: Date;
}

const unitSchema = new Schema<IUnit>(
  {
    Space_id: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
      set: (value: string | null | undefined) =>
        value?.trim() || undefined,
    },

    Space_name: {
      type: String,
      trim: true,
    },

    Minimum_Stay_Days: {
      type: Number,
      default: 1,
      min: [1, "Minimum stay must be at least 1 day"],
      validate: {
        validator: Number.isInteger,
        message: "Minimum stay must be a whole number of days",
      },
    },

    description: {
      type: String,
      required: true,
      trim: true,
    },

    rentalType: {
      type: String,
      enum: ["long_term", "mid_term", "short_term"],
      required: true,
      immutable: true,
    },

    bedrooms: {
      type: Number,
      default: 2,
      min: [0, "Bedrooms cannot be negative"],
      validate: {
        validator: Number.isInteger,
        message: "Bedrooms must be a whole number",
      },
    },

    // Monthly rent for long-term and mid-term Units.
    // Short-term Units use individual Room pricing.
    pricePerMonth: {
      type: Number,
      min: [0, "Monthly price cannot be negative"],
      required: function (this: IUnit) {
        return (
          this.rentalType === "long_term" ||
          this.rentalType === "mid_term"
        );
      },
      validate: {
        validator: (value: number | undefined) =>
          value === undefined ||
          (Number.isFinite(value) && value > 0),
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

    owner: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    status: {
      type: String,
      enum: ["active", "inactive", "archived"],
      default: "active",
    },
  },
  {
    timestamps: true,
  }
);

// Efficient filtering by rental type and status.
unitSchema.index({
  rentalType: 1,
  status: 1,
});

const Unit: Model<IUnit> =
  (mongoose.models.Unit as Model<IUnit>) ||
  mongoose.model<IUnit>("Unit", unitSchema);

export default Unit;
