import mongoose, { Schema, Document, Model, Types } from "mongoose";

export type RentalType = "long_term" | "mid_term" | "short_term";

export interface IUnit extends Document {
  Space_id?: string;
  Space_name?: string;
  Minimum_Stay_Days: number;
  title: string;
  description: string;
  rentalType: RentalType;
  bedrooms: number;
  pricePerMonth?: number;
  currency: string;
  furnished?: boolean;
  images: string[];
  amenities: string[];
  owner: Types.ObjectId;
  status: "active" | "inactive" | "archived";
  createdAt: Date;
  updatedAt: Date;
}

const unitSchema = new Schema<IUnit>(
  {
    Space_id: {
      type: String,
      trim: true,
      unique: true,
      sparse: true, // lets units without a Space_id coexist
      // store blank as "not set", otherwise two blanks would clash
      set: (v: string | null | undefined) => v?.trim() || undefined,
    },
    Space_name: { type: String, trim: true },
    Minimum_Stay_Days: {
      type: Number,
      default: 1,
      min: [1, "Minimum stay must be at least 1 day"],
      validate: {
        validator: Number.isInteger,
        message: "Minimum stay must be a whole number of days",
      },
    },

    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    rentalType: {
      type: String,
      enum: ["long_term", "mid_term", "short_term"],
      required: true,
      immutable: true,
    },
    bedrooms: { type: Number, default: 2 },

    // Monthly rent. Required for long_term / mid_term only.
    pricePerMonth: {
      type: Number,
      min: 0,
      required: function (this: IUnit) {
        return this.rentalType === "long_term" || this.rentalType === "mid_term";
      },
    },
    currency: { type: String, default: "USD" },

    furnished: {
      type: Boolean,
      required: function (this: IUnit) {
        return this.rentalType !== "short_term";
      },
    },

    images: [{ type: String }], // Cloudinary URLs
    amenities: [{ type: String }],

    owner: { type: Schema.Types.ObjectId, ref: "User", required: true },

    status: {
      type: String,
      enum: ["active", "inactive", "archived"],
      default: "active",
    },
  },
  { timestamps: true }
);

unitSchema.index({ rentalType: 1, status: 1 });

const Unit: Model<IUnit> =
  mongoose.models.Unit || mongoose.model<IUnit>("Unit", unitSchema);

export default Unit;