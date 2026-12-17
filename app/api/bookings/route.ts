
import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

import { connectDB } from "@/lib/db";
import Booking from "@/models/Booking";
import Unit from "@/models/Unit";
import Room from "@/models/Room";
import User from "@/models/User";
import StaffProfile from "@/models/StaffProfile";
import { createNotification } from "@/lib/createNotification";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

type RentalType = "long_term" | "mid_term" | "short_term";

type PopulatedUnit = {
  _id: mongoose.Types.ObjectId;
  Space_name?: string;
  Space_id?: string;
  pricePerMonth?: number;
  currency?: string;
  images?: string[];
  rentalType?: RentalType;
};

type PopulatedRoom = {
  _id: mongoose.Types.ObjectId;
  label?: string;
  description?: string;
  pricePerMonth?: number;
  currency?: string;
  images?: string[];
};

type PopulatedTenant = {
  _id: mongoose.Types.ObjectId;
  name?: string;
  email?: string;
  phone?: string;
};

type NotificationType =
  | "booking_pending"
  | "booking_confirmed"
  | "booking_cancelled"
  | "general";

type NotificationPayload = {
  type: NotificationType;
  title: string;
  message: string;
  link: string;
  refId?: mongoose.Types.ObjectId | string;
  refModel?: "Booking" | "ViewingRequest" | null;
};

const BOOKING_STAFF_POSITIONS = [
  "property_manager",
  "receptionist",
  "accountant",
];

// ─────────────────────────────────────────────────────────────────────────────
// Helper: notify all admins
// ─────────────────────────────────────────────────────────────────────────────

