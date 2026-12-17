
import mongoose, {
  Schema,
  Document,
  Model,
  Types,
} from "mongoose";

import type { RentalType } from "./Unit";
import Unit from "./Unit";
import Room from "./Room";

export type BookingStatus =
  | "pending"
  | "confirmed"
  | "cancelled"
  | "completed";

export interface IBooking extends Document {
  rentalType: RentalType;

  unit: Types.ObjectId | null;
  room: Types.ObjectId | null;

  tenant: Types.ObjectId;

  moveInDate: Date;
  moveOutDate: Date;

  viewingRequest: Types.ObjectId | null;

  status: BookingStatus;

  pricePerMonth: number;
  currency: string;

  createdAt: Date;
  updatedAt: Date;
}

// Arguments for checking booking availability.
interface HasOverlapArgs {
  unit?: Types.ObjectId | string | null;
  room?: Types.ObjectId | string | null;
  moveInDate: Date;
  moveOutDate: Date;
  excludeBookingId?: Types.ObjectId | string | null;
}

interface BookingModel extends Model<IBooking> {
  hasOverlap(args: HasOverlapArgs): Promise<boolean>;
}

const bookingSchema = new Schema<IBooking, BookingModel>(
  {
    rentalType: {
      type: String,
      enum: ["long_term", "mid_term", "short_term"],
      required: true,
      immutable: true,
    },

    unit: {
      type: Schema.Types.ObjectId,
      ref: "Unit",
      default: null,
    },

    room: {
      type: Schema.Types.ObjectId,
      ref: "Room",
      default: null,
    },

    tenant: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    moveInDate: {
      type: Date,
      required: true,
    },

    moveOutDate: {
      type: Date,
      required: true,
    },

    viewingRequest: {
      type: Schema.Types.ObjectId,
      ref: "ViewingRequest",
      default: null,
    },

    status: {
      type: String,
      enum: [
        "pending",
        "confirmed",
        "cancelled",
        "completed",
      ],
      default: "pending",
    },

    // Monthly rental price for all three rental types.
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
  },
  {
    timestamps: true,
  }
);

// --------------------------------------------------
// BOOKING VALIDATION
// --------------------------------------------------

bookingSchema.pre("validate", async function () {
  const isShortTerm = this.rentalType === "short_term";

  // Validate booking dates.
  if (
    !(this.moveInDate instanceof Date) ||
    !(this.moveOutDate instanceof Date) ||
    Number.isNaN(this.moveInDate.getTime()) ||
    Number.isNaN(this.moveOutDate.getTime()) ||
    this.moveOutDate <= this.moveInDate
  ) {
    this.invalidate(
      "moveOutDate",
      "Move-out date must be after move-in date."
    );
  }

  // Exactly one of Unit or Room must be selected.
  if (isShortTerm) {
    if (!this.room || this.unit) {
      this.invalidate(
        "room",
        "Short-term bookings must reference a Room only. Unit must be null."
      );
      return;
    }
  } else {
    if (!this.unit || this.room) {
      this.invalidate(
        "unit",
        "Long-term and mid-term bookings must reference a Unit only. Room must be null."
      );
      return;
    }
  }

  // Short-term bookings do not use viewing requests.
  if (isShortTerm && this.viewingRequest) {
    this.invalidate(
      "viewingRequest",
      "Short-term bookings do not require viewing requests."
    );
  }

  // Long-term and mid-term bookings require a viewing
  // request before confirmation.
  if (
    !isShortTerm &&
    this.status === "confirmed" &&
    !this.viewingRequest
  ) {
    this.invalidate(
      "viewingRequest",
      "A completed viewing request is required before confirming this booking."
    );
  }

  // Validate short-term Room and its parent Unit.
  if (isShortTerm && this.room) {
    const selectedRoom = await Room.findById(this.room)
      .select("unit status");

    if (!selectedRoom) {
      this.invalidate(
        "room",
        "The selected Room does not exist."
      );
      return;
    }

    if (selectedRoom.status !== "active") {
      this.invalidate(
        "room",
        "The selected Room is not available for booking."
      );
      return;
    }

    const parentUnit = await Unit.findById(selectedRoom.unit)
      .select("rentalType status");

    if (!parentUnit) {
      this.invalidate(
        "room",
        "The parent Unit does not exist."
      );
      return;
    }

    if (parentUnit.rentalType !== "short_term") {
      this.invalidate(
        "room",
        "Short-term bookings require Rooms belonging to short-term Units."
      );
    }

    if (parentUnit.status !== "active") {
      this.invalidate(
        "room",
        "The parent Unit is not active."
      );
    }
  }

  // Validate long-term and mid-term Units.
  if (!isShortTerm && this.unit) {
    const selectedUnit = await Unit.findById(this.unit)
      .select("rentalType status");

    if (!selectedUnit) {
      this.invalidate(
        "unit",
        "The selected Unit does not exist."
      );
      return;
    }

    if (selectedUnit.rentalType !== this.rentalType) {
      this.invalidate(
        "rentalType",
        "Booking rental type must match the Unit rental type."
      );
    }

    if (selectedUnit.status !== "active") {
      this.invalidate(
        "unit",
        "Bookings cannot be made for inactive or archived Units."
      );
    }
  }
});

// --------------------------------------------------
// DATABASE INDEXES
// --------------------------------------------------

bookingSchema.index({
  unit: 1,
  status: 1,
  moveInDate: 1,
  moveOutDate: 1,
});

bookingSchema.index({
  room: 1,
  status: 1,
  moveInDate: 1,
  moveOutDate: 1,
});

bookingSchema.index({
  tenant: 1,
  status: 1,
  createdAt: -1,
});

// --------------------------------------------------
// BOOKING AVAILABILITY CHECK
// --------------------------------------------------

/**
 * Checks whether an existing pending or confirmed
 * booking overlaps the requested date range.
 *
 * Uses half-open intervals:
 * [moveInDate, moveOutDate)
 *
 * This allows one booking to end on the same date
 * another booking begins.
 */

bookingSchema.statics.hasOverlap = async function (
  this: BookingModel,
  {
    unit = null,
    room = null,
    moveInDate,
    moveOutDate,
    excludeBookingId = null,
  }: HasOverlapArgs
): Promise<boolean> {

  // Exactly one resource must be provided.
  if (Boolean(unit) === Boolean(room)) {
    throw new Error(
      "Provide exactly one of unit or room."
    );
  }

  // Validate date range.
  if (
    !(moveInDate instanceof Date) ||
    !(moveOutDate instanceof Date) ||
    Number.isNaN(moveInDate.getTime()) ||
    Number.isNaN(moveOutDate.getTime()) ||
    moveOutDate <= moveInDate
  ) {
    throw new Error("Invalid booking date range.");
  }

  const match: Record<string, unknown> = {
    status: {
      $in: ["pending", "confirmed"],
    },

    moveInDate: {
      $lt: moveOutDate,
    },

    moveOutDate: {
      $gt: moveInDate,
    },
  };

  if (unit) {
    match.unit = unit;
  }

  if (room) {
    match.room = room;
  }

  if (excludeBookingId) {
    match._id = {
      $ne: excludeBookingId,
    };
  }

  const conflict = await this.findOne(match)
    .select("_id")
    .lean();

  return Boolean(conflict);
};

// --------------------------------------------------
// MODEL EXPORT
// --------------------------------------------------

const Booking: BookingModel =
  (mongoose.models.Booking as BookingModel) ||
  mongoose.model<IBooking, BookingModel>(
    "Booking",
    bookingSchema
  );

export default Booking;
