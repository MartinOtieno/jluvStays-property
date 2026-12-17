
import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

import { connectDB } from "@/lib/db";
import Booking from "@/models/Booking";
import User from "@/models/User";
import Room from "@/models/Room";
import StaffProfile from "@/models/StaffProfile";
import { createNotification } from "@/lib/createNotification";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

type BookingStatus =
  | "pending"
  | "confirmed"
  | "cancelled"
  | "completed";

type PopulatedUnit = {
  _id: mongoose.Types.ObjectId;
  Space_name?: string;
  Space_id?: string;
  pricePerMonth?: number;
  currency?: string;
  images?: string[];
  rentalType?: string;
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

type NotificationPayload = {
  type:
    | "booking_confirmed"
    | "booking_cancelled"
    | "booking_pending"
    | "general";
  title: string;
  message: string;
  link: string;
  refId?: mongoose.Types.ObjectId;
};

// Staff positions are stored in StaffProfile.position,
// not User.role.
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
          refModel: "Booking",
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
            refModel: "Booking",
          })
        )
    );
  } catch (error) {
    console.error("notifyStaff error:", error);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Helper: get listing name
// ─────────────────────────────────────────────────────────────────────────────

function getListingName(
  unit: PopulatedUnit | null | undefined,
  room: PopulatedRoom | null | undefined
) {
  return (
    unit?.Space_name ??
    unit?.Space_id ??
    room?.label ??
    "the listing"
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Helper: format date
// ─────────────────────────────────────────────────────────────────────────────

function formatDate(date: Date) {
  return new Date(date).toLocaleDateString("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/bookings/[id]
//
// Supported status changes:
//
// pending   -> confirmed
// pending   -> cancelled
// confirmed -> completed
// confirmed -> cancelled
// ─────────────────────────────────────────────────────────────────────────────

export async function PATCH(
  req: NextRequest,
  {
    params,
  }: {
    params: { id: string } | Promise<{ id: string }>;
  }
) {
  try {
    await connectDB();

    const { id } = await params;

    // Validate booking ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid booking ID",
        },
        { status: 400 }
      );
    }

    const body = await req.json();
    const status = body.status as BookingStatus;

    // Validate status
    const allowedStatuses: BookingStatus[] = [
      "pending",
      "confirmed",
      "cancelled",
      "completed",
    ];

    if (!allowedStatuses.includes(status)) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Invalid status. Allowed values are pending, confirmed, cancelled, completed.",
        },
        { status: 400 }
      );
    }

    // Find existing booking
    const existingBooking = await Booking.findById(id);

    if (!existingBooking) {
      return NextResponse.json(
        {
          success: false,
          message: "Booking not found",
        },
        { status: 404 }
      );
    }

    const previousStatus = existingBooking.status;

    // Prevent invalid status transitions
    if (
      previousStatus === "cancelled" &&
      status !== "cancelled"
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "A cancelled booking cannot be changed to another status.",
        },
        { status: 400 }
      );
    }

    if (
      previousStatus === "completed" &&
      status !== "completed"
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "A completed booking cannot be changed to another status.",
        },
        { status: 400 }
      );
    }

    // A booking must be confirmed before completion.
    if (
      status === "completed" &&
      previousStatus !== "confirmed"
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Only a confirmed booking can be marked as completed.",
        },
        { status: 400 }
      );
    }

    // ─────────────────────────────────────────────────────────────────────────
    // UPDATE BOOKING AND POPULATE RELATED DOCUMENTS
    // ─────────────────────────────────────────────────────────────────────────

    const updated = await Booking.findByIdAndUpdate(
      id,
      {
        status,
      },
      {
        new: true,
        runValidators: true,
      }
    )
      .populate<{
        unit: PopulatedUnit | null;
      }>(
        "unit",
        "Space_name Space_id pricePerMonth currency images rentalType"
      )
      .populate<{
        room: PopulatedRoom | null;
      }>(
        "room",
        "label description pricePerMonth currency images"
      )
      .populate<{
        tenant: PopulatedTenant;
      }>(
        "tenant",
        "name email phone"
      );

    if (!updated) {
      return NextResponse.json(
        {
          success: false,
          message: "Booking not found",
        },
        { status: 404 }
      );
    }

    // ─────────────────────────────────────────────────────────────────────────
    // UPDATE ROOM OCCUPANCY
    //
    // confirmed = currently assigned
    // cancelled/completed = no longer assigned
    // ─────────────────────────────────────────────────────────────────────────

    if (
      updated.rentalType === "short_term" &&
      updated.room
    ) {
      const roomId =
        typeof updated.room === "object" &&
        "_id" in updated.room
          ? updated.room._id
          : updated.room;

      if (status === "confirmed") {
        await Room.findByIdAndUpdate(
          roomId,
          {
            currentTenant: updated.tenant._id,
          }
        );
      }

      if (
        status === "cancelled" ||
        status === "completed"
      ) {
        await Room.findByIdAndUpdate(
          roomId,
          {
            currentTenant: null,
          }
        );
      }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // LISTING INFORMATION
    // ─────────────────────────────────────────────────────────────────────────

    const listingName = getListingName(
      updated.unit,
      updated.room
    );

    const guestName =
      updated.tenant?.name ?? "A guest";

    const moveInFmt = formatDate(updated.moveInDate);
    const moveOutFmt = formatDate(updated.moveOutDate);

    // ─────────────────────────────────────────────────────────────────────────
    // CONFIRMED
    // ─────────────────────────────────────────────────────────────────────────

    if (
      status === "confirmed" &&
      previousStatus !== "confirmed"
    ) {
      // Notify tenant
      await createNotification({
        userId: updated.tenant._id,
        type: "booking_confirmed",
        title: "Booking Confirmed",
        message:
          `Your booking for ${listingName} ` +
          `from ${moveInFmt} to ${moveOutFmt} ` +
          `has been confirmed. We look forward to hosting you!`,
        link: "/trips",
        refId: updated._id,
        refModel: "Booking",
      });

      // Notify admins and staff
      const staffPayload: NotificationPayload = {
        type: "booking_confirmed",
        title: "Booking Confirmed",
        message:
          `${guestName}'s booking for ${listingName} ` +
          `from ${moveInFmt} to ${moveOutFmt} has been confirmed.`,
        refId: updated._id,
        link: "/staff/bookings",
      };

      await notifyAdmins({
        ...staffPayload,
        link: "/admin/bookings",
      });

      await notifyStaff(staffPayload);
    }

    // ─────────────────────────────────────────────────────────────────────────
    // CANCELLED
    // ─────────────────────────────────────────────────────────────────────────

    else if (
      status === "cancelled" &&
      previousStatus !== "cancelled"
    ) {
      // Notify tenant
      await createNotification({
        userId: updated.tenant._id,
        type: "booking_cancelled",
        title: "Booking Cancelled",
        message:
          `Your booking for ${listingName} ` +
          `from ${moveInFmt} to ${moveOutFmt} ` +
          `has been cancelled. Contact us if you have any questions.`,
        link: "/trips",
        refId: updated._id,
        refModel: "Booking",
      });

      // Notify admins and staff
      const staffPayload: NotificationPayload = {
        type: "booking_cancelled",
        title: "Booking Cancelled",
        message:
          `${guestName}'s booking for ${listingName} ` +
          `from ${moveInFmt} to ${moveOutFmt} has been cancelled.`,
        refId: updated._id,
        link: "/staff/bookings",
      };

      await notifyAdmins({
        ...staffPayload,
        link: "/admin/bookings",
      });

      await notifyStaff(staffPayload);
    }

    // ─────────────────────────────────────────────────────────────────────────
    // COMPLETED
    // ─────────────────────────────────────────────────────────────────────────

    else if (
      status === "completed" &&
      previousStatus === "confirmed"
    ) {
      // Notify tenant
      await createNotification({
        userId: updated.tenant._id,
        type: "general",
        title: "Stay Completed ✅",
        message:
          `Your stay at ${listingName} ` +
          `from ${moveInFmt} to ${moveOutFmt} ` +
          `has been completed. Thank you for staying with us!`,
        link: "/trips",
        refId: updated._id,
        refModel: "Booking",
      });

      // Notify admins
      await notifyAdmins({
        type: "general",
        title: "Guest Checked Out ✅",
        message:
          `${guestName} has checked out from ${listingName}. ` +
          `Stay: ${moveInFmt} to ${moveOutFmt}.`,
        link: "/admin/bookings",
        refId: updated._id,
      });

      // Notify relevant staff
      await notifyStaff({
        type: "general",
        title: "Guest Checked Out ✅",
        message:
          `${guestName} has checked out from ${listingName}. ` +
          `Stay: ${moveInFmt} to ${moveOutFmt}.`,
        link: "/staff/bookings",
        refId: updated._id,
      });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // RESPONSE
    // ─────────────────────────────────────────────────────────────────────────

    return NextResponse.json({
      success: true,
      message: `Booking ${status} successfully`,
      data: updated,
    });
  } catch (error) {
    console.error(
      "PATCH /api/bookings/[id] error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message: "Failed to update booking",
      },
      { status: 500 }
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/bookings/[id]
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(
  _req: NextRequest,
  {
    params,
  }: {
    params: { id: string } | Promise<{ id: string }>;
  }
) {
  try {
    await connectDB();

    const { id } = await params;

    // Validate booking ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid booking ID",
        },
        { status: 400 }
      );
    }

    // Fetch booking
    const booking = await Booking.findById(id)
      .populate<{
        unit: PopulatedUnit | null;
      }>(
        "unit",
        "Space_name Space_id pricePerMonth currency images rentalType"
      )
      .populate<{
        room: PopulatedRoom | null;
      }>(
        "room",
        "label description pricePerMonth currency images"
      )
      .populate<{
        tenant: PopulatedTenant;
      }>(
        "tenant",
        "name email phone"
      );

    if (!booking) {
      return NextResponse.json(
        {
          success: false,
          message: "Booking not found",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: booking,
    });
  } catch (error) {
    console.error(
      "GET /api/bookings/[id] error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch booking",
      },
      { status: 500 }
    );
  }
}