async function notifyAdmins(payload: NotificationPayload) {
  try {
    const admins = await User.find({
      role: "admin",
    }).select("_id");

    if (!admins.length) return;

    await Promise.all(
      admins.map((admin) =>
        createNotification({
          userId: admin._id,
          type: payload.type,
          title: payload.title,
          message: payload.message,
          link: payload.link,
          refId: payload.refId,
          refModel: payload.refModel ?? "Booking",
        })
      )
    );
  } catch (error) {
    console.error("notifyAdmins error:", error);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Helper: notify relevant staff
// ─────────────────────────────────────────────────────────────────────────────

async function notifyStaff(payload: NotificationPayload) {
  try {
    const staffProfiles = await StaffProfile.find({
      position: {
        $in: BOOKING_STAFF_POSITIONS,
      },
      isActive: true,
    }).select("user");

    if (!staffProfiles.length) return;

    await Promise.all(
      staffProfiles
        .filter((profile) => profile.user)
        .map((profile) =>
          createNotification({
            userId: profile.user,
            type: payload.type,
            title: payload.title,
            message: payload.message,
            link: payload.link,
            refId: payload.refId,
            refModel: payload.refModel ?? "Booking",
          })
        )
    );
  } catch (error) {
    console.error("notifyStaff error:", error);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Helper: calculate whole months
// Uses a 30-day month approximation.
// ─────────────────────────────────────────────────────────────────────────────

function wholeMonthsUp(start: Date, end: Date): number {
  const msPerMonth = 1000 * 60 * 60 * 24 * 30;

  return Math.max(
    1,
    Math.ceil((end.getTime() - start.getTime()) / msPerMonth)
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Helper: format money
// ─────────────────────────────────────────────────────────────────────────────

function formatMoney(amount: number, currency = "USD") {
  return `${currency} ${Number(amount || 0).toLocaleString("en-KE")}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Helper: format date
// ─────────────────────────────────────────────────────────────────────────────

function formatDate(date: Date) {
  return date.toLocaleDateString("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Helper: validate ObjectId
// ─────────────────────────────────────────────────────────────────────────────

function isValidObjectId(value?: string | null) {
  return !!value && mongoose.Types.ObjectId.isValid(value);
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/bookings
// Create a new booking.
// ─────────────────────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const body = await req.json();

    const {
      userId,
      rentalType,
      unitId,
      roomId,
      moveInDate,
      moveOutDate,
      viewingRequestId,
    }: {
      userId?: string;
      rentalType?: RentalType;
      unitId?: string;
      roomId?: string;
      moveInDate?: string;
      moveOutDate?: string;
      viewingRequestId?: string;
    } = body;

    // Validate required fields
    if (!userId || !rentalType || !moveInDate || !moveOutDate) {
      return NextResponse.json(
        {
          success: false,
          message:
            "userId, rentalType, moveInDate and moveOutDate are required",
        },
        { status: 400 }
      );
    }

    // Validate user ID
    if (!isValidObjectId(userId)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid user ID",
        },
        { status: 400 }
      );
    }

    // Validate rental type
    if (
      !["long_term", "mid_term", "short_term"].includes(rentalType)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid rentalType",
        },
        { status: 400 }
      );
    }

    const isShortTerm = rentalType === "short_term";

    // Validate unit / room
    if (isShortTerm && !roomId) {
      return NextResponse.json(
        {
          success: false,
          message: "roomId is required for short_term bookings",
        },
        { status: 400 }
      );
    }

    if (!isShortTerm && !unitId) {
      return NextResponse.json(
        {
          success: false,
          message:
            "unitId is required for long_term/mid_term bookings",
        },
        { status: 400 }
      );
    }

    if (roomId && !isValidObjectId(roomId)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid room ID",
        },
        { status: 400 }
      );
    }

    if (unitId && !isValidObjectId(unitId)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid unit ID",
        },
        { status: 400 }
      );
    }

    if (viewingRequestId && !isValidObjectId(viewingRequestId)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid viewing request ID",
        },
        { status: 400 }
      );
    }

    // Validate dates
    const moveIn = new Date(moveInDate);
    const moveOut = new Date(moveOutDate);

    if (
      Number.isNaN(moveIn.getTime()) ||
      Number.isNaN(moveOut.getTime())
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid move-in or move-out date",
        },
        { status: 400 }
      );
    }

    if (moveIn >= moveOut) {
      return NextResponse.json(
        {
          success: false,
          message: "moveOutDate must be after moveInDate",
        },
        { status: 400 }
      );
    }

    // Prevent bookings in the past
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    if (moveIn < startOfToday) {
      return NextResponse.json(
        {
          success: false,
          message: "moveInDate cannot be in the past",
        },
        { status: 400 }
      );
    }

    // Make sure tenant exists
    const tenant = await User.findById(userId).select(
      "_id name email phone role"
    );

    if (!tenant) {
      return NextResponse.json(
        {
          success: false,
          message: "Tenant not found",
        },
        { status: 404 }
      );
    }

    // Variables for pricing
    let pricePerMonth = 0;
    let currency = "USD";
    let totalPrice = 0;
    let durationLabel = "";

    // ─────────────────────────────────────────────────────────────────────────
    // SHORT-TERM BOOKING
    // ─────────────────────────────────────────────────────────────────────────

    if (isShortTerm) {
      const room = await Room.findById(roomId);

      if (!room) {
        return NextResponse.json(
          {
            success: false,
            message: "Room not found",
          },
          { status: 404 }
        );
      }

      if (room.status !== "active") {
        return NextResponse.json(
          {
            success: false,
            message: "Room is not available for booking",
          },
          { status: 400 }
        );
      }

      // Check date overlap
      const conflict = await Booking.hasOverlap({
        room: roomId,
        moveInDate: moveIn,
        moveOutDate: moveOut,
      });

      if (conflict) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Room is already booked for the selected dates",
          },
          { status: 409 }
        );
      }

      const months = wholeMonthsUp(moveIn, moveOut);

      pricePerMonth = Number(room.pricePerMonth || 0);
      currency = room.currency || "USD";

      if (pricePerMonth <= 0) {
        return NextResponse.json(
          {
            success: false,
            message: "Room has an invalid monthly price",
          },
          { status: 400 }
        );
      }

      totalPrice = months * pricePerMonth;

      durationLabel = `${months} month${months > 1 ? "s" : ""}`;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // LONG / MID-TERM BOOKING
    // ─────────────────────────────────────────────────────────────────────────

    else {
      const unit = await Unit.findById(unitId);

      if (!unit) {
        return NextResponse.json(
          {
            success: false,
            message: "Unit not found",
          },
          { status: 404 }
        );
      }

      if (unit.status !== "active") {
        return NextResponse.json(
          {
            success: false,
            message: "Unit is not available for booking",
          },
          { status: 400 }
        );
      }

      // Check date overlap
      const conflict = await Booking.hasOverlap({
        unit: unitId,
        moveInDate: moveIn,
        moveOutDate: moveOut,
      });

      if (conflict) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Unit is already booked for the selected dates",
          },
          { status: 409 }
        );
      }

      const months = wholeMonthsUp(moveIn, moveOut);

      pricePerMonth = Number(unit.pricePerMonth || 0);
      currency = unit.currency || "USD";

      if (pricePerMonth <= 0) {
        return NextResponse.json(
          {
            success: false,
            message: "Unit has an invalid monthly price",
          },
          { status: 400 }
        );
      }

      totalPrice = months * pricePerMonth;

      durationLabel = `${months} month${months > 1 ? "s" : ""}`;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // CREATE BOOKING
    // ─────────────────────────────────────────────────────────────────────────

    const booking = await Booking.create({
      tenant: userId,
      rentalType,

      unit: isShortTerm ? null : unitId,
      room: isShortTerm ? roomId : null,

      moveInDate: moveIn,
      moveOutDate: moveOut,

      viewingRequest: isShortTerm ? null : viewingRequestId ?? null,

      pricePerMonth,
      currency,

      status: "pending",
    });

    // ─────────────────────────────────────────────────────────────────────────
    // POPULATE BOOKING
    // ─────────────────────────────────────────────────────────────────────────

    const populatedBooking = await booking.populate<{
      unit: PopulatedUnit | null;
      room: PopulatedRoom | null;
      tenant: PopulatedTenant;
    }>([
      {
        path: "unit",
        select:
          "Space_name Space_id pricePerMonth currency images rentalType",
      },
      {
        path: "room",
        select:
          "label description pricePerMonth currency images",
      },
      {
        path: "tenant",
        select: "name email phone",
      },
    ]);

    // ─────────────────────────────────────────────────────────────────────────
    // LISTING INFORMATION
    // ─────────────────────────────────────────────────────────────────────────

    const listingName =
      populatedBooking.unit?.Space_name ??
      populatedBooking.unit?.Space_id ??
      populatedBooking.room?.label ??
      "the listing";

    const guestName = populatedBooking.tenant?.name ?? "A guest";

    const moveInFmt = formatDate(moveIn);
    const moveOutFmt = formatDate(moveOut);

    // ─────────────────────────────────────────────────────────────────────────
    // NOTIFY TENANT
    // ─────────────────────────────────────────────────────────────────────────

    await createNotification({
      userId,
      type: "booking_pending",
      title: "Booking Received ⏳",
      message:
        `Your booking for ${listingName} ` +
        `from ${moveInFmt} to ${moveOutFmt} ` +
        `(${durationLabel}) has been received ` +
        `and is awaiting confirmation. ` +
        `Total: ${formatMoney(totalPrice, currency)}.`,
      link: "/trips",
      refId: booking._id,
      refModel: "Booking",
    });

    // ─────────────────────────────────────────────────────────────────────────
    // STAFF NOTIFICATION PAYLOAD
    // ─────────────────────────────────────────────────────────────────────────

    const staffNotifPayload: NotificationPayload = {
      type: "booking_pending",
      title: "New Booking Request 🏠",
      message:
        `${guestName} has requested to book ` +
        `${listingName} from ${moveInFmt} ` +
        `to ${moveOutFmt} for ` +
        `${formatMoney(totalPrice, currency)}. Review and confirm.`,
      link: "/staff/bookings",
      refId: booking._id,
      refModel: "Booking",
    };

    // Notify admins
    await notifyAdmins({
      ...staffNotifPayload,
      link: "/admin/bookings",
    });

    // Notify relevant staff
    await notifyStaff(staffNotifPayload);

    // ─────────────────────────────────────────────────────────────────────────
    // RESPONSE
    // ─────────────────────────────────────────────────────────────────────────

    return NextResponse.json(
      {
        success: true,
        message:
          `Booking created for ${durationLabel}. ` +
          `Total: ${formatMoney(totalPrice, currency)}`,
        data: populatedBooking,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/bookings error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to create booking",
      },
      { status: 500 }
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/bookings
// Fetch bookings.
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(req: NextRequest) {
  try {
    await connectDB();

    const { searchParams } = new URL(req.url);

    const userId = searchParams.get("userId");
    const unitId = searchParams.get("unitId");
    const roomId = searchParams.get("roomId");
    const rentalType = searchParams.get("rentalType");
    const status = searchParams.get("status");

    // Validate query IDs
    if (userId && !isValidObjectId(userId)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid user ID",
        },
        { status: 400 }
      );
    }

    if (unitId && !isValidObjectId(unitId)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid unit ID",
        },
        { status: 400 }
      );
    }

    if (roomId && !isValidObjectId(roomId)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid room ID",
        },
        { status: 400 }
      );
    }

    // Validate rental type
    if (
      rentalType &&
      !["long_term", "mid_term", "short_term"].includes(rentalType)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid rentalType",
        },
        { status: 400 }
      );
    }

    // Validate status
    if (
      status &&
      !["pending", "confirmed", "cancelled", "completed"].includes(status)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid booking status",
        },
        { status: 400 }
      );
    }

    // Build filter
    const filter: Record<string, unknown> = {};

    if (userId) filter.tenant = userId;
    if (unitId) filter.unit = unitId;
    if (roomId) filter.room = roomId;
    if (rentalType) filter.rentalType = rentalType;
    if (status) filter.status = status;

    // Fetch bookings
    const bookings = await Booking.find(filter)
      .populate<{
        unit: PopulatedUnit | null;
      }>({
        path: "unit",
        select:
          "Space_name Space_id pricePerMonth currency images rentalType",
      })
      .populate<{
        room: PopulatedRoom | null;
      }>({
        path: "room",
        select: "label description pricePerMonth currency images",
      })
      .populate<{
        tenant: PopulatedTenant;
      }>({
        path: "tenant",
        select: "name email phone",
      })
      .sort({
        createdAt: -1,
      });

    return NextResponse.json(
      {
        success: true,
        count: bookings.length,
        data: bookings,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/bookings error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch bookings",
      },
      { status: 500 }
    );
  }
}
